/** Runtime injected by the dedicated Unity WebView scene; absent in browsers/Capacitor. */
export {};
declare global {
 interface Window {
  LogosNative?: {
   platform:'android'|'ios';plansVersion?:number;
   request(method:'manageSubscriptions'|'restoreSubscriptions'):Promise<{success:boolean}>;
   request(method:'planCatalog'):Promise<{products:{id:string;price:string;trial:boolean}[]}>;
   request(method:'storeKitProducts'):Promise<{prices:Record<string,string>}>;
   request(method:'storeKitPurchase',args:{expectTrial?:boolean;productId:string;accountId:string}):Promise<{transactionId?:string;pending?:boolean}>;
   request(method:'storeKitUnfinished',args:{accountId:string}):Promise<{transactions:{transactionId:string;productId:string}[]}>;
   request(method:'storeKitFinish',args:{accountId:string;transactionId:string}):Promise<void>;
   request(method:'googleSignIn',args:{clientId:string;iosClientId?:string;nonce:string}):Promise<{credential?:string}>;
   request(method:'appleSignIn',args:{nonce:string}):Promise<{credential?:string}>;
   request(method:'capabilities'):Promise<{success:true;purchaseEnabled:boolean;adReady:boolean}>;
   request(method:'purchase',args:{expectTrial?:boolean;productId:'diamonds_100'|'diamonds_300'|'diamonds_1000'|'diamonds_3000'|'grammar_monthly'|'grammar_yearly';accountHash:string}):Promise<{success:true;productId:string;purchaseToken:string;receipt:string;transactionId:string}>;
   request(method:'rewarded',args:{box:'silver'|'gold';rewardTicket:string}):Promise<{success:true;rewarded:true;box:'silver'|'gold'}>;
  };
 }
}
