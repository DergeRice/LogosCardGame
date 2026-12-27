import test from 'node:test';
import assert from 'node:assert/strict';
import {appleEntitlement,playEntitlement} from '../server/subscription.js';
import {hasPlan} from '../shared/plans.js';
import {lessons} from '../shared/principle.js';
import {Game} from '../server/game.js';
import {homeState,canPlayFree,consumeFreePlay} from '../server/homeProgress.js';
import {dailyProgress} from '../shared/homeProgress.js';

test('Play cancellation keeps the paid term, hold and mismatched credentials never grant',()=>{
 const expiry=Date.now()+900000;
 const data={externalAccountIdentifiers:{obfuscatedExternalAccountId:'account'},subscriptionState:'SUBSCRIPTION_STATE_CANCELED',lineItems:[{productId:'grammar_monthly',offerDetails:{basePlanId:'standard'},autoRenewingPlan:{autoRenewEnabled:false},expiryTime:new Date(expiry).toISOString()}]};
 const subscription=playEntitlement(data,'grammar_monthly','account');
 assert.equal(subscription.renews,false);
 assert.equal(hasPlan({subscription},expiry-1),true);
 assert.equal(hasPlan({subscription},expiry),false);
 for(const subscriptionState of ['ON_HOLD','PAUSED','EXPIRED'])assert.equal(playEntitlement({...data,subscriptionState:'SUBSCRIPTION_STATE_'+subscriptionState},'grammar_monthly','account').expiresAt,0);
 assert.equal(playEntitlement({...data,subscriptionState:'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'},'grammar_monthly','account').expiresAt,expiry);
 assert.throws(()=>playEntitlement(data,'grammar_yearly','account'));
 assert.throws(()=>playEntitlement(data,'grammar_monthly','wrong'));
 assert.throws(()=>playEntitlement({...data,testPurchase:{}},'grammar_monthly','account'));
});
test('Apple renewals follow the original transaction, grace and revoked states',()=>{
 const config={issuer:'',keyId:'',privateKey:'',bundleId:'game',sandbox:true};
 const encode=(value:object)=>'e30.'+Buffer.from(JSON.stringify(value)).toString('base64url')+'.demo';
 const row={status:1,originalTransactionId:'123',signedTransactionInfo:encode({type:'Auto-Renewable Subscription',productId:'grammar_yearly',environment:'Sandbox',bundleId:'game',originalTransactionId:'123',appAccountToken:'account',expiresDate:3000,inAppOwnershipType:'PURCHASED'}),signedRenewalInfo:encode({originalTransactionId:'123',autoRenewStatus:1,gracePeriodExpiresDate:6000})};
 const body={environment:'Sandbox',bundleId:'game',data:[{subscriptionGroupIdentifier:'22765464',lastTransactions:[row]}]};
 const get=()=>appleEntitlement(body,config,'account','123').subscription;
 assert.equal(get().expiresAt,3000);
 assert.equal(get().renews,true);
 row.status=4;assert.equal(get().expiresAt,6000);
 row.status=5;assert.equal(get().expiresAt,0);
 assert.throws(()=>appleEntitlement(body,config,'wrong'));
 assert.throws(()=>appleEntitlement(body,{...config,sandbox:false},'account'));
 assert.throws(()=>appleEntitlement(body,config,'account','456'));
});
test('quiz and gold are server gated and deduplicated, raw receipts remain private',()=>{
 const g=new Game({unifiedPlay:true});
 const p=g.newPlayer('test');p.accountId='test';
 const r=g.community.record(p),home=homeState(g,p),before=p.coins??0;
 const answer=(lesson:string,choice:number)=>g.handle(p,{type:'lessonAnswer',lesson,choice});
 answer(lessons[0].id,1);
 assert.equal(home.daily?.lessons?.length??0,0);
 home.subscription={platform:'android',product:'grammar_monthly',expiresAt:Date.now()+60000,renews:true};
 r.receipt={...home.subscription,reference:'private-test-receipt',checkedAt:1};
 answer(lessons[0].id,0);assert.equal(p.coins??0,before);
 for(const lesson of lessons){answer(lesson.id,0);answer(lesson.id,1);answer(lesson.id,1);}
 assert.equal(home.daily?.lessons?.length,26);assert.equal((p.coins??0)-before,500);
 assert.ok(!JSON.stringify(g.community.view(p)).includes('private-test-receipt'));
 consumeFreePlay(g,p);assert.equal(home.daily?.freePlaysUsed??0,0);
 home.subscription.expiresAt=1;
 consumeFreePlay(g,p);consumeFreePlay(g,p);assert.equal(canPlayFree(g,p),false);
 dailyProgress(home,Date.now()+86400000);assert.equal(home.daily?.freePlaysUsed??0,0);
});

test('sandbox access and free-play quota apply only to a designated signed-in account',()=>{
 const g=new Game({unifiedPlay:true,planGate:false});
 const tester=g.newPlayer('tester'),guest=g.newPlayer('guest'),other=g.newPlayer('other');
 tester.accountId='tester';other.accountId='other';
 g.sandboxAccounts.add('tester');
 for(const p of [guest,other,tester]){
  const view=g.community.view(p);
  assert.equal(view.planGate,p===tester);
  assert.deepEqual(view.planStores,p===tester?['ios']:[]);
  consumeFreePlay(g,p);consumeFreePlay(g,p);
  assert.equal(canPlayFree(g,p),p!==tester);
 }
 tester.accountId=undefined;
 assert.deepEqual(g.storesFor(tester),[]);
 assert.equal(g.planEnabled(tester),false);
});
