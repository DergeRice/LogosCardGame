import {decodeJwt,importPKCS8,SignJWT} from 'jose';

export type AppleStoreConfig={issuer:string;keyId:string;privateKey:string;bundleId:string;sandbox:boolean};

export async function verifyAppleStorePurchase(config:AppleStoreConfig,transactionId:string,productId:string,accountId:string,request=fetch){
 if(!/^\d{1,24}$/.test(transactionId))throw Error('Apple 거래 번호가 올바르지 않아요.');
 const response=await appleLookup(config,'transactions',transactionId,request);
 const body=response as {signedTransactionInfo?:unknown};
 // Only decode the transaction delivered over TLS by Apple's authenticated server endpoint.
 // No client-supplied receipt or JWS is used as a source of truth.
 if(typeof body.signedTransactionInfo!=='string')throw Error('Apple 거래 정보가 없어요.');
 const transaction=decodeJwt(body.signedTransactionInfo);
 if(transaction.transactionId!==transactionId||transaction.bundleId!==config.bundleId||
  transaction.environment!==(config.sandbox?'Sandbox':'Production')||transaction.productId!==productId||
  transaction.type!=='Consumable'||transaction.quantity!==1||transaction.revocationDate!=null||
  transaction.inAppOwnershipType!=='PURCHASED'||
  typeof transaction.appAccountToken!=='string'||transaction.appAccountToken.toLowerCase()!==accountId.toLowerCase())
  throw Error('Apple 거래의 상품 또는 게임 계정이 일치하지 않아요.');
}

export async function appleLookup(config:AppleStoreConfig,resource:'transactions'|'subscriptions',transactionId:string,request=fetch){
 const key=await importPKCS8(config.privateKey.replace(/\\n/g,'\n'),'ES256');
 const jwt=await new SignJWT({bid:config.bundleId}).setProtectedHeader({alg:'ES256',kid:config.keyId,typ:'JWT'})
  .setIssuer(config.issuer).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('5m').sign(key);
 const hostname=config.sandbox?'api.storekit-sandbox.apple.com':'api.storekit.apple.com';
 const response=await request(`https://${hostname}/inApps/v1/${resource}/${transactionId}`,{
  headers:{Authorization:`Bearer ${jwt}`},redirect:'manual',signal:AbortSignal.timeout(6000)
 });
 if(!response.ok)throw Error('Apple에서 거래를 확인하지 못했어요. 잠시 후 구매 복구를 다시 시도해 주세요.');
 return response.json();
}
