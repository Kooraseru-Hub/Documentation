const fs=require('node:fs');
const path=require('node:path');
const {sources}=require('../fixtures/references.json');
const dir='parity-evidence';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const identity=n=>n.tag+':'+(n.attrs.role||'');
function compareScope(reference,candidate){
 const counts={missing:0,unexpected:0,attributes:0,classes:0,tag:0,matched:0,truncated:0};
 const differences=[];
 function record(kind,location,expected,actual){
  counts[kind]++;
  differences.push({kind,path:location,expected,actual});
 }
 function compare(e,a,location){
  if(!e){record('unexpected',location,null,a);return;}
  if(!a){record('missing',location,e,null);return;}
  if(e.tag!==a.tag)record('tag',location,e.tag,a.tag);
  if(!same(e.attrs,a.attrs))record('attributes',location,e.attrs,a.attrs);
  if(!same(e.classes,a.classes))record('classes',location,e.classes,a.classes);
  if(e.tag===a.tag&&same(e.attrs,a.attrs))counts.matched++;
  if(e.truncated||a.truncated)counts.truncated++;
  align(e.children,a.children,location);
 }
 function align(e,a,location){
  // LCS avoids shifting every later sibling when one element is inserted.
  // Cap the matrix for pathological collections; compare their order positionally.
  if(e.length*a.length>250000){
   for(let i=0;i<Math.max(e.length,a.length);i++)compare(e[i],a[i],location+'/'+(e[i]||a[i]).tag+'['+i+']');
   return;
  }
  const dp=Array.from({length:e.length+1},()=>new Uint32Array(a.length+1));
  for(let i=e.length-1;i>=0;i--)for(let j=a.length-1;j>=0;j--)
   dp[i][j]=identity(e[i])===identity(a[j])?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
  let i=0,j=0;
  while(i<e.length||j<a.length){
   if(i<e.length&&j<a.length&&identity(e[i])===identity(a[j])){
    compare(e[i],a[j],location+'/'+e[i].tag+'['+i+']');i++;j++;
   }else if(i<e.length&&(j===a.length||dp[i+1][j]>=dp[i][j+1])){
    compare(e[i],null,location+'/'+e[i].tag+'['+i+']');i++;
   }else{
    compare(null,a[j],location+'/'+a[j].tag+'[candidate:'+j+']');j++;
   }
  }
 }
 if(reference.required&&!reference.roots.length&&!candidate.roots.length)record('missing','$', 'required scope',null);
 align(reference.roots,candidate.roots,'$');
 return {scope:reference.id,depth:reference.depth,referenceRoots:reference.roots.length,candidateRoots:candidate.roots.length,counts,differences};
}
function report(){
 const result=[];
 const lines=['## Scoped HTML parity','','| Page | Scope | Reference / candidate roots | Structural differences | Class differences |','| --- | --- | --- | --- | --- |'];
 for(const source of sources)for(const device of ['desktop','mobile']){
  const name=source.id+'-'+device;
  const files=['reference','candidate'].map(side=>path.join(dir,side,name+'.json'));
  if(files.some(file=>!fs.existsSync(file)))throw Error('Missing static structure capture: '+name);
  const [reference,candidate]=files.map(file=>JSON.parse(fs.readFileSync(file,'utf8')));
  for(const scope of reference.scopes){
   const actual=candidate.scopes.find(x=>x.id===scope.id);
   if(!actual)throw Error('Missing configured scope: '+scope.id);
   const r=compareScope(scope,actual);result.push({page:name,...r});
   const c=r.counts,structural=c.missing+c.unexpected+c.attributes+c.tag;
   if(structural||c.classes)console.log('::warning title=HTML parity::'+name+' / '+scope.id+': '+structural+' structural, '+c.classes+' class differences');
   lines.push('| '+name+' | '+scope.id+' | '+r.referenceRoots+' / '+r.candidateRoots+' | '+structural+' | '+c.classes+' |');
  }
 }
 fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(result,null,2));
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n\n');
}
if(require.main===module)report();
module.exports={compareScope};
