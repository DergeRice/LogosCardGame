import {Capacitor,registerPlugin} from '@capacitor/core';
import type {DiamondPack} from '../shared/store.js';

type NativePlayBilling={
 purchase(options:{productId:string}):Promise<{productId:string;purchaseToken:string;orderId?:string}>;
 products(options:{productIds:string[]}):Promise<{products:{productId:string;formattedPrice:string}[]}>;
};
const PlayBilling=registerPlugin<NativePlayBilling>('PlayBilling');
const capacitorBilling=()=>Capacitor.getPlatform()==='android'&&Capacitor.isNativePlatform()&&import.meta.env.VITE_PLAY_IAP_ENABLED==='true';
export class DeferredPurchaseError extends Error { constructor(){super('구매 승인을 기다리고 있어요. 승인 후 자동으로 지급을 확인합니다.')} }
export const canUsePlayBilling=()=>capacitorBilling()||window.LogosNative?.platform==='android'||window.LogosNative?.platform==='ios';
export async function playBillingReady(){
 if(capacitorBilling())return true;
 if(!window.LogosNative)return false;
 try{return (await window.LogosNative.request('capabilities')).purchaseEnabled===true}catch{return false}
}
export async function iosProductPrices(){
 if(window.LogosNative?.platform!=='ios')return {} as Record<string,string>;
 const result=await window.LogosNative.request('products');
 return Object.fromEntries(result.products.filter(p=>p.price).map(p=>[p.id,p.price]));
}
export async function confirmIosPurchase(transactionId:string){
 if(window.LogosNative?.platform==='ios')await window.LogosNative.request('confirmPurchase',{transactionId});
}
export async function requestPendingIosPurchases(){
 if(window.LogosNative?.platform==='ios')await window.LogosNative.request('pendingPurchases');
}
export async function purchaseDiamondPack(pack:DiamondPack,accountId:string){
 if(!canUsePlayBilling())throw Error('앱 스토어 결제는 Android 또는 iPhone 앱에서 이용할 수 있어요.');
 if(!accountId)throw Error('구매 전 계정으로 로그인해 주세요.');
 const accountHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(accountId))),b=>b.toString(16).padStart(2,'0')).join('');
 const purchase=window.LogosNative
  ? await window.LogosNative.request('purchase',{productId:pack.id,accountHash})
  : await PlayBilling.purchase({productId:pack.id});
 if('status'in purchase&&purchase.status==='deferred')throw new DeferredPurchaseError();
 if(purchase.productId!==pack.id)throw Error('구매 상품 정보가 일치하지 않아요.');
 if(window.LogosNative?.platform==='ios'){
  if(!('signedTransaction'in purchase)||!purchase.signedTransaction||!purchase.transactionId)throw Error('Apple 거래 정보를 확인하지 못했어요.');
  return {store:'apple' as const,productId:pack.id,transactionId:purchase.transactionId,signedTransaction:purchase.signedTransaction};
 }
 if(!purchase.purchaseToken)throw Error('Google Play 구매 정보를 확인하지 못했어요.');
 return {store:'google' as const,productId:pack.id,purchaseToken:purchase.purchaseToken,orderId:'transactionId' in purchase?purchase.transactionId:purchase.orderId};
}
