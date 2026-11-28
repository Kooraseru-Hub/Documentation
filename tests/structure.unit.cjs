const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compareScope}=require('./structure-report.cjs');
const n=(tag,children=[],attrs={},classes=[])=>({tag,children,attrs,classes,truncated:false});
const scope=roots=>({id:'fixture',depth:4,required:true,roots});
test('matching component is independent of outer chrome',()=>{
 const r=compareScope(scope([n('div',[n('a',[],{href:'route:base-part'})])]),scope([n('div',[n('a',[],{href:'route:base-part'})])]));
 assert.equal(r.differences.length,0);
});
test('insertions do not shift subsequent siblings',()=>{
 const r=compareScope(scope([n('div',[n('a'),n('button')])]),scope([n('div',[n('span'),n('a'),n('button')])]));
 assert.equal(r.counts.unexpected,1);assert.equal(r.counts.missing,0);assert.equal(r.counts.matched,3);
});
test('wrong link, state and stable classes remain visible',()=>{
 const r=compareScope(scope([n('a',[],{href:'route:a', 'aria-expanded':'false'},['a'])]),scope([n('a',[],{href:'route:b','aria-expanded':'true'},['b'])]));
 assert.equal(r.counts.attributes,1);assert.equal(r.counts.classes,1);
});
test('missing required root is not parity',()=>{
 assert.equal(compareScope(scope([]),scope([])).counts.missing,1);
});
