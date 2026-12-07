import {createPortal} from 'react-dom';
import {useState} from 'react';
import {dailyQuest,type DailyQuest} from '../shared/dailyQuests.js';
import type {CommunityView} from '../shared/community.js';
import './home-activities.css';

type Props = {
 community:CommunityView|null;
 send:(type:string,data?:Record<string,unknown>)=>boolean;
 connected:boolean;
};

export function HomeActivities({community,send,connected}:Props){
 const [open,setOpen]=useState(false);
 const daily=community?.home?.quests;
 const quests=(daily?.ids??[]).map(dailyQuest).filter((quest):quest is DailyQuest=>Boolean(quest));
 const completed=quests.filter(quest=>(daily?.progress[quest.id]??0)>=quest.target).length;
 return <>
  <button disabled={!daily} aria-expanded={open} onClick={()=>setOpen(true)}>
   일일 퀘스트 {completed}/{quests.length||4}
  </button>
  {open&&createPortal(
   <div className="hub-modal-backdrop home-activity-backdrop" onClick={()=>setOpen(false)}>
    <section className="home-activity-panel" role="dialog" aria-modal="true" aria-label="일일 퀘스트"
     onClick={event=>event.stopPropagation()} onKeyDown={event=>{if(event.key==='Escape')setOpen(false)}}>
     <button autoFocus onClick={()=>setOpen(false)}>닫기</button>
     <h2>일일 퀘스트</h2>
     <p>한국 시간 자정에 새로 시작해요.</p>
     {quests.map(quest=>{
      const count=Math.min(quest.target,daily?.progress[quest.id]??0);
      const claimed=daily?.claimed.includes(quest.id);
      return <article className="daily-quest" key={quest.id}>
       <b>{quest.label}</b><progress aria-label={quest.label} max={quest.target} value={count}/>
       <span>{count}/{quest.target}</span>
       <button disabled={!connected||count<quest.target||claimed}
        onClick={()=>send('claimDaily',{id:quest.id,day:daily?.day})}>
        {claimed?'받기 완료':'gold' in quest.reward?`${quest.reward.gold.toLocaleString()} 골드 받기`:`${quest.reward.ticket==='silver'?'실버':'미니게임'} 티켓 1장 받기`}
       </button>
      </article>;
     })}
    </section>
   </div>,document.body)}
 </>;
}
