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
 return <section className="inline-quests" aria-label="일일 퀘스트">
   <h2>일일 퀘스트 {completed}/{quests.length||4}</h2>
   <div className="inline-quest-list">
     {quests.map(quest=>{
      const count=Math.min(quest.target,daily?.progress[quest.id]??0);
      const claimed=daily?.claimed.includes(quest.id);
      const reward='gold' in quest.reward
        ? quest.reward.gold.toLocaleString()
        : (quest.reward.ticket==='silver'?'실버':'미니게임')+' 티켓 1장';
      return <article className="daily-quest" key={quest.id}>
       <b>{quest.label}</b><span className="quest-reward" aria-label={'gold' in quest.reward?reward+' 골드':undefined}>
        {'gold' in quest.reward&&<CurrencyIcon currency="coin"/>}{reward}
       </span>
       <div className="quest-progress"><progress aria-label={quest.label} max={quest.target} value={count}/><span>{count}/{quest.target}</span></div>
       <button aria-label={quest.label+(claimed?' 수령 완료':' 보상 받기')} disabled={!connected||count<quest.target||claimed}
        onClick={()=>send('claimDaily',{id:quest.id,day:daily?.day})}>
        {claimed?'완료':'받기'}
       </button>
      </article>;
     })}
   </div>
 </section>;
}
