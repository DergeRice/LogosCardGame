import {SignJWT,decodeJwt,importPKCS8} from 'jose';
import {diamondPack} from '../shared/store.js';

type ApplePurchaseEnv={keyId:string;issuerId:string;privateKey:string;bundleId:string};
type AppleTransaction={transactionId?:string;productId?:string;bundleId?:string;environment?:string;type?:string;quantity?:number;revocationDate?:number;appAccountToken?:string;purchaseDate?:number};

async function apiToken(config:ApplePurchaseEnv){
 const now=Math.floor(Date.now()/1000),key=await importPKCS8(config.privateKey.replace(/\\n/g,'\n'),'ES256');
 return new SignJWT({bid:config.bundleId}).setProtectedHeader({alg:'ES256',kid:config.keyId,typ:'JWT'})
  .setIssuer(config.issuerId).setAudience('appstoreconnect-v1').setIssuedAt(now).setExpirationTime(now+300).sign(key);
}

async function transactionInfo(host:string,id:string,token:string){
 const response=await fetch(`https://${host}/inApps/v1/transactions/${id}`,{headers:{authorization:`Bearer ${token}`}});
 if(response.ok){const body=await response.json() as {signedTransactionInfo?:string};if(!body.signedTransactionInfo)throw Error('Apple 거래 응답이 비어 있어요.');return {jws:body.signedTransactionInfo,notFound:false};}
 const body=await response.json().catch(()=>({})) as {errorCode?:number};
 if(response.status===404&&body.errorCode===4040010)return {jws:'',notFound:true};
 throw Error(`Apple 구매 확인 실패 (${response.status})`);
}

export async function verifyApplePurchase(config:ApplePurchaseEnv,productId:string,transactionId:string,signedTransaction:string,accountId:string){
 const pack=diamondPack(productId);
 if(!pack||!/^\d{8,30}$/.test(transactionId)||signedTransaction.length<100||signedTransaction.length>20000||!accountId)throw Error('Apple 구매 정보가 잘못됐어요.');
 const token=await apiToken(config);
 let environment:'Production'|'Sandbox'='Production';
 let result=await transactionInfo('api.storekit.apple.com',transactionId,token);
 if(result.notFound){environment='Sandbox';result=await transactionInfo('api.storekit-sandbox.apple.com',transactionId,token);}
 if(result.notFound)throw Error('App Store에서 구매 거래를 찾지 못했어요.');
 // The authoritative JWS comes from Apple's authenticated Server API over TLS.
 // Never use claims decoded from the client-supplied JWS as proof of purchase.
 const apple=decodeJwt(result.jws) as AppleTransaction;
 const claimed=decodeJwt(signedTransaction) as AppleTransaction;
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(accountId)));
 const uuid=Array.from(digest.slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
 const accountToken=`${uuid.slice(0,8)}-${uuid.slice(8,12)}-${uuid.slice(12,16)}-${uuid.slice(16,20)}-${uuid.slice(20)}`;
 if(apple.bundleId!==config.bundleId||apple.productId!==productId||apple.transactionId!==transactionId||apple.environment!==environment||
    apple.type!=='Consumable'||apple.quantity!==1||apple.revocationDate||apple.appAccountToken?.toLowerCase()!==accountToken||
    claimed.transactionId!==transactionId||claimed.productId!==productId||!apple.purchaseDate||apple.purchaseDate>Date.now()+300000)
  throw Error('Apple 구매 상품, 계정 또는 상태가 일치하지 않아요.');
 return {amount:pack.amount,environment};
}
