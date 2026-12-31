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
