import {createPortal} from 'react-dom';
import {MATCH_TIERS,MEMBERSHIPS,MINI_TICKET_PRICE,type MembershipId,type Ticket} from '../shared/commerce.js';
import type {HomeProgress} from '../shared/homeProgress.js';
import {Browser} from '@capacitor/browser';
import {nativePlatform} from './nativeAuth.js';
import './commerce.css';
import {DIAMOND_PACK_IMAGES} from '../shared/art.js';
import {CurrencyIcon} from './CurrencyIcon.js';
import {freeBoxWait,type FreeBox} from '../shared/freeBoxes.js';
import {CosmeticPreview} from './CosmeticPreview.js';
import {DustIcon} from './DustIcon.js';
import {FramePreview} from './FramePreview.js';
import {boxArt} from './hubArt.js';
import {CosmeticArt} from './CosmeticArt.js';
import {StoreRewardModal} from './StoreRewardModal.js';
import {purchaseStoreKit,settleStoreKit,storeKitStatus} from './storeKitPurchase.js';
import {warmGameSfx} from './gameSfx.js';
import {playBillingReady,purchaseDiamondPack} from './nativePurchase.js';
import {showRewardedAd} from './nativeRewarded.js';
import {AD_DAILY_LIMIT,adRemaining,type AdTicketResponse} from '../shared/adRewards.js';
import {useCallback,useEffect,useState,useRef,type CSSProperties} from 'react';
import {BOXES,BOX_WEIGHTS,BOX_DUST,dustPrice,COSMETICS,DIAMOND_PACKS,LOOT_WEIGHTS,EXCHANGE_CATEGORIES,isEquipped,type HubSave} from '../shared/store.js';
import type {StoreResult} from '../shared/community.js';
import './store-community.css';

const SHOP_TABS=[['memberships','멤버십'],['boxes','박스'],['diamonds','재화'],['tickets','티켓'],['exchange','교환소']] as const;
type ShopTab=typeof SHOP_TABS[number][0];

export function StorePanel({initialTab,home,membershipSales,accountId,adTicket,adEnabled=false,save,result,send,connected,superUser=false,serverNow}:{initialTab?:ShopTab;home?:HomeProgress;membershipSales?:boolean;accountId:string;adTicket?:AdTicketResponse|null;adEnabled?:boolean;serverNow?:number;superUser?:boolean;save:HubSave|null;result:StoreResult|null;send:(type:string,extra?:Record<string,unknown>)=>boolean;connected:boolean}){
 const [zone,setZone]=useState<ShopTab>(initialTab??'memberships');
 const [physical,setPhysical]=useState(false);
 const membership=home?.membership;
 const [clock,setClock]=useState(()=>performance.now()),anchor=useRef({server:serverNow??Date.now(),local:performance.now()});useEffect(()=>{anchor.current={server:serverNow??Date.now(),local:performance.now()};setClock(performance.now())},[serverNow]);useEffect(()=>{const update=()=>setClock(performance.now()),timer=setInterval(update,1000);document.addEventListener('visibilitychange',update);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}},[]);const now=anchor.current.server+clock-anchor.current.local;
 const [framePreview,setFramePreview]=useState<string|null>(null),[preview,setPreview]=useState<typeof COSMETICS[number]|null>(null);const closePreview=useCallback(()=>{setFramePreview(null);setPreview(null)},[]);
 const [category,setCategory]=useState<typeof EXCHANGE_CATEGORIES[number][0]>('character');const pendingRequest=useRef<{id:string;source:'box'|'redeem';box?:string}|null>(null);
 const purchaseRequest=useRef<string|null>(null);
 const [pending,setPending]=useState(false),[active,setActive]=useState<StoreResult|null>(null),[rates,setRates]=useState<string|null>(null),[purchaseError,setPurchaseError]=useState<string|null>(null),[buying,setBuying]=useState(false);
 const [adPending,setAdPending]=useState(false),[adError,setAdError]=useState<string|null>(null),awaitingAdTicket=useRef(false);
 const [purchaseReady,setPurchaseReady]=useState(false);
 const iosStore=window.LogosNative?.platform==='ios';
 const [nativeAdReady,setNativeAdReady]=useState(false);
 const [applePrices,setApplePrices]=useState<Record<string,string>>({});
 const recovering=useRef(false),appleBusy=useRef(false),sendRef=useRef(send);
 sendRef.current=send;
 const recoverApple=useCallback(async(manual=false)=>{
  if(!iosStore||!accountId||!connected||recovering.current||appleBusy.current)return;
  recovering.current=true;
  try{
   const {transactions}=await window.LogosNative!.request('storeKitUnfinished',{accountId});
   if(manual&&!transactions.length)setPurchaseNotice('복구할 미완료 구매가 없어요.');
   let failure:unknown;
   for(const item of transactions)try{await settleStoreKit(sendRef.current,accountId,item.productId,item.transactionId);}catch(error){failure=error;}
   if(failure)throw failure;
  }catch(error){if(manual)setPurchaseError(error instanceof Error?error.message:'구매 복구에 실패했어요.');}
  finally{recovering.current=false;}
 },[iosStore,accountId,connected]);
 useEffect(()=>{
  if(!iosStore||!connected||!accountId){setApplePrices({});return;}
  let live=true;
  const refresh=()=>{if(!document.hidden)void recoverApple();};
  void storeKitStatus(sendRef.current).then(async status=>{
   if(!status.enabled||!live)return;
   refresh();
   const {prices}=await window.LogosNative!.request('storeKitProducts');
   if(live)setApplePrices(prices);
  }).catch(()=>{});
  const timer=setInterval(refresh,20000);
  addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{live=false;clearInterval(timer);removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[iosStore,connected,accountId,recoverApple]);
 useEffect(()=>{let live=true;const refresh=()=>{void playBillingReady().then(ready=>{if(live)setPurchaseReady(ready)});if(window.LogosNative?.platform==='ios')void window.LogosNative.request('capabilities').then(result=>{if(live)setNativeAdReady(result.adReady)}).catch(()=>{if(live)setNativeAdReady(false)})};refresh();const timer=setInterval(refresh,3000);addEventListener('logos-native-ready',refresh);addEventListener('focus',refresh);return()=>{live=false;clearInterval(timer);removeEventListener('logos-native-ready',refresh);removeEventListener('focus',refresh)}},[]);
 useEffect(()=>{const complete=(event:Event)=>{const result=(event as CustomEvent<{amount:number;duplicate:boolean;membership?:MembershipId;membershipQueued?:boolean}>).detail;purchaseRequest.current=null;setPending(false);setPurchaseError(null);setPurchaseNotice(result.duplicate?'이미 지급된 구매예요.':result.membershipQueued?'현재 멤버십이 끝나면 구매한 30일 멤버십이 시작돼요.':result.membership?'멤버십 30일이 적용됐어요.':`다이아몬드 ${result.amount.toLocaleString()}개가 지급됐어요.`)};addEventListener('logos-iap-result',complete);return()=>removeEventListener('logos-iap-result',complete)},[]);
 useEffect(()=>{const failed=(event:Event)=>{const detail=(event as CustomEvent<{requestId?:string;message:string}>).detail;if(!purchaseRequest.current||detail.requestId!==purchaseRequest.current)return;purchaseRequest.current=null;setPending(false);setPurchaseError(detail.message)};addEventListener('logos-iap-error',failed);return()=>removeEventListener('logos-iap-error',failed)},[]);
 useEffect(()=>{if(!pending||!purchaseRequest.current)return;const timer=setTimeout(()=>{purchaseRequest.current=null;setPending(false);setPurchaseError('구매 확인이 지연되고 있어요. 결제 내역을 확인하고 다시 구매하기 전에 고객지원에 문의해 주세요.');},45000);return()=>clearTimeout(timer)},[pending]);
 const [purchaseNotice,setPurchaseNotice]=useState<string|null>(null);
 useEffect(()=>{if(!adTicket||!adPending||!awaitingAdTicket.current)return;awaitingAdTicket.current=false;let live=true;const ticket=adTicket.ticket;const alreadyStarted=sessionStorage.getItem('logos-ad-started')===ticket;
  const poll=()=>{if(live&&connected)send('adRewardStatus',{ticket})};
  void(async()=>{try{if(!alreadyStarted){sessionStorage.setItem('logos-ad-started',ticket);await showRewardedAd(adTicket.box,ticket);sessionStorage.setItem('logos-ad-completed',ticket);}if(sessionStorage.getItem('logos-ad-completed')===ticket&&connected)send('adRewardClaim',{ticket});poll();}catch(error){if(!live)return;sessionStorage.removeItem('logos-ad-started');sessionStorage.removeItem('logos-ad-completed');setAdError(error instanceof Error?error.message:'광고를 재생하지 못했어요.');setAdPending(false);}})();
  const timer=setInterval(poll,1500);return()=>{live=false;clearInterval(timer)};
 },[adTicket?.serial,adPending,connected]);
 useEffect(()=>{if(!adPending)return;const timer=setTimeout(()=>{setAdPending(false);setAdError('광고 보상 확인이 지연되고 있어요. 잠시 후 다시 확인해 주세요.');},10*60_000);return()=>clearTimeout(timer)},[adPending]);
 const requestAd=(box:'silver'|'gold')=>{setAdError(null);awaitingAdTicket.current=true;if(!send('adRewardTicket',{box})){awaitingAdTicket.current=false;setAdError('서버에 연결하지 못했어요.');return;}setAdPending(true)};
 const buyDiamond=async(pack:{id:typeof DIAMOND_PACKS[number]['id']|MembershipId})=>{if(buying||pending||appleBusy.current)return;setPurchaseError(null);setPurchaseNotice(null);if(iosStore){if(!accountId||!connected||!applePrices[pack.id])return;appleBusy.current=true;setBuying(true);try{if(!await purchaseStoreKit(send,accountId,pack.id))setPurchaseNotice('Apple 구매 승인을 기다리는 중이에요. 승인 후 구매 복구에서 확인할 수 있어요.')}catch(error){setPurchaseError(error instanceof Error?error.message:'구매를 완료하지 못했어요.')}finally{appleBusy.current=false;setBuying(false)}return;}if(!accountId||!connected||!save){setPurchaseError('구매 전에 Google 계정으로 로그인하고 서버에 연결해 주세요.');return}if(!purchaseReady){setPurchaseError('Google Play 결제를 준비 중이에요. 잠시 후 다시 시도해 주세요.');return}setBuying(true);try{const purchase=await purchaseDiamondPack(pack,accountId);const requestId=crypto.randomUUID();purchaseRequest.current=requestId;if(!send('iapPurchase',{productId:pack.id,purchaseToken:purchase.purchaseToken,orderId:purchase.orderId,requestId,storeVersion:save.revision??0}))throw Error('구매 검증 서버에 연결하지 못했어요.');setPending(true);}catch(error){purchaseRequest.current=null;setPurchaseError(error instanceof Error?error.message:'구매를 완료하지 못했어요.');}finally{setBuying(false)}};
 useEffect(()=>{
  if(!result)return;let seen:string[]=[];try{const stored=JSON.parse(sessionStorage.getItem('logos-seen-store-results')??'[]');if(Array.isArray(stored))seen=stored.filter((id:unknown)=>typeof id==='string')}catch{}
  if(seen.includes(result.requestId)||sessionStorage.getItem('logos-seen-loot')===result.requestId)return;
  const request=pendingRequest.current,source=result.source??(request?.id===result.requestId?request.source:'redeem');
  sessionStorage.setItem('logos-seen-store-results',JSON.stringify([...seen,result.requestId].slice(-40)));
  setPending(false);if(result.requestId===adTicket?.ticket)setAdPending(false);pendingRequest.current=null;setActive({...result,source,box:result.box??request?.box});
 },[result,adTicket?.ticket]);
 useEffect(()=>{if(!pending)return;const timer=setTimeout(()=>{setPending(false);pendingRequest.current=null},8000);return()=>clearTimeout(timer)},[pending]);
 const request=(type:string,extra:Record<string,unknown>)=>{if(pendingRequest.current)return;void warmGameSfx();const requestId=crypto.randomUUID();pendingRequest.current={id:requestId,source:type==='storeOpen'||type==='storeOpenFree'?'box':'redeem',box:typeof extra.box==='string'?extra.box:undefined};if(send(type,{...extra,storeVersion:save?.revision??0,requestId}))setPending(true);else pendingRequest.current=null;};
 return <section className={'hub-page hub-shop'+(zone==='memberships'?' hub-membership-shop':'')} aria-label="상점"><div className="store-topline"><div className="hub-page-heading"><div><h1>상점</h1></div></div></div>{superUser&&<small className="store-super-note">슈퍼계정 · 표시 가격과 관계없이 비용 면제</small>}<div className="shop-tabs" role="tablist" aria-label="상점 상품">
  {SHOP_TABS.map(([key,label],index)=><button key={key} id={`shop-tab-${key}`} type="button" role="tab"
   aria-controls="shop-products" aria-selected={zone===key} tabIndex={zone===key?0:-1} onClick={()=>setZone(key)}
   onKeyDown={event=>{
    const next=event.key==='ArrowRight'?(index+1)%SHOP_TABS.length:event.key==='ArrowLeft'?(index+SHOP_TABS.length-1)%SHOP_TABS.length:event.key==='Home'?0:event.key==='End'?SHOP_TABS.length-1:-1;
    if(next<0)return;
    event.preventDefault();
    const target=SHOP_TABS[next][0];
    setZone(target);document.getElementById(`shop-tab-${target}`)?.focus();
   }}>{label}</button>)}
 </div>
 <div id="shop-products" role="tabpanel" aria-labelledby={`shop-tab-${zone}`}>
 {zone==='tickets'&&<div className="diamond-pack-grid ticket-pack-grid">{(['mini','silver','gold','platinum','diamond'] as Ticket[]).map(id=>{
  const label=id==='mini'?'미니게임':MATCH_TIERS[id].label,price=id==='mini'?MINI_TICKET_PRICE:MATCH_TIERS[id].price;
  return <article key={id}><img className="diamond-pack-art" src={`/shop/tickets/${id}.webp`} alt="" draggable={false}/><h3>{label} 티켓</h3><button type="button" aria-label={`${label} 티켓 1장 구매 · ${price.toLocaleString()} 골드`} disabled={!connected||!save||save.gold<price} onClick={()=>send('buyTicket',{ticket:id,revision:save?.revision??0})}><CurrencyIcon currency="coin"/>{price.toLocaleString()}</button></article>;
 })}</div>}
 {iosStore&&(zone==='memberships'||zone==='diamonds')&&accountId&&<button className="hub-pill" disabled={!connected||buying} onClick={()=>{setPurchaseError(null);void recoverApple(true)}}>미완료 구매 복구</button>}
 {zone==='memberships'&&<div className="commerce-products membership-products">{(Object.keys(MEMBERSHIPS) as MembershipId[]).map(id=>{
  const plan=MEMBERSHIPS[id],active=membership?.id===id&&membership.endAt>now,otherActive=membership&&membership.endAt>now&&membership.id!==id;
  return <article key={id} aria-label={plan.label}>
   <img className="membership-art" src={`/shop/memberships/${id.slice('membership_'.length)}.webp`} alt="" draggable={false}/>
   <div className="membership-benefits">
    <strong><img src="/shop/tickets/silver.webp" alt=""/>매일 실버 티켓 {plan.silver}장</strong>
    <small>광고 제거 · 30일 · 자동 갱신 없음</small>
    {active&&<small>{new Date(membership.endAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})}까지 이용 중</small>}
   </div>
   <button disabled={(iosStore?!applePrices[id]:!membershipSales||!purchaseReady)||!accountId||!connected||buying||pending||Boolean(otherActive)} onClick={()=>void buyDiamond({id})}>{iosStore?(applePrices[id]??'구매 준비 중'):`${plan.won.toLocaleString('ko-KR')}원`}</button>
   {!iosStore&&(!membershipSales||!purchaseReady)&&<small>결제 준비 중</small>}
  </article>;
 })}</div>}
 {physical&&createPortal(<div className="hub-modal-backdrop overlaid-hub" onClick={event=>{if(event.target===event.currentTarget)setPhysical(false)}}><section className="home-activity-panel physical-card-shop" onKeyDown={event=>{if(event.key==='Escape')setPhysical(false)}} role="dialog" aria-modal="true" aria-label="실물 그래머 카드"><img className="physical-card-banner" src="/shop/grammar-card-banner.webp" alt="그래머 카드 13,500원 · 나로 멤버십 6개월 증정"/>
 {!nativePlatform()&&<p>구매 후 <a href="/support.html">고객지원</a>으로 구매 증빙을 보내 주세요.</p>}
 <div className="store-zones"><a href="https://product.kyobobook.co.kr/detail/S000001616490" target={nativePlatform()?'_self':'_blank'} rel="noopener noreferrer" onClick={event=>{if(nativePlatform()&&!window.LogosNative){event.preventDefault();void Browser.open({url:event.currentTarget.href});}}}>교보문고</a><a href="https://www.aladin.co.kr/shop/wproduct.aspx?ItemId=101109557" target={nativePlatform()?'_self':'_blank'} rel="noopener noreferrer" onClick={event=>{if(nativePlatform()&&!window.LogosNative){event.preventDefault();void Browser.open({url:event.currentTarget.href});}}}>알라딘</a><a href="https://www.google.com/search?q=영어와+함께하는+Grammar+Card" target={nativePlatform()?'_self':'_blank'} rel="noopener noreferrer" onClick={event=>{if(nativePlatform()&&!window.LogosNative){event.preventDefault();void Browser.open({url:event.currentTarget.href});}}}>판매처 검색</a></div></section></div>,document.body)}
 {pending&&<p role="status">처리 중…</p>}{adError&&<p role="alert">{adError}</p>}{purchaseNotice&&<p role="status">{purchaseNotice}</p>}{purchaseError&&<p role="alert">{purchaseError}</p>}{buying&&<p role="status">{iosStore?'App Store':'Google Play'} 결제 처리 중…</p>}<div className="store-box-grid store-box-rows" hidden={zone!=='boxes'}>{BOXES.filter(box=>box.id!=='gold').map(box=>{const timed=box.id!=='diamond',nextAt=save?.freeBoxAt?.[box.id as FreeBox]??0,freeReady=timed&&now>=nextAt,wait=freeBoxWait(nextAt,now);return <article key={box.id} data-box={box.id} style={{'--box-color':box.color} as CSSProperties}><h2>{box.name}</h2><button className="store-rates" onClick={()=>setRates(box.id)}>획득 확률 ⓘ</button><img src={boxArt(box.id)} alt={box.name}/><div className="store-open-options paid-only"><div className="store-offers">{timed&&<small className="store-box-timer">{freeReady?'무료':wait.replace(' 후 무료 오픈',' 남음')}</small>}{timed&&(freeReady?<button className="store-free-open" aria-label={box.name+' 무료 1회'} disabled={!connected||!save||pending||adPending} onClick={()=>request('storeOpenFree',{box:box.id,count:1})}><b>무료 1회</b></button>:<button className="store-ad-open" aria-label={`${box.name} 광고 보고 열기, 오늘 ${adRemaining(save?.adUsage,now)}회 남음`} disabled={!connected||!save||pending||adPending||!adEnabled||(iosStore&&!nativeAdReady)||adRemaining(save?.adUsage,now)===0} title={!adEnabled||iosStore&&!nativeAdReady?'광고 준비 중':undefined} onClick={()=>requestAd(box.id as 'silver'|'gold')}><span className="store-ad-open-main"><img src="/brand-ui/ad-reward-icon.png" alt="" aria-hidden="true"/><b>{adPending?'광고 진행 중':'광고 보고 열기'}</b></span><small>오늘 {adRemaining(save?.adUsage,now)}/{AD_DAILY_LIMIT}회</small></button>)}{box.offers.map(offer=><button key={offer.count} disabled={!connected||!save||pending||adPending||(!superUser&&save[box.currency]<offer.cost)} onClick={()=>request('storeOpen',{box:box.id,count:offer.count})}><b>{offer.count}회 오픈</b><small><CurrencyIcon currency={box.currency==='gold'?'coin':'diamond'}/>{offer.cost.toLocaleString()}</small></button>)}</div></div></article>})}</div><div hidden={zone!=='diamonds'}><h2 className="store-subtitle">다이아몬드</h2><div className="diamond-pack-grid">{DIAMOND_PACKS.map(pack=><article key={pack.amount}><img className="diamond-pack-art" data-amount={pack.amount} src={DIAMOND_PACK_IMAGES[pack.amount]} alt={`다이아몬드 ${pack.amount.toLocaleString()}개`} draggable={false}/><h3>다이아몬드 {pack.amount.toLocaleString()}개</h3><button disabled={buying||pending||(iosStore&&!applePrices[pack.id])} onClick={()=>void buyDiamond(pack)}>{iosStore?(applePrices[pack.id]??'구매 준비 중'):`₩${pack.won.toLocaleString()}`}</button></article>)}</div></div><div hidden={zone!=='exchange'}><h2 className="store-subtitle">교환소</h2><div className="exchange-tabs" role="tablist" aria-label="별가루 교환 카테고리">{EXCHANGE_CATEGORIES.map(([id,label])=><button role="tab" aria-selected={category===id} key={id} onClick={()=>setCategory(id)}>{label}</button>)}</div><div className="dust-grid">{COSMETICS.filter(item=>item.type===category).map(item=>{const owned=save?.owned.includes(item.id),equipped=save&&isEquipped(save,item);return <article key={item.id}>{item.type==='frame'?<button type="button" className="frame-preview-trigger" aria-label={`${item.name} 프레임 크게 보기`} onClick={event=>{event.currentTarget.focus({preventScroll:true});setFramePreview(item.id)}}><CosmeticArt image={item.image} name={item.name}/></button>:<button type="button" className="cosmetic-preview-trigger" aria-label={`${item.name} 미리보기`} onClick={event=>{event.currentTarget.focus({preventScroll:true});setPreview(item)}}><CosmeticArt image={item.image} name={item.name}/></button>}{item.type!=='frame'&&<b>{item.name}</b>}{owned&&<small className="cosmetic-price">{('basic'in item&&item.basic)||['character-naro','board-classic','background-garden'].includes(item.id)?'기본 제공':<><DustIcon/>{dustPrice(item.type)}</>}</small>}{equipped?<button disabled>장착 중</button>:owned?<button disabled={!connected||pending} onClick={()=>send('storeEquip',{id:item.id})}>장착하기</button>:<button aria-label={`✧ ${dustPrice(item.type)}`} disabled={!save||save.dust<dustPrice(item.type)||pending||!connected} onClick={()=>request('storeRedeem',{id:item.id})}><DustIcon/>{dustPrice(item.type)}</button>}</article>})}</div></div>
 {preview&&<CosmeticPreview item={preview} onClose={closePreview}/>}
 </div>
 {zone==='memberships'&&<button type="button" className="shop-physical-banner" aria-label="실물 그래머 카드 상품 보기" aria-haspopup="dialog" onClick={()=>setPhysical(true)}>
  <img src="/shop/grammar-card-banner.webp" alt="" draggable={false}/>
 </button>}
 {framePreview&&<FramePreview frameId={framePreview} profileId={save?.profile} onClose={closePreview}/>}
 {rates&&<div className="community-backdrop" onClick={event=>{if(event.target===event.currentTarget)setRates(null)}}><section role="dialog" aria-label="상자 확률" aria-modal="true" className="community-modal"><h2>{BOXES.find(b=>b.id===rates)?.name} 확률</h2>{LOOT_WEIGHTS.map((w,i)=><p key={w.type}>{w.name} <b>{BOX_WEIGHTS[rates as keyof typeof BOX_WEIGHTS][i]}%</b></p>)}<p>별가루({BOXES.find(b=>b.id===rates)?.name.replace(' 박스','')}) : {BOX_DUST[rates as keyof typeof BOX_DUST].min}~{BOX_DUST[rates as keyof typeof BOX_DUST].max}개.</p><button onClick={()=>setRates(null)}>확인</button></section></div>}
 {active&&<StoreRewardModal key={active.requestId} result={active} onClose={()=>setActive(null)}/>}
 </section>;
}
