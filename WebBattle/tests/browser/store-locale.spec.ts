import {test,expect,guestContext} from './fixtures.js';
import {defaultHubSave,BOXES,COSMETICS,EXCHANGE_CATEGORIES} from '../../shared/store.js';
import {VERB_CATEGORIES} from '../../shared/miniGame.js';
import {FLIGHT_VERBS} from '../../server/flightWords.js';
import {flightMeaning} from '../../src/flightLabels.js';
import {translate} from '../../src/localize.js';

for(const locale of ['en-US','zh-TW','ja-JP']){
 const lang=locale==='zh-TW'?locale:locale.slice(0,2);
 test('store and mini-game translations '+locale,async({browser})=>{
  const names=[...COSMETICS,...BOXES].map(item=>item.name);
  const labels=VERB_CATEGORIES.flatMap(({label})=>[label,'run은 '+label+' 카드예요.']);
  const localized=[...names,...labels].map(name=>translate(name,lang));
  localized.push(...FLIGHT_VERBS.map(v=>flightMeaning(v.base,v.meaning,lang)));
  expect(localized.filter(text=>/[가-힣]|^style \d/.test(text))).toEqual([]);
  const ctx=await guestContext(browser,{locale,viewport:{width:375,height:667},isMobile:true,hasTouch:true});
  try{
   const page=await ctx.newPage();
   await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{
    if(JSON.parse(String(raw)).type==='hello'){
     ws.send(JSON.stringify({type:'session',id:'me',name:'Tester',token:'locale-test',avatar:'pronoun',rating:1000,coins:50000,points:0}));
     ws.send(JSON.stringify({type:'community',community:{planGate:false,friends:[],incoming:[],outgoing:[],invites:[],store:{...defaultHubSave(),owned:COSMETICS.map(item=>item.id)}}}));
    }
   }));
   const capture=async(name:string)=>{
    if(process.env.PROOF_DIR && browser.browserType().name()==='chromium')await page.screenshot({path:process.env.PROOF_DIR+'/'+lang+'-'+name+'.png',animations:'disabled'});
   };
   await page.goto('/');
   await page.locator('#tab-shop').click({timeout:12000});
   await page.locator('#shop-tab-boxes').click();
   const check=async(selector:string)=>{
    const el=page.locator(selector);
    await expect(el).toBeVisible();
    await expect(el).not.toContainText(/[가-힣]/,{useInnerText:true,timeout:2000});
   };
   await check('.store-box-rows');
   await expect(page.locator('.store-box-rows h2')).toHaveText(BOXES.filter(b=>b.id!=='gold').map(b=>translate(b.name,lang)));
   await capture('boxes');
   for(const btn of await page.locator('.store-rates').all()){
    await btn.click();await check('.community-modal');await page.locator('.community-modal button').click();
   }
   await page.locator('#shop-tab-exchange').click();
   for(let i=0;i<EXCHANGE_CATEGORIES.length;i++){
    await page.locator('.exchange-tabs button').nth(i).click();
    await check('.dust-grid');
    if(i===0)await capture('exchange');
   }
   await page.locator('#tab-profile').click();
   await check('.hub-collection-tabs');
   for(const tab of await page.locator('.hub-collection-tabs button').all()){
    await tab.click();await check('.hub-collection');
   }
   await page.locator('#tab-mini').click();
   await check('.mini-page');
   for(const game of ['verb','flight']){
    const art=page.locator('.mini-'+game+'-tile img');
    await expect(art).toHaveAttribute('src','/mini-games/'+lang+'/'+game+'-landscape.webp');
    await expect.poll(()=>art.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBe(1200);
   }
   await capture('mini');
   await page.locator('.mini-verb-tile').click();
   await check('.mini-detail');
  }finally{await ctx.close()}
 });
}
