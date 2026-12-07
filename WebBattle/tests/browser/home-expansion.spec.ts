import {BUILD_VERSION} from '../../src/buildVersion.js';
import {test,expect,guestContext} from './fixtures.js';
import {defaultHubSave} from '../../shared/store.js';
for(const size of [{width:390,height:844},{width:844,height:390}])test(`home activities and account tutorial ${size.width}`,async({browser},info)=>{
 test.setTimeout(60000);
 const context=await guestContext(browser,{viewport:size,hasTouch:true});
 await context.addInitScript(({width,height,version})=>{localStorage.setItem('logos-assets-ready',version);localStorage.setItem('logos-account-token','test-account');Object.defineProperty(window,'visualViewport',{value:Object.assign(new EventTarget(),{width,height:height-60,offsetTop:20,offsetLeft:0,scale:1})})},{...size,version:BUILD_VERSION});
 const page=await context.newPage(),errors:string[]=[],sent:any[]=[];page.on('pageerror',e=>errors.push(e.message));
 const community={home:{daily:{day:'2026-12-07',login:1,sentences:2,matches:0},placements:[] as any[],tutorialCompletedAt:undefined as number|undefined},onlinePlayers:7,friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()};
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{const msg=JSON.parse(String(raw));sent.push(msg);if(msg.type==='hello'){ws.send(JSON.stringify({type:'session',name:'집 주인',uuid:'home-owner',token:'home-test',account:{username:'home-owner'},avatar:'pronoun',rating:1000,coins:0,points:0}));ws.send(JSON.stringify({type:'community',community}));}if(msg.type==='tutorialComplete'){community.home.tutorialCompletedAt=Date.now();ws.send(JSON.stringify({type:'community',community}));}if(msg.type==='homeSave'){community.home.placements=msg.placements;ws.send(JSON.stringify({type:'community',community}));}}));
 try{
  await page.goto('/',{waitUntil:'domcontentloaded'});const tutorial=page.getByRole('dialog',{name:'튜토리얼',exact:true});await expect(tutorial).toBeVisible();for(let i=0;i<3;i++)await tutorial.getByRole('button',{name:'다음',exact:true}).click();await tutorial.getByRole('button',{name:'시작할게요'}).click();await expect(tutorial).toBeHidden();expect(sent.some(m=>m.type==='tutorialComplete')).toBe(true);
  await expect(page.getByText('현재 접속 7명')).toBeVisible();await expect(page.getByRole('button',{name:'빠른 시작',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'AI 연습',exact:true})).toBeVisible();
  await page.getByRole('button',{name:/^일일 퀘스트/}).click();let panel=page.getByRole('dialog',{name:'일일 퀘스트',exact:true});await expect(panel.getByText('2/3')).toBeVisible();await panel.getByRole('button',{name:'닫기',exact:true}).click();
  await page.getByRole('button',{name:'대전 등급 설정'}).click();
  await page.getByRole('dialog',{name:'대전 등급 설정'}).getByRole('button',{name:/플래티넘/}).click();
  await page.getByRole('button',{name:'빠른 시작',exact:true}).click();
  expect(sent.some(m=>m.type==='sessionQuick'&&m.tier==='platinum')).toBe(true);
  await page.getByRole('button',{name:'랭킹',exact:true}).click();
  await page.getByRole('dialog',{name:'리그 랭킹'}).getByRole('button',{name:'닫기'}).click();
  await page.getByRole('button',{name:'내 집 꾸미기',exact:true}).click();panel=page.getByRole('dialog',{name:'하우징',exact:true});await panel.getByLabel('배치할 캐릭터',{exact:true}).selectOption('character-naro');await panel.getByLabel('가로 위치').fill('70');await panel.getByRole('button',{name:'배치 저장'}).click();expect(sent.filter(m=>m.type==='homeSave').at(-1).placements[0].x).toBe(70);
  await page.screenshot({path:info.outputPath('housing.png')});await panel.getByRole('button',{name:'닫기',exact:true}).click();
  await page.getByRole('button',{name:'학습모드',exact:true}).click();panel=page.getByRole('dialog',{name:'학습모드',exact:true});await expect(panel.getByRole('combobox',{name:'단어장'}).locator('option')).toHaveCount(100);await panel.getByRole('button',{name:'뜻 보기'}).click();await expect(panel.getByRole('button',{name:'기억했어요'})).toBeEnabled();await panel.getByRole('button',{name:'기억했어요'}).click();await expect(panel.getByText(/기억한 단어 1/)).toBeVisible();
  const bounds=await panel.boundingBox();expect(bounds!.y).toBeGreaterThanOrEqual(0);expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(size.height);
  await page.screenshot({path:info.outputPath('learning.png')});expect(errors).toEqual([]);
 }finally{await context.close()}
});
