import {useEffect,useRef,useState} from 'react';
import {lessons,STUDY_SECONDS} from '../shared/principle.js';
import type {CommunityView} from '../shared/community.js';
import {ControlIcon} from './ControlIcon.js';
import {StudyPanel} from './StudyPanel.js';

type Props={community:CommunityView|null;connected:boolean;send:(type:string,data?:Record<string,unknown>)=>boolean;freeOnly:boolean;exit:()=>void};
function Reading({index,send,connected,repeat}:{index:number;repeat:boolean}&Pick<Props,'send'|'connected'>){
 const lesson=lessons[index],sendRef=useRef(send);
 sendRef.current=send;
 const [seconds,setSeconds]=useState(0),[reward,setReward]=useState<number>(),[restart,setRestart]=useState(0);
 useEffect(()=>{
  if(!connected||document.hidden){setReward(0);return}
  const run=crypto.randomUUID(),data={run,lesson:lesson.id};
  const began=performance.now();
  setSeconds(0);setReward(undefined);
  let finished=false;
  const end=(gold:number)=>{
   if(finished)return;
   finished=true;
   clearInterval(timer);
   if(!gold)sendRef.current('lessonLeave',data);
   setReward(gold);
  };
  const hidden=()=>{if(document.hidden)end(0)};
  const leave=()=>end(0);
  const result=(e:Event)=>{
   const detail=(e as CustomEvent).detail;
   if(detail.run===run)end(detail.gold);
  };
  const timer=setInterval(()=>{
   if(document.hidden)return end(0);
   const elapsed=Math.floor((performance.now()-began)/1000);
   setSeconds(Math.min(STUDY_SECONDS,elapsed));
   if(elapsed>STUDY_SECONDS+10)return end(0);
   if(elapsed%5===0||elapsed>=STUDY_SECONDS)sendRef.current('lessonPulse',data);
  },1000);
  addEventListener('logos-lesson',result);
  addEventListener('pagehide',leave);
  document.addEventListener('visibilitychange',hidden);
  if(!sendRef.current('lessonStart',data))end(0);
  return()=>{
   clearInterval(timer);
   removeEventListener('logos-lesson',result);
   removeEventListener('pagehide',leave);
   document.removeEventListener('visibilitychange',hidden);
   if(!finished)sendRef.current('lessonLeave',data);
  };
 },[lesson.id,restart,connected]);
 return <article className="reading">
  <span>문법 노트 · {index+1}강</span><h2>{lesson.title}</h2>
  <p>{lesson.tip}</p><blockquote lang="en">{lesson.example}</blockquote>
  <progress max={STUDY_SECONDS} value={reward?STUDY_SECONDS:seconds} aria-label="카드 학습 시간"/>
  {reward===undefined?<><strong>{seconds===STUDY_SECONDS?'완료 확인 중…':(STUDY_SECONDS-seconds)+'초 남음 · '+(repeat?50:500)+' 골드'}</strong>
   <small>이 카드를 1분간 공부하면 완료돼요. 화면을 나가면 시간이 초기화돼요. 영상은 선택 사항이에요.</small></>:
   reward?<strong role="status">학습 완료 · +{reward} 골드</strong>:<button className="hub-pill" disabled={!connected} onClick={()=>setRestart(n=>n+1)}>학습 다시 시작</button>}
 </article>
}
export function Learning({community,send,connected,freeOnly,exit}:Props){
 const [page,setPage]=useState<'menu'|'words'|'grid'>('menu'),[index,select]=useState<number>(),[show,play]=useState(false);
 const completed=community?.home?.completedLessons??[];
 const count=lessons.filter(row=>completed.includes(row.id)).length;
 const back=()=>{
  if(index!==undefined){select(undefined);play(false)}
  else if(freeOnly)exit();
  else setPage('menu');
 };
 if(!freeOnly&&page==='words')return <div className="words-page"><button className="hub-pill" onClick={back}>‹ 학습</button><StudyPanel connected={connected} send={send}/></div>;
 const lesson=index===undefined?undefined:lessons[index];
 return <section className="hub-page grammar-study">
  {page==='menu'&&!freeOnly?<div className="study-menu">
   <h1>학습</h1>
   <button aria-label="단어 학습" onClick={()=>setPage('words')}><ControlIcon name="study"/><span>단어 학습<small>Tree · Branch · Leaf</small></span>›</button>
   <button aria-label="프린서플 영상 학습" onClick={()=>setPage('grid')}><span className="video-symbol">▶</span><span>프린서플 영상 학습<small>문법 노트 {count} / {lessons.length} 완료</small></span>›</button>
  </div>:<>
   <header><button className="hub-pill" onClick={back}>‹ {lesson?'목록':'학습'}</button><h1>{freeOnly?'무료 영상':'프린서플 영상 학습'}</h1></header>
   {lesson&&index!==undefined?<div className="study-detail">
    {!freeOnly&&<Reading index={index} connected={connected} send={send} repeat={completed.includes(lesson.id)}/>}
    {freeOnly&&<h2>{lesson.title}</h2>}
    {show||freeOnly?<iframe title={'프린서플 '+(index+1)} src={'https://www.youtube-nocookie.com/embed/'+lesson.video+'?playsinline=1'} referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>:
     <button className="hub-pill" onClick={()=>play(true)}>▶ YouTube 영상 열기</button>}
   </div>:<>
    {!freeOnly&&<div className="study-total"><b>전체 학습</b><span>{count} / {lessons.length}</span><progress max={lessons.length} value={count} aria-label="전체 학습"/><small>카드당 첫 학습 500 골드 · 복습 50 골드</small></div>}
    <div className="lesson-grid">{lessons.map((row,i)=>{
     const done=completed.includes(row.id);
     return <button key={row.id} onClick={()=>select(i)}>
      <span className="thumb"><img loading="lazy" src={'https://i.ytimg.com/vi/'+row.video+'/hqdefault.jpg'} alt="" onError={e=>e.currentTarget.hidden=true}/><b>{i+1}강</b></span>
      <strong>{row.title}</strong>
      {freeOnly?<span>▶ 영상 보기</span>:<span className="lesson-state" data-done={done}>{done?'✓ 학습 완료':'학습 전'}</span>}
     </button>
    })}</div>
   </>}
  </>}
 </section>
}
