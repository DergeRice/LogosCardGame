/** Runtime injected by the dedicated Unity WebView scene; absent in browsers/Capacitor. */
export {};
declare global {
 interface Window {
  LogosNative?: {
   platform:'android'|'ios';
   request(method:'capabilities'):Promise<{success:true;purchaseEnabled:boolean;adReady:boolean}>;
   request(method:'purchase',args:{productId:'diamonds_100'|'diamonds_300'|'diamonds_1000'|'diamonds_3000';accountHash:string}):Promise<{success:true;status?:'deferred';productId:string;purchaseToken?:string;receipt?:string;signedTransaction?:string;transactionId:string}>;
   request(method:'products'):Promise<{success:true;products:{id:string;price:string}[]}>;
   request(method:'pendingPurchases'):Promise<{success:true}>;
   request(method:'confirmPurchase',args:{transactionId:string}):Promise<{success:true}>;
   request(method:'rewarded',args:{box:'silver'|'gold';rewardTicket:string}):Promise<{success:true;rewarded:true;box:'silver'|'gold'}>;
  };
 }
}
