// npx tsx adsetting/subscription-release.mjs play|apple [--create-trial]
// Default is read-only. No plan activation, price change, or review submission.
import {readFile} from 'node:fs/promises';
import {importPKCS8,SignJWT} from 'jose';
import {playAccessToken} from '../server/googlePlayPurchase.js';
import {PLANS} from '../shared/plans.js';
const [platform,action,...extra]=process.argv.slice(2);
if(!['play','apple'].includes(platform)||action&&action!=='--create-trial'||extra.length)
 throw Error('Expected play|apple [--create-trial]');
const write=action==='--create-trial';
const bundle='com.baragames.logoscardgame',group='22765464',app='6829671850';
const appleIDs={grammar_monthly:'6852718536',grammar_yearly:'6852718596'};
const env=key=>{if(!process.env[key])throw Error('Missing '+key);return process.env[key]};
function check(value,message){if(!value)throw Error(message)}
function api(root,token){
 return async(path,body)=>{
  const response=await fetch(root+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error(path.split('?')[0]+' HTTP '+response.status);
  if(response.status===204)return {};
  const result=await response.json();
  check(!result.links?.next&&!result.nextPageToken,'Check all pages before modifying offers');
  return result;
 };
}
async function play(){
 const token=await playAccessToken(await readFile(env('GOOGLE_PLAY_SERVICE_ACCOUNT_FILE'),'utf8'));
 const call=api('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/'+bundle,token);
 const pending=[];
 for(const [id,plan] of Object.entries(PLANS)){
  const root='/subscriptions/'+id;
  const sub=await call(root);
  const base=sub.basePlans?.find(b=>b.basePlanId==='standard');
  const kr=base?.regionalConfigs?.find(r=>r.regionCode==='KR');
  check(sub.packageName===bundle&&sub.productId===id&&kr?.newSubscriberAvailability&&kr.price.currencyCode==='KRW'
   &&Number(kr.price.units)===plan.won&&!kr.price.nanos&&base.autoRenewingBasePlanType?.billingPeriodDuration===(id==='grammar_monthly'?'P1M':'P1Y'),id+' wrong product, period or price');
  const path=root+'/basePlans/standard/offers';
  const offers=(await call(path)).subscriptionOffers??[];
  console.log(id,base.state,plan.won,'KRW',offers.map(o=>[o.offerId,o.state]));
  if(offers.length){
   const offer=offers.find(o=>o.offerId==='first-week'),phase=offer?.phases?.[0];
   check(offers.length===1&&offer?.phases.length===1&&phase.recurrenceCount===1&&['P7D','P1W'].includes(phase.duration)
    &&phase.regionalConfigs?.some(r=>r.regionCode==='KR'&&r.free)
    &&offer.regionalConfigs?.some(r=>r.regionCode==='KR'&&r.newSubscriberAvailability)
    &&offer.targeting?.acquisitionRule?.scope?.anySubscriptionInApp,'Check existing Play offers for '+id);
  }else pending.push({path,body:{packageName:bundle,productId:id,basePlanId:'standard',offerId:'first-week',
   phases:[{recurrenceCount:1,duration:'P7D',regionalConfigs:[{regionCode:'KR',free:{}}]}],
   regionalConfigs:[{regionCode:'KR',newSubscriberAvailability:true}],targeting:{acquisitionRule:{scope:{anySubscriptionInApp:{}}}}}});
 }
 console.log('Missing trial offers:',pending.length);
 if(write)for(const {path,body} of pending){
  const created=await call(path+'?offerId=first-week&regionsVersion.version=2022%2F02',body);
  check(created.offerId==='first-week'&&created.state==='DRAFT','Verify Play offer before continuing');
  console.log('Created',body.productId,created.state);
 }
}
async function apple(){
 const key=await importPKCS8(await readFile(env('ASC_PRIVATE_KEY_FILE'),'utf8'),'ES256');
 const token=await new SignJWT({}).setProtectedHeader({alg:'ES256',kid:env('ASC_KEY_ID'),typ:'JWT'})
  .setIssuer(env('ASC_ISSUER_ID')).setAudience('appstoreconnect-v1').setIssuedAt().setExpirationTime('5m').sign(key);
 const call=api('https://api.appstoreconnect.apple.com/v1',token);
 check((await call('/apps/'+app)).data.attributes.bundleId===bundle,'Wrong Apple app');
 check((await call('/apps/'+app+'/subscriptionGroups')).data.some(g=>g.id===group),'Wrong Apple group');
 const pending=[];
 const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 for(const [id,plan] of Object.entries(PLANS)){
  const subID=appleIDs[id],root='/subscriptions/'+subID;
  const {data}=await call(root+'?include=group,appStoreReviewScreenshot');
  const a=data.attributes;
  check(a.productId===id&&data.relationships.group.data.id===group&&a.subscriptionPeriod===(id==='grammar_monthly'?'ONE_MONTH':'ONE_YEAR'),'Verify Apple product '+id);
  const prices=await call(root+'/prices?filter[territory]=KOR&include=subscriptionPricePoint');
  const current=prices.data.filter(p=>!p.attributes.startDate||p.attributes.startDate<=today)
   .sort((a,b)=>(b.attributes.startDate??'').localeCompare(a.attributes.startDate??''))[0];
  const point=current?.relationships?.subscriptionPricePoint?.data?.id;
  check(point&&Number(prices.included?.find(p=>p.id===point)?.attributes.customerPrice)===plan.won,'Verify Korea price for '+id);
  const rows=(await call(root+'/introductoryOffers?filter[territory]=KOR')).data
   .filter(o=>!o.attributes.endDate||o.attributes.endDate>=today);
  console.log(id,a.state,plan.won,'KRW','review screenshot',!!data.relationships.appStoreReviewScreenshot?.data,'offers',rows.map(o=>o.attributes));
  if(rows.length){
   const offer=rows[0].attributes;
   check(rows.length===1&&offer.duration==='ONE_WEEK'&&offer.offerMode==='FREE_TRIAL'&&offer.numberOfPeriods===1,'Verify existing Apple offers for '+id);
  }else pending.push({data:{type:'subscriptionIntroductoryOffers',attributes:{duration:'ONE_WEEK',offerMode:'FREE_TRIAL',numberOfPeriods:1},
   relationships:{subscription:{data:{type:'subscriptions',id:subID}},territory:{data:{type:'territories',id:'KOR'}}}}});
 }
 console.log('Missing trial offers:',pending.length);
 if(write)for(const body of pending){
  const created=await call('/subscriptionIntroductoryOffers',body);
  check(created.data.attributes.duration==='ONE_WEEK'&&created.data.attributes.offerMode==='FREE_TRIAL','Verify Apple offer before continuing');
  console.log('Created introductory offer for',body.data.relationships.subscription.data.id);
 }
}
try{await (platform==='play'?play():apple())}catch(e){console.error(e.message);process.exitCode=1}
