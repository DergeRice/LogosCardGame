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
  const meanings=[...new Set(book.words.map(w=>w.kor))];
  const rows=shuffled(book.words.map((_,index)=>index)).slice(0,5).map(index=>{
   const answer=book.words[index].kor;
   return {index,choices:shuffled([answer,...shuffled(meanings.filter(m=>m!==answer)).slice(0,3)])};
  });
  home.studyRun={id:randomUUID(),bookId:book.id,rows,expiresAt:Date.now()+15*60000};
  game.send(p.socket,{type:'studyRound',id:home.studyRun.id,bookId:book.id,questions:rows.map(({index,choices})=>({word:book.words[index].eng,choices}))});
  return;
 }
 const run=home.studyRun,answers=msg.answers;
 if(!run||msg.id!==run.id||run.expiresAt<=Date.now()||!Array.isArray(answers)||answers.length!==run.rows.length||
    answers.some((answer,i)=>!Number.isInteger(answer)||answer<0||answer>=run.rows[i].choices.length))
  return game.fail(p,'유효한 학습 기록이 없어요. 다시 시작해 주세요.');
 const book=curriculum.books.find(b=>b.id===run.bookId)!;
 const correct=run.rows.map(row=>row.choices.indexOf(book.words[row.index].kor));
 const hits=correct.filter((answer,index)=>answer===answers[index]).length;
 delete home.studyRun;
 advanceQuest(home,'study');
 advanceQuest(home,'studyThree');
 if(hits===correct.length)advanceQuest(home,'perfect');
 const state=dailyQuests(home);
 if(state.ids.includes('studyDifferent')&&state.books.length<2&&!state.books.includes(book.id)){
  state.books.push(book.id);advanceQuest(home,'studyDifferent');
 }
 game.send(p.socket,{type:'studyResult',id:run.id,correct,score:Math.round(hits/correct.length*100)});
 game.community.send(p);
}
