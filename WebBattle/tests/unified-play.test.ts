import {COSMETICS} from '../shared/store.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../server/game.js';
import {homeState} from '../server/homeProgress.js';
import {snapshot,restore} from '../server/persistence.js';

function client(game:Game,name:string){
 const messages:any[]=[];
 const p=game.hello({readyState:1,bufferedAmount:0,send(raw:string){messages.push(JSON.parse(raw));},close(){},terminate(){}},null,name);
 return {p,messages};
}

test('unified online play charges only started games and blocks the third, including after restore',()=>{
 const game=new Game({unifiedPlay:true,ticketEconomy:true});
 const a=client(game,'A'),b=client(game,'B');
 for(let i=0;i<2;i++){
  game.handle(a.p,{type:'createRoom',tier:'diamond'});
  const room=game.rooms.get(a.p.room!)!;
  assert.equal(room.tier,undefined);
  game.handle(b.p,{type:'joinRoom',code:room.code});
  assert.equal(homeState(game,a.p).daily?.freePlaysUsed??0,i);
  game.handle(a.p,{type:'startRoom'});
  assert.equal(room.phase,'reveal');
  assert.equal(homeState(game,a.p).daily?.freePlaysUsed,i+1);
  assert.equal(homeState(game,b.p).daily?.freePlaysUsed,i+1);
  game.cancel(room,'test');
 }
 game.handle(a.p,{type:'sessionQuick',tier:'gold'});
 assert.equal(a.p.room,undefined);
 assert.match(a.messages.filter(m=>m.type==='error').at(-1).message,/오늘 무료 대전 2판.*프리미엄 플랜/);
 const saved=new Game({unifiedPlay:true,ticketEconomy:true});
 restore(saved,snapshot(game));
 const record=saved.community.records.get(a.p.id)!;
 assert.equal(record.home?.daily?.freePlaysUsed,2);
 game.handle(a.p,{type:'practiceBattle'});
 assert.equal(a.p.room,undefined);
 assert.equal(homeState(game,a.p).daily?.freePlaysUsed,2);
});

test('subscriber has unlimited online play, prior tickets convert once and minigames are free',()=>{
 const game=new Game({unifiedPlay:true,ticketEconomy:true});
 const a=client(game,'A'),b=client(game,'B');
 const home=homeState(game,a.p);
 home.daily!.freePlaysUsed=2;
 home.membership={id:'membership_naro',endAt:Date.now()+86400000};
 home.tickets!.silver=2;home.tickets!.mini=1;
 const before=a.p.coins;
 homeState(game,a.p);homeState(game,a.p);
 assert.equal(a.p.coins-before,2100);
 game.handle(a.p,{type:'miniGameStart'});
 assert.ok(game.community.record(a.p).miniGame?.run);
 assert.equal(home.daily?.freePlaysUsed,2);
 game.handle(a.p,{type:'createRoom'});
 game.handle(b.p,{type:'joinRoom',code:a.p.room});
 game.handle(a.p,{type:'startRoom'});
 assert.equal(game.rooms.get(a.p.room!)?.phase,'reveal');
 assert.equal(home.daily?.freePlaysUsed,2);
});

test('one ranking includes all prior league points',()=>{
 const game=new Game({unifiedPlay:true});
 const a=client(game,'A'),b=client(game,'B');
 game.community.record(a.p).leaguePoints={silver:20,gold:30,diamond:40};
 game.community.record(a.p).legacyRookiePoints=10;
 game.community.record(b.p).leaguePoints={platinum:110};
 game.handle(a.p,{type:'ranking',tier:'silver'});
 const ranking=a.messages.filter(m=>m.type==='ranking').at(-1).players;
 assert.deepEqual(ranking.map((r:any)=>r.points),[110,100]);
});

test('free profiles can equip owned items, update emotes and rename without unlocking purchases',()=>{
 const game=new Game({unifiedPlay:true,planGate:true});
 for(const user of ['guest','signed']){
  const {p,messages}=client(game,user);
  if(user==='signed')p.accountId='member';
  const store=game.community.record(p).store;
  const id=COSMETICS.find(c=>c.type==='profile'&&store.owned.includes(c.id)&&c.id!==store.profile)!.id;
  game.handle(p,{type:'storeEquip',id});
  assert.equal(store.profile,id);
  game.handle(p,{type:'storeEquip',id:'not-owned'});
  assert.equal(store.profile,id);
  assert.match(messages.at(-1).message,/보유/);
  const slots=[null,null,null,null];
  game.handle(p,{type:'storeEmotes',slots});
  assert.deepEqual(store.emotes,slots);
  p.coins=3000;
  game.handle(p,{type:'renameNickname',name:user+'2',previousName:p.name,requestId:'rename',confirm:true,storeVersion:store.revision??0});
  assert.equal(p.name,user+'2');assert.equal(p.coins,1500);
  for(const type of ['storeRedeem','storeOpen','miniGameStatus','studyStart','lessonStart','claimDaily']){
   game.handle(p,{type});
   assert.match(messages.at(-1).message,/구독 전용/);
  }
 }
});

test('legacy gifts convert once, preserving unrelated mail, the account balance and the paid period',t=>{
 const start=Date.parse('2026-12-29T23:59:59+09:00');
 let now=start;
 t.mock.method(Date,'now',()=>now);
 const game=new Game({unifiedPlay:true,ticketEconomy:true});
 const {p}=client(game,'tester');
 game.handle(p,{type:'register',username:'gift_tester',password:'test-account-only'});
 assert.ok(p.accountId);
 const home=homeState(game,p),before=p.coins;
 const endAt=start+2*86400000;
 home.membership={id:'membership_naro',startAt:start,endAt};
 const other={day:'2026-12-26',title:'이벤트 보상',silver:1};
 home.mail=[
  {day:'2026-12-29',title:'나로 멤버십 일일 보상',silver:1},
  {day:'2026-12-28',title:'두두 멤버십 일일 보상',silver:5},
  {day:'2026-12-27',title:'코리쉬 멤버십 일일 보상',silver:20},other,
 ];
 const view=game.community.view(p);
 assert.equal(view.store.gold,before+26000);
 assert.deepEqual(view.home?.mail,[other]);
 assert.equal(view.home?.membership?.endAt,endAt);
 game.handle(p,{type:'claimMail',day:'2026-12-29'});
 assert.equal(p.coins,before+26000);
 const saved=new Game({unifiedPlay:true,ticketEconomy:true});
 restore(saved,snapshot(game));
 const restored=saved.sessions.get(p.token)!;
 restored.socket=p.socket;
 homeState(saved,restored);
 assert.equal(restored.coins,before+26000);
 now+=1000;
 homeState(saved,restored);homeState(saved,restored);
 assert.equal(saved.accounts.get('gift_tester')?.coins,before+27000);
 assert.deepEqual(homeState(saved,restored).mail,[other]);
 now=endAt;
 homeState(saved,restored);
 assert.equal(restored.coins,before+27000);
});

test('a subscription never issues legacy mail or daily membership gold',()=>{
 const game=new Game({unifiedPlay:true});
 const {p}=client(game,'subscriber');
 p.accountId='tester';
 const home=homeState(game,p),before=p.coins;
 home.subscription={platform:'ios',product:'grammar_monthly',renews:true,expiresAt:Date.now()+86400000};
 assert.equal(homeState(game,p).mail,undefined);
 assert.equal(p.coins,before);
});
