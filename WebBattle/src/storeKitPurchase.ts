import {isPlan} from '../shared/plans.js';
type Send=(type:string,extra?:Record<string,unknown>)=>boolean;
type Reply={requestId?:string;enabled?:boolean;sandbox?:boolean;membership?:string;message?:string;transactionId?:string;duplicate?:boolean};

function request(send:Send,type:string,fields:Record<string,unknown>={}){
 const requestId=crypto.randomUUID();
 return new Promise<Reply>((resolve,reject)=>{
  const done=(event:Event)=>{
   const detail=(event as CustomEvent<Reply>).detail;
   if(detail.requestId!==requestId)return;
   cleanup();
   if(event.type==='logos-iap-error')reject(Error(detail.message??'구매 검증에 실패했어요.'));
   else resolve(detail);
  };
  const events=['logos-iap-response','logos-iap-result','logos-iap-error'];
  const timer=setTimeout(()=>{cleanup();reject(Error('구매 확인이 지연되고 있어요. 상점에서 구매 복구를 다시 시도해 주세요.'));},15000);
  function cleanup(){clearTimeout(timer);for(const event of events)window.removeEventListener(event,done);}
  for(const event of events)window.addEventListener(event,done);
  if(!send(type,{...fields,requestId})){cleanup();reject(Error('구매 서버에 연결하지 못했어요.'));}
 });
}

export const refreshPlan=(send:Send)=>request(send,'planRefresh');
export const storeKitStatus=(send:Send)=>request(send,'appleIapStatus');
export async function settleStoreKit(send:Send,accountId:string,productId:string,transactionId:string){
 const result=await request(send,'appleIapPurchase',{productId,transactionId});
 if(result.transactionId!==transactionId)throw Error('Apple 구매 확인 정보가 일치하지 않아요.');
 await window.LogosNative!.request('storeKitFinish',{accountId,transactionId});
 return result;
}
export async function purchaseStoreKit(send:Send,accountId:string,productId:string,expectTrial?:boolean){
 await request(send,'appleIapPreflight',{productId});
 const result=await window.LogosNative!.request('storeKitPurchase',{accountId,productId,expectTrial});
 if(result.pending)return false;
 if(!result.transactionId)throw Error('Apple 거래 정보를 받지 못했어요.');
 await settleStoreKit(send,accountId,productId,result.transactionId);
 return true;
}

// Unity's restore callback starts FetchPurchases; OnPurchasesFetched may arrive later.
export async function restorePlans(send:Send,accountId:string){
 const bridge=window.LogosNative!;
 await bridge.request('restoreSubscriptions');
 const settled=new Set<string>();
 let failure:unknown;
 for(const wait of [0,300,600,1200,2000]){
  if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
  const {transactions}=await bridge.request('storeKitUnfinished',{accountId});
  for(const row of transactions){
   if(!isPlan(row.productId)||settled.has(row.transactionId))continue;
   settled.add(row.transactionId);
   try{await settleStoreKit(send,accountId,row.productId,row.transactionId);return;}
   catch(error){failure=error;}
  }
 }
 if(failure)throw failure;
}
