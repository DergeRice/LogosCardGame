import {test,expect,guestContext} from './fixtures.js';
import type {RoomView} from '../../shared/rules.js';

for(const [mobile,practice] of [[false,false],[true,false],[true,true]]) test(`result reveal, collection and participant panel ${practice?'AI practice':mobile?'mobile landscape':'desktop'}`,async({browser})=>{
 const viewport=mobile?{width:844,height:390}:{width:1366,height:900};
 const context=await guestContext(browser,{viewport,isMobile:mobile,hasTouch:mobile});
 if(mobile)await context.addInitScript(()=>Object.defineProperty(window,'visualViewport',{value:Object.assign(new EventTarget(),{width:844,height:330,offsetTop:20,offsetLeft:0,scale:1})}));
 const page=await context.newPage(),errors:string[]=[],sent:any[]=[];page.on('pageerror',e=>errors.push(e.message));
 const me={id:'me',name:'결과검사',avatar:'pronoun' as const,rating:1024,ratingDelta:24,points:42,reward:42,coins:50120,coinReward:120,score:24,rankGames:3,ready:true,connected:true,handCount:0,rematch:false,ai:false};
 const room:RoomView={code:'123456',phase:'result',matchId:'result-fixture',players:[me,{...me,id:'other',name:'다정한 나로',ai:true,ratingDelta:-12}],you:'me',hand:[],handVersion:1,fieldVersion:0,endsAt:0,stageEndsAt:0,nextDealAt:0,dealSerial:1,dealIntervalMs:30000,deckCount:40,deckTotal:71,usedCards:[],goCount:0,multiplier:1,highScore:24,serverNow:Date.now(),actionAt:0,exchangeAt:0,reconnectMs:30000,durationMs:0,log:[],expiresAt:Date.now()+600000,winner:'me',forfeiterId:mobile?'other':undefined};
 if(practice){room.mode='pve';Object.assign(me,{ratingDelta:0,reward:0,coinReward:0});}
 let socket:any;await page.routeWebSocket('**/socket',ws=>{socket=ws;ws.onMessage(raw=>{const m=JSON.parse(String(raw));sent.push(m);if(m.type==='hello'){ws.send(JSON.stringify({type:'session',id:'me',uuid:'me',name:me.name,avatar:'pronoun',rating:1024,token:'fixture',points:42,coins:50120}));ws.send(JSON.stringify({type:'state',room}));}if(m.type==='ping')ws.send(JSON.stringify({type:'pong'}));})});
 try{
  await page.goto('/');const result=page.locator('.result-stage');await expect(page.getByRole('heading',{name:'승리!',exact:true})).toBeVisible({timeout:45000});
  await expect(page.locator('.result-match-summary')).toHaveText(practice?'경기 점수 24점 · 획득 포인트 0 · 골드 0':'경기 점수 24점 · 획득 포인트 42');
  if(practice){
   await expect(result.getByText('AI 연습 · 레이팅 변동 0')).toBeVisible();
   await expect(page.getByRole('button',{name:'터치해서 코인 받기'})).toHaveCount(0);
   const home=page.getByRole('button',{name:'시작화면으로'});
   await expect(home).toBeInViewport();
   await page.getByRole('button',{name:'다시 하기'}).click();
   await expect.poll(()=>sent.some(m=>m.type==='retryMatch'&&m.matchId===room.matchId)).toBe(true);
   socket.send(JSON.stringify({type:'error',message:'오늘 무료 대전을 모두 사용했어요.'}));
   const notice=page.getByRole('alert');
   await expect(notice).toBeVisible();
   await notice.getByRole('button').click();
   await home.click();
   await expect.poll(()=>sent.some(m=>m.type==='leave')).toBe(true);
   return;
  }
  await expect(result).toHaveClass(/result-ready/);
  await expect(page.locator('.battle')).toBeVisible();await expect(result).toHaveCSS('background-image',/linear-gradient/);
  const badge=page.locator('.result-rank>.tier-badge');await expect(badge).toBeVisible();const badgeBox=(await badge.boundingBox())!,titleBox=(await page.locator('.result-heading').boundingBox())!,tierBox=(await page.locator('.result-tier-name').boundingBox())!;
  expect(badgeBox.width).toBeGreaterThanOrEqual(mobile?96:200);expect(titleBox.y).toBeLessThan(badgeBox.y);expect(tierBox.y).toBeGreaterThan(badgeBox.y+badgeBox.height-12);
  await expect(page.locator('.result-gold-origin')).toBeHidden();await expect(page.getByRole('button',{name:'시작화면으로'})).toBeHidden();await expect(result).not.toContainText('끼익');await expect(result).not.toContainText('함께 마무리한 한 판');
  await expect(page.getByRole('button',{name:'터치해서 코인 받기'})).toBeVisible();await page.screenshot({path:`.runtime/v152-victory-${mobile?'mobile':'desktop'}-${test.info().project.name}.png`});
  await page.getByRole('button',{name:'터치해서 코인 받기'}).click();await expect(page.locator('.result-gold-origin')).toBeVisible();await expect(page.locator('.result-wallet')).toHaveAttribute('aria-hidden','false');await expect(page.locator('.result-credited')).toBeVisible();await expect(page.getByTestId('result-gold-balance')).toHaveText('50120');await expect(page.getByRole('button',{name:'시작화면으로'})).toBeVisible();
  const walletColor=await page.locator('.result-wallet').evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color}));expect(walletColor.background).toBe('rgb(255, 255, 255)');expect(walletColor.color).toBe('rgb(28, 34, 36)');
  await page.getByRole('button',{name:'함께한 플레이어 보기'}).click();const panel=page.getByRole('dialog',{name:'함께한 플레이어'});await expect(panel).toContainText('24점');const panelBox=(await panel.boundingBox())!;expect(Math.abs(panelBox.x+panelBox.width/2-viewport.width/2)).toBeLessThan(8);await page.screenshot({path:`.runtime/v152-players-${mobile?'mobile':'desktop'}-${test.info().project.name}.png`});await page.getByRole('button',{name:'함께한 플레이어 보기'}).click();await expect(panel).toBeHidden();
  await page.getByRole('button',{name:'시작화면으로'}).click();expect(sent.some(m=>m.type==='leave')).toBe(true);expect(errors).toEqual([]);
 }finally{await context.close()}
});

test('defeat sign hangs above the final battle and home action appears after coin collection',async({browser})=>{
 const context=await guestContext(browser,{viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 const page=await context.newPage(),me={id:'me',name:'결과검사',avatar:'pronoun' as const,rating:1000,ratingDelta:0,points:42,reward:0,coins:50120,coinReward:0,score:20,rankGames:3,ready:true,connected:true,handCount:0,rematch:false,ai:false};
 const room:RoomView={code:'123456',phase:'result',matchId:'loss-fixture',players:[me,{...me,id:'other',name:'다정한 나로',rating:1024,score:24,ai:true}],you:'me',hand:[],handVersion:1,fieldVersion:0,endsAt:0,stageEndsAt:0,nextDealAt:0,dealSerial:1,dealIntervalMs:30000,deckCount:40,deckTotal:71,usedCards:[],goCount:0,multiplier:1,highScore:24,serverNow:Date.now(),actionAt:0,exchangeAt:0,reconnectMs:30000,durationMs:0,log:[],expiresAt:Date.now()+600000,winner:'other',forfeiterId:'me'};
 await page.routeWebSocket('**/socket',ws=>ws.onMessage(raw=>{const message=JSON.parse(String(raw));if(message.type==='hello'){ws.send(JSON.stringify({type:'session',id:'me',uuid:'me',name:me.name,avatar:'pronoun',rating:1000,token:'loss-fixture',points:42,coins:50120}));ws.send(JSON.stringify({type:'state',room}));}if(message.type==='ping')ws.send(JSON.stringify({type:'pong'}));}));
 try{await page.goto('/');await expect(page.getByRole('heading',{name:'패배',exact:true})).toBeVisible({timeout:45000});await expect(page.locator('.result-heading p')).toHaveText('다정한 나로의 승리');await expect(page.locator('.result-rank')).toContainText('브론즈 3');await expect(page.locator('.battle')).toBeVisible();await expect(page.locator('.result-ready')).toBeVisible();await expect(page.locator('.result-stage')).not.toContainText('끼익');await expect(page.locator('.result-rank>strong')).toHaveCSS('color','rgb(245, 244, 240)');await page.screenshot({path:`.runtime/v153-defeat-${test.info().project.name}.png`});await page.getByRole('button',{name:'터치해서 코인 받기'}).click();await expect(page.locator('.result-credited')).toBeVisible();await expect(page.locator('.wallet-gold')).toHaveCSS('color','rgb(74, 170, 69)');await expect(page.getByRole('button',{name:'시작화면으로'})).toBeVisible();}finally{await context.close()}
});
