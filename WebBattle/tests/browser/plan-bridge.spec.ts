import {test,expect,guestContext} from './fixtures.js';
import {BUILD_VERSION} from '../../src/buildVersion.js';
import {defaultHubSave} from '../../shared/store.js';

for(const platform of ['ios','android'] as const)for(const currency of ['KRW','USD'] as const)test('plan purchase and restore '+platform+' '+currency,async({browser})=>{
 const prices=currency==='KRW'?['₩5,900','₩59,000']:platform==='ios'?['$3.99','$39.99']:['$4.39','$43.99'];
 const ctx=await guestContext(browser,{viewport:{width:390,height:844},hasTouch:true});
 await ctx.addInitScript(({platform,version,prices})=>{
  localStorage.setItem('logos-assets-ready',version);
  let polls=0;
  Object.defineProperty(window,'LogosNative',{value:{platform,plansVersion:2,request:async(method:string,args:any)=>{
   if(method==='planCatalog')return {products:[{id:'grammar_monthly',price:prices[0],trial:false},{id:'grammar_yearly',price:prices[1],trial:true}]};
   if(method==='purchase'||method==='storeKitPurchase')localStorage.setItem('expected-trial',String(args.expectTrial));
   if(method==='storeKitProducts')return {prices:{grammar_monthly:'₩5,900',grammar_yearly:'₩59,000'}};
   if(method==='restoreSubscriptions')return {success:true};
   if(method==='storeKitUnfinished')return {transactions:++polls<2?[]:[{productId:'diamonds_100',transactionId:'5'},{productId:'grammar_monthly',transactionId:'99'}]};
   if(method==='storeKitPurchase')return {transactionId:'100'};
   if(method==='storeKitFinish'){localStorage.setItem('test-finish',args.transactionId);return;}
   if(method==='purchase')return {productId:args.productId,purchaseToken:'play-unit-test-token'};
   return {success:true};
  }}});
 },{platform,version:BUILD_VERSION,prices});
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
  const panel=page.getByRole('region',{name:'플랜 안내'});
  const monthly=panel.getByRole('button',{name:/1개월/});
  await expect(monthly).toBeEnabled();
  await expect(monthly).toContainText(prices[0]);
  await expect(panel.getByRole('button',{name:/1년/})).toContainText(prices[1]);
  await expect(monthly).toContainText('바로 구독');
  await expect(panel.getByRole('button',{name:/1년/})).toContainText('7일 무료');
  await expect(panel).toContainText('추가 동의');
  await panel.getByRole('button',{name:'이용약관'}).click();
  await expect(panel.frameLocator('iframe').locator('body')).toContainText('그래머 카드 이용 안내');
  await panel.getByRole('button',{name:'안내 접기'}).click();
  if(platform==='ios')await expect(panel).toContainText('Apple 샌드박스');
  await panel.getByRole('button',{name:/1년/}).click();
  await expect(panel).toContainText('구독 정보를 확인했어요.');
  expect(purchases).toEqual(['grammar_yearly']);
  expect(await page.evaluate(()=>localStorage.getItem('expected-trial'))).toBe('true');
  await panel.getByRole('button',{name:'구매 복원'}).click();
  await expect(panel).toContainText('구독을 복원했어요.');
  if(platform==='ios'){
   expect(purchases).toEqual(['grammar_yearly','grammar_monthly']);
   expect(await page.evaluate(()=>localStorage.getItem('test-finish'))).toBe('99');
  }else expect(purchases).toHaveLength(1);
 }finally{await ctx.close()}
});

for(const platform of ['ios','android'] as const)test('guest uses platform login and activates one preview '+platform,async({browser},info)=>{
 const ctx=await guestContext(browser,{viewport:{width:390,height:844},hasTouch:true});
 await ctx.addInitScript(({platform,version})=>{
  localStorage.setItem('logos-assets-ready',version);
  Object.defineProperty(window,'LogosNative',{value:{platform,plansVersion:1,request:async(method:string)=>{
   if(method===(platform==='ios'?'appleSignIn':'googleSignIn'))return {credential:'mock-token'};
   return {};
  }}});
 },{platform,version:BUILD_VERSION});
 const page=await ctx.newPage();
 const log:string[]=[];
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{
  const m=JSON.parse(String(raw)),send=(data:object)=>ws.send(JSON.stringify(data));
  log.push(m.type);
  const session=(account=false)=>send({type:'session',name:'학습자',id:'guest',uuid:account?'member':'guest',token:'guest',account:account?{username:'member'}:null,avatar:'pronoun',rating:1000,coins:0,points:0});
  const view=(preview=false)=>send({type:'community',community:{planGate:true,planStores:[],home:{tutorialCompletedAt:1,trialEndsAt:preview?Date.now()+604800000:undefined},friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()}});
  if(m.type==='hello'){session();view()}
  if(m.type==='appleBegin'||m.type==='googleBegin')send({type:platform==='ios'?'appleChallenge':'googleChallenge',nonce:'sample',clientId:'test'});
  if(m.credential==='mock-token'){send({type:'auth',authToken:'mock',username:'member',rating:1000,coins:0,points:0});session(true);view()}
  if(m.type==='startPlanTrial')view(true);
 }));
 try{
  await page.goto('/');
  await page.locator('.current-plan').click();
  await expect(page.getByRole('tab',{name:'플랜 변경'})).toHaveAttribute('aria-selected','true');
  const panel=page.getByRole('region',{name:'플랜 안내'});
  await expect(panel.getByText(/게스트는 구독을 구매하거나 복원할 수 없어요/)).toBeVisible();
  await expect(panel.getByRole('button',{name:/1개월|1년|구매 복원|체험 시작/})).toHaveCount(0);
  await expect(panel.getByRole('button',{name:'게임 계정으로 로그인'})).toBeEnabled();
  await expect(page.getByText('계정 만들기')).toHaveCount(0);
  await panel.getByRole('button',{name:/심사·테스트용/}).click();
  const dialog=page.getByRole('dialog',{name:'계정 로그인'});
  await expect(dialog.getByLabel('비밀번호')).toBeVisible();
  await dialog.getByRole('button',{name:'취소'}).click();
  await expect(panel.locator('.provider-login')).toHaveCount(1);
  const login=panel.getByRole('button',{name:platform==='ios'?'Apple로 로그인':'Google로 로그인'});
  await expect(login).toBeEnabled();
  await page.screenshot({path:info.outputPath('free.png'),animations:'disabled'});
  await login.click();
  await panel.getByRole('button',{name:'7일 무료 체험 시작'}).click();
  await expect(panel.getByRole('status')).toContainText('무료 체험 중');
  expect(log).not.toContain('register');
  expect(log).not.toContain('iapPurchase');
  await page.getByRole('tab',{name:'학습',exact:true}).click();
  await expect(page.locator('.plan-cover')).toHaveCount(0);
  await page.getByRole('button',{name:'프린서플 영상 학습'}).click();
  await page.locator('.lesson-grid button').first().click();
  await expect.poll(()=>log.includes('lessonStart')).toBe(true);
  await page.getByRole('tab',{name:'홈',exact:true}).click();
  await expect.poll(()=>log.includes('lessonLeave')).toBe(true);
 }finally{await ctx.close()}
});

test('missing offer catalog blocks checkout and a pending consent is never presented as paid renewal',async({browser})=>{
 const ctx=await guestContext(browser,{viewport:{width:390,height:844},hasTouch:true});
 await ctx.addInitScript(version=>{
  localStorage.setItem('logos-assets-ready',version);
  Object.defineProperty(window,'LogosNative',{value:{platform:'android',plansVersion:2,request:async(method:string)=>{
   if(method==='planCatalog')return {products:sessionStorage.getItem('test-offer-ready')?[{id:'grammar_monthly',price:'₩5,900',trial:true}]:[]};
   if(method==='purchase')throw Error('Unexpected checkout');
   return {success:true};
  }}});
 },BUILD_VERSION);
 const page=await ctx.newPage();
 let showTrial=()=>{};
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{
  const m=JSON.parse(String(raw)),send=(value:object)=>ws.send(JSON.stringify(value));
  const account='8c18e7e3-6b93-4fd4-bbca-42e9c9e6f14a';
  if(m.type==='hello'){
   send({type:'session',name:'학습자',id:'test',uuid:account,token:'test',account:{username:'test'},avatar:'pronoun',rating:1000,coins:0,points:0});
   const view=(subscription?:object)=>send({type:'community',community:{planGate:true,planStores:['android'],home:{tutorialCompletedAt:1,subscription},friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()}});
   view();
   showTrial=()=>view({product:'grammar_monthly',platform:'android',storeTrial:true,renews:true,consentDueAt:Date.now()+600000,expiresAt:Date.now()+900000});
  }
 }));
 try{
  await page.goto('/');
  await page.locator('.current-plan').click();
  const panel=page.getByRole('region',{name:'플랜 안내'});
  const monthly=panel.getByRole('button',{name:/1개월/});
  await expect(monthly).toBeDisabled();
  await page.evaluate(()=>sessionStorage.setItem('test-offer-ready','1'));
  await panel.getByRole('button',{name:'Google Play 상품 다시 조회'}).click();
  await expect(monthly).toBeEnabled();
  await expect(monthly).toContainText('7일 무료');
  await expect(panel.getByRole('button',{name:/1년/})).toBeDisabled();
  showTrial();
  await expect(panel).toContainText('스토어 무료 체험 중');
  await expect(panel).toContainText('다음 결제에 동의');
  await expect(panel).not.toContainText('갱신 예정');
  await expect(monthly).toHaveCount(0);
 }finally{await ctx.close()}
});
