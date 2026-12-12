/** Runtime injected by the dedicated Unity WebView scene; absent in browsers/Capacitor. */
export {};
declare global {
 interface Window {
  LogosNative?: {
   platform:'android'|'ios';
   request(method:'storeKitProducts'):Promise<{prices:Record<string,string>}>;
   request(method:'storeKitPurchase',args:{productId:string;accountId:string}):Promise<{transactionId?:string;pending?:boolean}>;
   request(method:'storeKitUnfinished',args:{accountId:string}):Promise<{transactions:{transactionId:string;productId:string}[]}>;
   request(method:'storeKitFinish',args:{accountId:string;transactionId:string}):Promise<void>;
   request(method:'googleSignIn',args:{clientId:string;iosClientId?:string;nonce:string}):Promise<{credential?:string}>;
   request(method:'appleSignIn',args:{nonce:string}):Promise<{credential?:string}>;
   request(method:'capabilities'):Promise<{success:true;purchaseEnabled:boolean;adReady:boolean}>;
   request(method:'purchase',args:{productId:'diamonds_100'|'diamonds_300'|'diamonds_1000'|'diamonds_3000'|'membership_naro'|'membership_dudu'|'membership_corish';accountHash:string}):Promise<{success:true;productId:string;purchaseToken:string;receipt:string;transactionId:string}>;
   request(method:'rewarded',args:{box:'silver'|'gold';rewardTicket:string}):Promise<{success:true;rewarded:true;box:'silver'|'gold'}>;
  };
 }
}
