import './commerce.css';
import {useLocale} from './Language.js';
import {DIAMOND_PACK_IMAGES} from '../shared/art.js';
import {CurrencyIcon} from './CurrencyIcon.js';
import {freeBoxWait,type FreeBox} from '../shared/freeBoxes.js';
import {CosmeticPreview} from './CosmeticPreview.js';
import {DustIcon} from './DustIcon.js';
import {FramePreview} from './FramePreview.js';
import {boxArt} from './hubArt.js';
import {CosmeticArt} from './CosmeticArt.js';
import {StoreRewardModal} from './StoreRewardModal.js';
import {isPlan} from '../shared/plans.js';
import {purchaseStoreKit,settleStoreKit,storeKitStatus} from './storeKitPurchase.js';
import {warmGameSfx} from './gameSfx.js';
import {playBillingReady,purchaseDiamondPack} from './nativePurchase.js';
import {useCallback,useEffect,useState,useRef,type CSSProperties} from 'react';
import {BOXES,BOX_WEIGHTS,BOX_DUST,dustPrice,COSMETICS,DIAMOND_PACKS,LOOT_WEIGHTS,EXCHANGE_CATEGORIES,isEquipped,type HubSave} from '../shared/store.js';
import type {StoreResult} from '../shared/community.js';
import './store-community.css';

const SHOP_TABS=[['boxes','박스'],['diamonds','재화'],['exchange','교환소'],['plans','플랜 변경']] as const;
type ShopTab=typeof SHOP_TABS[number][0];

export function StorePanel({plans,restricted,initialTab,accountId,save,result,send,connected,superUser=false,serverNow}:{plans:React.ReactNode;restricted?:boolean;initialTab?:ShopTab;accountId:string;serverNow?:number;superUser?:boolean;save:HubSave|null;result:StoreResult|null;send:(type:string,extra?:Record<string,unknown>)=>boolean;connected:boolean}){
 const lang=useLocale();
 const [zone,setZone]=useState<ShopTab>(initialTab??'boxes');
 const [clock,setClock]=useState(()=>performance.now()),anchor=useRef({server:serverNow??Date.now(),local:performance.now()});useEffect(()=>{anchor.current={server:serverNow??Date.now(),local:performance.now()};setClock(performance.now())},[serverNow]);useEffect(()=>{const update=()=>setClock(performance.now()),timer=setInterval(update,1000);document.addEventListener('visibilitychange',update);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}},[]);const now=anchor.current.server+clock-anchor.current.local;
 const [framePreview,setFramePreview]=useState<string|null>(null),[preview,setPreview]=useState<typeof COSMETICS[number]|null>(null);const closePreview=useCallback(()=>{setFramePreview(null);setPreview(null)},[]);
 const [category,setCategory]=useState<typeof EXCHANGE_CATEGORIES[number][0]>('character');const pendingRequest=useRef<{id:string;source:'box'|'redeem';box?:string}|null>(null);
 const purchaseRequest=useRef<string|null>(null);
 const [pending,setPending]=useState(false),[active,setActive]=useState<StoreResult|null>(null),[rates,setRates]=useState<string|null>(null),[purchaseError,setPurchaseError]=useState<string|null>(null),[buying,setBuying]=useState(false);
 const [purchaseReady,setPurchaseReady]=useState(false);
 const iosStore=window.LogosNative?.platform==='ios';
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
   for(const item of transactions.filter(row=>!isPlan(row.productId)))try{await settleStoreKit(sendRef.current,accountId,item.productId,item.transactionId);}catch(error){failure=error;}
   if(failure)throw failure;
  }catch(error){if(manual)setPurchaseError(error instanceof Error?error.message:'구매 복구에 실패했어요.');}
  finally{recovering.current=false;}
 },[iosStore,accountId,connected]);
 useEffect(()=>{
  if(!iosStore||!connected||!accountId){setApplePrices({});return;}
  let live=true;
  const refresh=()=>{if(!document.hidden)void recoverApple();};
  const load=()=>void storeKitStatus(sendRef.current).then(async status=>{
   if(!status.enabled||!live)return;
   refresh();
   const {prices}=await window.LogosNative!.request('storeKitProducts');
   if(live)setApplePrices(prices);
  }).catch(()=>{});
  load();addEventListener('logos-native-ready',load);
  const timer=setInterval(refresh,20000);
  addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{live=false;clearInterval(timer);removeEventListener('logos-native-ready',load);removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[iosStore,connected,accountId,recoverApple]);
 useEffect(()=>{let live=true;const refresh=()=>{void playBillingReady().then(ready=>{if(live)setPurchaseReady(ready)});};refresh();const timer=setInterval(refresh,3000);addEventListener('logos-native-ready',refresh);addEventListener('focus',refresh);return()=>{live=false;clearInterval(timer);removeEventListener('logos-native-ready',refresh);removeEventListener('focus',refresh)}},[]);
 useEffect(()=>{const complete=(event:Event)=>{const result=(event as CustomEvent<{amount:number;duplicate:boolean}>).detail;if(!(result.amount>0))return;purchaseRequest.current=null;setPending(false);setPurchaseError(null);setPurchaseNotice(result.duplicate?'이미 지급된 구매예요.':`다이아몬드 ${result.amount.toLocaleString()}개가 지급됐어요.`)};addEventListener('logos-iap-result',complete);return()=>removeEventListener('logos-iap-result',complete)},[]);
 useEffect(()=>{const failed=(event:Event)=>{const detail=(event as CustomEvent<{requestId?:string;message:string}>).detail;if(!purchaseRequest.current||detail.requestId!==purchaseRequest.current)return;purchaseRequest.current=null;setPending(false);setPurchaseError(detail.message)};addEventListener('logos-iap-error',failed);return()=>removeEventListener('logos-iap-error',failed)},[]);
 useEffect(()=>{if(!pending||!purchaseRequest.current)return;const timer=setTimeout(()=>{purchaseRequest.current=null;setPending(false);setPurchaseError('구매 확인이 지연되고 있어요. 결제 내역을 확인하고 다시 구매하기 전에 고객지원에 문의해 주세요.');},45000);return()=>clearTimeout(timer)},[pending]);
 const [purchaseNotice,setPurchaseNotice]=useState<string|null>(null);
 const buyDiamond=async(pack:{id:typeof DIAMOND_PACKS[number]['id']})=>{if(buying||pending||appleBusy.current)return;setPurchaseError(null);setPurchaseNotice(null);if(iosStore){if(!accountId||!connected||!applePrices[pack.id])return;appleBusy.current=true;setBuying(true);try{if(!await purchaseStoreKit(send,accountId,pack.id))setPurchaseNotice('Apple 구매 승인을 기다리는 중이에요. 승인 후 구매 복구에서 확인할 수 있어요.')}catch(error){setPurchaseError(error instanceof Error?error.message:'구매를 완료하지 못했어요.')}finally{appleBusy.current=false;setBuying(false)}return;}if(!accountId||!connected||!save){setPurchaseError('구매 전에 Google 계정으로 로그인하고 서버에 연결해 주세요.');return}if(!purchaseReady){setPurchaseError('Google Play 결제를 준비 중이에요. 잠시 후 다시 시도해 주세요.');return}setBuying(true);try{const purchase=await purchaseDiamondPack(pack,accountId);const requestId=crypto.randomUUID();purchaseRequest.current=requestId;if(!send('iapPurchase',{productId:pack.id,purchaseToken:purchase.purchaseToken,orderId:purchase.orderId,requestId,storeVersion:save.revision??0}))throw Error('구매 검증 서버에 연결하지 못했어요.');setPending(true);}catch(error){purchaseRequest.current=null;setPurchaseError(error instanceof Error?error.message:'구매를 완료하지 못했어요.');}finally{setBuying(false)}};
 useEffect(()=>{
  if(!result)return;let seen:string[]=[];try{const stored=JSON.parse(sessionStorage.getItem('logos-seen-store-results')??'[]');if(Array.isArray(stored))seen=stored.filter((id:unknown)=>typeof id==='string')}catch{}
  if(seen.includes(result.requestId)||sessionStorage.getItem('logos-seen-loot')===result.requestId)return;
  const request=pendingRequest.current,source=result.source??(request?.id===result.requestId?request.source:'redeem');
  sessionStorage.setItem('logos-seen-store-results',JSON.stringify([...seen,result.requestId].slice(-40)));
  setPending(false);pendingRequest.current=null;setActive({...result,source,box:result.box??request?.box});
 },[result]);
 useEffect(()=>{if(!pending)return;const timer=setTimeout(()=>{setPending(false);pendingRequest.current=null},8000);return()=>clearTimeout(timer)},[pending]);
 const request=(type:string,extra:Record<string,unknown>)=>{if(pendingRequest.current)return;void warmGameSfx();const requestId=crypto.randomUUID();pendingRequest.current={id:requestId,source:type==='storeOpen'||type==='storeOpenFree'?'box':'redeem',box:typeof extra.box==='string'?extra.box:undefined};if(send(type,{...extra,storeVersion:save?.revision??0,requestId}))setPending(true);else pendingRequest.current=null;};
 return <section className="hub-page hub-shop" aria-label="상점"><div className="store-topline"><div className="hub-page-heading"><div><h1>상점</h1></div></div></div>{superUser&&<small className="store-super-note">슈퍼계정 · 표시 가격과 관계없이 비용 면제</small>}<div className="shop-tabs" role="tablist" aria-label="상점 상품">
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
 {zone==='plans'?plans:restricted?<div className="plan-restricted"><p>프리미엄 플랜 구독 시 사용 가능</p><button className="hub-pill" onClick={()=>setZone('plans')}>플랜 변경</button></div>:<>
 {iosStore&&zone==='diamonds'&&accountId&&<button className="hub-pill" disabled={!connected||buying} onClick={()=>{setPurchaseError(null);void recoverApple(true)}}>미완료 구매 복구</button>}
 {pending&&<p role="status">처리 중…</p>}{purchaseNotice&&<p role="status">{purchaseNotice}</p>}{purchaseError&&<p role="alert">{purchaseError}</p>}{buying&&<p role="status">{iosStore?'App Store':'Google Play'} 결제 처리 중…</p>}<div className="store-box-grid store-box-rows" hidden={zone!=='boxes'}>{BOXES.filter(box=>box.id!=='gold').map(box=>{const timed=box.id!=='diamond',nextAt=save?.freeBoxAt?.[box.id as FreeBox]??0,freeReady=timed&&now>=nextAt,wait=freeBoxWait(nextAt,now);return <article key={box.id} data-box={box.id} style={{'--box-color':box.color} as CSSProperties}><h2>{box.name}</h2><button className="store-rates" onClick={()=>setRates(box.id)}>획득 확률 ⓘ</button><img src={boxArt(box.id)} alt={box.name}/><div className="store-open-options paid-only"><div className="store-offers">{timed&&<small className="store-box-timer">{freeReady?'무료':wait.replace(' 후 무료 오픈',' 남음')}</small>}{timed&&(freeReady?<button className="store-free-open" aria-label={box.name+' 무료 1회'} disabled={!connected||!save||pending} onClick={()=>request('storeOpenFree',{box:box.id,count:1})}><b>무료 1회</b></button>:null)}{box.offers.map(offer=><button key={offer.count} disabled={!connected||!save||pending||(!superUser&&save[box.currency]<offer.cost)} onClick={()=>request('storeOpen',{box:box.id,count:offer.count})}><b>{lang==='en'?'Open ×'+offer.count:lang==='ja'?offer.count+'回開ける':lang==='zh-TW'?'開啟 '+offer.count+' 次':offer.count+'회 오픈'}</b><small><CurrencyIcon currency={box.currency==='gold'?'coin':'diamond'}/>{offer.cost.toLocaleString()}</small></button>)}</div></div></article>})}</div><div hidden={zone!=='diamonds'}><h2 className="store-subtitle">다이아몬드</h2><div className="diamond-pack-grid">{DIAMOND_PACKS.map(pack=><article key={pack.amount}><img className="diamond-pack-art" data-amount={pack.amount} src={DIAMOND_PACK_IMAGES[pack.amount]} alt={`다이아몬드 ${pack.amount.toLocaleString()}개`} draggable={false}/><h3>다이아몬드 {pack.amount.toLocaleString()}개</h3><button disabled={buying||pending||(iosStore&&!applePrices[pack.id])} onClick={()=>void buyDiamond(pack)}>{iosStore?(applePrices[pack.id]??'구매 준비 중'):`₩${pack.won.toLocaleString()}`}</button></article>)}</div></div><div hidden={zone!=='exchange'}><h2 className="store-subtitle">교환소</h2><div className="exchange-tabs" role="tablist" aria-label="별가루 교환 카테고리">{EXCHANGE_CATEGORIES.map(([id,label])=><button role="tab" aria-selected={category===id} key={id} onClick={()=>setCategory(id)}>{label}</button>)}</div><div className="dust-grid">{COSMETICS.filter(item=>item.type===category).map(item=>{const owned=save?.owned.includes(item.id),equipped=save&&isEquipped(save,item);return <article key={item.id}>{item.type==='frame'?<button type="button" className="frame-preview-trigger" aria-label={`${item.name} 프레임 크게 보기`} onClick={event=>{event.currentTarget.focus({preventScroll:true});setFramePreview(item.id)}}><CosmeticArt image={item.image} name={item.name}/></button>:<button type="button" className="cosmetic-preview-trigger" aria-label={`${item.name} 미리보기`} onClick={event=>{event.currentTarget.focus({preventScroll:true});setPreview(item)}}><CosmeticArt image={item.image} name={item.name}/></button>}{item.type!=='frame'&&<b>{item.name}</b>}{owned&&<small className="cosmetic-price">{('basic'in item&&item.basic)||['character-naro','board-classic','background-garden'].includes(item.id)?'기본 제공':<><DustIcon/>{dustPrice(item.type)}</>}</small>}{equipped?<button disabled>장착 중</button>:owned?<button disabled={!connected||pending} onClick={()=>send('storeEquip',{id:item.id})}>장착하기</button>:<button aria-label={`✧ ${dustPrice(item.type)}`} disabled={!save||save.dust<dustPrice(item.type)||pending||!connected} onClick={()=>request('storeRedeem',{id:item.id})}><DustIcon/>{dustPrice(item.type)}</button>}</article>})}</div></div>
 {preview&&<CosmeticPreview item={preview} onClose={closePreview}/>}
 </>}
 </div>
 {framePreview&&<FramePreview frameId={framePreview} profileId={save?.profile} onClose={closePreview}/>}
 {rates&&<div className="community-backdrop" onClick={event=>{if(event.target===event.currentTarget)setRates(null)}}><section role="dialog" aria-label="상자 확률" aria-modal="true" className="community-modal"><h2>{BOXES.find(b=>b.id===rates)?.name} 확률</h2>{LOOT_WEIGHTS.map((w,i)=><p key={w.type}>{w.name} <b>{BOX_WEIGHTS[rates as keyof typeof BOX_WEIGHTS][i]}%</b></p>)}<p>{'별가루'} ({BOXES.find(b=>b.id===rates)?.name.replace(' 박스','')}) : {BOX_DUST[rates as keyof typeof BOX_DUST].min}~{BOX_DUST[rates as keyof typeof BOX_DUST].max}{lang==='ko'?'개.':''}</p><button onClick={()=>setRates(null)}>확인</button></section></div>}
 {active&&<StoreRewardModal key={active.requestId} result={active} onClose={()=>setActive(null)}/>}
 </section>;
}
