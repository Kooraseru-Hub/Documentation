const {test,expect}=require('@playwright/test');
const {capture,settlePage}=require('./capture.cjs');
const {captureStructure}=require('./structure.cjs');
const {sources,candidates}=require('../fixtures/references.json');
const side=process.env.PARITY_SIDE;
if(!['reference','candidate'].includes(side))throw Error('Set PARITY_SIDE explicitly');
for(const source of sources){
 const candidate=candidates.find(x=>x.id===source.id);
 if(!candidate)throw Error('Missing candidate for '+source.id);
 for(const [device,viewport] of [['desktop',{width:1920,height:982}],['mobile',{width:390,height:844}]]){
  test(source.id+' '+device,async({page},info)=>{
   await page.setViewportSize(viewport);
   const url=side==='reference'?source.url:new URL(candidate.route,'http://127.0.0.1:4173').href;
   const response=await page.goto(url,{waitUntil:'load',timeout:60000});
   expect(response?.ok()).toBeTruthy();
   await expect(page).toHaveURL(url);
   await expect(page.locator(side==='reference'?'main#main':'main')).toBeVisible({timeout:30000});
   await settlePage(page,side);
   // Preserve an ordinary viewport capture alongside the independent witness,
   // including actual hit-testing rather than merely checking bounding boxes.
   const title = page.locator(side==='reference'?'main [class*="Typography-h1"]':'main #_top').first();
   await expect(title).toBeVisible();
   const unobscured = () => title.evaluate(element=>{
    const r=element.getBoundingClientRect();
    const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return hit===element||element.contains(hit);
   });
   // Even a broken title is useful comparison evidence. Save it before
   // reporting the failed behavioral assertion.
   await page.screenshot({path:info.outputPath('viewport.png'),fullPage:false});
   const initialTitleVisible=await unobscured();
   await capture(page,info,source.id+'-'+device);
   await captureStructure(page,side,source.id+'-'+device);
   expect.soft(initialTitleVisible,'title initially unobscured').toBe(true);
   await expect.poll(unobscured).toBe(true);
  });
 }
}
