import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {SignJWT} from 'jose';
import {verifyApplePurchase} from '../server/applePurchase.js';

const key=generateKeyPairSync('ec',{namedCurve:'P-256'}).privateKey.export({format:'pem',type:'pkcs8'}).toString();
const config={keyId:'test-key',issuerId:'test-issuer',privateKey:key,bundleId:'com.baragames.logoscardgame'};
const account='apple:test-account';
async function token(){
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(account)));
 const hex=Array.from(hash.slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
 return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
function jws(claims:Record<string,unknown>){return new SignJWT(claims).setProtectedHeader({alg:'ES256'}).sign(generateKeyPairSync('ec',{namedCurve:'P-256'}).privateKey);}
function withFetch(handler:(url:URL)=>Response|Promise<Response>,run:()=>Promise<void>){
 const original=globalThis.fetch;
 globalThis.fetch=(async input=>handler(new URL(String(input)))) as typeof fetch;
 return run().finally(()=>{globalThis.fetch=original});
}

test('Apple transaction is granted only for the authenticated account and the Apple API response',async()=>{
 const claims={transactionId:'123456789012345',productId:'diamonds_100',bundleId:config.bundleId,environment:'Production',type:'Consumable',quantity:1,appAccountToken:await token(),purchaseDate:Date.now()};
 const client=await jws({transactionId:claims.transactionId,productId:claims.productId});
 const apple=await jws(claims);
 await withFetch(()=>Response.json({signedTransactionInfo:apple}),async()=>{
  assert.deepEqual(await verifyApplePurchase(config,'diamonds_100',claims.transactionId,client,account),{amount:100,environment:'Production'});
  await assert.rejects(verifyApplePurchase(config,'diamonds_100',claims.transactionId,client,'different-account'),/계정/);
 });
 await withFetch(async()=>Response.json({signedTransactionInfo:await jws({...claims,revocationDate:Date.now()})}),async()=>{
  await assert.rejects(verifyApplePurchase(config,'diamonds_100',claims.transactionId,client,account),/상태/);
 });
});

test('Apple Sandbox is tried only after Production transaction-not-found response',async()=>{
 const claims={transactionId:'123456789012346',productId:'diamonds_300',bundleId:config.bundleId,environment:'Sandbox',type:'Consumable',quantity:1,appAccountToken:await token(),purchaseDate:Date.now()};
 const client=await jws({transactionId:claims.transactionId,productId:claims.productId});
 const apple=await jws(claims);const hosts:string[]=[];
 await withFetch(url=>{hosts.push(url.host);return url.host==='api.storekit.apple.com'?Response.json({errorCode:4040010},{status:404}):Response.json({signedTransactionInfo:apple});},async()=>{
  assert.deepEqual(await verifyApplePurchase(config,'diamonds_300',claims.transactionId,client,account),{amount:300,environment:'Sandbox'});
 });
 assert.deepEqual(hosts,['api.storekit.apple.com','api.storekit-sandbox.apple.com']);
});
