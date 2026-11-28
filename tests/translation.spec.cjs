const {test,expect}=require('@playwright/test');
test('automatic translation preserves the rendered technical structure',async({page})=>{
 test.skip(process.env.PARITY_SIDE!=='candidate','Test candidate only');
 await page.addInitScript(()=>{
  window.Translator={availability:async()=> 'available',create:async()=>({translate:async text=>'[translated] '+text,destroy(){}})};
 });
 await page.goto('http://127.0.0.1:4173/events/');
 const article=page.locator('.docs-article');
 const pre=article.locator('pre').first();
 const inline=article.locator('.inline-code').first();
 const before={code:await pre.textContent(),inline:await inline.textContent(),links:await article.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href')))};
 await page.locator('[data-docs-language] summary').click();
 await page.locator('button[data-translate-to="fr"]').click();
 await expect(article).toHaveAttribute('lang','fr');
 await expect(article.locator('p').first()).toContainText('[translated]');
 expect(await pre.textContent()).toBe(before.code);
 expect(await inline.textContent()).toBe(before.inline);
 expect(await article.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href')))).toEqual(before.links);
});
