import {test,expect,guestContext} from './fixtures.js';
import {BUILD_VERSION} from '../../src/buildVersion.js';
import {defaultHubSave} from '../../shared/store.js';
test('late billing readiness and server verification failure allow a safe retry',async({browser})=>{
 const context=await guestContext(browser,{viewport:{width:1100,height:800}});
 await context.addInitScript(version=>{
  localStorage.setItem('logos-assets-ready',version);localStorage.setItem('logos-account-token','test-account');
  Object.assign(window,{billingReady:false,capabilitiesChecks:0,purchaseArgs:null,LogosNative:{platform:'android',request:async(method:string,args:unknown)=>{
   if(method==='capabilities'){(window as any).capabilitiesChecks++;return {success:true,purchaseEnabled:(window as any).billingReady,adReady:false}};
   if(method==='purchase'){(window as any).purchaseArgs=args;return {success:true,productId:'diamonds_100',purchaseToken:'test-purchase-token',receipt:'',transactionId:'test-order'}};
   throw Error('Unexpected method');
  }}});
 },BUILD_VERSION);
 const page=await context.newPage(),requests:any[]=[];
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{const msg=JSON.parse(String(raw));if(msg.type==='hello'){ws.send(JSON.stringify({type:'session',name:'구매 검사',uuid:'iap-owner',token:'iap-session',account:{username:'iap-owner'},avatar:'pronoun',rating:1000,coins:0,points:0}));ws.send(JSON.stringify({type:'community',community:{planGate:true,legacyPurchases:true,home:{tutorialCompletedAt:1},friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()}}));}if(msg.type==='iapPurchase'){requests.push(msg);setTimeout(()=>ws.send(JSON.stringify({type:'error',requestId:msg.requestId,message:'구매 검증 테스트 오류'})),100);}}));
 try{
  await page.goto('/',{waitUntil:'domcontentloaded'});await page.getByRole('tab',{name:'상점',exact:true}).click();await page.getByRole('tab',{name:'재화'}).click();const buy=page.getByRole('button',{name:'₩1,200',exact:true});await buy.click();await expect(page.getByRole('alert').filter({hasText:'결제를 준비 중'})).toBeVisible();expect(requests.length).toBe(0);
  await page.evaluate(()=>{(window as any).billingReady=true;dispatchEvent(new Event('focus'))});
  await expect.poll(()=>page.evaluate(()=>(window as any).capabilitiesChecks)).toBeGreaterThanOrEqual(2);
  await buy.click();await expect(page.locator('.hub-shop').getByRole('alert').filter({hasText:'구매 검증 테스트 오류'})).toBeVisible();await expect(buy).toBeEnabled();expect(requests.length).toBe(1);
  const args=await page.evaluate(()=>(window as any).purchaseArgs);expect(args.accountHash).toMatch(/^[a-f0-9]{64}$/);expect(args.productId).toBe('diamonds_100');
 }finally{await context.close()}
});
