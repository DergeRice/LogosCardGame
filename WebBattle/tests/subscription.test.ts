import { lessonAction } from '../server/principle.js';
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
 const trialLine={...data.lineItems[0],offerPhase:{freeTrial:{}},autoRenewingPlan:{autoRenewEnabled:true,priceStepUpConsentDetails:{state:'PENDING',consentDeadlineTime:new Date(expiry).toISOString()}}};
 const trial=playEntitlement({...data,subscriptionState:'SUBSCRIPTION_STATE_ACTIVE',lineItems:[trialLine]},'grammar_monthly','account');
 assert.equal(trial.storeTrial,true);assert.equal(trial.consentDueAt,expiry);
 trialLine.autoRenewingPlan.priceStepUpConsentDetails.state='CONFIRMED';
 const paid=playEntitlement({...data,subscriptionState:'SUBSCRIPTION_STATE_ACTIVE',lineItems:[{...trialLine,offerPhase:{}}]},'grammar_monthly','account');
 assert.equal(paid.consentDueAt,undefined);assert.equal(paid.storeTrial,undefined);
 assert.equal(hasPlan({subscription:trial},expiry),false);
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
 const original=row.signedTransactionInfo;
 row.signedTransactionInfo=encode({...JSON.parse(Buffer.from(original.split('.')[1],'base64url').toString()),offerDiscountType:'FREE_TRIAL'});
 assert.equal(get().storeTrial,true);
 row.signedTransactionInfo=original;
 assert.equal(get().storeTrial,undefined);
 row.status=4;assert.equal(get().expiresAt,6000);
 row.status=5;assert.equal(get().expiresAt,0);
 assert.throws(()=>appleEntitlement(body,config,'wrong'));
 assert.throws(()=>appleEntitlement(body,{...config,sandbox:false},'account'));
 assert.throws(()=>appleEntitlement(body,config,'account','456'));
});
test('one week preview needs an account, never restarts and expires without a subscription',()=>{
 const g=new Game({unifiedPlay:true}),p=g.newPlayer('test');
 const start=()=>g.handle(p,{type:'startPlanTrial'});
 start();assert.equal(homeState(g,p).trialEndsAt,undefined);
 p.accountId='test';
 const before=Date.now();start();
 const home=homeState(g,p),end=home.trialEndsAt!;
 assert.ok(end>=before+7*86400000&&end<=Date.now()+7*86400000);
 assert.ok(hasPlan(home,end-1));assert.equal(hasPlan(home,end),false);
 home.trialEndsAt=1;start();assert.equal(home.trialEndsAt,1);
 assert.equal(home.subscription,undefined);
 const sandbox=g.newPlayer('review');sandbox.accountId='review';g.sandboxAccounts.add('review');
 g.handle(sandbox,{type:'startPlanTrial'});assert.equal(homeState(g,sandbox).trialEndsAt,undefined);
});
test('one minute study, early exit, stale heartbeat, daily progress and lifetime gold',()=>{
 const g=new Game({unifiedPlay:true});
 const p=g.newPlayer('test');p.accountId='test';
 const r=g.community.record(p),home=homeState(g,p),before=p.coins??0;
 const msg=(type:string,run:string,i=0)=>({type,lesson:lessons[i].id,run});
 g.handle(p,msg('lessonStart','locked'));
 home.subscription={platform:'android',product:'grammar_monthly',expiresAt:Date.now()+60000,renews:true};
 r.receipt={...home.subscription,reference:'private-test-receipt',checkedAt:1};
 const pulse=(run:string,t:number,i=0)=>lessonAction(g,p,msg('lessonPulse',run,i),t);
 for(const run of ['locked','left','stale','first','repeat','next']){
  const i=run==='next'?1:0;
  if(run!=='locked')lessonAction(g,p,msg('lessonStart',run,i),0);
  const balance=p.coins??0;
  if(run!=='stale')for(let t=5000;t<60000;t+=5000)pulse(run,t,i);
  if(run==='left')g.handle(p,msg('lessonLeave',run));
  pulse(run,59999,i);assert.equal(p.coins??0,balance);
  pulse(run,60000,i);pulse(run,65000,i);
  assert.equal((p.coins??0)-balance,i||run==='first'?500:run==='repeat'?50:0);
 }
 assert.equal(home.daily?.lessons?.length,2);assert.equal((p.coins??0)-before,1050);
 assert.equal(home.completedLessons?.length,2);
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

test('Play test accounts can check products before general sales without changing guest or Apple access',()=>{
 const g=new Game({unifiedPlay:true,planGate:true});
 const tester=g.newPlayer('tester'),other=g.newPlayer('other');
 tester.accountId='tester';other.accountId='other';
 g.playTestAccounts.add('tester');
 assert.deepEqual(g.community.view(tester).planStores,['android']);
 assert.deepEqual(g.community.view(other).planStores,[]);
 g.sandboxAccounts.add('tester');
 assert.deepEqual(g.storesFor(tester),['ios','android']);
 tester.accountId=undefined;
 assert.deepEqual(g.storesFor(tester),[]);
});
