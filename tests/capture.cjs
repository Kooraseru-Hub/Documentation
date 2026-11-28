const fs=require('node:fs');
const path=require('node:path');
const {PNG}=require('pngjs');
const {witness}=require('@testivai/witness-playwright');
function isUniform(file){
 const image=PNG.sync.read(fs.readFileSync(file)),data=image.data;
 for(let i=4;i<data.length;i+=4)if(data[i]!==data[0]||data[i+1]!==data[1]||data[i+2]!==data[2]||data[i+3]!==data[3])return false;
 return true;
}
function referenceAssetProblem(directory) {
 const metadataFile = path.join(directory, 'metadata.json');
 if (!fs.existsSync(metadataFile)) return 'missing capture metadata';
 const { health } = JSON.parse(fs.readFileSync(metadataFile, 'utf8'));
 if (!health?.fonts || !health?.stylesheets || !health?.images) return 'missing asset health metadata';
 const problems = [];
 if (health.fonts.status !== 'loaded' || health.fonts.failed.length) {
  problems.push('fonts ' + JSON.stringify(health.fonts));
 }
 if (health.stylesheets.failed) problems.push('stylesheets ' + health.stylesheets.urls.join(', '));
 if (health.images.broken) problems.push('images ' + health.images.urls.join(', '));
 return problems.join('; ');
}

async function capture(page,info,name){
 const directory = path.join(process.cwd(), '.testivai', 'temp', name);
 const file = path.join(directory, 'screenshot.png');
 let problem;
 for(let attempt=0;attempt<3;attempt++){
   fs.rmSync(directory, { recursive: true, force: true });
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await witness(page,info,name);
   if (!fs.existsSync(file) || isUniform(file)) problem = 'blank or missing screenshot';
   else problem = process.env.PARITY_SIDE === 'reference' ? referenceAssetProblem(directory) : '';
   if (!problem) return;
   await page.waitForTimeout(500);
 }
 fs.rmSync(directory, { recursive: true, force: true });
 throw Error('Unhealthy capture: ' + name + ' after 3 attempts (' + problem + ')');
}
module.exports={capture};
