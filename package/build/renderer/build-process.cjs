'use strict';

const fs = require('node:fs');
const { spawn, spawnSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const commandTimeout = 300_000;
const windows = process.platform === 'win32';

async function withLock(file, signal, task) {
  const deadline = performance.now() + commandTimeout;
  for (;;) {
    signal?.throwIfAborted();
    try {
      fs.closeSync(fs.openSync(file, 'wx', 0o600));
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (performance.now() >= deadline) throw new Error('Documentation build lock is busy: ' + file);
      await delay(100, undefined, { signal });
    }
  }
  try {
    return await task();
  } finally {
    fs.unlinkSync(file);
  }
}

function run(program, args, { cwd, env = process.env, signal } = {}) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      cwd,
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
      stdio: 'inherit',
      windowsHide: true,
      detached: !windows,
    });
    let failure;
    let force;
    function stopTree(name) {
      if (!child.pid) return;
      if (windows) {
        const result = spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'],
          { stdio: 'ignore', windowsHide: true });
        if (result.status !== 0) child.kill();
      } else {
        try { process.kill(-child.pid, name); }
        catch (error) { if (error.code !== 'ESRCH') failure ??= error; }
      }
    }
    function stop(reason) {
      if (failure) return;
      failure = reason;
      stopTree('SIGTERM');
      force = setTimeout(() => stopTree('SIGKILL'), 5000);
    }
    const abort = () => stop(signal.reason);
    signal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => stop(new Error(program + ' timed out')), commandTimeout);
    child.once('error', error => { failure ??= error; });
    child.once('close', (code, exitSignal) => {
      clearTimeout(timer);
      clearTimeout(force);
      signal?.removeEventListener('abort', abort);
      if (force && !windows) stopTree('SIGKILL');
      if (failure) reject(failure);
      else if (code !== 0) reject(new Error(program + ' failed: ' + (exitSignal || 'exit ' + code)));
      else resolve();
    });
  });
}

module.exports = { run, withLock };
