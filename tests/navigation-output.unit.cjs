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
test('reference fixture retains its explicitly configured back link',()=>{
 const html=header('build/preview/index.html');
 assert.match(html,/<a\b[^>]*href="\/Documentation\/"[^>]*aria-label="Documentation overview"/);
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
