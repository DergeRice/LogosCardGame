import {test,expect} from './fixtures.js';
for(const locale of ['en-US','zh-TW','ja-JP']){
 test('translated practice hand '+locale,async({browser})=>{
  const p=await browser.newPage({locale,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
   await p.addInitScript(()=>sessionStorage.setItem('logos-entry','guest'));
   await p.goto('/practice');
   await p.locator('.practice-supply button').first().click();
   const face=p.locator('svg.illustration').first();
   await expect(face).toBeVisible({timeout:18000});
   await expect(face).not.toContainText(/[가-힣]/);
   await expect(face.locator('image')).toHaveAttribute('href',/cards\/.+\.webp/);
   await expect(face.locator('text')).toHaveCount(4);
  }finally{await p.close()}
 })
}
