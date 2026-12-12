import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeJwt,decodeProtectedHeader,exportPKCS8,generateKeyPair,SignJWT} from 'jose';
import {verifyAppleStorePurchase} from '../server/appleStorePurchase.js';

test('Apple server transaction verification binds product, app, environment and account',async()=>{
 const {privateKey}=await generateKeyPair('ES256',{extractable:true});
 const bundleId='com.baragames.logoscardgame',accountId='7adf443a-3bb6-45f5-a142-e8bc92c9af71';
 const config={issuer:'issuer',keyId:'KEYID',privateKey:await exportPKCS8(privateKey),bundleId,sandbox:true};
 const transaction={transactionId:'101',bundleId,environment:'Sandbox',productId:'diamonds_100',type:'Consumable',quantity:1,
  appAccountToken:accountId.toUpperCase(),inAppOwnershipType:'PURCHASED'};
 const response=(fields:Record<string,unknown>={}):typeof fetch=>async(input,init)=>{
  assert.equal(input,'https://api.storekit-sandbox.apple.com/inApps/v1/transactions/101');
  const jwt=new Headers(init?.headers).get('Authorization')!.slice(7);
  assert.equal(decodeProtectedHeader(jwt).kid,config.keyId);
  assert.equal(decodeJwt(jwt).bid,bundleId);
  const signedTransactionInfo=await new SignJWT({...transaction,...fields}).setProtectedHeader({alg:'ES256'}).sign(privateKey);
  return Response.json({signedTransactionInfo});
 };
 await verifyAppleStorePurchase(config,'101',transaction.productId,accountId,response());
 for(const invalid of [{transactionId:'102'},{bundleId:'other'},{environment:'Production'},{productId:'membership_naro'},
  {type:'Non-Consumable'},{quantity:2},{revocationDate:1},{appAccountToken:'other'},{inAppOwnershipType:'FAMILY_SHARED'}])
  await assert.rejects(verifyAppleStorePurchase(config,'101',transaction.productId,accountId,response(invalid)),/일치하지/);
});
