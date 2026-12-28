import {BUILD_VERSION} from '../../src/buildVersion.js';
import {defaultHubSave} from '../../shared/store.js';
import {test,expect,guestContext} from './fixtures.js';
for(const viewport of [{width:390,height:844},{width:844,height:390}])test(`unified home and daily free play ${viewport.width}`,async({browser},info)=>{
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
   socket.send(JSON.stringify({type:'community',community:{membershipSales:false,home:{daily:{day:'2026-12-23',login:1,sentences:0,matches:0,freePlaysUsed:2}},leaguePlayers:{silver:7},leaguePoints:{silver:320},friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()}}));
  }
  if(m.type==='ranking')socket.send(JSON.stringify({type:'ranking',tier:'silver',players:[{id:'guest-test',name:'검사',avatar:'pronoun',points:320}]}));
 }));
 try{
  await page.goto('/');
  await expect(page.getByText('오늘 무료 0/2판')).toBeVisible();
  await expect(page.getByLabel('보유 티켓')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'리그 선택'})).toHaveCount(0);
  await page.getByRole('button',{name:/대전 시작/}).click();
  const prompt=page.getByRole('region',{name:'플랜 안내'});
  await expect(prompt).toContainText('하루 2회');
  await expect(prompt).toContainText('59,000원');
  expect(sent).not.toContain('sessionQuick');
  await expect(prompt.getByRole('row')).toHaveCount(5);
  await page.screenshot({path:info.outputPath('plan.png'),animations:'disabled'});
  await page.getByRole('tab',{name:'홈',exact:true}).click();
  await page.getByRole('button',{name:'랭킹',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'리그 랭킹'})).toContainText('320 PT');
  await expect(page.getByRole('button',{name:'다음 리그'})).toHaveCount(0);
  await page.keyboard.press('Escape');
  const tab=(name:string)=>page.getByRole('tab',{name,exact:true});
  await expect(page.getByRole('tablist',{name:'메인 메뉴'}).getByRole('tab')).toHaveText(['홈','미니게임','학습','미션','상점','프로필']);
  await tab('프로필').click();
  await expect(page.locator('.plan-cover')).toHaveCount(0);
  await page.getByRole('button',{name:'프로필 설정',exact:true}).click();
  const picker=page.getByRole('group',{name:'보유 프로필'});
  await picker.locator('button').first().click();
  await expect.poll(()=>sent.includes('storeEquip')).toBe(true);
  await page.keyboard.press('Escape');
  for(const name of ['미니게임','학습','미션']){
   await tab(name).click();
   await expect(page.locator('.plan-cover button').first()).toBeVisible();
   if(name==='학습'){
    await page.screenshot({path:info.outputPath('gate.png'),animations:'disabled'});
    await expect(page.locator('.plan-body')).toHaveAttribute('inert','');
    await page.getByText('유튜브 영상만 무료로 보기').click();
    await page.locator('.lesson-grid button').first().click();
    expect(sent).not.toContain('lessonStart');
    await expect(page.locator('iframe[title="프린서플 1"]')).toHaveAttribute('src',/youtube-nocookie.com\/embed\/VzyBHM3-Kq0/);
   }
   if(name==='상점')await expect(page.locator('.store-ad-open')).toHaveCount(0);
  }
  await page.locator('.plan-cover button').first().click();
  await expect(prompt).toContainText('5,900원');
 }finally{await ctx.close()}
});
