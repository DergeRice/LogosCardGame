import {randomInt,randomUUID} from 'node:crypto';
import curriculum from '../shared/logosvoca.json' with {type:'json'};
import type {Game} from './game.js';
import type {HomeProgress} from '../shared/homeProgress.js';
import {advanceQuest,dailyQuests} from './dailyQuests.js';

function shuffled<T>(items:T[]):T[]{
 const values=[...items];
 for(let i=values.length-1;i>0;i--){
  const j=randomInt(i+1);
  [values[i],values[j]]=[values[j],values[i]];
 }
 return values;
}

export function studyAction(game:Game,p:ReturnType<Game['newPlayer']>,home:HomeProgress,msg:Record<string,unknown>){
 if(msg.type==='studyStart'){
  const book=curriculum.books.find(b=>b.id===msg.bookId);
  if(!book?.words.length)return game.fail(p,'공개 단어가 있는 단어장을 선택해 주세요.');
  if(msg.mode==='learn'){
   const now=Date.now(),id=randomUUID();
   home.studyRun={id,bookId:book.id,mode:'learn',startedAt:now,rows:[],expiresAt:now+2*3600000};
   game.send(p.socket,{type:'studyRound',id,bookId:book.id,mode:'learn',questions:[]});
   return;
  }
  const isTimedTest=msg.mode==='test';
  const indices=shuffled(book.words.map((_,index)=>index));
  const rows=(isTimedTest?indices:indices.slice(0,5)).map(index=>{
   const reverse=isTimedTest&&Boolean(randomInt(2)),key=reverse?'eng':'kor';
   const answer=book.words[index][key];
   const distractors=[...new Set(book.words.map(word=>word[key]).filter(value=>value!==answer))];
   const choices=shuffled([answer,...shuffled(distractors).slice(0,isTimedTest?4:3)]);
   return {index,reverse,choices,answer:choices.indexOf(answer)};
  });
  home.studyRun={id:randomUUID(),bookId:book.id,rows,expiresAt:Date.now()+15*60000};
  game.send(p.socket,{type:'studyRound',id:home.studyRun.id,bookId:book.id,mode:'test',questions:rows.map(({index,choices,reverse})=>({word:book.words[index][reverse?'kor':'eng'],reverse,choices}))});
  return;
 }
 const run=home.studyRun,answers=msg.answers;
 if(!run||msg.id!==run.id||run.expiresAt<=Date.now())
  return game.fail(p,'유효한 학습 기록이 없어요. 다시 시작해 주세요.');
 const book=curriculum.books.find(b=>b.id===run.bookId);
 if(!book)return game.fail(p,'단어장을 다시 선택해 주세요.');
 const learn=run.mode==='learn';
 if(learn?Date.now()-(run.startedAt??0)<book.words.length*1800:
  !Array.isArray(answers)||answers.length!==run.rows.length||
  answers.some((answer,i)=>!Number.isInteger(answer)||answer< -1||answer>=run.rows[i].choices.length))
  return game.fail(p,'학습을 마친 뒤 제출해 주세요.');
 // Save the answer index with the issued question so catalog updates cannot change its grade.
 if(!learn&&run.rows.some(row=>row.answer===undefined))
  return game.fail(p,'단어장 자료가 업데이트됐어요. 테스트를 다시 시작해 주세요.');
 const correct=run.rows.map(row=>row.answer!);
 const hits=Array.isArray(answers)?correct.filter((answer,index)=>answer===answers[index]).length:0;
 delete home.studyRun;
 advanceQuest(home,'study');
 advanceQuest(home,'studyThree');
 if(!learn&&correct.length>0&&hits===correct.length)advanceQuest(home,'perfect');
 const state=dailyQuests(home);
 if(state.ids.includes('studyDifferent')&&state.books.length<2&&!state.books.includes(book.id)){
  state.books.push(book.id);advanceQuest(home,'studyDifferent');
 }
 game.send(p.socket,{type:'studyResult',id:run.id,correct,hits,total:correct.length,score:correct.length?Math.round(hits/correct.length*100):null});
 game.community.send(p);
}
