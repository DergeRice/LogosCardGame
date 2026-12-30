import {test,expect} from './fixtures.js';
test.use({autoGuest:false});
for(const mobile of [false,true])test(`Apple button directly invokes official authentication ${mobile?'mobile':'desktop'}`,async({page})=>{
 if(mobile){await page.setViewportSize({width:844,height:390});await page.addInitScript(()=>Object.defineProperty(window,'visualViewport',{value:Object.assign(new EventTarget(),{width:844,height:330,offsetTop:20,offsetLeft:0,scale:1})}));}
 const nonce='a'.repeat(64),sent:any[]=[];
 await page.route('https://appleid.cdn-apple.com/**',r=>r.fulfill({contentType:'text/javascript',body:`window.AppleID={auth:{init(o){window.appleConfig=o},async signIn(){window.appleClicks=(window.appleClicks||0)+1;return {authorization:{id_token:'apple-token',state:window.appleConfig.state}}}}}`}));
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{const m=JSON.parse(String(raw));sent.push(m);if(m.type==='hello')ws.send(JSON.stringify({type:'session',id:'guest',token:'guest-token',account:m.authToken?{username:'Apple 사용자',provider:'apple',linkedProviders:['apple']}:null,name:'게스트',avatar:'pronoun',rating:1000,coins:0,points:0}));if(m.type==='googleBegin')ws.send(JSON.stringify({type:'googleChallenge',clientId:'test-google',nonce}));if(m.type==='appleBegin')ws.send(JSON.stringify({type:'appleChallenge',clientId:'test-apple',nonce,redirectUri:'https://logos-card-battle.netlify.app/'}));if(m.type==='appleCredential')ws.send(JSON.stringify({type:'auth',authToken:'apple-game-token',username:'Apple 사용자'}));}));
 await page.goto('/?intro',{waitUntil:'domcontentloaded'});const button=page.getByRole('button',{name:'Apple로 로그인',exact:true});await expect(button).toBeEnabled();await expect(page.getByRole('dialog')).toHaveCount(0);await button.click();await expect.poll(()=>page.evaluate(()=>localStorage.getItem('logos-account-token'))).toBe('apple-game-token');expect(sent.filter(m=>m.type==='appleCredential')).toEqual([{type:'appleCredential',credential:'apple-token',name:''}]);
});
test('iOS title reconnects before requesting a fresh native Apple credential',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'LogosNative',{value:{platform:'ios',request:async(method:string,args:{nonce:string})=>({credential:method+'-'+args.nonce})}}));
 let count=0,close=()=>{},credential='';
 await page.routeWebSocket('**/socket',ws=>{
  const id=++count;
  let challenges=0;
  close=()=>void ws.close();
  ws.onMessage(raw=>{
   const m=JSON.parse(String(raw));
   if(m.type==='hello')ws.send(JSON.stringify({type:'session',id:'guest',name:'Guest',token:'mock'}));
   if(m.type==='appleBegin')ws.send(JSON.stringify({type:'appleChallenge',nonce:id+'-'+(++challenges),clientId:'test'}));
   if(m.type==='appleCredential')credential=m.credential;
  });
 });
 await page.goto('/?intro',{waitUntil:'domcontentloaded'});
 const login=page.getByRole('button',{name:'Apple로 로그인'});
 await expect(login).toBeEnabled();
 close();
 await expect(login).toBeDisabled();
 await expect(login).toBeEnabled();
 await login.click();
 await expect.poll(()=>credential).toBe('appleSignIn-'+count+'-2');
});

test('Apple SDK 401 leaves Google popup open and Apple can be prepared again',async({page,context})=>{
 let release!:()=>void,attempts=0;
 const gate=new Promise<void>(resolve=>release=resolve);
 await page.route('https://appleid.cdn-apple.com/**',async route=>{
  if(++attempts===1){await gate;return route.fulfill({status:401})}
  await route.fulfill({contentType:'text/javascript',body:'window.AppleID={auth:{init(){}}}'});
 });
 await context.route('https://accounts.google.com/**',route=>route.fulfill({contentType:'text/html',body:'Google popup'}));
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{
  const {type}=JSON.parse(String(raw));
  if(type==='hello')ws.send(JSON.stringify({type:'session',token:'guest',name:'Guest'}));
  if(type==='googleBegin'||type==='appleBegin')ws.send(JSON.stringify({type:type==='googleBegin'?'googleChallenge':'appleChallenge',clientId:'test',nonce:'test'}));
 }));
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await expect(page.locator('.landing-cta')).toHaveCSS('opacity','1');
 const opened=page.waitForEvent('popup');
 await page.getByRole('button',{name:'Google로 로그인'}).click();
 const popup=await opened;
 await expect(popup.getByText('Google popup')).toBeVisible();
 release();
 const retry=page.getByRole('button',{name:'Apple 로그인 다시 준비'});
 await expect(retry).toBeVisible();
 expect(popup.isClosed()).toBe(false);
 await popup.close();
 await expect(retry).toBeEnabled();
 await retry.click();
 await expect(page.getByRole('button',{name:'Apple로 로그인'})).toBeEnabled();
 expect(attempts).toBe(2);
});
