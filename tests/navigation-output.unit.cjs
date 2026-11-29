const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');

function header(file){
 const html=fs.readFileSync(file,'utf8');
 const match=html.match(/<div class="docs-reference-rail-header"[^>]*>([\s\S]*?)<\/div>/);
 assert.ok(match,'Missing navigation header in '+file);
 return match[1];
}
test('public preview has no parent link; the parity fixture retains its explicit link',()=>{
 const html=header('build/preview/index.html');
 assert.doesNotMatch(html,/<(?:a|button|svg)\b/);
 assert.match(fs.readFileSync('build/preview/index.html','utf8'),/data-consistent-geometry/);
 assert.deepEqual(require('../fixtures/corpus/navigation.json').backLink,{href:'/',label:'Documentation overview'});
});
test('standalone documentation renders the title without a back control',()=>{
 const env={...process.env,DOCS_DIRECTORY:'fixtures/standalone/docs',DOCS_IMAGES:'fixtures/corpus/images',
  DOCS_NAVIGATION:'fixtures/standalone/navigation.json',DOCS_THEME:'fixtures/standalone/theme.css',
  DOCS_BASE:'/Standalone/',DOCS_OUTPUT:'build/standalone',DOCS_LOCALES:'en'};
 delete env.DOCS_ASSET_MANIFEST;
 const result=spawnSync(process.execPath,['package/build/renderer/build.cjs'],{env,stdio:'inherit'});
 assert.ifError(result.error);assert.equal(result.status,0);
 for(const route of ['index.html','guide/index.html']){
  const html=header('build/standalone/'+route);
  assert.match(html,/>Standalone<\/span>/);
  assert.doesNotMatch(html,/<(?:a|button|svg)\b/);
 }
});

test('an explicit parent link is rendered with its accessible label',()=>{
 const config={...require('../fixtures/standalone/navigation.json'),backLink:{href:'/',label:'Documentation overview'}};
 fs.mkdirSync('build',{recursive:true});
 fs.writeFileSync('build/standalone-parent-navigation.json',JSON.stringify(config));
 const env={...process.env,DOCS_DIRECTORY:'fixtures/standalone/docs',DOCS_IMAGES:'fixtures/corpus/images',
  DOCS_NAVIGATION:'build/standalone-parent-navigation.json',DOCS_THEME:'fixtures/standalone/theme.css',
  DOCS_BASE:'/Standalone/',DOCS_OUTPUT:'build/standalone-parent',DOCS_LOCALES:'en'};
 delete env.DOCS_ASSET_MANIFEST;
 const result=spawnSync(process.execPath,['package/build/renderer/build.cjs'],{env,stdio:'inherit'});
 assert.ifError(result.error);assert.equal(result.status,0);
 assert.match(header('build/standalone-parent/index.html'),/<a\b[^>]*href="\/Standalone\/"[^>]*aria-label="Documentation overview"/);
});

test('standalone navigation uses stable geometry and documentation search',()=>{
 for(const file of ['build/standalone/index.html','build/standalone/guide/index.html']){
  const html=fs.readFileSync(file,'utf8');
  assert.match(html,/class="sidebar-content"[^>]*data-consistent-geometry/);
  assert.match(html,/placeholder="Search documentation"/);
 }
});


test('standalone articles do not inherit reference-specific guide spacing',()=>{
 const html=fs.readFileSync('build/standalone/guide/index.html','utf8');
 assert.doesNotMatch(html,/<html\b[^>]*data-article-spacing="reference"/);
 const css=fs.readFileSync('package/build/renderer/src/styles/typography.css','utf8');
 assert.match(css,/html\[data-docs-layout=article\] \.docs-article :is\(h2,\.sl-heading-wrapper\.level-h2\):not\(:first-child\)\{margin-block-start:32px;\}/);
 for(const line of css.split('\n').filter(line=>line.includes('margin-block-start:88px')))assert.match(line,/\[data-article-spacing=reference\]/);
});
