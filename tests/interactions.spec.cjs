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
  await expect(page.locator(reference?'main#main':'main')).toBeVisible({timeout:30000});
  await expect(page).toHaveURL(url);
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

test('deprecated API members animate their measured content height', async ({ page }) => {
 const source = sources.find(item => item.id === 'base-part');
 const candidate = candidates.find(item => item.id === source.id);
 const url = reference ? source.url : new URL(candidate.route, candidateBase).href;
 await page.setViewportSize({ width: 1920, height: 982 });
 expect((await page.goto(url, { waitUntil: 'load', timeout: 60000 }))?.ok()).toBeTruthy();
 await expect(page).toHaveURL(url);

 for (const id of ['BackParamA', 'BreakJoints']) {
  const member = page.locator(reference
   ? `div:has(> div[class*="-titleSection"] #${id})`
   : `[data-api-member="${id.toLowerCase()}"]`);
  const toggle = member.getByRole('button', { name: /^(Show|Hide) details$/i });
  const details = member.locator(':scope > .MuiCollapse-root');
  await expect(toggle).toHaveAccessibleName('Show details');
  await expect(details).toBeHidden();
  await member.evaluate(element => {
   let height = 0;
   element.addEventListener('transitionrun', event => {
    const body = event.target;
    if (event.propertyName === 'height' && body.parentElement === element) {
     height = parseFloat(body.style.height);
    }
   });
   element.addEventListener('transitionend', event => {
    const body = event.target;
    if (event.propertyName !== 'height' || body.parentElement !== element) return;
    const style = getComputedStyle(body);
    element.setAttribute('data-transition-probe', JSON.stringify({
     height,
     duration: event.elapsedTime * 1000,
     easing: style.transitionTimingFunction,
    }));
   }, { capture: true });
  });
  await toggle.press('Enter');
  await expect(toggle).toHaveAccessibleName('Hide details');
  await expect(toggle).toBeFocused();
  await expect(details).toBeVisible();
  await expect(member).toHaveAttribute('data-transition-probe', /./);
  const transition = JSON.parse(await member.getAttribute('data-transition-probe'));
  expect(transition.height).toBeGreaterThan(0);
  const units = transition.height / 36;
  expect(transition.duration).toBeCloseTo(Math.min(3000, Math.round(40 + 150 * units ** 0.25 + 2 * units)), 5);
  expect(transition.easing).toBe('cubic-bezier(0.4, 0, 0.2, 1)');
  await toggle.press('Space');
  await expect(toggle).toHaveAccessibleName('Show details');
  await expect(toggle).toBeFocused();
  await expect(details).toBeHidden();
 }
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
 await page.locator('[data-docs-language] a[hreflang="fr-FR"]').click();
 await expect(page).toHaveURL(/fr-fr\/engine-datatypes\/$/);
 await expect(page.locator('html')).toHaveAttribute('lang','fr-FR');
 await page.getByRole('navigation',{name:'Reference categories'}).getByText('Énumérations (518)',{exact:true}).click();
 await expect(page).toHaveURL(/fr-fr\/engine-enums\/$/);
});

test('mobile header search opens a separate dialog and returns focus', async ({ page }) => {
 const source = sources.find(item => item.id === 'base-part');
 const candidate = candidates.find(item => item.id === source.id);
 const url = reference ? source.url : new URL(candidate.route, candidateBase).href;
 await page.setViewportSize({ width: 390, height: 844 });
 expect((await page.goto(url, { waitUntil: 'load', timeout: 60000 }))?.ok()).toBeTruthy();
 await expect(page).toHaveURL(url);
 const main = page.locator('main#main');
 await expect(main).toBeVisible();
 expect((await main.boundingBox()).y).toBe(72);
 const trigger = page.getByRole('button', { name: 'Search', exact: true });
 await trigger.click();
 const dialog = page.getByRole('dialog');
 await expect(dialog).toBeVisible();
 await expect(dialog.getByRole('textbox').or(dialog.getByRole('searchbox'))).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(dialog).toBeHidden();
 await expect(trigger).toBeFocused();
});

test('mobile site search queries article text and follows a result', async ({ page }) => {
 test.skip(reference, 'Candidate Pagefind integration');
 await page.setViewportSize({ width: 390, height: 844 });
 await page.goto(candidateBase + '/');
 const trigger = page.getByRole('button', { name: 'Search', exact: true });
 await trigger.click();
 const dialog = page.getByRole('dialog', { name: 'Search documentation' });
 const query = dialog.getByRole('searchbox');
 await expect(query).toBeFocused();
 await query.fill('"zzparitymissingqyxzz"');
 await expect(dialog.getByRole('status')).toHaveText('No documentation found');
 await dialog.getByRole('button', { name: 'Clear search' }).click();
 await expect(query).toBeEmpty();
 await expect(query).toBeFocused();
 await query.fill('anchored');
 const link = dialog.getByRole('link', { name: 'BasePart', exact: true });
 await expect(link).toBeVisible();
 await query.press('ArrowDown');
 await expect(dialog.getByRole('link').first()).toBeFocused();
 await page.keyboard.press('ArrowUp');
 await expect(query).toBeFocused();
 await query.press('Escape');
 await expect(dialog).toBeHidden();
 await expect(trigger).toBeFocused();
 await trigger.click();
 await expect(query).toBeEmpty();
 await query.fill('anchored');
 await link.click();
 await expect(page).toHaveURL(candidateBase + '/base-part/');
});

test('regional language selection survives reopening and untranslated pages', async ({ browser }) => {
 test.skip(reference, 'Candidate language preference');
 const first = await browser.newContext();
 let saved;
 try {
  const page = await first.newPage();
  await page.goto(candidateBase + '/user-input-service/');
  await page.locator('summary[aria-label="Documentation language"]').click();
  const japanese = page.locator('a[hreflang="ja-JP"]');
  await expect(japanese).toHaveAttribute('href', '/ja-jp/user-input-service/');
  await japanese.click();
  await expect(page).toHaveURL(candidateBase + '/ja-jp/user-input-service/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja-JP');
  await expect(page.getByRole('note')).toHaveText('This page is currently available in English.');
  await expect(page.locator('.docs-article')).toHaveAttribute('lang', 'en');
  saved = await first.storageState();
 } finally {
  await first.close();
 }

 const restored = await browser.newContext({ storageState: saved });
 try {
  const returning = await restored.newPage();
  await returning.goto(candidateBase + '/user-input-service/?test=return#_top');
  await expect(returning).toHaveURL(candidateBase + '/ja-jp/user-input-service/?test=return#_top');
  await returning.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Documentation' }).click();
  await expect(returning).toHaveURL(candidateBase + '/ja-jp/');
  await expect(returning.locator('.docs-article')).not.toHaveAttribute('lang', 'en');
  await returning.locator('summary[aria-label="Documentation language"]').click();
  await returning.locator('a[hreflang="en"]').click();
  await expect(returning).toHaveURL(candidateBase + '/');
  await returning.goto(candidateBase + '/user-input-service/');
  await expect(returning).toHaveURL(candidateBase + '/user-input-service/');
  await returning.goto(candidateBase + '/ja/');
  await expect(returning).toHaveURL(candidateBase + '/ja-jp/');
 } finally {
  await restored.close();
 }
});

test('code sample keeps its scroll position after expanding and collapsing', async ({ page }) => {
 const source = sources.find(item => item.id === 'base-part');
 const candidate = candidates.find(item => item.id === source.id);
 const url = reference ? source.url : new URL(candidate.route, candidateBase).href;
 await page.setViewportSize({ width: 1920, height: 982 });
 expect((await page.goto(url, { waitUntil: 'load', timeout: 60000 }))?.ok()).toBeTruthy();
 const member = page.locator(reference
  ? 'div:has(> div[class*="-titleSection"] #Anchored)'
  : '[data-api-member="anchored"]');
 const pre = member.locator('pre');
 const toggle = member.getByRole('button', { name: /^(Expand|Collapse) code block$/ });
 await expect(toggle).toHaveAccessibleName('Expand code block');
 await toggle.scrollIntoViewIfNeeded();
 await page.evaluate(() => document.fonts.ready);
 const block = await pre.boundingBox();
 const initialHeight = block.height;
 expect(block.width).toBe(881);
 expect(initialHeight).toBe(400);
 const copy = member.getByRole('button', { name: 'Copy code to clipboard' });
 for (const [control, inset] of [[toggle, 48], [copy, 20]]) {
  const box = await control.boundingBox();
  expect([box.width, box.height]).toEqual([24, 24]);
  expect(box.y - block.y).toBe(8);
  expect(block.x + block.width - box.x - box.width).toBe(inset);
  await page.mouse.move(block.x + 25, block.y + 10);
  const background = () => control.evaluate(element => getComputedStyle(element).backgroundColor);
  const idle = await background();
  await control.hover();
  await control.evaluate(element => Promise.allSettled(element.getAnimations().map(animation => animation.finished)));
  expect(await background()).toBe(idle);
 }
 if (!reference) {
  const glyph = await toggle.locator('svg path').evaluate(path => {
   const bounds = path.getBBox();
   return { width: bounds.width, height: bounds.height };
  });
  expect(glyph.width).toBeCloseTo(6.12, 1);
  expect(glyph.height).toBe(12);
  const copyGlyph = await copy.evaluate(button => {
   const style = getComputedStyle(button, '::after');
   return { width: style.width, height: style.height, maskImage: style.maskImage };
  });
  expect(copyGlyph.width).toBe('16px');
  expect(copyGlyph.height).toBe('16px');
  expect(copyGlyph.maskImage).toContain("viewBox='0 0 16 16'");
 }
 const scrollPosition = (position) => pre.evaluate((block, position) => {
  const scroller = [block, ...block.querySelectorAll('*')].find(el => el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === 'auto');
  if (!scroller) return null;
  if (position !== null) scroller.scrollTop = position;
  return scroller.scrollTop;
 }, position);
 const icon = toggle.locator('svg');
 await expect(icon).toBeVisible();
 const collapsedIcon = await icon.innerHTML();
 expect(await scrollPosition(130)).toBe(130);
 await toggle.click();
 await expect(toggle).toHaveAccessibleName('Collapse code block');
 expect(await icon.innerHTML()).not.toBe(collapsedIcon);
 expect((await pre.boundingBox()).height).toBeGreaterThan(initialHeight);
 expect(await scrollPosition(null)).toBeNull();
 await toggle.click();
 await expect(toggle).toHaveAccessibleName('Expand code block');
 expect((await pre.boundingBox()).height).toBe(initialHeight);
 expect(await scrollPosition(null)).toBe(130);
});

test('collapsed project rail exposes the navigation tooltip', async ({ page }) => {
 const source = sources.find(item => item.id === 'base-part');
 const candidate = candidates.find(item => item.id === source.id);
 const url = reference ? source.url : new URL(candidate.route, candidateBase).href;
 await page.setViewportSize({ width: 1920, height: 982 });
 expect((await page.goto(url, { waitUntil: 'load', timeout: 60000 }))?.ok()).toBeTruthy();
 const label = reference ? 'Learn' : 'Documentation';
 const link = reference
  ? page.getByRole('link', { name: label, exact: true }).first()
  : page.getByRole('navigation', { name: 'Project sections' }).getByRole('link', { name: label, exact: true });
 const tip = page.getByRole('tooltip').filter({ hasText: label });
 await link.hover();
 await expect(tip).toBeHidden();
 await page.getByRole('button', { name: reference ? 'Hide sidebar' : 'Hide project sidebar', exact: true }).click();
 await link.hover();
 await expect(tip).toBeVisible();
 const linkBox = await link.boundingBox();
 expect((await tip.boundingBox()).x).toBeGreaterThanOrEqual(linkBox.x + linkBox.width);
 await page.mouse.move(750, 40);
 await expect(tip).toBeHidden();
 if (!reference) {
  await page.locator('.docs-project-brand').press('Tab');
  await expect(link).toBeFocused();
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
  await expect(link).toBeFocused();
 }
});

test('code samples inside initially hidden API members receive overflow controls', async ({ page }) => {
 test.skip(reference, 'Candidate deferred layout regression');
 await page.setViewportSize({ width: 1920, height: 982 });
 await page.goto(candidateBase + '/base-part/');
 const member = page.locator('[data-api-member="backparama"]');
 const details = member.getByRole('button', {name:'Show details'});
 const sample = member.locator('.expressive-code').first();
 const toggle = sample.getByRole('button', {name:'Expand code block'});
 await expect(sample).toBeHidden();
 await details.click();
 await expect(toggle).toBeVisible();
 const pre = sample.locator('pre');
 await expect.poll(async () => (await pre.boundingBox()).height).toBe(400);
 await toggle.click();
 await expect(sample.getByRole('button', {name:'Collapse code block'})).toBeVisible();
 await expect.poll(async () => (await pre.boundingBox()).height).toBeGreaterThan(400);
});

test('API summary compacts on a narrow viewport and restores the full signature',async({page})=>{
 const url=reference?sources.find(s=>s.id==='base-part').url:candidateBase+'/base-part/';
 await page.setViewportSize({width:390,height:844});
 await page.goto(url,{waitUntil:'load'});
 const row=page.locator(reference?'main table tbody tr':'[data-api-summary] tbody tr').first();
 await expect(row).toContainText('Anchored');
 await expect(row).not.toContainText('boolean');
 await page.setViewportSize({width:1920,height:982});
 await expect(row).toContainText('boolean');
 if(!reference){
  await expect(page.getByRole('navigation',{name:'API inheritance'})).toContainText('PVInstance');
  await expect(page.locator('main > .titleRow [data-docs-language]')).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('main > .docs-mobile-article-actions [data-docs-language]')).toBeVisible();
 }
});

test('inherited members mount, retain their links, and unmount after collapse',async({page})=>{
 test.skip(reference,'Candidate inherited data contract');
 await page.goto(candidateBase+'/tween-service/');
 const group=page.locator('[data-inherited-group]').first();
 const button=group.getByRole('button',{name:/Show members inherited from/});
 const panel=group.locator('.MuiCollapse-root');
 await expect(panel).toHaveCount(0);
 await button.click();
 await expect(panel).toBeVisible();
 await expect(panel.locator('tbody tr')).not.toHaveCount(0);
 await expect(panel.getByRole('link').first()).toBeVisible();
 await button.press('Space');
 await expect(panel).toHaveCount(0);
});

test('inheritance row scrolls away with the article without obscuring the title', async({page})=>{
 test.skip(reference,'Intentional non-sticky inheritance navigation');
 for(const [width,height] of [[1920,982],[1440,900],[390,844]]){
  await page.setViewportSize({width,height});
  await page.goto(candidateBase+'/base-part/');
  const title=page.locator('#_top');
  const bar=page.locator('.docs-api-sticky-content');
  const frame=page.locator('.main-frame');
  const visibleTitle=()=>title.evaluate(el=>{
   const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
   return el===hit||el.contains(hit);
  });
  await expect.poll(visibleTitle).toBe(true);
  const initial=await bar.boundingBox();
  expect(initial.y).toBeGreaterThanOrEqual(64);
  await frame.evaluate(el=>el.scrollTop=1600);
  await expect.poll(async()=>Math.round((await bar.boundingBox()).y)).toBeLessThan(-1000);
  await expect.poll(()=>bar.evaluate(el=>getComputedStyle(el).transform)).toBe('none');
  await frame.evaluate(el=>el.scrollTop=0);
  await expect.poll(visibleTitle).toBe(true);
  await expect.poll(async()=>Math.round((await bar.boundingBox()).y)).toBe(Math.round(initial.y));
 }
});

test('engine class navigation exposes real inheritance and local routes',async({page})=>{
 test.skip(reference,'Candidate navigation data integration');
 await page.setViewportSize({width:1920,height:982});
 await page.goto(candidateBase+'/engine-classes/');
 const rail=page.locator('#docs-sidebar nav[aria-label="Documentation pages"]');
 const classes=rail.locator('details').filter({has:page.getByRole('link',{name:'Classes',exact:true})}).first();
 await expect(classes).not.toHaveAttribute('open','');
 await classes.locator(':scope > summary > .docs-nav-chevron').click();
 await expect(classes).toHaveAttribute('open','');
 const base=classes.getByRole('link',{name:'BasePart',exact:true});
 await expect(base).toBeAttached();
 await expect(base).toHaveAttribute('href','/base-part/');
 await base.click();
 await expect(page).toHaveURL(candidateBase+'/base-part/');
 await expect(rail.getByRole('link',{name:'BasePart',exact:true})).toHaveAttribute('aria-current','page');
 const ancestors=await rail.getByRole('link',{name:'BasePart',exact:true}).evaluate(el=>{const result=[];let node=el.closest('li');while(node){const link=node.querySelector(':scope > a');if(link)result.push(link.textContent);node=node.parentElement?.closest('li')||null;}return result;});
 expect(ancestors).toEqual(expect.arrayContaining(['BasePart','PVInstance','Instance','Object']));
});

test('guide title is not obscured by the compact outline',async({page})=>{
 test.skip(reference,'Candidate guide overlay regression');
 await page.setViewportSize({width:390,height:844});
 await page.goto(candidateBase+'/events/');
 await expect.poll(()=>page.locator('#_top').evaluate(el=>{
  const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return hit===el||el.contains(hit);
 })).toBe(true);
});
test('API breadcrumb reflects the active reference group',async({page})=>{
 test.skip(reference,'Candidate section breadcrumb');
 await page.setViewportSize({width:1920,height:982});
 await page.goto(candidateBase+'/base-part/');
 const breadcrumb=page.getByRole('navigation',{name:'API inheritance'});
 await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('BasePart');
 await page.locator('docs-toc a[href="#anchored"]').click();
 await expect(breadcrumb.locator('[aria-current="location"]')).toHaveText('Properties');
 // The inheritance breadcrumb now scrolls offscreen, so return to the
 // beginning through the article scroller rather than clicking a hidden row.
 await page.locator('.main-frame').evaluate(el=>el.scrollTop=0);
 await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText('BasePart');
});

test('guide navigation uses the experience hierarchy rather than engine classes',async({page})=>{
 test.skip(reference,'Candidate guide navigation data');
 await page.setViewportSize({width:1920,height:982});
 await page.goto(candidateBase+'/events/');
 const rail=page.locator('#docs-sidebar');
 await expect(rail.locator('.docs-reference-rail-header')).toContainText('Experiences');
 await expect(rail.getByRole('textbox',{name:'Search reference'})).toHaveCount(0);
 const active=rail.locator('a[aria-current="page"]');
 await expect(active).toHaveText('Overview');
 await expect(active).toHaveAttribute('href','/events/');
 await expect(rail.getByRole('link',{name:'Deferred',exact:true})).toBeVisible();
 await expect(rail.getByRole('link',{name:'Bindable',exact:true})).toBeVisible();
 await expect(rail.getByRole('link',{name:'Remote',exact:true})).toBeVisible();
});

test('thread safety metadata has a hover and keyboard explanation',async({page})=>{
 test.skip(reference,'Candidate metadata tooltip regression');
 await page.setViewportSize({width:1920,height:982});await page.goto(candidateBase+'/base-part/');
 const tag=page.locator('[data-api-member="anchored"] .tagWrapper').filter({hasText:'Read Parallel'});
 await tag.hover();const tip=page.getByRole('tooltip').filter({hasText:'unsynchronized threads'});
 await expect(tip).toBeVisible();await page.keyboard.press('Escape');await expect(tip).toBeHidden();await tag.focus();await expect(tip).toBeVisible();
});

test('Capture family has navigable inherited-only classes',async({page})=>{
 test.skip(reference,'Candidate inherited-only class regression');
 await page.goto(candidateBase+'/capture/');
 await expect(page.locator('[data-api-member="capturetime"]')).toBeAttached();
 await page.locator('main').getByRole('link',{name:'ScreenshotCapture',exact:true}).first().click();
 await expect(page).toHaveURL(candidateBase+'/screenshot-capture/');
 await expect(page.locator('[data-api-member]')).toHaveCount(0);
 const group=page.locator('[data-inherited-group]').filter({hasText:'inherited from Capture'});
 await group.getByRole('button').click();
 await expect(group.getByRole('link',{name:'CaptureTime',exact:true})).toBeVisible();
});

test('intro metadata badges retain their horizontal spacing',async({page})=>{
 test.skip(reference,'Candidate class metadata layout');
 for(const [width,height] of [[1920,982],[390,844]]){
  await page.setViewportSize({width,height});await page.goto(candidateBase+'/base-part/');
  const tags=page.locator('.api-intro .api-class-status .tags');
  await expect(tags).toBeVisible();
  const geometry=await tags.evaluate(el=>{
   const [a,b]=[...el.querySelectorAll('.Label-root-tagLabel')].map(node=>node.getBoundingClientRect());
   return {gap:b.left-a.right,top:b.top-a.top,display:getComputedStyle(el).display};
  });
  expect(geometry).toEqual({gap:8,top:0,display:'flex'});
 }
});
test('fresh class reference keeps the engine navigation at its beginning',async({page})=>{
 test.skip(reference,'Candidate initial rail position');
 await page.setViewportSize({width:1920,height:982});await page.goto(candidateBase+'/base-part/');
 const rail=page.locator('#docs-sidebar nav[aria-label="Documentation pages"]');
 await page.evaluate(()=>document.fonts.ready);
 await expect(rail.getByRole('link',{name:'Object',exact:true})).toBeInViewport();
 expect(await rail.evaluate(el=>el.scrollTop)).toBe(0);
});

test('guide outline is in flow and cannot obscure adjacent title actions at intermediate widths',async({page})=>{
 test.skip(reference,'Candidate responsive outline regression');
 for(const width of [390,600,1024,1200,1440,1759,1760,1920]){
  await page.setViewportSize({width,height:900});
  await page.goto(candidateBase+'/events/');
  const compact=page.locator('main .docs-article-mobile-toc');
  const sidebar=page.locator('.right-sidebar');
  if(width>=1760){await expect(compact).toBeHidden();await expect(sidebar).toBeVisible();continue;}
  await expect(sidebar).toBeHidden();
  const trigger=compact.locator('summary');
  await expect(trigger).toBeVisible();
  await expect(compact.locator('.docs-mobile-toc-label')).toBeHidden();
  const geometry=await trigger.evaluate(el=>{
   const r=el.getBoundingClientRect(),actions=el.closest('.docs-title-actions');
   const siblings=[...actions.children].filter(node=>!node.contains(el));
   const overlaps=siblings.some(node=>{const b=node.getBoundingClientRect();return r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top;});
   return {position:getComputedStyle(el.closest('nav')).position,overlaps,right:r.right,width:innerWidth};
  });
  expect(geometry.position).toBe('relative');expect(geometry.overlaps).toBe(false);expect(geometry.right).toBeLessThanOrEqual(width);
  await trigger.click();
  await expect(compact.locator('details')).toHaveAttribute('open','');
  const dropdown=compact.locator('.docs-mobile-toc-dropdown');
  await expect(dropdown).toBeVisible();
  const box=await dropdown.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);
  await page.keyboard.press('Escape');await expect(compact.locator('details')).not.toHaveAttribute('open','');
 }
});

test('nested sidebar groups have the same separation after a page as after a group',async({page})=>{
 test.skip(reference,'Candidate mixed navigation group regression');
 await page.setViewportSize({width:1920,height:982});
 await page.goto(candidateBase+'/events/');
 const result=await page.locator('.sidebar-content>nav').evaluate(nav=>{
  // Reproduce a consumer navigation tree containing both links and nested groups.
  const tree=document.createElement('ul');
  tree.className='docs-nav-tree';
  tree.innerHTML='<li class="docs-nav-group docs-nav-branch"><span class="group-label">API reference</span><ul class="docs-nav-tree"><li><a href="#overview">Overview</a></li><li class="docs-nav-group docs-nav-branch"><span class="group-label">Libraries</span><ul class="docs-nav-tree"><li><a href="#library">Library</a></li></ul></li><li class="docs-nav-group docs-nav-branch"><span class="group-label">Other</span><ul class="docs-nav-tree"><li><a href="#other">Other page</a></li></ul></li></ul></li><li class="docs-nav-group docs-nav-branch"><span class="group-label">Migration</span></li>';
  nav.replaceChildren(tree);
  const outer=tree.firstElementChild, nested=outer.querySelector('ul'),[link,libraries,other]=nested.children;
  const gap=(a,b)=>b.getBoundingClientRect().top-a.getBoundingClientRect().bottom;
  const margin=el=>parseFloat(getComputedStyle(el).marginBlockStart);
  return {afterLink:gap(link,libraries),afterGroup:gap(libraries,other),topLevel:gap(outer,tree.lastElementChild),firstMargin:margin(outer),ordinaryLinkMargin:margin(link)};
 });
 expect(result.afterLink).toBe(28);
 expect(result.afterGroup).toBe(result.afterLink);
 expect(result.topLevel).toBe(result.afterLink);
 expect(result.firstMargin).toBe(0);
 expect(result.ordinaryLinkMargin).toBe(0);
});
