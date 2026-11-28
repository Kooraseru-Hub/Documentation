const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const {settlePage}=require('./capture.cjs');
const {sources,candidates}=require('../fixtures/references.json');
const properties=['position','textDecorationStyle','fontFamily','fontSize','fontWeight','lineHeight','color','backgroundColor','paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginBottom','borderTopWidth','borderRadius','display','gap','overflowX','overflowY'];
test('measure article, headings and API components independently',async({page},info)=>{
 const measurements={};
 for(const side of ['reference','candidate']){
  const reference=side==='reference';
  const source=sources.find(x=>x.id==='base-part');
  const candidate=candidates.find(x=>x.id===source.id);
  const url=reference?source.url:new URL(candidate.route,'http://127.0.0.1:4173').href;
  measurements[side]={};
  for(const [width,height] of [[1440,900],[1920,982],[390,844]]){
   await page.setViewportSize({width,height});
   expect((await page.goto(url,{waitUntil:'load',timeout:60000}))?.ok()).toBeTruthy();
   await settlePage(page,side);
   const heading=reference?'#Anchored':'[data-api-member="anchored"] [data-member-heading]';
   await expect(page.locator(heading)).toBeAttached();
   const result=await page.evaluate(({reference,properties,heading})=>{
    const member=reference?'div:has(> div[class*="-titleSection"] #Anchored)':'[data-api-member="anchored"]';
    const selectors={main:'main#main',title:reference?'main [class*="-titleRow"] [class*="Typography-h1"]':'#_top',heading,member,signature:member+' [class*="signatureContainer"]',table:'main table',code:member+' pre'};
    return Object.fromEntries(Object.entries(selectors).map(([key,selector])=>{
     const element=document.querySelector(selector);
     if(!element)return [key,null];
     const style=getComputedStyle(element),rect=element.getBoundingClientRect();
     return [key,{tag:element.localName,rect:Object.fromEntries(['x','y','width','height'].map(k=>[k,Math.round(rect[k]*100)/100])),style:Object.fromEntries(properties.map(k=>[k,style[k]]))}];
    }));
   },{reference,properties,heading});
   result.outline=await page.evaluate(({reference})=>{
    if(innerWidth<1760)return null;
    const link=reference?Array.from(document.querySelectorAll('a')).find(a=>a.textContent.trim()==='BasePart'&&a.getBoundingClientRect().x>document.querySelector('main#main').getBoundingClientRect().right&&a.getBoundingClientRect().y>0):document.querySelector('docs-toc a[href="#_top"]');
    if(!link)return null;
    const box=link.getBoundingClientRect();
    const text=link.querySelector('span')||link;
    return {rect:box.toJSON(),text:text.getBoundingClientRect().toJSON(),ancestors:[link,link.parentElement,link.closest('nav'),link.closest('aside')].filter(Boolean).map(e=>({tag:e.tagName,className:e.className,rect:e.getBoundingClientRect().toJSON(),position:getComputedStyle(e).position,top:getComputedStyle(e).top}))};
   },{reference});
   result.summaryRows=await page.locator(reference?'main table':'[data-api-summary] table').evaluateAll(tables=>tables.slice(0,3).map(t=>t.querySelector('tr')?.textContent));
   measurements[side][width]=result;
  }
 }
 fs.writeFileSync(info.outputPath('measurements.json'),JSON.stringify(measurements,null,2));
 for(const width of [1440,1920,390]){
  const reference=measurements.reference[width],candidate=measurements.candidate[width];
  const differences={};
  console.log('Outline geometry '+width+': '+JSON.stringify({reference:reference.outline,candidate:candidate.outline}));
  if(width===1920&&reference.outline&&candidate.outline)expect.soft(Math.abs(candidate.outline.text.y-reference.outline.text.y),'outline title y').toBeLessThanOrEqual(8);
  console.log('Summary text '+width+': '+JSON.stringify({reference:reference.summaryRows,candidate:candidate.summaryRows}));
  for(const [key,expected] of Object.entries(reference).filter(([key])=>!['summaryRows','outline'].includes(key))){
   const actual=candidate[key];
   if(!expected||!actual){differences[key]={reference:expected,candidate:actual};continue;}
   differences[key]={rect:[expected.rect,actual.rect],style:Object.fromEntries(properties.filter(p=>expected.style[p]!==actual.style[p]).map(p=>[p,[expected.style[p],actual.style[p]]]))};
  }
  console.log('Measured parity '+width+': '+JSON.stringify(differences));
  for(const p of ['fontSize','fontWeight','lineHeight','color'])expect.soft(candidate.heading?.style[p],width+' heading '+p).toEqual(reference.heading?.style[p]);
  for(const key of ['x','y','width'])expect.soft(Math.abs(candidate.main.rect[key]-reference.main.rect[key]),width+' main '+key).toBeLessThanOrEqual(2);
 }
});
