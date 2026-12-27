import { lessons } from '../shared/principle.js';
import { advanceQuest } from './dailyQuests.js';
import { changeCoins,homeState } from './homeProgress.js';
import type { Game } from './game.js';
const answers = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
export function answerLesson(game:Game,p:ReturnType<Game['newPlayer']>,msg:Record<string,unknown>) {
 const index=lessons.findIndex(row=>row.id===msg.lesson);
 if(index<0||p.room||!p.accountId||!(msg.choice===0||msg.choice===1))return game.fail(p,'학습 정보를 확인해 주세요.');
 const home=homeState(game,p),daily=home.daily!,id=lessons[index].id;
 const solved=daily.lessons??=[];
 if(solved.includes(id))return game.community.send(p);
 if(msg.choice!==answers[index]){
  (daily.attempted??=[]).push(id);
  daily.attempted=[...new Set(daily.attempted)];
  return game.community.send(p);
 }
 solved.push(id);
 advanceQuest(home,'principle',1);
 if(solved.length<=10)changeCoins(game,p,50);
 game.community.send(p);
}
