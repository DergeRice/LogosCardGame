import {test,expect,guestContext} from './fixtures.js';
import {BUILD_VERSION} from '../../src/buildVersion.js';
import {defaultHubSave} from '../../shared/store.js';

test('header controls stay centered with and without a mail badge',async({browser},info)=>{
 const ctx=await guestContext(browser,{viewport:{width:390,height:844},hasTouch:true});
 await ctx.addInitScript(version=>localStorage.setItem('logos-assets-ready',version),BUILD_VERSION);
 const page=await ctx.newPage();
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{
  const type=JSON.parse(String(raw)).type;
  if(type!=='hello'&&type!=='claimMail')return;
  if(type==='hello')ws.send(JSON.stringify({type:'session',name:'테스터',uuid:'tester',token:'tester',account:{username:'tester'},avatar:'pronoun',rating:1000,coins:10,points:0}));
  ws.send(JSON.stringify({type:'community',community:{planGate:true,leaguePlayers:{},leaguePoints:{},home:{tutorialCompletedAt:1,mail:type==='hello'?[{day:'2026-12-28',silver:1,title:'이벤트 보상'}]:[]},friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()}}));
 }));
 try{
  await page.goto('/');
  const wallet=page.locator('.hub-wallet');
  await expect(wallet.locator('.hub-mail-badge')).toBeVisible();
  for(const [width,height] of [[390,844],[320,568],[844,390],[1024,768]]){
   if(width===844){
    await wallet.getByRole('button',{name:'우편함'}).click();
    await page.getByRole('button',{name:'보상 받기'}).click();
    await expect(wallet.locator('.hub-mail-badge')).toHaveCount(0);
    await page.mouse.click(5,5);
   }
   await page.setViewportSize({width,height});
   let reference: number[][] | undefined;
   for(const tab of ['home','mini','study','missions','shop','profile']){
    await page.locator('#tab-'+tab).click();
    await expect(page.locator('.game-hub')).toHaveAttribute('data-hub-tab',tab);
    await expect(wallet.locator('button')).toHaveCount(2);
    await expect(wallet.locator('.currency-icon')).toHaveCount(3);
    await expect(page.locator('.hub-identity')).toBeVisible();
    const slots = await page.locator('.hub-top').evaluate(header => {
     const elements = header.querySelectorAll('.hub-identity, .wallet-balances, .hub-wallet button');
     return Array.from(elements, element => {
      const {x,y,width,height} = element.getBoundingClientRect();
      return [x,y,width,height];
     });
    });
    reference ??= slots;
    expect(slots).toEqual(reference);
    expect(slots[0][1]+slots[0][3] <= slots[2][1] || slots[0][0]+slots[0][2] <= slots[2][0]).toBeTruthy();
    for(const button of await wallet.locator('button').all()){
     const icon=button.locator('img');
     await expect(icon).toBeVisible();
     const b=(await button.boundingBox())!,i=(await icon.boundingBox())!;
     expect(Math.abs(b.width-b.height)).toBeLessThan(0.5);
     expect(Math.abs(i.x+i.width/2-b.x-b.width/2)).toBeLessThan(0.6);
     expect(Math.abs(i.y+i.height/2-b.y-b.height/2)).toBeLessThan(0.6);
     expect(i.width).toBeGreaterThanOrEqual(21);
     expect(b.x+b.width).toBeLessThanOrEqual(width+1);
    }
    await page.locator('.hub-top').screenshot({path:'.runtime/top-'+info.project.name+'-'+tab+'-'+width+'.png'});
   }
  }
 }finally{await ctx.close()}
});
