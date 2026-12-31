'use strict';
// A component-owned entry point for documentation renderer. The CI system sees only the site output.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { run, withLock } = require('./build-process.cjs');
const root = path.resolve(process.env.DOCS_ROOT || process.cwd());
const site = __dirname;
const output = path.resolve(root, process.env.DOCS_OUTPUT || 'build/github/pages');
const staging = path.join(site, 'dist');
const docs = path.resolve(root, process.env.DOCS_DIRECTORY || 'content/docs');
const images = path.resolve(root, process.env.DOCS_IMAGES || 'content/images');
const theme = path.resolve(root, process.env.DOCS_THEME || 'content/theme.css');
const stagedDocs = path.join(site, 'src/content/docs');
const stagedTheme = path.join(site, 'src/styles/project.css');
const favicon = path.resolve(root, process.env.DOCS_FAVICON || path.join(images, 'favicon.png'));
const stagedFavicon = path.join(site, 'public/images/favicon.png');

function stageFavicon(input = favicon, destination = stagedFavicon) {
  if (!fs.existsSync(input) || fs.lstatSync(input).isSymbolicLink() ||
      !fs.statSync(input).isFile()) {
    throw new Error('Missing or invalid authored favicon: ' + input);
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  if (fs.existsSync(destination) && fs.lstatSync(destination).isSymbolicLink())
    throw new Error('Refusing symlinked staged favicon: ' + destination);
  fs.copyFileSync(input, destination);
  return destination;
}


function assertDirectory(input) {
  if (!fs.existsSync(input) || fs.lstatSync(input).isSymbolicLink() || !fs.statSync(input).isDirectory())
    throw new Error('Expected a non-symlink documentation directory: ' + input);
}

function stageDocs(source, destination, skipRepository = false, depth = 0) {
  assertDirectory(source);
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error('Refusing linked documentation source: ' + entry.name);
    if (skipRepository && entry.name === 'repository') continue;
    const from = path.join(source, entry.name), to = path.join(destination, entry.name);
    if (entry.isDirectory()) stageDocs(from, to, false, depth + 1);
    else if (entry.isFile() && entry.name.endsWith('.api.yaml')) {
      const { compileReference } = require('./api-source.cjs');
      const data = require('yaml').parse(fs.readFileSync(from, 'utf8'));
      const target = to.replace(/\.api\.yaml$/, '.mdx');
      if (fs.existsSync(target) || fs.existsSync(from.replace(/\.api\.yaml$/, '.mdx'))) throw Error('Conflicting API source: ' + from);
      fs.writeFileSync(target, compileReference(data, '../'.repeat(depth + 2) + 'components/'));
    }
    else if (entry.isFile() && /\.(?:md|mdx|json)$/.test(entry.name)) fs.copyFileSync(from, to);
  }
}

function prepareSite(options = {}) {
  const source = options.docs || docs;
  const staged = options.stagedDocs || stagedDocs;
  const themeFile = options.theme || theme;
  const stagedCss = options.stagedTheme || stagedTheme;
  assertDirectory(source);
  if (fs.existsSync(staged)) {
    if (fs.lstatSync(staged).isSymbolicLink()) throw new Error('Refusing linked documentation renderer staging directory');
    fs.rmSync(staged, { recursive: true });
  }
  stageDocs(source, staged, true);
  if (!['index.md','index.mdx'].some(name=>fs.existsSync(path.join(staged,name))))
    throw new Error('Missing staged documentation homepage');
  fs.mkdirSync(path.dirname(stagedCss), { recursive: true });
  if (fs.existsSync(themeFile)) {
    if (fs.lstatSync(themeFile).isSymbolicLink() || !fs.statSync(themeFile).isFile())
      throw new Error('Refusing invalid project theme: ' + themeFile);
    fs.copyFileSync(themeFile, stagedCss);
  } else {
    fs.writeFileSync(stagedCss, '/* No project theme override. */\n');
  }
  const stagedIcon = stageFavicon(options.favicon || favicon, options.stagedFavicon || stagedFavicon);
  return { staged, stagedCss, stagedIcon };
}


function copyAssets(source, destination) {
  if (!fs.existsSync(source)) return;
  if (!fs.lstatSync(source).isDirectory()) throw new Error('Invalid image directory: ' + source);
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error('Refusing linked documentation asset: ' + entry.name);
    const from = path.join(source, entry.name), to = path.join(destination, entry.name);
    if (entry.isDirectory()) copyAssets(from, to);
    else if (entry.isFile() && entry.name !== '.gitkeep') fs.copyFileSync(from, to);
    else if (!entry.isFile()) throw new Error('Unsupported documentation asset: ' + from);
  }
}

// Vite probes virtual module identifiers containing colons. Some filesystems
// resolve those paths as aliases of real directories (for example astro:content
// resolves to astro on ntfs3) before the virtual module hooks can handle them.
function aliasesVirtualPaths(directory) {
  const probe = fs.mkdtempSync(path.join(directory, '.virtual-path-check-'));
  try {
    fs.mkdirSync(path.join(probe, 'module'));
    return fs.existsSync(path.join(probe, 'module:virtual'));
  } finally {
    fs.rmSync(probe, { recursive: true, force: true });
  }
}

async function buildInScratch(signal) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'documentation-build-'));
  try {
    if (aliasesVirtualPaths(scratch))
      throw Error('The temporary directory aliases virtual module paths. Set the system temporary directory to a filesystem that keeps colon paths distinct.');
    const renderer = path.join(scratch, 'renderer');
    fs.cpSync(site, renderer, {
      recursive: true,
      filter(input) {
        const relative = path.relative(site, input).split(path.sep).join('/');
        return !relative.startsWith('.virtual-path-check-') &&
          !['node_modules', 'dist', '.astro', 'src/content/docs', '.documentation-renderer.lock'].includes(relative);
      },
    });
    await require(path.join(renderer, 'build.cjs')).build({ signal, cache: path.join(scratch, 'cache') });
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

async function build({ signal, cache } = {}) {
  signal?.throwIfAborted();
  if (aliasesVirtualPaths(site)) return buildInScratch(signal);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  return withLock(path.join(site, '.documentation-renderer.lock'), signal,
    () => withLock(output + '.documentation-lock', signal, () => buildLocal(signal, cache)));
}

async function buildLocal(signal, cache) {
  if (fs.existsSync(output)) {
    if (fs.lstatSync(output).isSymbolicLink()) throw new Error('Refusing symlinked Pages output');
    fs.rmSync(output, { recursive: true });
  }
  const astroManifest = path.join(site, 'node_modules/astro/package.json');
  const env = { ...process.env, DOCS_ROOT: root };
  if (cache) {
    const temporary = path.join(path.dirname(cache), 'tmp');
    fs.mkdirSync(temporary);
    env.DOCS_CACHE = cache;
    env.TMPDIR = env.TMP = env.TEMP = temporary;
  }
  // Install the component lock independently of the consuming workspace.
  let npm = 'npm', args = ['ci', '--no-audit', '--no-fund'];
  if (process.platform === 'win32') {
    const candidates = [path.dirname(process.execPath), ...(process.env.PATH || '').split(path.delimiter)]
      .filter(Boolean).map(dir => path.join(dir, 'node_modules/npm/bin/npm-cli.js'));
    const cli = candidates.find(file => fs.existsSync(file));
    if (!cli) throw new Error('Cannot locate npm-cli.js');
    npm = process.execPath;
    args = [cli, ...args];
  }
  await run(npm, args, { cwd: site, env, signal });
  prepareSite();
  const installed = JSON.parse(fs.readFileSync(astroManifest, 'utf8'));
  const bin = typeof installed.bin === 'string' ? installed.bin : installed.bin?.astro;
  if (typeof bin !== 'string' || !bin) throw new Error('Astro installation has no CLI entry point');
  const cli = path.join(site, 'node_modules/astro', bin);
  if (!fs.existsSync(cli)) throw new Error('Missing Astro CLI: ' + cli);
  await run(process.execPath, [cli, 'build', '--root', site], { cwd: site, env, signal });
  // Keep dynamic prerender dependencies under the documentation renderer package while
  // compiling, then export plain static assets into the CI output contract.
  if (!fs.existsSync(path.join(staging, 'index.html'))) {
    throw new Error('documentation renderer did not produce dist/index.html');
  }
  await run(process.execPath, [path.join(site,'node_modules/pagefind/lib/runner/bin.cjs'),'--site',staging], { cwd: site, signal });
  fs.cpSync(staging, output, { recursive: true, force: true });
  copyAssets(images, path.join(output, 'images'));
  if (process.env.DOCS_ASSET_MANIFEST) {
    const fetcher = signal ? (url, options) =>
      fetch(url, { ...options, signal: AbortSignal.any([signal, options.signal]) }) : fetch;
    await require('./reference-assets.cjs').stageAssets(path.resolve(root, process.env.DOCS_ASSET_MANIFEST),
      path.join(output, 'images'), path.join(root, 'build/cache/documentation-assets'), fetcher);
  }
  if (!fs.existsSync(path.join(output, 'index.html'))) {
    throw new Error('documentation renderer failed to produce static output index.html');
  }
  process.stdout.write('documentation renderer: built ' + output + '\n');
}

module.exports = { build, aliasesVirtualPaths, prepareSite, stageFavicon, copyAssets, root, site, output, docs };
if (require.main === module) {
  const controller = new AbortController();
  const exitCodes = { SIGINT: 130, SIGTERM: 143 };
  const interrupt = name => controller.abort(Object.assign(new Error('Documentation build interrupted by ' + name),
    { exitCode: exitCodes[name] }));
  for (const name of Object.keys(exitCodes)) process.on(name, interrupt);
  Promise.resolve()
    .then(() => process.argv.includes('--prepare') ? prepareSite() : build({ signal: controller.signal }))
    .catch(error => { console.error(String(error)); process.exitCode = controller.signal.reason?.exitCode ?? 1; })
    .finally(() => { for (const name of Object.keys(exitCodes)) process.off(name, interrupt); });
}
