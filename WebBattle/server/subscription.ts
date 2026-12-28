import {decodeJwt} from 'jose';
import {appleLookup,type AppleStoreConfig} from './appleStorePurchase.js';
import {playAccessToken} from './googlePlayPurchase.js';
import {isPlan,type Subscription,type PlanId} from '../shared/plans.js';

// Stored only in the private account record. Never send a token to another client or to audit.
export type Receipt={platform:Subscription['platform'];reference:string;product:PlanId;checkedAt:number;sandbox?:boolean};
const invalid=()=>Error('구독 상품 또는 결제 계정을 확인할 수 없어요.');
type PlayStatus={
 subscriptionState?:string;acknowledgementState?:string;testPurchase?:unknown;
 externalAccountIdentifiers?:{obfuscatedExternalAccountId?:string};
 lineItems?:{productId?:string;expiryTime?:string;offerDetails?:{basePlanId?:string};offerPhase?:{freeTrial?:unknown};autoRenewingPlan?:{autoRenewEnabled?:boolean;priceStepUpConsentDetails?:{state?:string;consentDeadlineTime?:string}}}[];
};
export function playEntitlement(status:PlayStatus,product:PlanId,hash:string,allowTest=false):Subscription{
 const items=status.lineItems,line=items?.[0],state=status.subscriptionState;
 if(!state||!hash||status.externalAccountIdentifiers?.obfuscatedExternalAccountId!==hash||
  (status.testPurchase!=null&&!allowTest)||items?.length!==1||!line?.autoRenewingPlan||
  line.productId!==product||line.offerDetails?.basePlanId!=='standard')throw invalid();
 const expiry=Date.parse(line.expiryTime??'');
 if(!Number.isFinite(expiry)||state==='SUBSCRIPTION_STATE_PENDING')throw invalid();
 const valid=['SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD','SUBSCRIPTION_STATE_CANCELED'].includes(state);
 const step=line.autoRenewingPlan.priceStepUpConsentDetails;
 const deadline=Date.parse(step?.consentDeadlineTime??'');
 const renews=valid&&state!=='SUBSCRIPTION_STATE_CANCELED'&&line.autoRenewingPlan.autoRenewEnabled===true;
 return {platform:'android',product,expiresAt:valid?expiry:0,renews,
  ...(valid&&line.offerPhase?.freeTrial!=null?{storeTrial:true}:{}),
  ...(renews&&step?.state==='PENDING'&&Number.isFinite(deadline)?{consentDueAt:deadline}:{})};
}
type AppleStatus={bundleId?:string;environment?:string;data?:{subscriptionGroupIdentifier?:string;lastTransactions?:{
 status?:number;originalTransactionId?:string;signedTransactionInfo?:string;signedRenewalInfo?:string;
}[]}[]};
export function appleEntitlement(body:AppleStatus,config:AppleStoreConfig,account:string,original?:string){
 const env=config.sandbox?'Sandbox':'Production';
 if(body.bundleId!==config.bundleId||body.environment!==env)throw invalid();
 const group=body.data?.find(g=>g.subscriptionGroupIdentifier==='22765464');
 for(const row of group?.lastTransactions??[]){
  if(!row.signedTransactionInfo||!row.signedRenewalInfo||!row.originalTransactionId||!row.status)continue;
  if(original&&row.originalTransactionId!==original)continue;
  // Both signed fields come from our own authenticated HTTPS request to Apple.
  const tx=decodeJwt(row.signedTransactionInfo),renewal=decodeJwt(row.signedRenewalInfo);
  if(tx.bundleId!==config.bundleId||tx.environment!==env||tx.originalTransactionId!==row.originalTransactionId||
   renewal.originalTransactionId!==row.originalTransactionId||tx.type!=='Auto-Renewable Subscription'||
   tx.inAppOwnershipType!=='PURCHASED'||typeof tx.appAccountToken!=='string'||tx.appAccountToken.toLowerCase()!==account.toLowerCase()||
   !isPlan(tx.productId)||typeof tx.expiresDate!=='number')continue;
  const valid=(row.status===1||row.status===4)&&!tx.revocationDate&&!tx.isUpgraded;
  const expiry=row.status===4&&typeof renewal.gracePeriodExpiresDate==='number'?renewal.gracePeriodExpiresDate:tx.expiresDate;
  return {reference:row.originalTransactionId,subscription:{product:tx.productId,platform:'ios',expiresAt:valid?expiry:0,renews:valid&&renewal.autoRenewStatus===1,
   ...(valid&&tx.offerDiscountType==='FREE_TRIAL'?{storeTrial:true}:{})} satisfies Subscription};
 }
 throw invalid();
}
const base='https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.baragames.logoscardgame/purchases/';
export async function checkReceipt(receipt:Receipt,account:string,config:{apple?:AppleStoreConfig;google?:string;allowTest:boolean},refresh:boolean):Promise<{receipt:Receipt;subscription:Subscription;acknowledge?:()=>Promise<void>}>{
 const {reference,product}=receipt;
 if(receipt.platform==='ios'){
  if(!config.apple||!!receipt.sandbox!==config.apple.sandbox||!/^\d{1,24}$/.test(reference))throw invalid();
  const body=await appleLookup(config.apple,'subscriptions',reference);
  const result=appleEntitlement(body as AppleStatus,config.apple,account,refresh?reference:undefined);
  if(!refresh&&result.subscription.product!==product)throw invalid();
  return {subscription:result.subscription,receipt:{...receipt,reference:result.reference,product:result.subscription.product,checkedAt:Date.now()}};
 }
 if(!config.google||reference.length<8||reference.length>4000||!/^[-a-zA-Z0-9._~+=/]+$/.test(reference))throw invalid();
 const token=encodeURIComponent(reference),headers={authorization:'Bearer '+await playAccessToken(config.google)};
 const response=await fetch(base+'subscriptionsv2/tokens/'+token,{headers,signal:AbortSignal.timeout(6000),redirect:'manual'});
 if(!response.ok)throw invalid();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(account))),b=>b.toString(16).padStart(2,'0')).join('');
 const data=await response.json() as PlayStatus;
 const subscription=playEntitlement(data,product,hash,config.allowTest);
 const acknowledge=async()=>{
  const reply=await fetch(base+'subscriptions/'+product+'/tokens/'+token+':acknowledge',{method:'POST',headers:{...headers,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(6000),redirect:'manual'});
  if(!reply.ok)throw invalid();
 };
 return {receipt:{...receipt,checkedAt:Date.now()},subscription,acknowledge:data.acknowledgementState==='ACKNOWLEDGEMENT_STATE_PENDING'&&subscription.expiresAt>Date.now()?acknowledge:undefined};
}
