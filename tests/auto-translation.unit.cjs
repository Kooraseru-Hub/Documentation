const {test}=require('node:test');
const assert=require('node:assert/strict');
const fixture=()=>{
 const nodes=[{textContent:'  Read a value.  ',parentElement:{closest:()=>null,matches:()=>true}},
 {textContent:'Registry:Get(path): unknown, boolean',parentElement:{closest:()=>true,matches:()=>false}},
 {textContent:'return value',parentElement:{closest:()=>true,matches:()=>false}},
 {textContent:'Another sentence.',parentElement:{closest:()=>null,matches:()=>true}}];
 const article={ownerDocument:{createTreeWalker(){let i=-1;return {nextNode(){return ++i<nodes.length},get currentNode(){return nodes[i]}}}}};
 return {article,nodes};
};
test('automatic translation changes prose, not code or signatures',async()=>{
 const {translateArticle}=await import('../package/build/renderer/src/data/auto-translation.mjs');
 const {article,nodes}=fixture();
 assert.equal(await translateArticle(article,async x=>'translated '+x),2);
 assert.equal(nodes[0].textContent,'  translated Read a value.  ');
 assert.equal(nodes[1].textContent,'Registry:Get(path): unknown, boolean');
 assert.equal(nodes[2].textContent,'return value');
});
test('failed automatic translation preserves the entire original article',async()=>{
 const {translateArticle}=await import('../package/build/renderer/src/data/auto-translation.mjs');
 const {article,nodes}=fixture();const before=nodes.map(x=>x.textContent);
 await assert.rejects(translateArticle(article,async x=>{if(x.startsWith('Another'))throw Error('offline');return 'changed'}));
 assert.deepEqual(nodes.map(x=>x.textContent),before);
});
