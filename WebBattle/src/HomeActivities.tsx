import {ControlIcon} from './ControlIcon.js';
import {CurrencyIcon} from './CurrencyIcon.js';
import {dailyQuest,type DailyQuest} from '../shared/dailyQuests.js';
import type {CommunityView} from '../shared/community.js';
import './home-activities.css';

type Props = {
 community:CommunityView|null;
 send:(type:string,data?:Record<string,unknown>)=>boolean;
 connected:boolean;
};

export function HomeActivities({community,send,connected}:Props){
 const daily=community?.home?.quests;
 const quests=(daily?.ids??[]).map(dailyQuest).filter((quest):quest is DailyQuest=>Boolean(quest));
 const completed=quests.filter(quest=>(daily?.progress[quest.id]??0)>=quest.target).length;
 const claimable=quests.filter(quest=>!daily?.claimed.includes(quest.id)&&(daily?.progress[quest.id]??0)>=quest.target).length;
 return <section className="quest-board" aria-label="오늘의 미션">
   <header><ControlIcon name="missions"/><h2>오늘의 미션 <small>{completed}/{quests.length||4}</small></h2>
   <span>{claimable?'받을 보상 '+claimable+'개':'매일 자정 갱신'}</span></header>
   <div>
     {quests.map((quest,index)=>{
      const count=Math.min(quest.target,daily?.progress[quest.id]??0);
      const claimed=daily?.claimed.includes(quest.id);
      const reward=quest.reward;
      const amount='gold' in reward?reward.gold.toLocaleString():reward.ticket==='silver'?'1,000':'100';
      const currency='골드';
      return <article data-ready={!claimed&&count===quest.target} style={{animationDelay:index*65+"ms"}} key={quest.id}>
       <b>{quest.label}</b>
       <div className="goal-meter"><progress aria-label={quest.label} max={quest.target} value={count}/><span>{count}/{quest.target}</span></div>
       <div className="goal-reward">
        <span className="goal-reward-amount" aria-label={currency+' x'+amount}><CurrencyIcon currency="coin"/>x{amount}</span>
        <button type="button" aria-label={quest.label+(claimed?' 수령 완료':' 보상 받기')+' · '+currency+' x'+amount} disabled={!connected||count<quest.target||claimed}
         onClick={()=>send('claimDaily',{id:quest.id,day:daily?.day})}>{claimed?'완료':'받기'}</button>
       </div>
      </article>;
     })}
   </div>
 </section>;
}
