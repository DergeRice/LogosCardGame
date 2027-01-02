import {test} from 'node:test';
import assert from 'node:assert/strict';
import {judgeCards,type Card,type Kind} from '../shared/rules.js';
import {cardSentenceExample} from '../shared/card-sentence-example.js';
import {chooseMove} from '../server/ai.js';
import {Game} from '../server/game.js';
import type {WebSocket} from 'ws';
const cards=(k:Kind[]):Card[]=>k.map((kind,i)=>({kind,id:String(i)}));
test('verb frames with objects keep card alignment and use full lengths',()=>{
 const rows:[Kind[],string][]=[
 [['gerund','indefinite','count','be','adjective'],'Reading a book is useful.'],
 [['pronoun','verb','gerund','indefinite','count'],'I enjoy reading a book.'],
 [['possessive','count','be','gerund','mass'],'My hobby is playing music.'],
 [['pronoun','verb','gerund'],'I enjoy swimming.'],
 [['pronoun','verb','preposition','gerund','article','count'],'I learn by reading the book.'],
 [['pronoun','verb','gerund','pronoun','indefinite','count'],'I enjoy giving them a book.'],
 [['pronoun','verb','to-infinitive','pronoun','indefinite','count'],'I want to give them a book.'],
 [['pronoun','verb','gerund','pronoun','adjective'],'I enjoy making them happy.'],
 [['pronoun','verb','to-infinitive','pronoun','adjective'],'I want to make them happy.'],
 [['gerund','verb','pronoun'],'Swimming helps them.']
 ];
 for(const [seq,en] of rows){
  const c=cards(seq),j=judgeCards(c),e=cardSentenceExample(c,j).example!;
  assert.equal(j.usedLength,c.length,seq.join(' '));assert.equal(e.english,en);assert.deepEqual(e.parts.map(p=>p.cardId),c.map(x=>x.id));
 }
 for(const seq of [['be','to-infinitive'],['gerund'],['gerund','indefinite','count'],['indefinite','pronoun','article','to-infinitive','gerund','preposition']] as Kind[][])assert.equal(judgeCards(cards(seq)).valid,false);
 for(const seq of [['pronoun','be','gerund'],['pronoun','verb','gerund','indefinite','mass']] as Kind[][])assert.ok(judgeCards(cards(seq)).usedLength<seq.length);
});
test('all AI tiers find and score the printed gerund pair',()=>{
 for(const f of [{kind:'gerund' as const,variant:'gerund-plus2'},{kind:'gerund' as const,variant:'gerund-x2'}]){
  const c=[...cards(['pronoun','verb','indefinite','count']),{...f,id:'g'}];
  for(const level of ['easy','normal','hard','veryHard'] as const){
   const move=chooseMove(c,level)!;assert.ok(move.includes('g'));const j=judgeCards(move.map(id=>c.find(x=>x.id===id)!));assert.equal(j.points,f.variant==='gerund-plus2'?7:10);
  }
 }
});
test('2 and 4 human seats share one physical 71-card deck',()=>{
 for(const n of [2,4]){
  const g=new Game({minimumPlayers:n});
  const players=Array.from({length:n},(_,i)=>g.hello({readyState:1,send(){},bufferedAmount:0} as unknown as WebSocket,null,'seat'+i));
  for(const p of players)g.quick(p);
  const room=g.rooms.get(players[0].room!)!;g.reveal(room);g.deal(room,5);
  assert.equal(room.players.length,n);assert.ok(players.every(p=>p.hand.length===5));
  const all=[...room.deck,...players.flatMap(p=>p.hand)];assert.equal(new Set(all.map(c=>c.id)).size,71);
  for(const k of ['gerund','to-infinitive'])assert.equal(all.some(f=>f.kind===k),false);
 }
});
test('real submit awards the full object phrase in both room sizes',()=>{
 for(const n of [2,4]){
  const game=new Game({minimumPlayers:n});
  const seats=Array.from({length:n},(_,i)=>game.hello({readyState:1,send(){},bufferedAmount:0} as unknown as WebSocket,null,'player'+i));
  for(const p of seats)game.quick(p);
  const room=game.rooms.get(seats[0].room!)!;
  game.reveal(room);
  // Arrange a deterministic first deal, keeping the server's physical IDs.
  const order=['pronoun','verb',n===2?'gerund':'to-infinitive','indefinite','count'];
  // Inject retired cards only for this grammar regression fixture.
  room.deck.push({id:crypto.randomUUID(),kind:n===2?'gerund':'to-infinitive',variant:n===2?'gerund-plus2':'to-infinitive-x2'});
  const desired=order.map(k=>room.deck.splice(room.deck.findIndex(c=>c.kind===k&&((k==='gerund'||k==='to-infinitive')?c.variant?.endsWith(n===2?'plus2':'x2'):!c.variant)),1)[0]);
  const p=seats[room.dealCursor];
  const top=desired.flatMap(c=>[c,...room.deck.splice(0,n-1)]);
  room.deck.push(...top.reverse());game.deal(room,5);game.begin(room);
  assert.deepEqual(p.hand.map(c=>c.kind),order);
  game.handle(p,{type:'submit',matchId:room.matchId,requestId:crypto.randomUUID(),handVersion:p.handVersion,cards:p.hand.map(c=>c.id)});
  assert.equal(p.judgment?.accepted,true);assert.equal(p.judgment.usedLength,5);assert.equal(p.score,n===2?7:10);
 }
});
