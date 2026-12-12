import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../server/game.js';
import {homeState} from '../server/homeProgress.js';
import {dailyQuests} from '../server/dailyQuests.js';
import {dailyQuest} from '../shared/dailyQuests.js';
import type {HomeProgress} from '../shared/homeProgress.js';
import curriculum from '../shared/logosvoca.json' with {type:'json'};

test('daily selection is stable per day, resets at Korean midnight and contains 2/1/1 rewards',()=>{
 const home:HomeProgress={},end=Date.parse('2026-12-09T00:00:00+09:00');
 const first=dailyQuests(home,end-1);
 assert.equal(new Set(first.ids).size,4);
 assert.deepEqual(first.ids.map(id=>dailyQuest(id)!.reward).map(reward=>'gold' in reward?'gold':reward.ticket),['gold','gold','mini','silver']);
 assert.equal(dailyQuests(home,end-100),first);
 const next=dailyQuests(home,end);
 assert.notEqual(next.day,first.day);
 assert.deepEqual(next.progress,{login:1});
});

test('study uses a server-graded round and cannot be claimed or replayed twice',()=>{
 const messages:Record<string,any>[]=[];
 const game=new Game(),p=game.hello({readyState:1,bufferedAmount:0,send(raw:string){messages.push(JSON.parse(raw));},close(){},terminate(){}},null,'학생');
 const home=homeState(game,p),state=home.quests!;
 state.ids=['study','perfect','profile','card-do'];
 const book=curriculum.books[0];
 game.handle(p,{type:'studyStart',bookId:book.id,mode:'test'});
 const round=messages.filter(m=>m.type==='studyRound').at(-1);
 assert.ok(round);
 assert.equal(round.questions.length,book.words.length);
 const run=home.studyRun!;
 const answers=run.rows.map(row=>row.choices.indexOf(book.words[row.index][row.reverse?'eng':'kor']));
 game.handle(p,{type:'studySubmit',id:run.id,answers});
 game.handle(p,{type:'studySubmit',id:run.id,answers});
 assert.equal(state.progress.study,1);
 assert.equal(state.progress.perfect,1);
 const before=p.coins;
 const claim={type:'claimDaily',id:'perfect',day:state.day};
 game.handle(p,claim);game.handle(p,claim);
 assert.equal(p.coins-before,200);
});

test('flashcard completion requires elapsed study time, credits once and does not award a perfect test',t=>{
 const now=Date.now();
 let clock=now;
 t.mock.method(Date,'now',()=>clock);
 const game=new Game(),p=game.hello({readyState:1,bufferedAmount:0,send(){},close(){},terminate(){}},null,'학생');
 const home=homeState(game,p),state=home.quests!,book=curriculum.books[0];
 state.ids=['study','perfect','profile','card-do'];
 game.handle(p,{type:'studyStart',bookId:book.id,mode:'learn'});
 const message={type:'studySubmit',id:home.studyRun!.id,answers:[]};
 game.handle(p,message);
 assert.equal(state.progress.study,undefined);
 clock+=book.words.length*2000;
 game.handle(p,message);
 game.handle(p,message);
 assert.equal(state.progress.study,1);
 assert.equal(state.progress.perfect,undefined);
});
