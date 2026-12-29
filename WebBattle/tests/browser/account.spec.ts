import {test,expect} from './fixtures.js';
import {BUILD_VERSION} from '../../src/buildVersion.js';
for(const size of [{width:390,height:844},{width:667,height:320}])test('profile offers social connection and existing review login without signup '+size.width,async({page})=>{
 await page.setViewportSize(size);
 await page.addInitScript(v=>localStorage.setItem('logos-assets-ready',v),BUILD_VERSION);
 const sent:string[]=[];
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{
  const m=JSON.parse(String(raw));sent.push(m.type);
  const session=(signedIn:boolean)=>ws.send(JSON.stringify({type:'session',uuid:signedIn?'member':'guest',id:'test',token:'session',name:signedIn?'reviewer':'guest',account:signedIn?{username:'reviewer'}:null,avatar:'pronoun',rating:1000,points:0,coins:0}));
  if(m.type==='hello')session(!!m.authToken);
  if(m.type==='login'&&m.username==='reviewer'&&m.password==='local fixture'){
   ws.send(JSON.stringify({type:'auth',authToken:'test-session',username:'reviewer'}));session(true);
  }
 }));
 await page.goto('/');
 await page.getByRole('tab',{name:'프로필',exact:true}).click();
 await expect(page.getByText('계정 만들기')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'계정 연결',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/계정 로그인 .*심사/}).click();
 const dialog=page.getByRole('dialog',{name:'계정 로그인'});
 const box=await dialog.boundingBox();
 expect(box!.y).toBeGreaterThanOrEqual(0);
 expect(box!.y+box!.height).toBeLessThanOrEqual(size.height);
 await dialog.getByLabel('아이디').fill('reviewer');
 await dialog.getByLabel('비밀번호').fill('local fixture');
 await dialog.getByRole('button',{name:'로그인',exact:true}).click();
 await expect(page.getByTestId('guest-name')).toHaveText('reviewer');
 await page.reload();
 await expect(page.getByTestId('guest-name')).toHaveText('reviewer');
 expect(sent).not.toContain('register');
});
