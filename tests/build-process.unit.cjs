'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { aliasesVirtualPaths } = require('../package/build/renderer/build.cjs');

const skip = process.platform === 'win32' && 'Subprocess fixtures use a POSIX npm shim';

function fixture(t, rendererParent) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'renderer-fixture-'));
  const workspace = fs.mkdtempSync(path.join(rendererParent || root, 'renderer-workspace-'));
  const children = [];
  t.after(async () => {
    for (const { child, finished } of children) {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
      await finished;
    }
    fs.rmSync(workspace, { recursive: true, force: true });
    fs.rmSync(root, { recursive: true, force: true });
  });
  const scratchRoot = path.join(root, 'scratch');
  fs.mkdirSync(scratchRoot);
  for (const file of ['build.cjs', 'build-process.cjs']) {
    fs.copyFileSync(path.resolve(__dirname, '../package/build/renderer', file), path.join(workspace, file));
  }
  const npm = path.join(root, 'npm');
  fs.writeFileSync(npm, `#!${process.execPath}
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const cwd=process.cwd();
fs.appendFileSync(process.env.FIXTURE_TRACE, cwd+'\\n'+require('node:os').tmpdir()+'\\n');
if(process.env.FIXTURE_SCRATCH && fs.readdirSync(cwd).some(name=>name.startsWith('.virtual-path-check-')))process.exit(18);
if(process.env.FIXTURE_MODE==='hold'){
  const program='const fs=require("node:fs");process.on("SIGTERM",()=>{fs.writeFileSync(process.env.FIXTURE_TRACE+".terminated","");process.exit(0)});fs.writeFileSync(process.env.FIXTURE_TRACE+".ready","");setInterval(()=>{},1000);';
  const child=spawn(process.execPath,['-e',program],{stdio:'inherit'});
  process.on('SIGTERM',()=>child.once('close',()=>process.exit(0)));
  setInterval(()=>{},1000);
}else if(process.env.FIXTURE_MODE==='fail'){
  process.exit(17);
}else{
  fs.mkdirSync('node_modules/astro',{recursive:true});
  fs.writeFileSync('node_modules/astro/package.json',JSON.stringify({bin:'build.cjs'}));
  fs.writeFileSync('node_modules/astro/build.cjs',${JSON.stringify(
    "const f=require('node:fs'); setTimeout(()=>{f.mkdirSync('dist',{recursive:true});f.copyFileSync('src/content/docs/index.md','dist/index.html')},200);"
  )});
  fs.mkdirSync('node_modules/pagefind/lib/runner',{recursive:true});
  fs.writeFileSync('node_modules/pagefind/lib/runner/bin.cjs','');
}
`, { mode: 0o700 });

  function start(name, mode, output = name) {
    const input = path.join(root, name);
    fs.mkdirSync(path.join(input, 'docs'), { recursive: true });
    fs.mkdirSync(path.join(input, 'images'));
    fs.writeFileSync(path.join(input, 'docs/index.md'), name);
    fs.writeFileSync(path.join(input, 'images/favicon.png'), 'icon');
    const trace = path.join(input, 'trace');
    const child = spawn(process.execPath, [path.join(workspace, 'build.cjs')], {
      cwd: input, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PATH: root + path.delimiter + process.env.PATH, TMPDIR: scratchRoot,
        DOCS_ROOT: input, DOCS_DIRECTORY: 'docs', DOCS_IMAGES: 'images',
        DOCS_THEME: 'missing.css', DOCS_FAVICON: 'images/favicon.png',
        DOCS_ASSET_MANIFEST: '', DOCS_OUTPUT: path.join(root, 'outputs', output),
        FIXTURE_MODE: mode || '', FIXTURE_TRACE: trace, FIXTURE_SCRATCH: rendererParent ? '1' : '' },
    });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.stdout.resume();
    const finished = new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code, signal) => resolve({ code, signal, stderr }));
    });
    children.push({ child, finished });
    return { child, finished, trace };
  }

  return { start, root, workspace, scratchRoot };
}

async function waitForFile(file) {
  for (let remain = 500; remain > 0; remain--) {
    if (fs.existsSync(file)) return;
    await delay(20);
  }
  throw Error('Timed out waiting for ' + file);
}

for (const aliased of [false, true]) {
  const parent = aliased ? process.env.DOCS_TEST_ALIAS_WORKSPACE : undefined;
  const label = aliased ? 'aliasing checkout with isolated scratch directories' : 'compatible checkout without staging';
  const unavailable = skip || (aliased && !parent && 'Set DOCS_TEST_ALIAS_WORKSPACE to an aliasing filesystem');
  test(label + ' supports simultaneous builds, failure and interruption', { skip: unavailable }, async t => {
    const f = fixture(t, parent);
    assert.equal(aliasesVirtualPaths(f.workspace), aliased);
    if (aliased) fs.mkdirSync(path.join(f.workspace, '.virtual-path-check-another-build'));
    const one = f.start('one');
    const two = f.start('two');
    const results = await Promise.all([one.finished, two.finished]);
    for (const result of results) assert.equal(result.code, 0, result.stderr);
    for (const name of ['one', 'two'])
      assert.equal(fs.readFileSync(path.join(f.root, 'outputs', name, 'index.html'), 'utf8'), name);
    const traces = [one, two].map(build => fs.readFileSync(build.trace, 'utf8').trim().split('\n'));
    const workingPaths = traces.map(([workspace]) => workspace);
    if (aliased) {
      assert.notEqual(workingPaths[0], workingPaths[1]);
      assert.ok(workingPaths.every(directory => directory.startsWith(f.scratchRoot + path.sep)));
      for (const [workspace, temporary] of traces) assert.equal(temporary, path.join(workspace, '../tmp'));
    } else {
      assert.deepEqual(workingPaths, [f.workspace, f.workspace]);
      assert.ok(traces.every(([, temporary]) => temporary === f.scratchRoot));
    }
    assert.deepEqual(fs.readdirSync(f.scratchRoot), []);

    const failed = await f.start('failed', 'fail').finished;
    assert.equal(failed.code, 1);
    assert.match(failed.stderr, /exit 17/);
    assert.deepEqual(fs.readdirSync(f.scratchRoot), []);

    const held = f.start('held', 'hold', 'contended');
    await waitForFile(held.trace + '.ready');
    const follower = f.start('follower', '', 'contended');
    held.child.kill('SIGTERM');
    const interrupted = await held.finished;
    assert.equal(interrupted.code, 143, interrupted.stderr);
    assert.match(interrupted.stderr, /interrupted by SIGTERM/);
    await waitForFile(held.trace + '.terminated');
    const subsequent = await follower.finished;
    assert.equal(subsequent.code, 0, subsequent.stderr);
    assert.equal(fs.readFileSync(path.join(f.root, 'outputs/contended/index.html'), 'utf8'), 'follower');
    const interrupt = f.start('interrupt', 'hold');
    await waitForFile(interrupt.trace + '.ready');
    interrupt.child.kill('SIGINT');
    assert.equal((await interrupt.finished).code, 130);
    await waitForFile(interrupt.trace + '.terminated');
    assert.deepEqual(fs.readdirSync(f.scratchRoot), []);
    assert.equal(fs.existsSync(path.join(f.workspace, '.documentation-renderer.lock')), false);
    assert.ok(fs.readdirSync(path.join(f.root, 'outputs')).every(name => !name.endsWith('.documentation-lock')));
  });
}
