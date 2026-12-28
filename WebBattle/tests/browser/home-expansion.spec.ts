import {BUILD_VERSION} from '../../src/buildVersion.js';
import {test,expect,guestContext} from './fixtures.js';
import {defaultHubSave} from '../../shared/store.js';
for(const size of [{width:390,height:844},{width:844,height:390}])test(`home activities and account tutorial ${size.width}`,async({browser},info)=>{
 test.setTimeout(60000);
 const context=await guestContext(browser,{viewport:size,hasTouch:true});
 await context.addInitScript(({width,height,version})=>{localStorage.setItem('logos-assets-ready',version);localStorage.setItem('logos-account-token','test-account');Object.defineProperty(window,'visualViewport',{value:Object.assign(new EventTarget(),{width,height:height-60,offsetTop:20,offsetLeft:0,scale:1})})},{...size,version:BUILD_VERSION});
 await context.route('https://huggingface.co/**',route=>route.abort());
 const page=await context.newPage(),errors:string[]=[],sent:any[]=[];page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(6000);
 const community={planGate:true,leaguePlayers:{silver:7},home:{subscription:{product:'grammar_yearly',platform:'ios',renews:true,expiresAt:Date.now()+86400000},mail:[{day:'2026-12-07',silver:5,title:'두두 멤버십 일일 보상'}],daily:{day:'2026-12-07',login:1,sentences:2,matches:0},quests:{day:'2026-12-07',ids:['login','sentences','profile','card-do'],claimed:[],progress:{login:1,sentences:2}},tutorialCompletedAt:undefined as number|undefined},onlinePlayers:7,friends:[{id:'demo',name:'친구 하나',online:true}],incoming:[],outgoing:[],invites:[],store:defaultHubSave()};
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{const msg=JSON.parse(String(raw));sent.push(msg);if(msg.type==='studyStart')ws.send(JSON.stringify({type:'studyRound',id:'study-1',bookId:msg.bookId,questions:[{word:'apple',reverse:true,choices:['사과','배']}]}));if(msg.type==='studySubmit')ws.send(JSON.stringify({type:'studyResult',id:msg.id,correct:[0],score:100}));if(msg.type==='hello'){ws.send(JSON.stringify({type:'session',name:'집 주인',uuid:'home-owner',token:'home-test',account:{username:'home-owner'},avatar:'pronoun',rating:1000,coins:0,points:0}));ws.send(JSON.stringify({type:'community',community}));}if(msg.type==='tutorialComplete'){community.home.tutorialCompletedAt=Date.now();ws.send(JSON.stringify({type:'community',community}));}}));
 try{
  await page.goto('/',{waitUntil:'domcontentloaded'});const tutorial=page.getByRole('dialog',{name:'튜토리얼',exact:true});await expect(tutorial).toBeVisible();for(let i=0;i<3;i++)await tutorial.getByRole('button',{name:'다음',exact:true}).click();await tutorial.getByRole('button',{name:'시작할게요'}).click();await expect(tutorial).toBeHidden();expect(sent.some(m=>m.type==='tutorialComplete')).toBe(true);

  const tab=(name:string)=>page.getByRole('tab',{name,exact:true});
  const toggle=page.getByRole('button',{name:/친구 1명 온라인/});
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await toggle.click();
  await expect(page.getByText('친구 하나',{exact:true})).toBeVisible();
  await toggle.click();
  await expect(tab('미션').locator('.mission-red')).toBeVisible();
  await tab('미션').click();
  await expect(page.getByRole('region',{name:'오늘의 미션'}).getByRole('progressbar')).toHaveCount(4);
  await page.screenshot({path:info.outputPath('mission.png'),animations:'disabled'});
  await tab('홈').click();
  const dismiss=async(dialog:import('@playwright/test').Locator)=>{
   await expect(dialog).toBeVisible();
   await dialog.evaluate(el=>Promise.all(el.getAnimations().map(animation=>animation.finished)));
   const box=(await dialog.boundingBox())!;
   await page.mouse.click(box.x-3,box.y+box.height/2);
   await expect(dialog).toBeHidden();
  };
  await page.getByRole('button',{name:'우편함'}).click();
  const mailbox=page.getByRole('dialog',{name:'우편함'});
  await expect(mailbox.getByText('5,000 골드')).toBeVisible();
  await mailbox.getByRole('button',{name:'보상 받기'}).click();
  expect(sent.some(m=>m.type==='claimMail'&&m.day==='2026-12-07')).toBe(true);
  await dismiss(mailbox);
  await page.getByRole('button',{name:'홈 설정 열기'}).click();
  const settings=page.getByRole('dialog',{name:'게임 설정'});
  await expect(settings.getByLabel('쿠폰 코드')).toHaveCount(0);
  await page.keyboard.press('Escape');await expect(settings).toBeHidden();
  await page.getByRole('button',{name:/대전 시작/}).click();
  expect(sent.some(m=>m.type==='sessionQuick'&&!m.tier)).toBe(true);
  await page.screenshot({path:info.outputPath('home.png'),animations:'disabled'});
  await expect(page.getByRole('button',{name:'내 집 꾸미기'})).toHaveCount(0);
  await expect(page.getByRole('tab',{name:'학습',exact:true})).toBeVisible();
  await page.getByRole('tab',{name:'학습',exact:true}).click();

  await page.getByRole('button',{name:'프린서플 영상 학습'}).click();
  await expect(page.locator('.lesson-grid button')).toHaveCount(26);
  await expect(page.locator('.lesson-grid img').first()).toHaveAttribute('src','https://i.ytimg.com/vi/VzyBHM3-Kq0/hqdefault.jpg');
  await page.screenshot({path:info.outputPath('grid.png'),animations:'disabled'});
  await page.locator('.lesson-grid button').first().click();
  await expect(page.getByText('I am ready.')).toBeVisible();
  await expect.poll(()=>sent.some(m=>m.type==='lessonStart')).toBe(true);
  await page.getByRole('button',{name:'‹ 목록'}).click();
  await expect.poll(()=>sent.some(m=>m.type==='lessonLeave')).toBe(true);
  await page.getByRole('button',{name:'‹ 학습'}).click();
  await page.screenshot({path:info.outputPath('study.png'),animations:'disabled'});
  await page.getByRole('button',{name:'단어 학습'}).click();
  for(const name of ['Tree','Branch','Leaf']){
   const heading=page.getByRole('heading',{name,exact:true});
   await expect(heading).toBeInViewport({ratio:0.85});
  }
  await expect(page.getByLabel('전체 반복')).toBeHidden();
  await page.getByRole('button',{name:'학습 설정'}).click();
  const studySettings=page.getByRole('dialog',{name:'학습 설정'});
  await expect(studySettings).toBeVisible();
  await studySettings.getByLabel('전체 반복').selectOption('2');
  await dismiss(studySettings);
  await page.getByRole('button',{name:'학습 설정'}).click();
  await expect(studySettings.getByLabel('전체 반복')).toHaveValue('2');
  await page.keyboard.press('Escape');
  await expect(studySettings).toBeHidden();
  const launch=page.locator('.study-launch');
  const launchBefore=(await launch.boundingBox())!;
  await expect(launch.getByRole('button',{name:'항목을 선택해 주세요'})).toBeDisabled();
  const catalog=page.locator('.study-catalog');
  const columns=await catalog.locator('section').evaluateAll(sections=>sections.map(section=>section.getBoundingClientRect().left));
  expect(columns[0]).toBeLessThan(columns[1]);
  expect(columns[1]).toBeLessThan(columns[2]);
  const expectActiveColumn=async(index:number)=>{
   const widths=await catalog.locator('section').evaluateAll(sections=>sections.map(section=>section.getBoundingClientRect().width));
   expect(widths[index]).toBeGreaterThan(Math.max(...widths.filter((_,i)=>i!==index)));
  };
  await expectActiveColumn(0);
  await page.getByRole('button',{name:/^초등 VOCA/}).click();
  await expectActiveColumn(1);
  await page.getByRole('button',{name:/^VOCA 800 \(큐리어스/}).click();
  await expectActiveColumn(2);
  await page.getByRole('button',{name:/^VOCA 800 \(5차\)$/}).click();
  await expect(launch.getByRole('button',{name:/VOCA 800.*학습 시작/})).toBeEnabled();
  expect((await launch.boundingBox())!.y).toBeCloseTo(launchBefore.y,0);
  await launch.getByRole('button',{name:'테스트 시작'}).click();
  await page.getByRole('button',{name:'사과',exact:true}).click();
  await expect(page.getByText('100점 · 테스트 완료')).toBeVisible();
  await page.emulateMedia({colorScheme:'dark'});
  expect(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme)).toMatch(/only light|light only/);
  await page.getByRole('tab',{name:'상점',exact:true}).click();
  const tabs=page.getByRole('tablist',{name:'상점 상품'});

  await expect(tabs.getByRole('tab')).toHaveText(['박스','재화','교환소','플랜 변경']);
  await expect(tabs.getByRole('tab',{name:'박스'})).toHaveAttribute('aria-selected','true');
  await expect(page.locator('.store-ad-open')).toHaveCount(0);
  await page.screenshot({path:info.outputPath('shop.png'),animations:'disabled'});
  await page.getByRole('tab',{name:'미니게임',exact:true}).click();
  await page.getByRole('button',{name:'동사 분류 열기'}).click();
  const play=page.getByRole('button',{name:'동사 분류 시작'});
  await play.click();

  expect(sent.some(m=>m.type==='miniGameStart')).toBe(true);
  expect(errors).toEqual([]);
 }finally{await context.close()}
});
