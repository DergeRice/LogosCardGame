import {test,expect} from './fixtures.js';
for(const locale of ['en-US','zh-TW','ja-JP']){
 test('translated practice hand '+locale,async({browser})=>{
  const p=await browser.newPage({locale,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
   await p.addInitScript(()=>sessionStorage.setItem('logos-entry','guest'));
   await p.goto('/practice');
   await p.locator('.practice-supply button').first().click();
   const face=p.locator('img.illustration').first();
   await expect(face).toBeVisible({timeout:18000});
   const folder=locale==='zh-TW'?locale:locale.slice(0,2);
   await expect(face).toHaveAttribute('src',new RegExp('^/cards/'+folder+'/[a-z0-9-]+[.]webp$'));
   await expect.poll(()=>face.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBe(488);
  }finally{await p.close()}
 })
}
