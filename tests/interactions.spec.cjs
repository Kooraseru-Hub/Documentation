const {test,expect}=require('@playwright/test');
const {capture}=require('./capture.cjs');
const {sources,candidates}=require('../fixtures/references.json');
const side=process.env.PARITY_SIDE;
const reference=side==='reference';
const candidateBase='http://127.0.0.1:4173';
const scenarios=[
 {id:'engine-reference',state:'search-focus',action:'focus',reference:'input[placeholder="Search reference"]',candidate:'#docs-sidebar input[placeholder="Search reference"]'},
 {id:'engine-reference',state:'category-hover',action:'hover',reference:'main :is(a,button,[role=tab])',candidate:'main nav[aria-label="Reference categories"] a',text:'Data types (49)'},
 {id:'engine-reference',state:'language-menu',action:'click',reference:'button, [role="button"], summary',candidate:'[data-docs-language] summary',text:'English'},
 {id:'engine-classes',state:'class-link-hover',action:'hover',reference:'main a',candidate:'.docs-index-group a',text:'Accessory'},
 {id:'events',state:'inline-link-hover',action:'hover',reference:'main a',candidate:'main a',text:'Character'},
 {id:'user-input-service',state:'type-tooltip',action:'hover',reference:'main .dashedType[aria-roledescription="tooltip"]',candidate:'main [data-api-summary] .dashedType',text:'boolean'},
 {id:'engine-reference',state:'sidebar-hover',action:'hover',reference:'a',candidate:'#docs-sidebar a',text:'Classes'},
 {id:'base-part',state:'anchored-signature',action:'scroll',reference:'div:has(> div[class*="-titleSection"] #Anchored) [class*="-signatureContainer"]',candidate:'[data-api-member="anchored"] .Typography-body1-Typography-root-signatureContainer'},
 {id:'base-part',state:'method-signature',action:'scroll',reference:'div:has(> div[class*="-titleSection"] #AngularAccelerationToTorque) [class*="-signatureContainer"]',candidate:'[data-api-member="angularaccelerationtotorque"] .Typography-body1-Typography-root-signatureContainer'}
];
for(const scenario of scenarios){
 test('interaction '+scenario.id+' '+scenario.state,async({page},info)=>{
  await page.setViewportSize({width:1920,height:982});
  const source=sources.find(x=>x.id===scenario.id),candidate=candidates.find(x=>x.id===scenario.id);
  const url=reference?source.url:new URL(candidate.route,candidateBase).href;
  expect((await page.goto(url,{waitUntil:'load',timeout:60000}))?.ok()).toBeTruthy();
  await expect(page.locator('main').first()).toBeVisible({timeout:30000});
  await page.evaluate(()=>document.fonts.ready);
  let target=page.locator(reference?scenario.reference:scenario.candidate);
  if(scenario.text)target=target.filter({hasText:new RegExp('^'+scenario.text.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'$')});
  target=target.filter({visible:true}).first();
  await expect(target).toBeVisible({timeout:15000});
  if(scenario.action==='hover')await target.hover();
  else if(scenario.action==='click'||scenario.action==='focus')await target.click();
  else await target.scrollIntoViewIfNeeded();
  if(scenario.state==='search-focus')await expect(target).toBeFocused();
  if(scenario.state==='language-menu'){
   if(reference)await expect(page.getByText('Deutsch',{exact:true}).filter({visible:true}).first()).toBeVisible();
   else await expect(page.locator('[data-docs-language] details')).toHaveAttribute('open','');
  }
  await page.waitForTimeout(650);
  await capture(page,info,scenario.id+'-desktop-'+scenario.state);
 });
}
test('reference search filters in place and clears explicitly', async ({ page }) => {
 const source = sources.find(item => item.id === 'base-part');
 const candidate = candidates.find(item => item.id === source.id);
 const url = reference ? source.url : new URL(candidate.route, candidateBase).href;
 await page.setViewportSize({ width: 1920, height: 982 });
 expect((await page.goto(url, { waitUntil: 'load', timeout: 60000 }))?.ok()).toBeTruthy();
 const search = page.getByRole('textbox', { name: 'Search reference', exact: true });
 await expect(search).toBeVisible({ timeout: 15000 });
 const clear = page.getByRole('button', { name: /clear search/i });
 const match = reference
  ? page.getByRole('treeitem', { name: 'BasePart', exact: true })
  : page.locator('#docs-reference-results').getByRole('link', { name: 'BasePart', exact: true });
 await search.focus();
 const transitions = await search.evaluate(input => Object.fromEntries(
  ['::before', '::after'].map(pseudo => {
   const style = getComputedStyle(input.parentElement, pseudo);
   return [pseudo, [style.transitionProperty, style.transitionDuration, style.transitionDelay, style.transitionTimingFunction]];
  })
 ));
 expect(transitions).toEqual({
  '::before': ['border-bottom-color', '0.2s', '0s', 'cubic-bezier(0.4, 0, 0.2, 1)'],
  '::after': ['transform', '0.2s', '0s', 'cubic-bezier(0, 0, 0.2, 1)'],
 });
 await search.fill('  basepart  ');
 await expect(match).toBeVisible();
 await expect(clear).toBeVisible();
 for (const key of ['ArrowDown', 'Enter', 'Escape']) {
  await search.press(key);
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('  basepart  ');
  await expect(page).toHaveURL(url);
 }
 await search.fill('zz-parity-no-results-zz');
 await expect(match).toBeHidden();
 await expect(page.getByText('No results found', { exact: true })).toBeVisible();
 await clear.click();
 await expect(search).toHaveValue('');
 await expect(search).toBeFocused();
 await expect(clear).toBeHidden();
 await expect(page.getByText('No results found', { exact: true })).toBeHidden();
 await expect(page.locator('main').first()).toBeVisible();
});

test('local navigation and published locale links',async({page})=>{
 test.skip(reference,'Candidate navigation contract');
 await page.goto(candidateBase+'/');
 await expect(page.locator('#docs-sidebar .docs-search')).toBeVisible();
 await expect(page.locator('.docs-header .docs-search')).toHaveCount(0);
 const search=page.getByRole('textbox',{name:'Search reference'});
 await search.fill('BasePart');
 await expect(page.locator('#docs-reference-results').getByRole('link',{name:'BasePart',exact:false}).first()).toBeVisible();
 await expect(page.locator('#docs-sidebar dialog')).toHaveCount(0);
 await page.getByRole('button',{name:'Clear search'}).click();
 await expect(page.locator('#docs-sidebar nav')).toBeVisible();
 await page.locator('.docs-project-toggle').click();
 await expect(page.locator('html')).toHaveAttribute('data-project-rail-collapsed','');
 await page.getByRole('navigation',{name:'Reference categories'}).getByText('Data types (49)',{exact:true}).click();
 await expect(page).toHaveURL(/engine-datatypes\/$/);
 await expect(page.locator('html')).toHaveAttribute('data-project-rail-collapsed','');
 await page.locator('[data-docs-language] summary').click();
 await page.locator('[data-docs-language] a[hreflang="fr"]').click();
 await expect(page).toHaveURL(/fr\/engine-datatypes\/$/);
 await expect(page.locator('html')).toHaveAttribute('lang','fr');
 await page.getByRole('navigation',{name:'Reference categories'}).getByText('Énumérations (518)',{exact:true}).click();
 await expect(page).toHaveURL(/fr\/engine-enums\/$/);
});
