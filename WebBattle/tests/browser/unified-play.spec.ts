import {BUILD_VERSION} from '../../src/buildVersion.js';
import {defaultHubSave} from '../../shared/store.js';
import {test,expect,guestContext} from './fixtures.js';
for(const viewport of [{width:390,height:844},{width:844,height:390}])test(`unified home and daily free play ${viewport.width}`,async({browser})=>{
 const ctx=await guestContext(browser,{viewport,hasTouch:true});
 await ctx.addInitScript(({viewport,version})=>{
  localStorage.setItem('logos-assets-ready',version);
  Object.defineProperty(window,'visualViewport',{value:Object.assign(new EventTarget(),{width:viewport.width,height:viewport.height-40,offsetTop:20,offsetLeft:0,scale:1})});
 },{viewport,version:BUILD_VERSION});
 const page=await ctx.newPage();
 const sent:string[]=[];
 await page.routeWebSocket('**/socket',socket=>socket.onMessage(raw=>{
  const m=JSON.parse(String(raw));sent.push(m.type);
  if(m.type==='hello'){
   socket.send(JSON.stringify({type:'session',name:'검사',id:'guest-test',uuid:'guest-test',token:'guest-test',avatar:'pronoun',rating:1000,coins:0,points:0}));
   socket.send(JSON.stringify({type:'community',community:{membershipSales:false,home:{daily:{day:'2026-12-23',login:1,sentences:0,matches:0,freePlaysUsed:3}},leaguePlayers:{silver:7},leaguePoints:{silver:320},friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()}}));
  }
  if(m.type==='ranking')socket.send(JSON.stringify({type:'ranking',tier:'silver',players:[{id:'guest-test',name:'검사',avatar:'pronoun',points:320}]}));
 }));
 try{
  await page.goto('/');
  await expect(page.getByText('오늘 무료 0/3판')).toBeVisible();
  await expect(page.getByLabel('보유 티켓')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'리그 선택'})).toHaveCount(0);
  await page.getByRole('button',{name:/대전 시작/}).click();
  const prompt=page.getByRole('dialog',{name:'무료 대전 이용 한도'});
  await expect(prompt).toContainText('오늘 무료 대전 3판을 모두 사용했어요');
  await expect(prompt).toContainText('유료 구독이 필요해요');
  expect(sent).not.toContain('sessionQuick');
  await prompt.getByRole('button',{name:'닫기'}).click();
  await page.getByRole('button',{name:'랭킹',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'리그 랭킹'})).toContainText('320 PT');
  await expect(page.getByRole('button',{name:'다음 리그'})).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:/대전 시작/}).click();
  await prompt.getByRole('button',{name:'멤버십 보기'}).click();
  await expect(page.getByRole('tablist',{name:'상점 상품'})).toHaveText('멤버십박스재화교환소');
  await expect(page.getByText('무제한 대전 · 매일 1,000 골드')).toBeVisible();
 }finally{await ctx.close()}
});
