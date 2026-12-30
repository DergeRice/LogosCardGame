import {test,expect} from './fixtures.js';
test.use({autoGuest:false});

for(const mobile of [false,true])test(`login survives a stalled illustration and HTTP 401 on game art ${mobile?'mobile':'desktop'}`,async({page})=>{
 await page.setViewportSize(mobile?{width:390,height:844}:{width:1366,height:900});
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>release=resolve);
 let pending=false,denied=0;
 await page.route('**/landing/mascots*',async route=>{pending=true;await gate;await route.abort()});
 await page.route('**/cards/*.webp',route=>{denied++;return route.fulfill({status:401})});
 await page.route('https://appleid.cdn-apple.com/**',route=>route.fulfill({contentType:'text/javascript',body:'window.AppleID={auth:{init(){}}}'}));
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{
  const {type}=JSON.parse(String(raw));
  if(type==='hello')ws.send(JSON.stringify({type:'session',id:'me',uuid:'me',name:'로딩 검사',avatar:'pronoun',rating:1000,token:'loading-fixture',coins:0,points:0}));
  if(type==='googleBegin'||type==='appleBegin')ws.send(JSON.stringify({type:type==='googleBegin'?'googleChallenge':'appleChallenge',clientId:'test',nonce:'test'}));
 }));
 try{
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await expect.poll(()=>pending).toBe(true);
  await expect(page.locator('.landing-cta')).toHaveCSS('opacity','1');
  await expect(page.getByRole('button',{name:'Google로 로그인'})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Apple로 로그인'})).toBeEnabled();
  expect(denied).toBe(0);
  await page.getByRole('button',{name:/게스트로 로그인/}).click();
  await expect(page.locator('.game-hub')).toBeVisible();
  await expect.poll(()=>denied).toBeGreaterThan(0);
  expect(await page.evaluate(()=>localStorage.getItem('logos-assets-ready'))).toBeNull();
  expect(errors).toEqual([]);
 }finally{release()}
});
