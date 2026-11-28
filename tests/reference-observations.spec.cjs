const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const {sources}=require('../fixtures/references.json');
const url=id=>sources.find(s=>s.id===id).url;
async function inspect(page){
 return page.evaluate(()=>{
  const properties=['display','position','top','left','right','bottom','width','height','minHeight','maxHeight','padding','margin','fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','color','backgroundColor','border','borderRadius','overflowX','overflowY','gap','transitionProperty','transitionDuration','transitionTimingFunction'];
  const box=el=>{
   if(!el)return null;
   const r=el.getBoundingClientRect(),style=getComputedStyle(el);
   return {tag:el.localName,classes:[...el.classList],role:el.getAttribute('role'),aria:el.getAttribute('aria-label'),text:el.innerText?.trim().slice(0,400),rect:{x:r.x,y:r.y,width:r.width,height:r.height},style:Object.fromEntries(properties.map(k=>[k,style[k]])),scroll:{top:el.scrollTop,height:el.scrollHeight,client:el.clientHeight}};
  };
  const ancestors=el=>{const result=[];while(el&&result.length<8){result.push(box(el));el=el.parentElement;}return result;};
  const search=document.querySelector('input[placeholder="Search reference"]');
  const main=document.querySelector('main#main');
  const title=main?.querySelector('[class*="Typography-h1"]');
  const bar=main?.querySelector('[class*="-stickyBar"]');
  const member=document.querySelector('div:has(> div[class*="-titleSection"] #Anchored)');
  const sections=member?[...member.querySelectorAll(':scope > .MuiCollapse-root > .MuiCollapse-wrapper > .MuiCollapse-wrapperInner > *')].map(box):[];
  const links=[...document.querySelectorAll('a[href^="#"]')].filter(el=>el.getBoundingClientRect().width&&el.getBoundingClientRect().height).slice(0,35).map(box);
  const treeitems=[...document.querySelectorAll('[role="treeitem"]')].filter(el=>el.getBoundingClientRect().width&&el.getBoundingClientRect().height).slice(0,10).map(box);
  const releaseLinks=[...document.querySelectorAll('a')].filter(a=>['Current updates','Current version','Pending updates','Recent updates','Recent versions'].includes(a.textContent.trim())).map(a=>({label:a.textContent.trim(),href:a.getAttribute('href')}));
  return {main:box(main),title:box(title),bar:box(bar),barChildren:bar?[...bar.children].map(box):[],searchAncestors:ancestors(search),treeitems,releaseLinks,outline:links,memberSections:sections,header:[...document.querySelectorAll('header button,header a')].filter(el=>el.getBoundingClientRect().width).slice(0,15).map(box)};
 });
}
async function goto(page,id,width,height){
 await page.setViewportSize({width,height});
 expect((await page.goto(url(id),{waitUntil:'load',timeout:60000}))?.ok()).toBeTruthy();
 await expect(page.locator('main#main')).toBeVisible();
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForTimeout(700);
}
test('reference layout and navigation observations',async({page},info)=>{
 const results={};
 for(const [id,width,height] of [['base-part',1920,982],['base-part',390,844],['engine-reference',1920,982],['events',390,844],['events',1920,982]]){
  await goto(page,id,width,height);
  const key=id+'-'+width;
  results[key]=await inspect(page);
  await page.screenshot({path:info.outputPath(key+'.png')});
  if(id==='base-part'&&width===1920){
   await page.locator('#Anchored').scrollIntoViewIfNeeded();
   await page.waitForTimeout(300);
   results['base-part-scrolled']=await inspect(page);
   await page.screenshot({path:info.outputPath('base-part-scrolled.png')});
  }
 }
 fs.writeFileSync(info.outputPath('layout.json'),JSON.stringify(results,null,2));
 console.log('Reference release links:',JSON.stringify(results['engine-reference-1920'].releaseLinks));
});
test('reference feedback and metadata states',async({page},info)=>{
 await goto(page,'base-part',1920,982);
 const results={};
 const record=async(name)=>{
  results[name]=await page.evaluate(()=>({url:location.href,dialogs:[...document.querySelectorAll('[role="dialog"],dialog[open],[role="tooltip"]')].filter(el=>el.getBoundingClientRect().width).map(el=>({text:el.innerText,classes:[...el.classList],rect:el.getBoundingClientRect().toJSON()})),popovers:[...document.querySelectorAll('.MuiPopover-root,.MuiPopper-root')].filter(el=>el.getBoundingClientRect().width).map(el=>({text:el.innerText,classes:[...el.classList],rect:el.getBoundingClientRect().toJSON()})),focused:document.activeElement?.outerHTML.slice(0,500)}));
  await page.screenshot({path:info.outputPath(name+'.png')});
 };
 const feedback=page.getByRole('button',{name:'Feedback',exact:true}).filter({visible:true}).first();
 if(await feedback.count()){await feedback.click();await page.waitForTimeout(500);await record('page-feedback');}
 await goto(page,'base-part',1920,982);
 const anchored=page.locator('div:has(> div[class*="-titleSection"] #Anchored)');
 const tag=anchored.getByText('Read Parallel',{exact:true}).first();
 if(await tag.count()){await tag.hover();await page.waitForTimeout(650);await record('metadata-hover');}
 const memberFeedback=anchored.getByRole('button',{name:/feedback/i}).first();
 if(await memberFeedback.count()){await memberFeedback.click();await page.waitForTimeout(500);await record('member-feedback');}
 await goto(page,'user-input-service',1920,982);
 const type=page.locator('main .dashedType[aria-roledescription="tooltip"]').filter({hasText:/^boolean$/}).first();
 if(await type.count()){await type.hover();await page.waitForTimeout(650);await record('type-tooltip');}
 fs.writeFileSync(info.outputPath('states.json'),JSON.stringify(results,null,2));
 console.log('Reference interaction states:',JSON.stringify(results).slice(0,12000));
});
test('reference sample inventory',async({page},info)=>{
 const results={};
 for(const id of ['tween-service','user-input-service','vector3','vector-library']){
  await goto(page,id,1920,982);
  results[id]=await page.evaluate(()=>[...document.querySelectorAll('main [class*="singleCodeSampleContainer"]')].map(el=>({title:el.querySelector('[class*="Typography-subtitle"],h5,h4')?.textContent?.trim()||'',lines:el.querySelectorAll('pre .row').length,playground:!!el.querySelector('iframe')})));
 }
 fs.writeFileSync(info.outputPath('samples.json'),JSON.stringify(results,null,2));
 console.log('Reference sample inventory:',JSON.stringify(results).slice(0,8000));
});
