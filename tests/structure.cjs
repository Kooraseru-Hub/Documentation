const fs=require('node:fs');
const path=require('node:path');
const policy=require('../fixtures/structure.json');
const {sources,candidates,classNormalization}=require('../fixtures/references.json');

async function captureStructure(page,side,name){
 const routes=sources.map(source=>({id:source.id,reference:source.url,candidate:candidates.find(x=>x.id===source.id).route}));
 const data=await page.evaluate(({policy,routes,side,classNormalization})=>{
  const drops=classNormalization.drop.map(x=>new RegExp(x));
  const replacements=classNormalization.replace.map(x=>[new RegExp(x.pattern),x.replacement]);
  const cleanPath=p=>p.replace(/\/$/,'')||'/';
  function link(value){
   if(value.startsWith('#'))return 'fragment';
   let url;
   try{url=new URL(value,location.href);}catch{return 'invalid';}
   if(!['http:','https:'].includes(url.protocol))return url.protocol;
   for(const route of routes){
    for(const target of [route.reference, new URL(route.candidate,'http://127.0.0.1:4173').href]){
     const other=new URL(target);
     if(url.origin===other.origin&&cleanPath(url.pathname)===cleanPath(other.pathname))return 'route:'+route.id+(url.hash?'#fragment':'');
    }
   }
   if(url.origin===location.origin||(url.hostname==='create.roblox.com'&&url.pathname.startsWith('/docs')))return 'documentation'+(url.hash?'#fragment':'');
   return 'external:'+url.origin;
  }
  function nodes(el,depth){
   const attrs={};
   for(const name of policy.attributes){
    if(!el.hasAttribute(name))continue;
    const value=el.getAttribute(name);
    if(name==='href')attrs[name]=link(value);
    else if(['src','id','aria-controls','aria-labelledby','aria-describedby'].includes(name))attrs[name]='present';
    else if(['disabled','hidden','open'].includes(name))attrs[name]=true;
    else attrs[name]=value;
   }
   const classes=[...new Set([...el.classList].filter(c=>!drops.some(r=>r.test(c))).map(c=>replacements.reduce((v,[r,x])=>v.replace(r,x),c)))].sort();
   const children=[];
   // Framework transport wrappers are transparent, not whole-subtree exclusions.
   function append(child){
    if(['astro-island','astro-slot'].includes(child.localName)){for(const nested of child.children)append(nested);return;}
    if(!policy.ignoreTags.includes(child.localName))children.push(child);
   }
   for(const child of el.children)append(child);
   return {tag:el.localName,attrs,classes,children:depth?children.map(c=>nodes(c,depth-1)):[],truncated:depth===0&&children.length>0};
  }
  return {url:location.href,scopes:policy.scopes.map(scope=>({id:scope.id,depth:scope.depth,required:!!scope.required,roots:[...document.querySelectorAll(scope[side])].map(el=>nodes(el,scope.depth))}))};
 },{policy,routes,side,classNormalization});
 const directory=path.join('parity-evidence',side);
 fs.mkdirSync(directory,{recursive:true});
 fs.writeFileSync(path.join(directory,name+'.json'),JSON.stringify(data));
}
module.exports={captureStructure};
