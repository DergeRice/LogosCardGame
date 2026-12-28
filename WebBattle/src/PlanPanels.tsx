import {useEffect,useRef,useState} from 'react';
import type {CommunityView} from '../shared/community.js';
import {PLANS,type PlanId} from '../shared/plans.js';
import {AccountLoginButtons} from './GoogleLogin.js';
import {purchaseDiamondPack} from './nativePurchase.js';
import {refreshPlan,purchaseStoreKit,restorePlans,storeKitStatus} from './storeKitPurchase.js';
import {ControlIcon} from './ControlIcon.js';
export {Learning} from './Learning.js';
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
export function PlanCover({open,videos}:{open:()=>void;videos?:()=>void}){
 return <div className="plan-cover"><div>
  <svg aria-hidden="true" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v3"/></svg>
  <strong>프리미엄 플랜 구독 시 사용 가능</strong>
  <button onClick={open}>플랜 변경</button>
  {videos&&<button className="free-media" onClick={videos}>유튜브 영상만 무료로 보기</button>}
 </div></div>
}
export function Plans({community,send,connected,account,socket,subscribed}:Props&{account:string;socket?:WebSocket|null;subscribed:boolean}){
 const [note,setNote]=useState(''),[busy,setBusy]=useState(false),[prices,setPrices]=useState<Record<string,string>>({});
 const [legal,setLegal]=useState(''),[policy,setPolicy]=useState(''),[sandbox,setSandbox]=useState(false);
 useEffect(()=>{
  setPolicy('');
  if(!legal)return;
  const controller=new AbortController();
  fetch(legal,{signal:controller.signal}).then(response=>{
   if(!response.ok)throw Error();
   return response.text();
  }).then(html=>{if(!controller.signal.aborted)setPolicy(html)}).catch(()=>{
   if(!controller.signal.aborted)setPolicy('안내를 불러오지 못했어요. 연결을 확인하고 다시 열어 주세요.');
  });
  return()=>controller.abort();
 },[legal]);
 const bridge=window.LogosNative,platform=bridge?.platform,ios=platform==='ios';
 const enabled=Boolean(account&&bridge?.plansVersion&&connected&&community?.planStores?.includes(platform!));
 const active=community?.home?.subscription;
 const sendRef=useRef(send);
 sendRef.current=send;
 useEffect(()=>{
  if(!ios||!enabled)return;
  let live=true;
  const fetchPrices=async()=>{
   try{
    const status=await storeKitStatus(sendRef.current);
    if(!status.enabled||!live)return;
    setSandbox(!!status.sandbox);
    const data=await bridge!.request('storeKitProducts');
    if(live)setPrices(data.prices);
   }catch{if(live)setNote('App Store 연결을 확인해 주세요.')}
  };
  void fetchPrices();
  addEventListener('logos-native-ready',fetchPrices);
  return()=>{live=false;removeEventListener('logos-native-ready',fetchPrices)};
 },[enabled,ios,bridge]);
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
 const trial=community?.home?.trialEndsAt,now=community?.serverNow??Date.now();
 const preview=community?.planGate&&!community.planStores?.length&&!trial&&!active;
 const date=(time:number)=>new Date(time).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'numeric',minute:'numeric'});
 return <section className="plan-sheet" aria-label="플랜 안내">
   <h2>내 플랜 <strong>{subscribed?'프리미엄 플랜':'무료 플랜'}</strong></h2>
   {sandbox&&<p role="status">Apple 샌드박스 테스트 계정</p>}
   <table><thead><tr><th>이용 혜택</th><th>무료 플랜</th><th>프리미엄 플랜</th></tr></thead>
   <tbody>{['그래머 카드 게임','미니게임','학습','미션'].map((title,i)=><tr key={title}><th scope="row">{title}</th><td>{i?'제한':'하루 2회'}</td><td>무제한</td></tr>)}</tbody></table>
   <p>AI 연습도 한 판으로 계산해요. 매일 한국 시간 자정에 다시 두 판을 드려요. 유튜브 영상은 누구나 무료로 볼 수 있어요.</p>
   {trial&&trial>now&&<p role="status">무료 체험 중 · {date(trial)}에 무료 플랜으로 돌아가요. 자동 결제되지 않아요.</p>}
   {active&&active.expiresAt>now&&<p>{date(active.expiresAt)} {active.renews?'갱신 예정':'만료 예정'}</p>}
   {!subscribed&&<>
    {preview&&<div className="trial-offer"><b>프리미엄 1주일 무료 체험</b>
     <p>계정당 한 번만 이용할 수 있어요. 7일 후 무료 플랜으로 돌아가며 자동 결제되지 않아요.</p>
     {account&&<button disabled={!connected} onClick={()=>send('startPlanTrial')}>7일 무료 체험 시작</button>}</div>}
    {!account&&<><p>사용 중인 계정으로 계속하면 기기를 바꿔도 이용 기록이 유지돼요.</p>
     {socket&&<AccountLoginButtons socket={socket} available={connected} forPlan onSuccess={()=>{}}/>}</>}
    <div className="plan-choices">{(Object.keys(PLANS) as PlanId[]).map(id=><button key={id} disabled={busy||!enabled||(ios&&!prices[id])} onClick={()=>void perform(id)}><b>{PLANS[id].duration}</b>{prices[id]??PLANS[id].won.toLocaleString('ko-KR')+'원'}</button>)}</div>
    {!enabled&&<p>{community?.planStores?.length?'해당 스토어의 앱에서 로그인 후 구독할 수 있어요.':'유료 구독 판매 준비 중이에요.'}</p>}
    <p>무료 체험 적용 여부와 첫 결제일은 스토어 결제창에서 확인하세요. 유료 구독은 선택한 기간마다 위 금액으로 자동 갱신됩니다.</p>
   </>}
   <p>해지 시 결제한 기간까지 이용할 수 있어요. 환불은 결제한 스토어에 요청해 주세요.</p>
   {bridge?.plansVersion&&<div className="plan-links"><button disabled={busy} onClick={()=>void bridge!.request('manageSubscriptions')}>구독 관리·해지</button><button disabled={busy||!enabled} onClick={()=>void perform()}>구매 복원</button></div>}
   <div className="plan-links"><button onClick={()=>setLegal('/privacy.html')}>개인정보 처리방침</button><button onClick={()=>setLegal('/terms.html')}>이용약관</button></div>
   {legal&&<><iframe style={{width:'100%',height:'45dvh',border:0,background:'white'}} title="정책 안내" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={policy||'불러오는 중…'}/><button onClick={()=>setLegal('')}>안내 접기</button></>}
   {note&&<p role="status">{note}</p>}
  </section>
}
