import {BUILD_VERSION} from '../../src/buildVersion.js';
import {defaultHubSave} from '../../shared/store.js';
import {test,expect,guestContext} from './fixtures.js';

test('study plays a recorded English word from the selected manuscript',async({browser},info)=>{
 const viewport={width:390,height:844};
 const context=await guestContext(browser,{viewport,hasTouch:true});
 await context.addInitScript(({version,viewport})=>{
  localStorage.setItem('logos-assets-ready',version);
  localStorage.setItem('logos-account-token','study-test');
  Object.defineProperty(window,'visualViewport',{value:Object.assign(new EventTarget(),{width:viewport.width,height:viewport.height-60,offsetTop:20,offsetLeft:0,scale:1})});
  const recordingState={started:0,native:0};
  Object.assign(window,{studyRecordingState:recordingState});
  if(typeof AudioBufferSourceNode!=='undefined'){
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer&&this.buffer.duration>.08)recordingState.started++;return start.apply(this,args);};
  }
  if('speechSynthesis' in window){
   const speak=speechSynthesis.speak.bind(speechSynthesis);
   speechSynthesis.speak=utterance=>{recordingState.native++;speak(utterance);};
  }
 },{version:BUILD_VERSION,viewport});
 const page=await context.newPage();
 const requests:string[]=[];
 page.on('response',response=>{
  if(response.ok()&&response.url().includes('/audio/study/')&&response.url().endsWith('.mp3'))requests.push(response.url());
 });
 await page.routeWebSocket('**/socket',socket=>socket.onMessage(raw=>{
  const message=JSON.parse(String(raw));
  if(message.type==='hello'){
   socket.send(JSON.stringify({type:'session',name:'학습 검사',uuid:'study-test',token:'study-test',account:{username:'study-test'},avatar:'pronoun',rating:1000,coins:0,points:0}));
   socket.send(JSON.stringify({type:'community',community:{planGate:true,home:{tutorialCompletedAt:1,subscription:{product:'grammar_yearly',platform:'ios',renews:true,expiresAt:Date.now()+86400000}},friends:[],incoming:[],outgoing:[],invites:[],store:defaultHubSave()}}));
  }
  if(message.type==='studyStart')socket.send(JSON.stringify({type:'studyRound',id:'study-1',bookId:message.bookId,mode:'test',questions:[{word:'wet',choices:['젖은','끝내다','문지르다','지느러미','고치다']}]}));
  if(message.type==='studySubmit')socket.send(JSON.stringify({type:'studyResult',id:message.id,correct:[0],hits:1,total:1,score:100}));
 }));
 try{
  await page.goto('/');
  await page.getByRole('tab',{name:'학습',exact:true}).click();
  await page.getByRole('button',{name:'단어 학습'}).click();
  await page.getByRole('button',{name:/^140 송.*분류 1$/}).click();
  await page.getByRole('button',{name:/^140 송.*6$/}).click();
  await expect(page.getByRole('region',{name:'Leaf'}).getByRole('button')).toHaveCount(6);
  await page.getByRole('button',{name:/^초등 VOCA/}).click();
  await page.getByRole('button',{name:/^VOCA 100 \(초1\) 30$/}).click();
  await page.getByRole('button',{name:'VOCA 100 (30차)',exact:true}).click();
  await page.getByRole('button',{name:'테스트 시작'}).click();
  await expect(page.locator('.study-word')).toContainText('wet');
  await expect.poll(()=>requests.length).toBeGreaterThan(0);
  if(info.project.name==='chromium'){
   await expect.poll(()=>page.evaluate(()=>(window as any).studyRecordingState.started),{timeout:4000}).toBeGreaterThan(0);
  }
  expect(await page.evaluate(()=>(window as any).studyRecordingState.native)).toBe(0);
  await page.getByRole('button',{name:'젖은',exact:true}).click();
  await expect(page.getByText('100점 · 테스트 완료')).toBeVisible();
 }finally{await context.close();}
});
