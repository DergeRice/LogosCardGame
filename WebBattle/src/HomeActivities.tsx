import {useState} from 'react';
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
 const [expanded,setExpanded]=useState(false);
 const daily=community?.home?.quests;
 const quests=(daily?.ids??[]).map(dailyQuest).filter((quest):quest is DailyQuest=>Boolean(quest));
 const completed=quests.filter(quest=>(daily?.progress[quest.id]??0)>=quest.target).length;
 const claimable=quests.filter(quest=>!daily?.claimed.includes(quest.id)&&(daily?.progress[quest.id]??0)>=quest.target).length;
 return <section className="inline-quests" aria-label="일일 퀘스트">
   <h2><button type="button" className="quest-toggle" aria-controls="daily-quest-list" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
    <span>일일 퀘스트 {completed}/{quests.length||4}{!expanded&&claimable>0&&<small> · 받을 보상 {claimable}개</small>}</span><span aria-hidden="true">{expanded?'▴':'▾'}</span>
   </button></h2>
   <div className="inline-quest-list" id="daily-quest-list" hidden={!expanded}>
     {quests.map(quest=>{
      const count=Math.min(quest.target,daily?.progress[quest.id]??0);
      const claimed=daily?.claimed.includes(quest.id);
      const reward=quest.reward;
      const amount='gold' in reward?reward.gold.toLocaleString():reward.ticket==='silver'?'1,000':'100';
      const currency='골드';
      return <article className="daily-quest" key={quest.id}>
       <b>{quest.label}</b>
       <div className="quest-progress"><progress aria-label={quest.label} max={quest.target} value={count}/><span>{count}/{quest.target}</span></div>
       <div className="quest-reward">
        <span className="quest-reward-amount" aria-label={currency+' x'+amount}><CurrencyIcon currency="coin"/>x{amount}</span>
        <button type="button" aria-label={quest.label+(claimed?' 수령 완료':' 보상 받기')+' · '+currency+' x'+amount} disabled={!connected||count<quest.target||claimed}
         onClick={()=>send('claimDaily',{id:quest.id,day:daily?.day})}>{claimed?'완료':'받기'}</button>
       </div>
      </article>;
     })}
   </div>
 </section>;
}
