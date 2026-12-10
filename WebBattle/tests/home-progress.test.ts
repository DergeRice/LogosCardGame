import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../server/game.js';
import {snapshot,restore} from '../server/persistence.js';
import {homeState} from '../server/homeProgress.js';
import {dailyProgress} from '../shared/homeProgress.js';
import {seasonAt,nextSeason} from '../shared/season.js';
function client(g:Game,name='검사'){
 const messages:any[]=[];const socket={readyState:1,bufferedAmount:0,send(raw:string){messages.push(JSON.parse(raw))},close(){},terminate(){}};
 return {p:g.hello(socket,undefined,name),messages};
}
test('tutorial completion is account scoped, idempotent and durable',()=>{
 const g=new Game(),{p,messages}=client(g);
 g.handle(p,{type:'tutorialComplete'});assert.equal(homeState(g,p).tutorialCompletedAt,undefined);
 g.authenticate(p,{type:'register',username:'tutorial-owner',password:'long-enough-password'});
 g.handle(p,{type:'tutorialComplete'});const first=homeState(g,p).tutorialCompletedAt;assert.ok(first);
 g.handle(p,{type:'tutorialComplete'});assert.equal(homeState(g,p).tutorialCompletedAt,first);
 const fresh=new Game();restore(fresh,snapshot(g));assert.equal(fresh.community.records.get(p.accountId!)?.home?.tutorialCompletedAt,first);
 const other=client(g,'다른 계정');assert.equal(homeState(g,other.p).tutorialCompletedAt,undefined);
 assert.ok(messages.some(m=>m.type==='community'&&m.community.home.tutorialCompletedAt));
});
test('daily counters reset at Korea midnight, cannot be submitted by client',()=>{
 const home={};let daily=dailyProgress(home,Date.parse('2026-12-07T23:59:59+09:00'));daily.sentences=3;
 assert.equal(dailyProgress(home,Date.parse('2026-12-08T00:00:00+09:00')).sentences,0);
 const g=new Game(),{p}=client(g);g.handle(p,{type:'dailyQuest',sentences:99,matches:99});assert.equal(homeState(g,p).daily?.sentences,0);
});
test('home saves validate ownership, bounds, count, and friend-only visits',()=>{
 const g=new Game(),a=client(g,'집 주인'),b=client(g,'방문자');g.authenticate(a.p,{type:'register',username:'home-owner',password:'long-enough-password'});
 const valid=[{id:'first',itemId:'character-naro',x:50,y:60}];g.handle(a.p,{type:'homeSave',placements:valid});assert.deepEqual(homeState(g,a.p).placements,valid);
 for(const placements of [[{...valid[0],x:NaN}],[{...valid[0],itemId:'not-owned'}],Array.from({length:7},(_,i)=>({...valid[0],id:String(i)}))]){g.handle(a.p,{type:'homeSave',placements});assert.deepEqual(homeState(g,a.p).placements,valid)}
 g.handle(b.p,{type:'homeVisit',ownerId:a.p.accountId});assert.equal(b.messages.some(m=>m.type==='homeVisit'),false);
 g.community.record(b.p).friends=[a.p.accountId!];g.handle(b.p,{type:'homeVisit',ownerId:a.p.accountId});assert.deepEqual(b.messages.at(-1).home.placements,valid);
 const fresh=new Game();restore(fresh,snapshot(g));assert.deepEqual(fresh.community.records.get(a.p.accountId!)?.home?.placements,valid);
});
test('PvE isolates each human from PvP and grants no match rewards even on a win',()=>{
 const g=new Game(),a=client(g,'PvE'),b=client(g,'PvP');g.quick(a.p,'normal','pve');g.quick(b.p,'normal','pvp');
 const pve=g.rooms.get(a.p.room!)!,pvp=g.rooms.get(b.p.room!)!;assert.notEqual(pve.code,pvp.code);assert.equal(pve.players.filter(p=>!p.ai).length,1);assert.ok(pve.players.some(p=>p.ai));assert.equal(pvp.players.some(p=>p.ai),false);
 const {rating,points,coins}=a.p;
 g.begin(pve);
 a.p.score=24;
 g.finish(pve,'테스트 완료');
 assert.equal(pve.winner,a.p.id);
 assert.equal(a.p.score,24);
 assert.deepEqual([a.p.rating,a.p.points,a.p.coins],[rating,points,coins]);
 assert.deepEqual([a.p.ratingDelta,a.p.reward,a.p.coinReward],[0,0,0]);
 assert.equal(g.community.record(a.p).rankGames??0,0);
 pvp.stageEndsAt=0;g.tick();assert.equal(pvp.phase,'matching');assert.equal(pvp.players.some(p=>p.ai),false);
});
test('monthly seasons use actual calendar boundaries including leap year and legacy IDs',()=>{
 assert.equal(seasonAt(Date.parse('2026-12-31T23:59:59+09:00')).id,'2026-12-01');assert.equal(seasonAt(Date.parse('2027-01-01T00:00:00+09:00')).id,'2027-01-01');
 const feb=seasonAt(Date.parse('2028-02-15T00:00:00+09:00'));assert.equal(feb.endAt-feb.startAt,29*86400000);assert.equal(nextSeason('2026-11-29').id,'2026-12-01');
 const g=new Game(),{p}=client(g);p.rating=2600;const r=g.community.record(p);r.rankGames=3;r.seasonGames=3;g.rankingSeasonId='2026-11-29';g.rollRankingSeason(Date.parse('2026-12-01T00:00:00+09:00'));assert.equal(p.rating,1040);assert.equal(r.seasonRewards?.length,1);g.rollRankingSeason(Date.parse('2026-12-02T00:00:00+09:00'));assert.equal(r.seasonRewards?.length,1);
});
