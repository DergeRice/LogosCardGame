import {verifyAppleStorePurchase,type AppleStoreConfig} from '../server/appleStorePurchase.js';
import {advanceQuest} from '../server/dailyQuests.js';
import {changeCoins,homeState} from '../server/homeProgress.js';
import {findAccounts,grantSuperAccount} from '../server/superAccount.js';
import {appleAndroidCallback} from '../server/appleCallback.js';
import {verifyGoogleCredential} from '../server/googleAuth.js';
import { DurableObject } from 'cloudflare:workers';
import { Game,type GameSocket } from '../server/game.js';
import { snapshot,restore,nextDeadline } from '../server/persistence.js';
import {AuditStore} from './audit-store.js';
import {adminAuthorized} from '../server/audit.js';
import {verifyAppleCredential} from '../server/appleAuth.js';
import {verifyLevelPlayCallback} from '../server/levelPlayCallback.js';
import {isMembership} from '../shared/commerce.js';
import {playAccessToken,verifyPlayPurchase,consumePlayPurchase} from '../server/googlePlayPurchase.js';
import {COSMETICS,defaultHubSave,diamondPack} from '../shared/store.js';
import {kstDay,validKstDay} from '../server/userStats.js';
import {MAX_FLIGHT_SUBMISSION_BYTES,socketMessageAllowed,socketMessageCost} from '../shared/socketLimits.js';
interface Env { APPLE_IAP_ISSUER_ID?:string;APPLE_IAP_KEY_ID?:string;APPLE_IAP_PRIVATE_KEY?:string;APPLE_IAP_MODE?:string;APPLE_IAP_SANDBOX_ACCOUNTS?:string; COUPONS_JSON?:string; PLAY_MEMBERSHIPS_ENABLED?:string;GOOGLE_PLAY_SERVICE_ACCOUNT_JSON?:string;LEVELPLAY_S2S_PRIVATE_KEY?:string;LEVELPLAY_IOS_S2S_PRIVATE_KEY?:string;GOOGLE_CLIENT_ID?:string;GOOGLE_IOS_CLIENT_ID?:string;APPLE_APP_ID?:string;APPLE_ANDROID_REDIRECT_URI?:string; BATTLE:DurableObjectNamespace<BattleArena>;ALLOWED_ORIGINS:string;MATCH_SECONDS:string;RECONNECT_SECONDS:string;CAPTURE_DIAGNOSTICS?:string;ADMIN_LOG_TOKEN?:string;APPLE_CLIENT_ID?:string;APPLE_TEAM_ID?:string;APPLE_KEY_ID?:string;APPLE_PRIVATE_KEY?:string;APPLE_REDIRECT_URI?:string }
type Attachment={googleReturn?:{identity:{sub:string;name?:string};expires:number};appleNonce?:{value:string;expires:number;audience:string};googleNonce?:{value:string;expires:number};id?:string;opened:number;tokens:number;at:number};
type Player=ReturnType<Game['newPlayer']>;
const bounded=(v:string,def:number,min:number,max:number)=>Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):def;

export default {
 async fetch(request:Request,env:Env):Promise<Response>{
  const url=new URL(request.url);
  if(url.pathname==='/auth/apple/android')return appleAndroidCallback(request);
  if(url.pathname==='/ads/levelplay/callback'){
   const callback=request.method==='GET'?(verifyLevelPlayCallback(url,env.LEVELPLAY_S2S_PRIVATE_KEY??'')??verifyLevelPlayCallback(url,env.LEVELPLAY_IOS_S2S_PRIVATE_KEY??'')):null;
   // Dashboard test callbacks have no real ad ticket and must never grant one.
   if(callback?.ticket==='a4c9d2e81b7f4036a57c912e2f04b830'&&!url.searchParams.has('dynamicUserId'))return new Response(`${callback.eventId}:OK`);
   return env.BATTLE.getByName('public-arena-v1').fetch(request);
  }
  if(url.pathname==='/admin/grants/membership'||url.pathname.startsWith('/admin/logs')||url.pathname==='/admin/accounts'||url.pathname==='/admin/grants/super'||(url.pathname==='/admin/grants/gold'||url.pathname==='/admin/grants/test-friends'||url.pathname==='/admin/grants/items')){
   const origin=request.headers.get('Origin'),allowed=!origin||env.ALLOWED_ORIGINS.split(',').includes(origin);
   const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin'});
   if(origin&&allowed){headers.set('Access-Control-Allow-Origin',origin);headers.set('Access-Control-Allow-Headers','Authorization,Content-Type');headers.set('Access-Control-Allow-Methods','GET,POST,OPTIONS');}
   if(!allowed)return new Response('Origin not allowed',{status:403});
   if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
   const response=await env.BATTLE.getByName('public-arena-v1').fetch(request);
   for(const [key,value]of response.headers)headers.set(key,value);
   return new Response(response.body,{status:response.status,headers});
  }
  if(url.pathname!=='/health'&&url.pathname!=='/socket'&&url.pathname!=='/stats/new-users'&&url.pathname!=='/stats/player-progress')return new Response('Not found',{status:404});
  if(url.pathname==='/socket'){
   if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('WebSocket required',{status:426});
   const origin=request.headers.get('Origin');
   if(origin&&!env.ALLOWED_ORIGINS.split(',').includes(origin))return new Response('Origin not allowed',{status:403});
  }
  // A single persisted coordinator preserves the existing shared matchmaking pool.
  return env.BATTLE.getByName('public-arena-v1').fetch(request);
 }
} satisfies ExportedHandler<Env>;

export class BattleArena extends DurableObject<Env>{
 game:Game; audit:AuditStore;cache=new Map<string,string>();adapters=new Map<WebSocket,GameSocket>();
 // All game mutations AND persistence are serialized; responses flush after commit.
 private scheduledAlarm:number|null=null;
 private connectionsCleanedAt=0;
 private pendingAdEvents:{id:string;ticket:string;at:number}[]=[];
 private pendingIapEvents:{hash:string;account:string;product:string;at:number}[]=[];
 queue:Promise<unknown>=Promise.resolve();outbox:(()=>void)[]|null=null;
 constructor(ctx:DurableObjectState,env:Env){
  super(ctx,env);
  this.audit=new AuditStore(ctx.storage.sql,env.CAPTURE_DIAGNOSTICS==='1');
  this.game=new Game({ticketEconomy:true,unifiedPlay:true,membershipSales:env.PLAY_MEMBERSHIPS_ENABLED==='1',adRewardsEnabled:Boolean(env.LEVELPLAY_S2S_PRIVATE_KEY||env.LEVELPLAY_IOS_S2S_PRIVATE_KEY),purgePlayerAudit:ids=>this.audit.deletePlayers(ids),auditSink:event=>{if(env.CAPTURE_DIAGNOSTICS==='1')try{this.audit.insert(event)}catch{/* Optional diagnostics must never cancel a game commit. */}},durationMs:bounded(env.MATCH_SECONDS,0,0,600)*1000,reconnectMs:bounded(env.RECONNECT_SECONDS,180,2,300)*1000});
  ctx.blockConcurrencyWhile(async()=>{
   ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS records (key TEXT PRIMARY KEY,value TEXT NOT NULL)');
   ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS connections (ip TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL)');
   ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS ad_events (event_id TEXT PRIMARY KEY,ticket_id TEXT NOT NULL,at INTEGER NOT NULL)');
   ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS iap_events (token_hash TEXT PRIMARY KEY,account_id TEXT NOT NULL,product_id TEXT NOT NULL,at INTEGER NOT NULL)');
   for(const row of ctx.storage.sql.exec<{key:string;value:string}>('SELECT key,value FROM records'))this.cache.set(row.key,row.value);
   this.scheduledAlarm=await ctx.storage.getAlarm();
   const players=restore(this.game,this.cache);
   for(const ws of ctx.getWebSockets()){
    const a=ws.deserializeAttachment() as Attachment;const adapter=this.adapter(ws),p=a.id?players.get(a.id):undefined;
    if(p){p.socket=adapter;p.disconnectedAt=undefined;}
   }
   // During an infrastructure restart an unattached socket becomes reconnectable.
   for(const p of players.values())if(!p.ai&&!p.socket&&p.room&&!p.disconnectedAt)p.disconnectedAt=Date.now();
   if(!this.game.welcomeRewardBackfillDone)await this.serial(()=>{
    this.game.grantExistingWelcomeRewards();
    this.game.community.publish();
   });
   ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"type":"ping"}','{"type":"pong"}'));
  });
 }
 adapter(ws:WebSocket):GameSocket{
  let a=this.adapters.get(ws);if(a)return a;
  const schedule=(fn:()=>void)=>{if(this.outbox)this.outbox.push(fn);else{try{fn();}catch{/* peer closed */}}};
  a={get readyState(){return ws.readyState;},bufferedAmount:0,send(data){schedule(()=>ws.send(data));},close(code,reason){schedule(()=>ws.close(code,reason));},terminate(){schedule(()=>ws.close(1013,'Slow connection'));}};
  this.adapters.set(ws,a);return a;
 }
 async serial<T>(fn:()=>T|Promise<T>,persist=true):Promise<T>{
  const work=this.queue.then(async()=>{
   this.outbox=[];
   try{
    const result=await fn();if(persist)await this.persist();const pending=this.outbox;this.outbox=null;
    for(const send of pending)try{send();}catch{/* remote close races are handled by close events */}
    return result;
   }catch(e){this.outbox=null;this.ctx.abort('Game storage commit failed; reconnect to restore committed state.');throw e;}
  });this.queue=work.catch(()=>{});return work;
 }
 async persist(){
  const next=snapshot(this.game),now=Date.now();let deadline=nextDeadline(this.game);
  for(const ws of this.ctx.getWebSockets()){
   const a=ws.deserializeAttachment() as Attachment;
   if(!a.id){const at=a.opened+10000;if(at<=now){ws.close(4000,'세션 인증 시간이 지났어요.');}else deadline=Math.min(deadline??Infinity,at);}
  }
  this.ctx.storage.transactionSync(()=>{
   for(const [key,value]of next)if(this.cache.get(key)!==value)this.ctx.storage.sql.exec('INSERT INTO records(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,value);
   for(const key of this.cache.keys())if(!next.has(key))this.ctx.storage.sql.exec('DELETE FROM records WHERE key=?',key);
   for(const event of this.pendingAdEvents)this.ctx.storage.sql.exec('INSERT INTO ad_events(event_id,ticket_id,at) VALUES(?,?,?)',event.id,event.ticket,event.at);
   for(const event of this.pendingIapEvents)this.ctx.storage.sql.exec('INSERT INTO iap_events(token_hash,account_id,product_id,at) VALUES(?,?,?,?)',event.hash,event.account,event.product,event.at);
   if(now-this.connectionsCleanedAt>=60000){this.ctx.storage.sql.exec('DELETE FROM connections WHERE expires<=?',now);this.connectionsCleanedAt=now;}
  });this.cache=next;this.pendingAdEvents=[];this.pendingIapEvents=[];
  if(deadline!==this.scheduledAlarm){if(deadline!==null)await this.ctx.storage.setAlarm(deadline);else await this.ctx.storage.deleteAlarm();this.scheduledAlarm=deadline;}
 }
 private appleStoreConfig(account?:string):AppleStoreConfig|undefined{
  const {APPLE_IAP_ISSUER_ID:issuer,APPLE_IAP_KEY_ID:keyId,APPLE_IAP_PRIVATE_KEY:privateKey,APPLE_APP_ID:bundleId,APPLE_IAP_MODE:mode}=this.env;
  if(!account||!issuer||!keyId||!privateKey||!bundleId||(mode!=='production'&&mode!=='sandbox'))return;
  if(mode==='sandbox'&&!this.env.APPLE_IAP_SANDBOX_ACCOUNTS?.split(',').some(id=>id.trim()===account))return;
  return {issuer,keyId,privateKey,bundleId,sandbox:mode==='sandbox'};
 }
 async fetch(request:Request):Promise<Response>{
  const url=new URL(request.url);
  if(url.pathname==='/health')return Response.json({status:'ok',provider:'cloudflare',storage:'sqlite',rooms:this.game.rooms.size});
  if(url.pathname==='/stats/new-users'){
   if(request.method!=='GET')return new Response('GET required',{status:405});
   const day=url.searchParams.get('day')??kstDay();
   if(!validKstDay(day))return Response.json({error:'day는 YYYY-MM-DD 형식의 실제 한국 날짜여야 합니다.'},{status:400});
   const stats=this.game.userStats.get(day)??{newGuestSessions:0,newAccounts:0};
   return Response.json({dayKst:day,trackingSince:this.game.userStatsSince,...stats,definition:'새 게스트 세션 수와 새 계정 수는 겹칠 수 있으므로 합산하지 않습니다. 게스트 토큰이 사라지면 새 세션으로 집계됩니다.'},{headers:{'Cache-Control':'no-store'}});
  }
  if(url.pathname==='/stats/player-progress'){
   if(request.method!=='GET')return new Response('GET required',{status:405});
   const baseline=new Set(defaultHubSave().owned),catalog=new Set(COSMETICS.map(item=>item.id));
   const rows=[...this.game.community.records.values()].filter(record=>!record.id.startsWith('test-friend-')&&!record.superUser);
   const bands=[{label:'0판',min:0,max:0},{label:'1~2판',min:1,max:2},{label:'3~9판',min:3,max:9},{label:'10~29판',min:10,max:29},{label:'30판 이상',min:30,max:Infinity}];
   const summarize=(users:typeof rows)=>{const extra=users.map(record=>record.store.owned.filter(id=>catalog.has(id)&&!baseline.has(id)).length);return {users:users.length,withExtraCosmetics:extra.filter(count=>count>0).length,averageExtraCosmetics:users.length?Math.round(extra.reduce((a,b)=>a+b,0)/users.length*10)/10:0};};
   const byGames=bands.map(band=>({games:band.label,...summarize(rows.filter(record=>(record.rankGames??0)>=band.min&&(record.rankGames??0)<=band.max))}));
   const activeBands=[{label:'미집계',min:0,max:0},{label:'1일',min:1,max:1},{label:'2~3일',min:2,max:3},{label:'4~7일',min:4,max:7},{label:'8일 이상',min:8,max:Infinity}];
   const byActiveDays=activeBands.map(band=>({days:band.label,...summarize(rows.filter(record=>(record.activeDays??0)>=band.min&&(record.activeDays??0)<=band.max))}));
   const byCosmeticType=Object.fromEntries(['profile','character','background','emote','frame','board'].map(type=>[type,rows.filter(record=>record.store.owned.some(id=>!baseline.has(id)&&COSMETICS.some(item=>item.id===id&&item.type===type))).length]));
   return Response.json({users:rows.length,byQualifiedGames:byGames,byActiveDays,byCosmeticType,activeDaysTrackedUsers:rows.filter(record=>(record.activeDays??0)>0).length,definition:'기존 rankGames는 유효 대전 수입니다. 활성화 일수는 이번 기능 배포 뒤 한국시간 기준 접속한 날짜를 하루에 한 번씩 기록합니다. 기본 지급 치장을 제외한 추가 보유 수를 비교합니다.'},{headers:{'Cache-Control':'no-store'}});
  }
  if(url.pathname==='/ads/levelplay/callback'){
   if(request.method!=='GET')return new Response('GET required',{status:405});
   if(!this.env.LEVELPLAY_S2S_PRIVATE_KEY&&!this.env.LEVELPLAY_IOS_S2S_PRIVATE_KEY)return new Response('Ad rewards unavailable',{status:503});
   const callback=verifyLevelPlayCallback(url,this.env.LEVELPLAY_S2S_PRIVATE_KEY??'')??verifyLevelPlayCallback(url,this.env.LEVELPLAY_IOS_S2S_PRIVATE_KEY??'');
   if(!callback)return new Response('Invalid callback',{status:403});
   // The LevelPlay dashboard sends a signed test with no issued ad ticket.
   // Acknowledge only this dedicated synthetic ID, without granting a box.
   if(callback.ticket==='a4c9d2e81b7f4036a57c912e2f04b830'&&!url.searchParams.has('dynamicUserId'))return new Response(`${callback.eventId}:OK`);
   return this.serial(()=>{
    const previous=this.ctx.storage.sql.exec<{ticket_id:string}>('SELECT ticket_id FROM ad_events WHERE event_id=?',callback.eventId).toArray()[0];
    if(previous)return new Response(previous.ticket_id===callback.ticket?`${callback.eventId}:OK`:'Event already used',{status:previous.ticket_id===callback.ticket?200:409});
    const result=this.game.community.claimAdTicket(callback.ticket,callback.eventId);
    if(result==='granted'){this.pendingAdEvents.push({id:callback.eventId,ticket:callback.ticket,at:Date.now()});return new Response(`${callback.eventId}:OK`);}
    if(result==='duplicate')return new Response(`${callback.eventId}:OK`);
    return new Response(result,{status:result==='expired'?410:404});
   });
  }
  if(new URL(request.url).pathname==='/admin/accounts'){
   if(!adminAuthorized(request.headers.get('Authorization'),this.env.ADMIN_LOG_TOKEN))return Response.json({error:'관리자 인증 필요'},{status:401});
   if(request.method!=='GET')return new Response('GET required',{status:405});
   try{return Response.json({accounts:findAccounts(this.game,new URL(request.url).searchParams.get('name')??'')});}catch(error){return Response.json({error:String(error)},{status:400});}
  }
  if(new URL(request.url).pathname==='/admin/grants/super'){
   if(!adminAuthorized(request.headers.get('Authorization'),this.env.ADMIN_LOG_TOKEN))return Response.json({error:'관리자 인증 필요'},{status:401});
   if(request.method!=='POST')return new Response('POST required',{status:405});const text=await request.text();if(text.length>1024)return new Response('Too large',{status:413});
   try{const body=JSON.parse(text);return await this.serial(()=>{try{return Response.json(grantSuperAccount(this.game,body.name,body.id));}catch(error){return Response.json({error:String(error)},{status:400});}});}catch(error){return Response.json({error:String(error)},{status:400});}
  }
  if(new URL(request.url).pathname==='/admin/grants/test-friends'){

   if(!adminAuthorized(request.headers.get('Authorization'),this.env.ADMIN_LOG_TOKEN))return Response.json({error:'관리자 인증 필요'},{status:401});
   if(request.method!=='POST')return new Response('POST required',{status:405});const text=await request.text();if(text.length>1024)return new Response('Too large',{status:413});
   try{const body=JSON.parse(text);return await this.serial(()=>{try{return Response.json(this.game.community.seedTestFriends(body.name,body.grantId,body.playerId));}catch(error){return Response.json({error:error instanceof Error?error.message:'추가 실패'},{status:400});}});}catch(error){return Response.json({error:error instanceof Error?error.message:'추가 실패'},{status:400});}
  }
  if(new URL(request.url).pathname==='/admin/grants/items'){
   if(!adminAuthorized(request.headers.get('Authorization'),this.env.ADMIN_LOG_TOKEN))return Response.json({error:'관리자 인증 필요'},{status:401});
   if(request.method!=='POST')return new Response('POST required',{status:405});const text=await request.text();if(text.length>4096)return new Response('Too large',{status:413});
   try{const body=JSON.parse(text);return await this.serial(()=>{try{return Response.json(this.game.community.grantItems(body.name,body.items,body.grantId,body.playerId));}catch(error){return Response.json({error:error instanceof Error?error.message:'지급 실패'},{status:400});}});}catch(error){return Response.json({error:error instanceof Error?error.message:'지급 실패'},{status:400});}
  }
  if(url.pathname==='/admin/grants/membership'){
   if(!adminAuthorized(request.headers.get('Authorization'),this.env.ADMIN_LOG_TOKEN))return new Response('Unauthorized',{status:401});
   if(request.method!=='POST')return new Response('GET not supported',{status:405});
   const raw=await request.text();
   if(raw.length>1024)return new Response('Too large',{status:413});
   try{
    const {accountId,orderId}=JSON.parse(raw);
    if(typeof accountId!=='string'||typeof orderId!=='string'||!/^[-A-Za-z0-9_]{4,64}$/.test(orderId))throw Error('Invalid account or order');
    return await this.serial(()=>{
     const grantId='grammar-card:'+orderId;
     if([...this.game.community.records.values()].some(r=>r.id!==accountId&&r.grants?.includes(grantId)))throw Error('Order already redeemed');
     return Response.json(this.game.community.grantMembership(accountId,'membership_naro',183,grantId));
    });
   }catch(error){return Response.json({error:error instanceof Error?error.message:'Grant failed'},{status:400});}
  }
  if(new URL(request.url).pathname==='/admin/grants/gold'){
   if(!adminAuthorized(request.headers.get('Authorization'),this.env.ADMIN_LOG_TOKEN))return Response.json({error:'관리자 인증 필요'},{status:401});
   if(request.method!=='POST')return new Response('POST required',{status:405});const text=await request.text();if(text.length>1024)return new Response('Too large',{status:413});
   try{const body=JSON.parse(text);return await this.serial(()=>{try{return Response.json(this.game.community.grantGold(body.name,body.amount,body.grantId,body.playerId));}catch(error){return Response.json({error:error instanceof Error?error.message:'지급 실패'},{status:400});}});}catch(error){return Response.json({error:error instanceof Error?error.message:'지급 실패'},{status:400});}
  }
  if(new URL(request.url).pathname.startsWith('/admin/logs')){
   const path=new URL(request.url).pathname,header=request.headers.get('Authorization');
   const redeem=path==='/admin/logs/access/redeem',publicRead=request.method==='GET'&&(path==='/admin/logs'||path==='/admin/logs/sentences');
   if(!publicRead&&!redeem&&!adminAuthorized(header,this.env.ADMIN_LOG_TOKEN)&&!this.audit.authorized(header))return Response.json({error:'관리자 접속 인증이 필요합니다.'},{status:401});
   return path.startsWith('/admin/logs/access/')?this.audit.access(request):this.audit.handle(request);
  }
  return this.serial(()=>{
   this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS connections (ip TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL)');
   this.game.tick();
   if(new URL(request.url).pathname==='/health')return Response.json({status:'ok',provider:'cloudflare',storage:'sqlite',rooms:this.game.rooms.size});
   const now=Date.now(),ip=request.headers.get('CF-Connecting-IP')??'unknown';
   const row=this.ctx.storage.sql.exec<{count:number;expires:number}>('SELECT count,expires FROM connections WHERE ip=?',ip).toArray()[0];
   const count=row&&row.expires>now?row.count+1:1,expires=row&&row.expires>now?row.expires:now+60000;
   if(count>120||this.ctx.getWebSockets().length>=1000)return new Response('Connection limit',{status:429});
   this.ctx.storage.sql.exec('INSERT INTO connections(ip,count,expires) VALUES(?,?,?) ON CONFLICT(ip) DO UPDATE SET count=excluded.count,expires=excluded.expires',ip,count,expires);
   const pair=new WebSocketPair(),client=pair[0],server=pair[1];
   server.serializeAttachment({opened:now,tokens:20,at:now} satisfies Attachment);
   this.ctx.acceptWebSocket(server);this.adapter(server);
   return new Response(null,{status:101,webSocket:client});
  });
 }
 async webSocketMessage(ws:WebSocket,raw:string|ArrayBuffer){
  let telemetryOnly=false;
  try{telemetryOnly=typeof raw==='string'&&raw.length<=4096&&JSON.parse(raw)?.type==='clientEvent';}catch{/* normal validation below */}
  await this.serial(async()=>{
   const adapter=this.adapter(ws),a=ws.deserializeAttachment() as Attachment;
   let requestId:string|undefined;
   let p:Player|undefined=a.id?[...this.game.sessions.values()].find(p=>p.id===a.id):undefined;
   try{
    if(typeof raw!=='string'){ws.close(1009,'Message too large');return;}
    const bytes=new TextEncoder().encode(raw).byteLength;
    if(bytes>MAX_FLIGHT_SUBMISSION_BYTES){ws.close(1009,'Message too large');return;}
    const msg=JSON.parse(raw);
    if(!msg||typeof msg!=='object'||Array.isArray(msg))throw Error('잘못된 메시지예요.');
    if(!socketMessageAllowed(msg.type,bytes)){ws.close(1009,'Message too large');return;}
    requestId=typeof msg.requestId==='string'?msg.requestId.slice(0,80):undefined;
    const now=Date.now();a.tokens=Math.min(20,a.tokens+(now-a.at)/250)-socketMessageCost(msg.type);a.at=now;ws.serializeAttachment(a);
    if(a.tokens<0){this.game.audit(p,'rate_limit','warn',{code:'RATE_LIMIT'});this.game.send(adapter,{type:'error',message:'요청이 너무 빨라요. 잠시 기다려 주세요.'});if(a.tokens< -20)ws.close(4008,'rate limit');return;}
    if(!p){if(msg.type!=='hello')throw Error('게스트 세션이 필요해요.');p=this.game.hello(adapter,msg.token,msg.name,msg.authToken,msg.readableGuest);this.game.audit(p,'connected');a.id=p.id;ws.serializeAttachment(a);}
    else if(p.socket===adapter){
     if(msg.type==='googleBegin'){
      a.googleReturn=undefined;ws.serializeAttachment(a);
      if(!this.env.GOOGLE_CLIENT_ID)throw Error('Google 로그인 설정이 아직 완료되지 않았어요.');
      if(p.room)throw Error('Google 로그인은 홈에서 진행해 주세요.');
      const nonce=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
      a.googleNonce={value:nonce,expires:Date.now()+5*60_000};ws.serializeAttachment(a);
      this.game.send(adapter,{type:'googleChallenge',clientId:this.env.GOOGLE_CLIENT_ID,iosClientId:this.env.GOOGLE_IOS_CLIENT_ID,nonce});
     }else if(msg.type==='googleLogin'){
      const challenge=a.googleNonce;a.googleNonce=undefined;ws.serializeAttachment(a);
      if(!challenge||challenge.expires<Date.now())throw Error('Google 로그인 시간이 만료됐어요. 다시 시도해 주세요.');
      const identity=await verifyGoogleCredential([this.env.GOOGLE_CLIENT_ID,this.env.GOOGLE_IOS_CLIENT_ID].filter((x):x is string=>Boolean(x)),msg.credential,challenge.value);
      if(p.socket===adapter){
       const pending=this.game.loginGoogle(p,identity,msg.intent==='link');
       a.googleReturn=pending?{identity,expires:Date.now()+5*60_000}:undefined;ws.serializeAttachment(a);
      }
     }else if(msg.type==='googleReturnConfirm'){
      const pending=a.googleReturn;a.googleReturn=undefined;ws.serializeAttachment(a);
      if(msg.accept===true){
       if(!pending||pending.expires<Date.now())throw Error('로그인 확인 시간이 만료됐어요. 다시 로그인해 주세요.');
       this.game.loginGoogle(p,pending.identity);
      }else this.game.confirmGoogleReturn(p,false);
      }else if(msg.type==='appleBegin'){
      if(p.room)throw Error('Apple 로그인은 홈에서 진행해 주세요.');
      const audience=msg.platform==='ios'?this.env.APPLE_APP_ID:this.env.APPLE_CLIENT_ID;
      if(!audience||!this.env.APPLE_CLIENT_ID)throw Error('Apple 로그인 설정이 아직 완료되지 않았어요.');
      const nonce=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
      a.appleNonce={value:nonce,expires:Date.now()+5*60_000,audience};ws.serializeAttachment(a);
      this.game.send(adapter,{type:'appleChallenge',clientId:this.env.APPLE_CLIENT_ID,redirectUri:msg.platform==='android'?this.env.APPLE_ANDROID_REDIRECT_URI:this.env.APPLE_REDIRECT_URI,nonce});
     }else if(msg.type==='appleCredential'){
      const challenge=a.appleNonce;a.appleNonce=undefined;ws.serializeAttachment(a);
      if(!challenge||challenge.expires<Date.now())throw Error('Apple 로그인 시간이 만료됐어요. 다시 시도해 주세요.');
      const identity=await verifyAppleCredential(challenge.audience,msg.credential,challenge.value);
      if(p.socket===adapter)this.game.loginApple(p,identity,msg.name);
     }else if(msg.type==='redeemCoupon'){
      if(!p.accountId||p.room)throw Error('로그인 후 홈에서 쿠폰을 등록해 주세요.');
      const code=typeof msg.code==='string'?msg.code.trim().toUpperCase():'';
      if(!/^[A-Z0-9-]{4,40}$/.test(code))throw Error('쿠폰 코드를 확인해 주세요.');
      const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
      const hash=Array.from(new Uint8Array(raw),byte=>byte.toString(16).padStart(2,'0')).join('');
      type Coupon={gold?:number;silver?:number;mini?:number;expiresAt:number};
      const coupons=JSON.parse(this.env.COUPONS_JSON??'{}') as Record<string,Coupon>;
      const coupon=coupons[hash],home=homeState(this.game,p);
      if(!coupon||!Number.isFinite(coupon.expiresAt)||Date.now()>=coupon.expiresAt)throw Error('유효한 쿠폰이 아니에요.');
      if(home.usedCoupons?.includes(hash))throw Error('이미 등록한 쿠폰이에요.');
      const {gold=0,silver=0,mini=0}=coupon;
      if(![gold,silver,mini].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100000)||gold+silver+mini===0)throw Error('쿠폰 보상 설정을 확인해 주세요.');
      (home.usedCoupons??=[]).push(hash);
      changeCoins(this.game,p,gold);
      home.tickets!.silver+=silver;home.tickets!.mini+=mini;
      this.game.community.send(p);
      this.game.send(adapter,{type:'notice',message:'쿠폰 보상을 받았어요.'});
     }else if(msg.type==='appleIapStatus'||msg.type==='appleIapPreflight'||msg.type==='appleIapPurchase'){
      const account=p.accountId, config=this.appleStoreConfig(account);
      if(msg.type==='appleIapStatus'){
       this.game.send(adapter,{type:'appleIapStatus',requestId,enabled:Boolean(config),sandbox:config?.sandbox??false});
       return;
      }
      if(!account||!config)throw Error('App Store 결제가 아직 준비되지 않았어요.');
      const product=typeof msg.productId==='string'?msg.productId:'';
      const pack=diamondPack(product),plan=isMembership(product)?product:undefined;
      if(!pack&&!plan)throw Error('올바른 App Store 상품을 선택해 주세요.');
      if(!requestId||requestId.length>80)throw Error('유효한 구매 요청이 필요해요.');
      const record=this.game.community.record(p),active=record.home?.membership;
      if(msg.type==='appleIapPreflight'){
       if(p.room)throw Error('상점은 홈에서 이용해 주세요.');
       if(plan&&active&&active.endAt>Date.now()&&active.id!==plan)throw Error('다른 멤버십이 이용 중이에요.');
       if(pack&&record.store.diamonds>100_000_000-pack.amount)throw Error('다이아몬드 보유 한도를 초과했어요.');
       this.game.send(adapter,{type:'appleIapPreflight',requestId});
       return;
      }
      const transactionId=typeof msg.transactionId==='string'?msg.transactionId:'';
      if(!/^\d{1,24}$/.test(transactionId))throw Error('Apple 거래 번호가 올바르지 않아요.');
      const hash='apple:'+ (config.sandbox?'sandbox:':'production:')+transactionId;
      const prior=this.ctx.storage.sql.exec<{account_id:string;product_id:string}>('SELECT account_id,product_id FROM iap_events WHERE token_hash=?',hash).toArray()[0];
      if(prior&&(prior.account_id!==account||prior.product_id!==product))throw Error('이미 다른 계정 또는 상품에 처리된 거래예요.');
      let membershipQueued=false;
      if(!prior){
       await verifyAppleStorePurchase(config,transactionId,product,account);
       if(plan)membershipQueued=this.game.community.grantMembership(account,plan,30,undefined,true)?.id!==plan;
       else if(pack)record.store.diamonds+=pack.amount;
       record.store.revision=(record.store.revision??0)+1;
       this.pendingIapEvents.push({hash,account,product,at:Date.now()});
       advanceQuest(homeState(this.game,p),'purchase');
      }
      this.game.community.send(p);
      this.game.send(adapter,{type:'iapResult',platform:'ios',requestId,transactionId,productId:product,amount:pack?.amount??0,membership:plan,membershipQueued,duplicate:Boolean(prior)});
     }else if(msg.type==='iapPurchase'){
      if(!this.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON)throw Error('Google Play 구매 검증을 준비 중이에요.');
      if(!p.accountId)throw Error('구매 전 Google 계정으로 로그인해 주세요.');
      if(p.room)throw Error('상점은 홈에서 이용해 주세요.');
      const productId=typeof msg.productId==='string'?msg.productId:'',purchaseToken=typeof msg.purchaseToken==='string'?msg.purchaseToken:'',requestId=typeof msg.requestId==='string'?msg.requestId:'';
      const pack=diamondPack(productId),plan=isMembership(productId)?productId:null;
      if((!pack&&!plan)||purchaseToken.length<8||purchaseToken.length>4096||!requestId||requestId.length>80)throw Error('구매 정보가 잘못됐어요.');
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(purchaseToken))),b=>b.toString(16).padStart(2,'0')).join('');
      const prior=this.ctx.storage.sql.exec<{account_id:string;product_id:string}>('SELECT account_id,product_id FROM iap_events WHERE token_hash=?',hash).toArray()[0];
      if(prior){if(prior.account_id!==p.accountId||prior.product_id!==productId)throw Error('이미 다른 계정에서 처리한 구매예요.');
       this.game.community.send(p);this.game.send(adapter,{type:'iapResult',requestId,productId,amount:pack?.amount??0,membership:plan,duplicate:true});
       this.ctx.waitUntil(playAccessToken(this.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON).then(token=>consumePlayPurchase(token,productId,purchaseToken)).catch(()=>{}));
      }else{
       if(plan&&!this.game.membershipSales)throw Error('멤버십 판매 준비 중이에요.');
       const verified=await verifyPlayPurchase(this.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON,productId,purchaseToken,p.accountId);
       const record=this.game.community.record(p);
       if(record.store.diamonds>100_000_000-verified.amount)throw Error('다이아몬드 보유 한도를 초과했어요.');
       let membershipQueued=false;
       if(plan){
        const active=this.game.community.grantMembership(p.accountId,plan,30,undefined,true);
        membershipQueued=active?.id!==plan;
       }else{
        record.store.diamonds+=verified.amount;
       }
       record.store.revision=(record.store.revision??0)+1;
       this.pendingIapEvents.push({hash,account:p.accountId,product:productId,at:Date.now()});
       advanceQuest(homeState(this.game,p),'purchase');this.game.community.send(p);this.game.send(adapter,{type:'iapResult',requestId,productId,amount:verified.amount,membership:plan,membershipQueued,duplicate:false});
       // serial() flushes the credit and token ledger in one SQLite transaction.
       this.outbox?.push(()=>this.ctx.waitUntil(consumePlayPurchase(verified.accessToken,productId,purchaseToken).catch(()=>{})));
      }
     }else this.game.handle(p,msg);
    }
   }catch(e){const message=e instanceof SyntaxError?'읽을 수 없는 요청이에요.':e instanceof Error?e.message:'요청 오류';this.game.audit(p,'server_error','error',{code:'SERVER_ERROR',reason:message});this.game.send(adapter,{type:'error',message,requestId});}
  },!telemetryOnly);
 }
 async webSocketClose(ws:WebSocket,code:number,reason:string){await this.disconnected(ws);try{ws.close(code,reason);}catch{/* already closed */}}
 async webSocketError(ws:WebSocket){await this.disconnected(ws);}
 async disconnected(ws:WebSocket){await this.serial(()=>{const a=ws.deserializeAttachment() as Attachment;const p=[...this.game.sessions.values()].find(p=>p.id===a.id);if(p){this.game.audit(p,'disconnected','warn');this.game.disconnected(p,this.adapter(ws));}this.adapters.delete(ws);});}
 async alarm(){await this.serial(()=>{this.scheduledAlarm=null;this.game.tick();});}
}
