import {test,expect} from '@playwright/test';
test('language choice applies on confirm, persists, and changes again in settings',async({page})=>{
 await page.goto('/');
 await page.locator('.language-open').click();
 await page.getByRole('button',{name:'English'}).click();
 await expect(page.locator('html')).toHaveAttribute('lang','ko');
 await page.getByRole('button',{name:'Confirm'}).click();
 await expect(page.locator('.guest-login')).toContainText('Play as guest');
 await page.reload();
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await page.locator('.guest-login').click();
 await page.getByRole('button',{name:'Home settings'}).click();
 for(const [label,lang,tab] of [['繁體中文','zh-TW','首頁'],['日本語','ja','ホーム'],['한국어','ko','홈']]){
  await page.locator('.language-open').click();
  await page.getByRole('button',{name:label}).click();
  await page.locator('.language-confirm').click();
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('#tab-home')).toContainText(tab);
  await expect(page.locator('.language-control dialog')).not.toBeVisible();
 }
});

test('portrait settings keep all language choices readable',async({page})=>{
 await page.setViewportSize({width:320,height:568});
 await page.goto('/');
 await page.locator('.guest-login').click();
 await page.locator('.hub-wallet>button').last().click();
 const panel=page.locator('.clean-settings');
 await panel.locator('.language-open').click();
 const buttons=panel.locator('dialog[open] button');
 await expect(buttons).toHaveCount(5);
 expect(await buttons.evaluateAll(es=>es.every(el=>el.clientWidth>=200&&el.clientHeight>=40&&el.scrollWidth<=el.clientWidth))).toBe(true);
 expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});
