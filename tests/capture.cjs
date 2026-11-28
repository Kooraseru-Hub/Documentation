const fs=require('node:fs');
const path=require('node:path');
const {PNG}=require('pngjs');
const {witness}=require('@testivai/witness-playwright');
function isUniform(file){
 const image=PNG.sync.read(fs.readFileSync(file)),data=image.data;
 for(let i=4;i<data.length;i+=4)if(data[i]!==data[0]||data[i+1]!==data[1]||data[i+2]!==data[2]||data[i+3]!==data[3])return false;
 return true;
}
async function capture(page,info,name){
 const file=path.join(process.cwd(),'.testivai','temp',name,'screenshot.png');
 for(let attempt=0;attempt<3;attempt++){
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await witness(page,info,name);
   if(fs.existsSync(file)&&!isUniform(file))return;
   await page.waitForTimeout(500);
 }
 // A blank or missing render is never a baseline. Delete failed evidence so
 // TestivAI cannot accidentally accept it.
 fs.rmSync(path.dirname(file),{recursive:true,force:true});
 throw Error('Unhealthy capture: '+name+' is blank or missing after 3 attempts');
}
module.exports={capture};
