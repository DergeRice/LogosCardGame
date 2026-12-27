import {randomInt} from 'node:crypto';
import {DAILY_QUESTS,dailyQuest,type DailyQuest,type DailyQuestState} from '../shared/dailyQuests.js';
import {koreanDay,type HomeProgress} from '../shared/homeProgress.js';

function draw(pool:DailyQuest[]){
 let roll=randomInt(pool.reduce((sum,quest)=>sum+(quest.weight??1),0));
 for(let i=0;i<pool.length;i++){
  roll-=pool[i].weight??1;
  if(roll<0)return pool.splice(i,1)[0].id;
 }
 throw Error('Empty quest pool');
}

export function dailyQuests(home:HomeProgress,now=Date.now()):DailyQuestState{
 const day=koreanDay(now);
 if(home.quests?.day!==day){
  const gold=DAILY_QUESTS.filter(q=>'gold' in q.reward&&q.id!=='principle');
  const tickets=(ticket:'mini'|'silver')=>DAILY_QUESTS.filter(q=>'ticket' in q.reward&&q.reward.ticket===ticket);
  const ids=['principle',draw(gold),draw(tickets('mini')),draw(tickets('silver'))];
  home.quests={day,ids,progress:{login:1},claimed:[],patterns:[],books:[]};
 }
 return home.quests;
}

export function advanceQuest(home:HomeProgress,id:string,count=1,now=Date.now()){
 const state=dailyQuests(home,now),quest=dailyQuest(id);
 if(quest&&state.ids.includes(id))state.progress[id]=Math.min(quest.target,(state.progress[id]??0)+count);
}
