import {BUILD_VERSION} from '../../src/buildVersion.js';
import {test,expect,guestContext} from './fixtures.js';
import {defaultHubSave} from '../../shared/store.js';
for(const size of [{width:390,height:844},{width:844,height:390}])test(`home activities and account tutorial ${size.width}`,async({browser},info)=>{
 test.setTimeout(60000);
 const context=await guestContext(browser,{viewport:size,hasTouch:true});
 await context.addInitScript(({width,height,version})=>{localStorage.setItem('logos-assets-ready',version);localStorage.setItem('logos-account-token','test-account');Object.defineProperty(window,'visualViewport',{value:Object.assign(new EventTarget(),{width,height:height-60,offsetTop:20,offsetLeft:0,scale:1})})},{...size,version:BUILD_VERSION});
 const page=await context.newPage(),errors:string[]=[],sent:any[]=[];page.on('pageerror',e=>errors.push(e.message));
 const community={home:{mail:[{day:'2026-12-07',silver:5,title:'두두 멤버십 일일 보상'}],daily:{day:'2026-12-07',login:1,sentences:2,matches:0},quests:{day:'2026-12-07',ids:['login','sentences','profile','card-do'],claimed:[],progress:{login:1,sentences:2}},tutorialCompletedAt:undefined as number|undefined},onlinePlayers:7,friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()};
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{const msg=JSON.parse(String(raw));sent.push(msg);if(msg.type==='studyStart')ws.send(JSON.stringify({type:'studyRound',id:'study-1',bookId:msg.bookId,questions:[{word:'apple',choices:['사과','배']}]}));if(msg.type==='studySubmit')ws.send(JSON.stringify({type:'studyResult',id:msg.id,correct:[0],score:100}));if(msg.type==='hello'){ws.send(JSON.stringify({type:'session',name:'집 주인',uuid:'home-owner',token:'home-test',account:{username:'home-owner'},avatar:'pronoun',rating:1000,coins:0,points:0}));ws.send(JSON.stringify({type:'community',community}));}if(msg.type==='tutorialComplete'){community.home.tutorialCompletedAt=Date.now();ws.send(JSON.stringify({type:'community',community}));}}));
 try{
  await page.goto('/',{waitUntil:'domcontentloaded'});const tutorial=page.getByRole('dialog',{name:'튜토리얼',exact:true});await expect(tutorial).toBeVisible();for(let i=0;i<3;i++)await tutorial.getByRole('button',{name:'다음',exact:true}).click();await tutorial.getByRole('button',{name:'시작할게요'}).click();await expect(tutorial).toBeHidden();expect(sent.some(m=>m.type==='tutorialComplete')).toBe(true);
  await expect(page.getByLabel('현재 접속 7명')).toBeVisible();await expect(page.getByRole('button',{name:/대전 시작/})).toBeVisible();await expect(page.getByRole('button',{name:'AI 연습',exact:true})).toBeVisible();
  const quests=page.getByRole('region',{name:'일일 퀘스트'});
  const toggle=quests.getByRole('button',{name:/^일일 퀘스트/});
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(quests.getByRole('progressbar')).toHaveCount(0);
  await toggle.click();
  await expect(quests.getByRole('progressbar')).toHaveCount(4);
  const bounds=(await quests.boundingBox())!;
  const stage=(await page.getByLabel('메인 캐릭터',{exact:true}).boundingBox())!;
  expect(size.width>size.height?bounds.x+bounds.width<=stage.x:bounds.y+bounds.height<=stage.y).toBe(true);
  if(size.width>size.height){
   const rankingButton=(await page.getByRole('button',{name:'랭킹',exact:true}).boundingBox())!;
   expect(rankingButton.x).toBeGreaterThan(stage.x+stage.width);
  }
  expect((await quests.getByRole('progressbar').first().boundingBox())!.width).toBeLessThanOrEqual(40);
  const cards=await quests.locator('article').evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().top));
  for(let i=1;i<cards.length;i++)expect(cards[i]).toBeGreaterThan(cards[i-1]);
  const gold=quests.locator('.quest-reward .currency-coin');
  await expect(gold).toHaveCount(2);
  const walletCoin=await page.locator('.hub-wallet .currency-coin').getAttribute('src');
  await expect(gold.first()).toHaveAttribute('src',walletCoin!);
  await expect(page.locator('meta[name="darkreader-lock"]')).toHaveCount(1);
  await expect(quests.getByText('2/3')).toBeVisible();
  await expect(quests.locator('img[src$="/tickets/mini.webp"]')).toHaveCount(1);
  await expect(quests.getByRole('button',{name:/접속하기 보상 받기/})).toBeEnabled();
  await expect(quests.getByRole('button',{name:/미니게임 티켓 x1/})).toContainText('x1');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(quests.getByRole('progressbar')).toHaveCount(0);
  await toggle.click();
  const dismiss=async(dialog:import('@playwright/test').Locator)=>{
   await expect(dialog).toBeVisible();
   await dialog.evaluate(el=>Promise.all(el.getAnimations().map(animation=>animation.finished)));
   const box=(await dialog.boundingBox())!;
   await page.mouse.click(box.x-3,box.y+box.height/2);
   await expect(dialog).toBeHidden();
  };
  await page.getByRole('button',{name:'우편함'}).click();
  const mailbox=page.getByRole('dialog',{name:'우편함'});
  await expect(mailbox.getByText('실버 티켓 5장')).toBeVisible();
  await mailbox.getByRole('button',{name:'보상 받기'}).click();
  expect(sent.some(m=>m.type==='claimMail'&&m.day==='2026-12-07')).toBe(true);
  await dismiss(mailbox);
  await page.getByRole('button',{name:'홈 설정 열기'}).click();
  const settings=page.getByRole('dialog',{name:'게임 설정'});
  await settings.getByLabel('쿠폰 코드').fill('E2E-CODE');
  await settings.getByRole('button',{name:'등록'}).click();
  expect(sent.some(m=>m.type==='redeemCoupon'&&m.code==='E2E-CODE')).toBe(true);
  await dismiss(settings);
  await page.getByRole('button',{name:'대전 등급 설정'}).click();
  const tiers=page.getByRole('dialog',{name:'대전 등급 설정'});
  await expect(tiers.getByRole('button')).toHaveText([
   /실버 리그.*1,000/,/골드 리그.*5,000/,/플래티넘 리그.*20,000/,/다이아 리그.*100,000/,
  ]);
  await tiers.getByRole('button',{name:/플래티넘/}).click();
  await expect(page.getByRole('button',{name:/플래티넘 리그.*대전 시작/})).toBeVisible();
  await page.getByRole('button',{name:/대전 시작/}).click();
  expect(sent.some(m=>m.type==='sessionQuick'&&m.tier==='platinum')).toBe(true);
  await page.getByRole('button',{name:'랭킹',exact:true}).click();
  const ranking=page.getByRole('dialog',{name:'리그 랭킹'});
  await expect(ranking.getByText('예시',{exact:true})).toHaveCount(12);
  await expect(ranking.getByText(/한국 시간.*초기화/)).toHaveCount(0);
  const rankingBox=(await ranking.boundingBox())!;
  expect(rankingBox.x).toBeGreaterThanOrEqual(20);
  expect(rankingBox.height).toBeLessThanOrEqual(Math.min(440,size.height-100));
  expect(await ranking.locator('.hub-ranking-list').evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
  await expect(ranking.getByRole('listitem').first()).toContainText('집 주인');
  await dismiss(ranking);
  const online=await page.getByLabel('현재 접속 7명').boundingBox();
  const practice=await page.getByRole('button',{name:'AI 연습',exact:true}).boundingBox();
  expect(online!.y+online!.height).toBeLessThan(practice!.y);
  await page.screenshot({path:info.outputPath('home.png'),animations:'disabled'});
  await expect(page.getByRole('button',{name:'내 집 꾸미기'})).toHaveCount(0);
  await expect(page.getByRole('tab',{name:'학습',exact:true})).toBeVisible();
  await page.getByRole('tab',{name:'학습',exact:true}).click();
  const launch=page.locator('.study-launch');
  const launchBefore=(await launch.boundingBox())!;
  await expect(launch.getByRole('button',{name:'항목을 선택해 주세요'})).toBeDisabled();
  if(size.width<size.height){
   const columns=await page.locator('.study-catalog > section').evaluateAll(sections=>sections.map(section=>section.getBoundingClientRect().left));
   expect(new Set(columns).size).toBe(1);
  }
  await page.getByRole('button',{name:/^초등 VOCA/}).click();
  await page.getByRole('button',{name:/^VOCA 800 \(큐리어스/}).click();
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
  await expect(tabs.getByRole('tab')).toHaveText(['멤버십','박스','재화','티켓','교환소']);
  await expect(tabs.getByRole('tab',{name:'멤버십'})).toHaveAttribute('aria-selected','true');
  for(const [name,tickets,price] of [['나로',1,'5,900원'],['두두',5,'12,900원'],['코리쉬',20,'23,900원']] as const){
   const plan=page.getByRole('article',{name:name+' 멤버십'});
   await expect(plan.getByText(`매일 실버 티켓 ${tickets}장`)).toBeVisible();
   await expect(plan.getByRole('button',{name:price})).toBeVisible();
   await expect.poll(()=>plan.locator('.membership-art').evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  }
  await page.screenshot({path:info.outputPath('shop.png'),animations:'disabled'});
  await page.getByRole('button',{name:'실물 그래머 카드 상품 보기'}).click();
  const popup=page.getByRole('dialog',{name:'실물 그래머 카드'});
  await expect(popup.getByRole('img')).toBeVisible();
  await dismiss(popup);
  await tabs.getByRole('tab',{name:'티켓'}).click();
  await expect(page.getByRole('button',{name:'실물 그래머 카드 상품 보기'})).toHaveCount(0);
  expect(errors).toEqual([]);
 }finally{await context.close()}
});
