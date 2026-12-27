import {test,expect,guestContext} from './fixtures.js';
import {BUILD_VERSION} from '../../src/buildVersion.js';
import {defaultHubSave} from '../../shared/store.js';

for(const platform of ['ios','android'] as const)test('plan purchase and restore '+platform,async({browser})=>{
 const ctx=await guestContext(browser,{viewport:{width:390,height:844},hasTouch:true});
 await ctx.addInitScript(({platform,version})=>{
  localStorage.setItem('logos-assets-ready',version);
  let polls=0;
  Object.defineProperty(window,'LogosNative',{value:{platform,plansVersion:1,request:async(method:string,args:any)=>{
   if(method==='storeKitProducts')return {prices:{grammar_monthly:'₩5,900',grammar_yearly:'₩59,000'}};
   if(method==='restoreSubscriptions')return {success:true};
   if(method==='storeKitUnfinished')return {transactions:++polls<2?[]:[{productId:'diamonds_100',transactionId:'5'},{productId:'grammar_monthly',transactionId:'99'}]};
   if(method==='storeKitPurchase')return {transactionId:'100'};
   if(method==='storeKitFinish'){localStorage.setItem('test-finish',args.transactionId);return;}
   if(method==='purchase')return {productId:args.productId,purchaseToken:'play-unit-test-token'};
   return {success:true};
  }}});
 },{platform,version:BUILD_VERSION});
 const page=await ctx.newPage();
 const accountId='8c18e7e3-6b93-4fd4-bbca-42e9c9e6f14a';
 const purchases:string[]=[];
 await page.routeWebSocket('**/socket',socket=>socket.onMessage(raw=>{
  const m=JSON.parse(String(raw)),send=(data:object)=>socket.send(JSON.stringify(data));
  if(m.type==='hello'){
   send({type:'session',name:'테스트',id:'test',uuid:accountId,token:'test',account:{username:'test'},avatar:'pronoun',rating:1000,coins:0,points:0});
   send({type:'community',community:{planGate:true,planStores:[platform],home:{tutorialCompletedAt:1},leaguePlayers:{},leaguePoints:{},friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()}});
  }
  if(['appleIapStatus','appleIapPreflight','planRefresh'].includes(m.type))send({type:m.type==='planRefresh'?'planStatus':m.type,requestId:m.requestId,enabled:true,sandbox:true});
  if(['appleIapPurchase','iapPurchase'].includes(m.type)){
   purchases.push(m.productId);
   send({type:'iapResult',platform,requestId:m.requestId,productId:m.productId,amount:0,transactionId:m.transactionId});
  }
 }));
 try{
  await page.goto('/');
  await page.locator('.current-plan').click();
  const panel=page.getByRole('dialog',{name:'플랜 안내'});
  const monthly=panel.getByRole('button',{name:/1개월/});
  await expect(monthly).toBeEnabled();
  if(platform==='ios')await expect(panel).toContainText('Apple 샌드박스');
  await panel.getByRole('button',{name:/1년/}).click();
  await expect(panel).toContainText('구독 정보를 확인했어요.');
  expect(purchases).toEqual(['grammar_yearly']);
  await panel.getByRole('button',{name:'구매 복원'}).click();
  await expect(panel).toContainText('구독을 복원했어요.');
  if(platform==='ios'){
   expect(purchases).toEqual(['grammar_yearly','grammar_monthly']);
   expect(await page.evaluate(()=>localStorage.getItem('test-finish'))).toBe('99');
  }else expect(purchases).toHaveLength(1);
 }finally{await ctx.close()}
});
