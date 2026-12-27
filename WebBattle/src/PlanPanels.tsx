import {useEffect,useRef,useState} from 'react';
import type {CommunityView} from '../shared/community.js';
import {PLANS,type PlanId} from '../shared/plans.js';
import {lessons} from '../shared/principle.js';
import {purchaseDiamondPack} from './nativePurchase.js';
import {refreshPlan,purchaseStoreKit,restorePlans,storeKitStatus} from './storeKitPurchase.js';
import {ControlIcon} from './ControlIcon.js';
import {StudyPanel} from './StudyPanel.js';
import './plan-panels.css';

type Send=(type:string,data?:Record<string,unknown>)=>boolean;
type Props={community:CommunityView|null;send:Send;connected:boolean};
export function OnlineFriends({community,send,connected}:Props){
 const [expanded,toggle]=useState(false);
 const friends=community?.friends??[];
 useEffect(()=>{
  if(!connected)return;
  const refresh=()=>{if(!document.hidden)send('community')};
  const timer=setInterval(refresh,30000);
  addEventListener('focus',refresh);
  return()=>{clearInterval(timer);removeEventListener('focus',refresh)};
 },[connected,send]);
 return <section className="inline-quests plan-friends">
  <button className="quest-toggle" aria-expanded={expanded} onClick={()=>{toggle(!expanded);if(!expanded)send('community')}}>
   <ControlIcon name="friends"/>친구 {friends.filter(f=>f.online).length}명 온라인 <span>{expanded?'▴':'▾'}</span>
  </button>
  {expanded&&<div className="friends-expanded">{friends.length?[...friends].sort((a,b)=>Number(b.online)-Number(a.online)).map(f=><div key={f.id}><b>{f.name}</b><small data-online={f.online}>{f.online?'온라인':'오프라인'}</small></div>):<p>아직 등록된 친구가 없어요.</p>}</div>}
 </section>
}
export function PlanCover({open}:{open:()=>void}){
 return <button type="button" className="plan-cover" onClick={open}><span><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v3"/></svg>구독 전용<small>플랜 보기</small></span></button>
}
export function Plans({community,send,connected,account,login,close,subscribed}:Props&{account:string;login:()=>void;close:()=>void;subscribed:boolean}){
 const [note,setNote]=useState(''),[busy,setBusy]=useState(false),[prices,setPrices]=useState<Record<string,string>>({});
 const [legal,setLegal]=useState(''),[sandbox,setSandbox]=useState(false);
 const bridge=window.LogosNative,platform=bridge?.platform,ios=platform==='ios';
 const enabled=Boolean(account&&bridge?.plansVersion&&connected&&community?.planStores?.includes(platform!));
 const active=community?.home?.subscription;
 useEffect(()=>{
  if(!ios||!enabled)return;
  let live=true;
  const fetchPrices=async()=>{
   try{
    const status=await storeKitStatus(send);
    if(!status.enabled||!live)return;
    setSandbox(!!status.sandbox);
    const data=await bridge!.request('storeKitProducts');
    if(live)setPrices(data.prices);
   }catch{if(live)setNote('App Store 연결을 확인해 주세요.')}
  };
  void fetchPrices();
  addEventListener('logos-native-ready',fetchPrices);
  return()=>{live=false;removeEventListener('logos-native-ready',fetchPrices)};
 },[enabled,ios,bridge,send]);
 const perform=async(id?:PlanId)=>{
  if(busy||!enabled||!bridge)return;
  setBusy(true);setNote('');
  try{
   if(!id){
    if(ios)await restorePlans(send,account);
    const status=await refreshPlan(send);
    setNote(status.enabled?'구독을 복원했어요.':'이 계정의 활성 구독을 찾지 못했어요. 결제 직후라면 같은 상품에서 구매 내역을 다시 확인해 주세요.');
   }else if(ios){
    const ok=await purchaseStoreKit(send,account,id);
    setNote(ok?'구독 정보를 확인했어요.':'결제 승인을 기다리고 있어요.');
   }else{
    const purchase=await purchaseDiamondPack({id},account);
    const requestId=crypto.randomUUID();
    await new Promise<void>((resolve,reject)=>{
     const done=(event:Event)=>{
      const data=(event as CustomEvent).detail;if(data.requestId!==requestId)return;
      stop();event.type==='logos-iap-result'?resolve():reject(Error(data.message));
     };
     const stop=()=>{clearTimeout(timer);removeEventListener('logos-iap-error',done);removeEventListener('logos-iap-result',done)};
     const timer=setTimeout(()=>{stop();reject(Error('구매 확인이 지연되고 있어요. 같은 상품을 다시 눌러 복구해 주세요.'))},20000);
     addEventListener('logos-iap-result',done);addEventListener('logos-iap-error',done);
     if(!send('iapPurchase',{requestId,productId:id,purchaseToken:purchase.purchaseToken})){stop();reject(Error('서버에 다시 연결해 주세요.'))}
    });
    setNote('구독 정보를 확인했어요.');
   }
  }catch(error){setNote(error instanceof Error?error.message:'구매를 확인할 수 없어요.')}
  finally{setBusy(false)}
 };
 return <div className="hub-modal-backdrop overlaid-hub" onClick={e=>{if(e.currentTarget===e.target&&!busy)close()}}>
  <section className="hub-modal plan-sheet" role="dialog" aria-modal="true" aria-label="플랜 안내">
   <h2>{subscribed?'구독 플랜':'무료 플랜'}</h2>
   {sandbox&&<p role="status">Apple 샌드박스 테스트 계정</p>}
   <p>{subscribed?'그래머 카드 무제한 대전과 모든 탭을 이용할 수 있어요.':community?.planGate===false?'현재 구독 출시 전이라 무료로 모든 탭과 무제한 대전을 이용할 수 있어요. 정식 무료 플랜은 매일 두 판입니다.':'하루 두 판까지 무료예요. AI 연습도 포함되며 한국 시간 자정에 다시 채워져요.'}</p>
   {subscribed&&active&&<p>{new Date(active.expiresAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})} {active.renews?'갱신 예정':'만료 예정'}</p>}
   {!subscribed&&<><h3>구독 플랜</h3><p>무제한 대전, 미니게임, 확인 문제와 단어 학습, 미션, 상점, 프로필 꾸미기를 이용해요.</p>
    <div className="plan-choices">{(Object.keys(PLANS) as PlanId[]).map(id=><button key={id} disabled={busy||!enabled||(ios&&!prices[id])} onClick={()=>void perform(id)}><b>{PLANS[id].duration}</b>{prices[id]??PLANS[id].won.toLocaleString('ko-KR')+'원'}</button>)}</div>
    <p>선택한 기간의 총액이 결제되며 해지 전까지 매월 또는 매년 자동 갱신됩니다. 무료 플랜은 자동으로 결제되지 않아요.</p>
    {!account?<button onClick={login}>계정 로그인</button>:!enabled&&<p>구독 판매 준비 중입니다. 승인된 앱에서 이용할 수 있어요.</p>}</>}
   <p>해지하면 다음 갱신이 중단되며 결제한 기간까지 이용할 수 있어요. 환불은 결제한 스토어에 요청해 주세요.</p>
   {bridge?.plansVersion&&<div className="plan-links"><button disabled={busy} onClick={()=>void bridge!.request('manageSubscriptions')}>구독 관리·해지</button><button disabled={busy||!enabled} onClick={()=>void perform()}>구매 복원</button></div>}
   <div className="plan-links"><button onClick={()=>setLegal('/privacy.html')}>개인정보 처리방침</button><button onClick={()=>setLegal('/terms.html')}>이용약관</button></div>
   {legal&&<><iframe style={{width:'100%',height:'45dvh',border:0,background:'white'}} title="정책 안내" src={legal}/><button onClick={()=>setLegal('')}>안내 접기</button></>}
   {note&&<p role="status">{note}</p>}<button className="hub-pill" disabled={busy} onClick={close}>닫기</button>
  </section>
 </div>
}

export function Learning({community,send,connected,locked,open}:Props&{locked:boolean;open:()=>void}){
 const [number,select]=useState(0),[words,setWords]=useState(false),[playing,start]=useState(false);
 const lesson=lessons[number],daily=community?.home?.daily;
 const solved=daily?.lessons?.includes(lesson.id);
 const frame=useRef<HTMLIFrameElement>(null);
 const key='grammar-progress-'+lesson.video;
 useEffect(()=>{
  if(!playing)return;
  const origin='https://www.youtube-nocookie.com';
  const post=(message:unknown)=>frame.current?.contentWindow?.postMessage(JSON.stringify(message),origin);
  const listen=()=>post({event:'listening',id:lesson.video});
  let state=-1,position=-1;
  const receive=(event:MessageEvent)=>{
   if(event.origin!==origin||event.source!==frame.current?.contentWindow)return;
   try{
    const {info}=JSON.parse(event.data);
    if(typeof info?.playerState==='number')state=info.playerState;
    if(state===0){localStorage.removeItem(key);position=-1;}
    if(!document.hidden&&state===1&&Number.isFinite(info?.currentTime)&&info.currentTime>=0&&Math.floor(info.currentTime)!==position){
     position=Math.floor(info.currentTime);localStorage.setItem(key,String(position));
    }
   }catch{}
  };
  const visibility=()=>{if(document.hidden)post({event:'command',func:'pauseVideo',args:[]})};
  const timer=setInterval(listen,1500);addEventListener('message',receive);document.addEventListener('visibilitychange',visibility);
  return()=>{clearInterval(timer);removeEventListener('message',receive);document.removeEventListener('visibilitychange',visibility)};
 },[lesson,playing,key]);
 const resume=useRef(0);
 if(words&&!locked)return <div className="words-page"><button className="hub-pill" onClick={()=>setWords(false)}>‹ 프린서플</button><StudyPanel connected={connected} send={send}/></div>;
 return <section className="hub-page grammar-study" aria-label="학습">
  <div className="hub-page-heading"><h1>프린서플</h1><button className="hub-pill" onClick={locked?open:()=>setWords(true)}>단어 학습{locked?' · 구독 전용':''}</button></div>
  <div className="lesson-grid">
   <div className="lesson-column"><label>로고스영어 · 쇼츠 {lessons.length}편
    <select value={number} onChange={e=>{start(false);select(Number(e.target.value))}}>{lessons.map((l,i)=><option value={i} key={l.id}>{i+1}. {l.title}{daily?.lessons?.includes(l.id)?' ✓':''}</option>)}</select></label>
    <div className="lesson-player">
    {playing?<iframe key={key} ref={frame} title={'프린서플 '+(number+1)} allow="fullscreen; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" src={'https://www.youtube-nocookie.com/embed/'+lesson.video+'?playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin)+'&start='+resume.current}/>:<button onClick={()=>{resume.current=Number(localStorage.getItem(key))||0;start(true)}}><small>PRINCIPLE · {String(number+1).padStart(2,'0')}</small><b>{lesson.title}</b><span>▶ YouTube 영상 열기</span></button>}
    </div>
   </div>
   <section className="lesson-quiz"><small>오늘 푼 문제 {daily?.lessons?.length??0} / {lessons.length}</small><h2>확인 문제</h2><p>{lesson.question}</p>
    {lesson.choices.map((answer,i)=><button key={answer} disabled={locked||solved||!connected} onClick={()=>send('lessonAnswer',{lesson:lesson.id,choice:i})}>{answer}</button>)}
    {solved?<b>정답이에요!</b>:daily?.attempted?.includes(lesson.id)&&<b>한 번 더 생각해 보세요.</b>}
    <small>영상을 보지 않고도 풀 수 있어요. 매일 처음 맞힌 10문제까지 한 문제에 50골드를 받아요.</small>
    {locked&&<PlanCover open={open}/>}
   </section>
  </div>
 </section>
}
