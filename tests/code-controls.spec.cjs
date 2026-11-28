const {test,expect}=require('@playwright/test');
const {PNG}=require('pngjs');
const {sources,candidates}=require('../fixtures/references.json');

// Measure painted glyphs, not just their SVG or pseudo-element boxes.
function ink(buffer, foreground) {
 const {width,height,data}=PNG.sync.read(buffer);
 const points=[];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;
  if(foreground.every((v,c)=>Math.abs(data[i+c]-v)<=35))points.push([x,y]);
 }
 if(!points.length)return null;
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const left=Math.min(...xs),top=Math.min(...ys);
 return {left,top,width:Math.max(...xs)-left+1,height:Math.max(...ys)-top+1,pixels:points.length};
}

test('code controls: live reference versus renderer',async({page},info)=>{
 test.skip(process.env.PARITY_SIDE!=='controls','Independent control comparison');
 const source=sources.find(x=>x.id==='base-part');
 const candidate=candidates.find(x=>x.id===source.id);
 const results={};
 await page.setViewportSize({width:1920,height:982});
 for(const side of ['reference','candidate']){
  const reference=side==='reference';
  const url=reference?source.url:new URL(candidate.route,'http://127.0.0.1:4173').href;
  expect((await page.goto(url,{waitUntil:'load',timeout:60000}))?.ok()).toBeTruthy();
  await page.evaluate(()=>document.fonts.ready);
  const member=page.locator(reference?'div:has(> div[class*="-titleSection"] #Anchored)':'[data-api-member="anchored"]');
  const toggle=member.getByRole('button',{name:/^(Expand|Collapse) code block$/});
  const copy=member.getByRole('button',{name:'Copy code to clipboard'});
  await toggle.scrollIntoViewIfNeeded();
  const block=await member.locator('pre').boundingBox();
  const result=results[side]={};
  async function measure(control,name,hover){
   if(hover)await control.hover();
   else await page.mouse.move(block.x+25,Math.max(0,block.y-8));
   await control.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
   const buffer=await control.screenshot({path:info.outputPath(side+'-'+name+'.png')});
   const box=await control.boundingBox();
   result[name]={button:[box.width,box.height],ink:ink(buffer,hover?[247,247,248]:[188,190,200])};
  }
  await measure(toggle,'expand-idle',false);
  await measure(toggle,'expand-hover',true);
  await measure(copy,'copy-idle',false);
  await measure(copy,'copy-hover',true);
  await toggle.click();
  await expect(toggle).toHaveAccessibleName('Collapse code block');
  await measure(toggle,'collapse-idle',false);
  await measure(toggle,'collapse-hover',true);
 }
 console.log('Code control measurements:',JSON.stringify(results,null,2));
 for(const [name,expected] of Object.entries(results.reference)){
  const actual=results.candidate[name];
  expect.soft(actual.button,name+' hit area').toEqual(expected.button);
  expect.soft(expected.ink,name+' reference glyph visible').not.toBeNull();
  expect.soft(actual.ink,name+' candidate glyph visible').not.toBeNull();
  if(!actual.ink||!expected.ink)continue;
  for(const key of ['left','top','width','height'])
   expect.soft(Math.abs(actual.ink[key]-expected.ink[key]),name+' '+key).toBeLessThanOrEqual(1);
 }
});
