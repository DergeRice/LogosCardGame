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

test('unified online play charges only started games and blocks the fourth, including after restore',()=>{
 const game=new Game({unifiedPlay:true,ticketEconomy:true});
 const a=client(game,'A'),b=client(game,'B');
 for(let i=0;i<3;i++){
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
 assert.match(a.messages.filter(m=>m.type==='error').at(-1).message,/오늘 무료 대전 3판.*유료 구독/);
 const saved=new Game({unifiedPlay:true,ticketEconomy:true});
 restore(saved,snapshot(game));
 const record=saved.community.records.get(a.p.id)!;
 assert.equal(record.home?.daily?.freePlaysUsed,3);
 game.handle(a.p,{type:'practiceBattle'});
 assert.equal(game.rooms.get(a.p.room!)?.mode,'pve');
 assert.equal(homeState(game,a.p).daily?.freePlaysUsed,3);
});

test('subscriber has unlimited online play, prior tickets convert once and minigames are free',()=>{
 const game=new Game({unifiedPlay:true,ticketEconomy:true});
 const a=client(game,'A'),b=client(game,'B');
 const home=homeState(game,a.p);
 home.daily!.freePlaysUsed=3;
 home.membership={id:'membership_naro',endAt:Date.now()+86400000};
 home.tickets!.silver=2;home.tickets!.mini=1;
 const before=a.p.coins;
 homeState(game,a.p);homeState(game,a.p);
 assert.equal(a.p.coins-before,2100);
 game.handle(a.p,{type:'miniGameStart'});
 assert.ok(game.community.record(a.p).miniGame?.run);
 assert.equal(home.daily?.freePlaysUsed,3);
 game.handle(a.p,{type:'createRoom'});
 game.handle(b.p,{type:'joinRoom',code:a.p.room});
 game.handle(a.p,{type:'startRoom'});
 assert.equal(game.rooms.get(a.p.room!)?.phase,'reveal');
 assert.equal(home.daily?.freePlaysUsed,3);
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
