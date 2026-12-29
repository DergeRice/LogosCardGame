import {useEffect,useRef,useState} from 'react';
import type {CommunityView} from '../shared/community.js';
import {PLANS,isPlan,type PlanId} from '../shared/plans.js';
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
export function Plans({community,send,connected,account,socket,subscribed,onLogin}:Props&{onLogin:()=>void;account:string;socket?:WebSocket|null;subscribed:boolean}){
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
 const [bridge,setBridge]=useState(()=>window.LogosNative),[reload,setReload]=useState(0);
 const [trials,setTrials]=useState<PlanId[]>([]),[fetching,setFetching]=useState(false);
 const platform=bridge?.platform,ios=platform==='ios',catalog=(bridge?.plansVersion??0)>=2;
 const store=ios?'App Store':'Google Play';
 const plans=Object.keys(PLANS) as PlanId[];
 useEffect(()=>{
  const ready=()=>{setBridge(window.LogosNative);setReload(n=>n+1)};
  setBridge(window.LogosNative);
  addEventListener('logos-native-ready',ready);
  return()=>removeEventListener('logos-native-ready',ready);
 },[]);
 const enabled=Boolean(account&&bridge?.plansVersion&&connected&&community?.planStores?.includes(platform!));
 const active=community?.home?.subscription;
 const sendRef=useRef(send);
 sendRef.current=send;
 useEffect(()=>{
  let live=true;
  setPrices({});setTrials([]);setSandbox(false);setFetching(false);
  if(!enabled||!bridge||(!catalog&&!ios))return;
  setFetching(true);
  const fetchPrices=async()=>{
   try{
    if(ios){
     const status=await storeKitStatus(sendRef.current);
     if(!live)return;
     if(!status.enabled)throw Error();
     setSandbox(!!status.sandbox);
    }
    if(catalog){
     const result=await bridge.request('planCatalog');
     if(!live)return;
     const rows=result.products.filter(row=>isPlan(row.id)&&row.price&&typeof row.trial==='boolean');
     setPrices(Object.fromEntries(rows.map(row=>[row.id,row.price])));
     setTrials(rows.filter(row=>row.trial===true).map(row=>row.id as PlanId));
    }else{
     const data=await bridge.request('storeKitProducts');
     if(live)setPrices(data.prices);
    }
   }catch{if(live)setNote(store+' 연결을 확인해 주세요.')}
   finally{if(live)setFetching(false)}
  };
  void fetchPrices();
  return()=>{live=false};
 },[enabled,ios,bridge,account,catalog,reload,store]);
 const perform=async(id?:PlanId)=>{
  if(busy||!enabled||!bridge||(id&&!prices[id]))return;
  setBusy(true);setNote('');
  try{
   if(!id){
    if(ios)await restorePlans(send,account);
    const status=await refreshPlan(send);
    setNote(status.enabled?'구독을 복원했어요.':'이 계정의 활성 구독을 찾지 못했어요. 결제 직후라면 같은 상품에서 구매 내역을 다시 확인해 주세요.');
   }else if(ios){
    const ok=await purchaseStoreKit(send,account,id,trials.includes(id));
    setNote(ok?'구독 정보를 확인했어요.':'결제 승인을 기다리고 있어요.');
   }else{
    const purchase=await purchaseDiamondPack({id},account,trials.includes(id));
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
  }catch(error){setReload(n=>n+1);setNote(error instanceof Error?error.message:'구매를 확인할 수 없어요.')}
  finally{setBusy(false)}
 };
 const trial=community?.home?.trialEndsAt,now=community?.serverNow??Date.now();
 const inStore=active&&active.expiresAt>now;
 const preview=community?.planGate&&!community.planStores?.length&&!trial&&!active;
 const date=(time:number)=>new Date(time).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'numeric',minute:'numeric'});
 return <section className="plan-sheet" aria-label="플랜 안내">
   <h2>내 플랜 <strong>{subscribed?'프리미엄 플랜':'무료 플랜'}</strong></h2>
   {sandbox&&<p role="status">Apple 샌드박스 테스트 계정</p>}
   <table><thead><tr><th>이용 혜택</th><th>무료 플랜</th><th>프리미엄 플랜</th></tr></thead>
   <tbody>{['그래머 카드 게임','미니게임','학습','미션'].map((title,i)=><tr key={title}><th scope="row">{title}</th><td>{i?'제한':'하루 2회'}</td><td>무제한</td></tr>)}</tbody></table>
   <p>AI 연습도 한 판으로 계산해요. 매일 한국 시간 자정에 다시 두 판을 드려요. 프로필 꾸미기와 유튜브 영상은 무료예요.</p>
   {!inStore&&trial&&trial>now&&<p role="status">무료 체험 중 · {date(trial)}에 무료 플랜으로 돌아가요. 자동 결제되지 않아요.</p>}
   {inStore&&<div className="trial-offer" role="status">
    <b>{PLANS[active.product].duration} 구독 · {active.storeTrial?'스토어 무료 체험 중':'프리미엄 이용 중'}</b>
    <p>{date(active.expiresAt)} {active.storeTrial?'체험 종료':active.renews&&!active.consentDueAt?'갱신 예정':'이용 기간 종료'}</p>
    {active.consentDueAt?<p>Google Play에서 {date(active.consentDueAt)}까지 다음 결제에 동의해 주세요. 동의하지 않으면 자동 갱신되지 않아요.</p>:
     active.storeTrial&&active.renews&&<p>한국에서는 스토어에서 첫 청구에 추가 동의해야 유료로 전환돼요. 결제 계정의 알림을 확인해 주세요.</p>}
    {!active.renews&&<p>자동 갱신이 꺼져 있어요.</p>}
   </div>}
   {!account&&<div className="plan-connect">
    <strong>구독하려면 먼저 계정을 연결해 주세요</strong>
    <p>게스트는 구독을 구매하거나 복원할 수 없어요. 구매 기록은 연결한 계정에 저장돼요.</p>
    {socket&&<AccountLoginButtons socket={socket} available={connected} forPlan onSuccess={()=>{}}/>}
    <button type="button" onClick={onLogin} disabled={!connected}>게임 계정으로 로그인 (심사·테스트용)</button>
    {!connected&&<p role="status">서버에 다시 연결하는 중이에요.</p>}
   </div>}
   {account&&!subscribed&&<>
    {preview&&<div className="trial-offer"><b>프리미엄 1주일 무료 체험</b>
     <p>계정당 한 번만 이용할 수 있어요. 7일 후 무료 플랜으로 돌아가며 자동 결제되지 않아요.</p>
     <button disabled={!connected} onClick={()=>send('startPlanTrial')}>7일 무료 체험 시작</button></div>}
    <h3>프리미엄 구독</h3>
    <div className="plan-choices">{plans.map(id=>{
     const eligible=trials.includes(id),available=enabled&&!!prices[id]&&!fetching;
     const price=prices[id]??PLANS[id].won.toLocaleString('ko-KR')+'원';
     return <button key={id} disabled={busy||!available} onClick={()=>void perform(id)}>
      <b>{PLANS[id].duration}</b><span>{price}</span>
      <small>{eligible?'7일 무료 후 결제':available?(catalog?'바로 구독':'결제 조건 확인'):fetching?'조회 중…':enabled?'판매 확인 필요':'예정 가격'}</small>
     </button>
    })}</div>
    {enabled&&!catalog&&!ios?<p>7일 체험 혜택을 확인하려면 Google Play에서 앱을 업데이트해 주세요.</p>:
     enabled&&!fetching&&plans.some(id=>!prices[id])&&<button disabled={busy} onClick={()=>{setNote('');setReload(n=>n+1)}}>{store} 상품 다시 조회</button>}
    {!enabled&&<p>{community?.planStores?.length?'해당 스토어의 최신 앱에서 구독할 수 있어요.':'유료 구독 판매 준비 중이에요.'}</p>}
    {enabled&&<><p>결제창에서 첫 청구일과 금액을 확인하세요. 체험이 없는 상품은 바로 결제됩니다. 구독은 해지할 때까지 매월 또는 매년 표시 금액으로 자동 갱신됩니다.</p>
     {(trials.length>0||!catalog)&&<p className="consent-note">한국에서는 무료 체험 시작 후 {store}에서 첫 유료 결제에 추가 동의해야 해요. 체험 종료 전까지 동의하지 않으면 구독이 종료돼요.</p>}</>}
   </>}
   <p>해지 시 결제한 기간까지 이용할 수 있어요. 환불은 결제한 스토어에 요청해 주세요.</p>
   {account&&bridge?.plansVersion&&<div className="plan-links"><button disabled={busy} onClick={()=>void bridge!.request('manageSubscriptions')}>구독 관리·해지</button><button disabled={busy||!enabled} onClick={()=>void perform()}>구매 복원</button></div>}
   <div className="plan-links"><button onClick={()=>setLegal('/privacy.html')}>개인정보 처리방침</button><button onClick={()=>setLegal('/terms.html')}>이용약관</button></div>
   {legal&&<><iframe style={{width:'100%',height:'45dvh',border:0,background:'white'}} title="정책 안내" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={policy||'불러오는 중…'}/><button onClick={()=>setLegal('')}>안내 접기</button></>}
   {note&&<p role="status">{note}</p>}
  </section>
}
