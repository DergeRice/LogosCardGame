import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {WebSocket} from 'ws';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
const adSecret='test-levelplay-private-key';
const persistence=await mkdtemp(join(tmpdir(),'logos-cloud-test-'));
const make=(diagnostics='1')=>new Miniflare(convertV4MiniflareOptions({modules:true,scriptPath:resolve('.runtime/cloudflare-build/worker.js'),compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],durableObjects:{BATTLE:{className:'BattleArena',useSQLite:true}},resourcePersistencePath:persistence,bindings:{ALLOWED_ORIGINS:'https://logos-card-battle.netlify.app',MATCH_SECONDS:'0',RECONNECT_SECONDS:'180',CAPTURE_DIAGNOSTICS:diagnostics,ADMIN_LOG_TOKEN:'test-admin-secret-32-characters-long',LEVELPLAY_S2S_PRIVATE_KEY:adSecret}}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
class Client{
 constructor(url){this.messages=[];this.ws=new WebSocket(url,{origin:'https://logos-card-battle.netlify.app'});this.ws.on('message',raw=>{const m=JSON.parse(raw);this.messages.push(m);if(m.type==='session')this.token=m.token;if(m.type==='state')this.room=m.room;});this.ws.on('error',()=>{});}
 async until(fn){const start=Date.now();while(!fn()){if(Date.now()-start>18000)throw Error('Timeout: '+JSON.stringify(this.messages.slice(-1)).slice(0,400));await wait(25);}}
 send(type,data={}){this.ws.send(JSON.stringify({type,matchId:this.room?.matchId,...data}));}
 async hello(name,token,authToken){await this.until(()=>this.ws.readyState===1);this.send('hello',{name,token,authToken});await this.until(()=>!!this.token);return this;}
}
let mf=make(),clients=[];
try{
 let url=new URL('/socket',await mf.ready);url.protocol='ws:';
 assert.equal((await (await mf.dispatchFetch('http://localhost/health')).json()).provider,'cloudflare');
 assert.equal((await mf.dispatchFetch('http://localhost/socket',{headers:{Upgrade:'websocket',Origin:'https://untrusted.example'}})).status,403);
 assert.equal((await mf.dispatchFetch('http://localhost/admin/accounts?name=dergerice%20dev')).status,401);
 assert.equal((await mf.dispatchFetch('http://localhost/admin/grants/super',{method:'POST',body:JSON.stringify({name:'dergerice dev',id:'forged'})})).status,401);
 assert.equal((await mf.dispatchFetch('http://localhost/stats/new-users?day=2026-02-30')).status,400);
 assert.equal((await mf.dispatchFetch('http://localhost/stats/new-users?day=2026-13-01')).status,400);
 const userDay=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 const userStats=async()=> (await(await mf.dispatchFetch(`http://localhost/stats/new-users?day=${userDay}`)).json());
 assert.deepEqual([(await userStats()).newGuestSessions,(await userStats()).newAccounts],[0,0]);
 clients=await Promise.all(['A','B','C','D'].map(n=>new Client(url).hello(n)));
 assert.equal((await userStats()).newGuestSessions,4);
 const flightRunId=randomUUID(),largeFlight={runId:flightRunId,steps:[],padding:'x'.repeat(5000)};
 const goldGrant=await mf.dispatchFetch('http://localhost/admin/grants/gold',{method:'POST',headers:{Authorization:'Bearer test-admin-secret-32-characters-long'},body:JSON.stringify({name:'A',amount:100,grantId:'cloudflare-flight-ticket'})});
 assert.equal(goldGrant.status,200);
 clients[0].send('buyTicket',{ticket:'mini',revision:0});
 clients[0].send('flightPermit',{runId:flightRunId});
 await clients[0].until(()=>clients[0].messages.some(m=>m.type==='flightPermit'&&m.runId===flightRunId));
 clients[0].send('flightSubmit',largeFlight);
 await clients[0].until(()=>clients[0].messages.some(m=>m.type==='flightState'&&m.data.lastSubmittedRunId===flightRunId));
 assert.equal(clients[0].messages.filter(m=>m.type==='flightState').at(-1).data.plays,1);
 clients[0].send('flightSubmit',largeFlight);
 await clients[0].until(()=>clients[0].messages.filter(m=>m.type==='flightState'&&m.data.lastSubmittedRunId===flightRunId).length===2);
 assert.equal(clients[0].messages.filter(m=>m.type==='flightState').at(-1).data.plays,1);
 const miniReplies=clients[0].messages.filter(m=>m.type==='miniGameState').length;
 for(let i=0;i<30;i++)clients[0].send('miniGameChoose',{runId:'rate-check',cardId:i,side:'left',seq:i+1});
 await clients[0].until(()=>clients[0].messages.filter(m=>m.type==='miniGameState').length===miniReplies+30);
 assert.equal(clients[0].messages.some(m=>m.type==='error'&&m.message==='요청이 너무 빨라요. 잠시 기다려 주세요.'),false);
 clients[1].send('adRewardTicket',{box:'silver'});
 await clients[1].until(()=>clients[1].messages.some(m=>m.type==='adTicket'));
 const adTicket=clients[1].messages.find(m=>m.type==='adTicket').ticket,adEvent='WorkerAd123',adTimestamp='202610221234',adUserId='LevelPlayUser123';
 const adSignature=createHash('md5').update(adTimestamp+adEvent+adUserId+'1'+adSecret).digest('hex');
 const adUrl=`http://localhost/ads/levelplay/callback?timestamp=${adTimestamp}&eventId=${adEvent}&userId=${adUserId}&dynamicUserId=${adTicket}&rewards=1&placement=logos_rewarded_box&signature=${adSignature}`;
 assert.equal((await mf.dispatchFetch(adUrl.replace('rewards=1','rewards=2'))).status,403);
 assert.equal((await mf.dispatchFetch(adUrl)).status,200);
 await clients[1].until(()=>clients[1].messages.some(m=>m.type==='storeResult'&&m.requestId===adTicket));
 assert.equal((await mf.dispatchFetch(adUrl)).status,200);
 assert.equal(clients[1].messages.filter(m=>m.type==='storeResult'&&m.requestId===adTicket).length,1);
 assert.equal(clients[1].messages.filter(m=>m.type==='community').at(-1).community.store.adUsage[new Date(Date.now()+9*3600000).toISOString().slice(0,10)],1);
 clients[0].send('register',{username:'cloud_player',password:'a strong cloud password'});
 await clients[0].until(()=>clients[0].messages.some(m=>m.type==='auth'));
 assert.deepEqual([(await userStats()).newGuestSessions,(await userStats()).newAccounts],[4,1]);
 const accountToken=clients[0].messages.find(m=>m.type==='auth').authToken;
 for(let i=1;i<clients.length;i++){
  const response=await mf.dispatchFetch('http://localhost/admin/grants/gold',{method:'POST',headers:{Authorization:'Bearer test-admin-secret-32-characters-long'},body:JSON.stringify({name:['A','B','C','D'][i],amount:2000,grantId:`cloudflare-silver-ticket-${i}`})});
  assert.equal(response.status,200);
  for(let count=1;count<=2;count++){
   const revision=clients[i].messages.filter(m=>m.type==='community').at(-1)?.community?.store?.revision??0;
   clients[i].send('buyTicket',{ticket:'silver',revision});
   await clients[i].until(()=>clients[i].messages.some(m=>m.type==='community'&&m.community?.home?.tickets?.silver===count));
  }
 }
 for(const c of clients){c.send('sessionQuick',{tier:'silver'});await c.until(()=>!!c.room);}
 for(const c of clients)await c.until(()=>c.room?.phase==='battle');
 assert.ok(clients.every(c=>c.room.endsAt===0&&c.room.expiresAt===0));assert.equal(new Set(clients.map(c=>c.room.code)).size,1);assert.ok(clients.every(c=>c.room.hand.length===5));
 const faces=clients.flatMap(c=>c.room.hand).map(c=>c.id);assert.equal(new Set(faces).size,20);
 let actor=clients.find(c=>c.room.hand.some(x=>x.kind==='verb'));
 for(let i=0;!actor&&i<3&&clients[0].room.deckCount>=8;i++){
  const voteId=clients[0].room.drawVote.id,before=clients[0].room.deckCount;
  for(const c of clients)c.send('drawVote',{voteId,approve:true});
  for(const c of clients)await c.until(()=>c.room.deckCount===before-4);
  actor=clients.find(c=>c.room.hand.some(x=>x.kind==='verb'));
 }
 const naturalCorrect=Boolean(actor);actor??=clients[0];const played=actor.room.hand.find(c=>c.kind==='verb')??actor.room.hand[0];
 const message={requestId:randomUUID(),handVersion:actor.room.handVersion,cards:[played.id]};actor.send('submit',message);actor.send('submit',message);
 await actor.until(()=>actor.room.judgment?.submissionId===message.requestId);if(naturalCorrect)assert.equal(actor.room.judgment.valid,true);assert.equal(actor.room.judgment.accepted,naturalCorrect);assert.equal(actor.room.players.find(p=>p.id===actor.room.you).score,naturalCorrect?actor.room.judgment.points:0);assert.equal(actor.room.hand.some(c=>c.id===played.id),!naturalCorrect);await actor.until(()=>actor.messages.some(m=>m.duplicate));
 const adminHeaders={Authorization:'Bearer test-admin-secret-32-characters-long',Origin:'https://logos-card-battle.netlify.app'};
 assert.equal((await mf.dispatchFetch('http://localhost/admin/logs')).status,200);
 assert.equal((await mf.dispatchFetch('http://localhost/admin/logs',{headers:{Authorization:'Bearer wrong'}})).status,200);
 assert.equal((await mf.dispatchFetch('http://localhost/admin/logs/access/bootstrap',{method:'POST'})).status,401);
 assert.equal((await mf.dispatchFetch('http://localhost/admin/logs/unknown',{method:'POST',body:'{}'})).status,401);
 const bootstrap=await (await mf.dispatchFetch('http://localhost/admin/logs/access/bootstrap',{method:'POST',headers:adminHeaders})).json();
 const session=await (await mf.dispatchFetch('http://localhost/admin/logs/access/redeem',{method:'POST',headers:{Origin:'https://logos-card-battle.netlify.app'},body:JSON.stringify({code:bootstrap.token})})).json();
 const sessionHeaders={Origin:'https://logos-card-battle.netlify.app',Authorization:'Bearer '+session.token};
 assert.equal((await mf.dispatchFetch('http://localhost/admin/logs',{headers:sessionHeaders})).status,200);
 assert.equal((await mf.dispatchFetch('http://localhost/admin/logs/access/redeem',{method:'POST',body:JSON.stringify({code:bootstrap.token})})).status,401);
 const audit=await (await mf.dispatchFetch('http://localhost/admin/logs?q='+message.requestId,{headers:adminHeaders})).json();
 assert.ok(audit.logs.some(e=>e.event==='submit_result'));
 assert.ok(audit.logs.every(e=>e.event!=='request'&&e.event!=='judgment'));
 assert.ok(audit.inventory.some(row=>row.kind==='player'&&row.count>=4));
 for(let i=0;i<8;i++)actor.send('clientEvent',{event:'ui_actions',events:['select']});
 await wait(300);
 const minimalLogs=await (await mf.dispatchFetch('http://localhost/admin/logs?limit=500',{headers:adminHeaders})).json();
 assert.ok(minimalLogs.logs.every(e=>e.event==='submit_result'||e.level==='error'||e.details.code==='AUDIO_FAILURE'));
 const resultLog=audit.logs.find(e=>e.event==='submit_result');assert.equal(resultLog.details.submittedCards[0].id,played.id);
 const sentenceStats=await (await mf.dispatchFetch('http://localhost/admin/logs/sentences',{headers:adminHeaders})).json();
 assert.equal(sentenceStats.total,naturalCorrect?1:0);assert.equal(sentenceStats.unique,naturalCorrect?1:0);
 const auditId=audit.logs[0].id;
 assert.equal(JSON.stringify(audit).includes(accountToken),false);
 const reviewed=await mf.dispatchFetch('http://localhost/admin/logs/'+auditId,{method:'POST',headers:{...adminHeaders,'Content-Type':'application/json'},body:JSON.stringify({status:'investigating',note:'재시작 저장 검사'})});assert.equal(reviewed.status,200);
 await wait(Math.max(0,actor.room.actionAt-Date.now())+30);
 const trashCard=actor.room.hand.find(c=>c.id!==played.id)??actor.room.hand[0],trashSize=actor.room.hand.length,trashDeck=actor.room.deckCount,trashRequest={requestId:randomUUID(),cardId:trashCard.id,handVersion:actor.room.handVersion};
 actor.send('discard',trashRequest);actor.send('discard',trashRequest);await actor.until(()=>actor.room.hand.length===trashSize-1);await actor.until(()=>actor.messages.some(m=>m.requestId===trashRequest.requestId&&m.duplicate));assert.equal(actor.room.deckCount,trashDeck);assert.equal(actor.room.storage.filter(c=>c.id===trashCard.id).length,1);assert.equal(actor.room.usedCards.filter(c=>c.id===trashCard.id).length,0);
 const saved=clients.map(c=>({token:c.token,room:c.room}));for(const c of clients)c.ws.close();await wait(250);await mf.dispose();
 mf=make();url=new URL('/socket',await mf.ready);url.protocol='ws:';
 clients=await Promise.all(saved.map((s,i)=>new Client(url).hello('resumed',s.token,i===0?accountToken:undefined)));
 assert.deepEqual([(await userStats()).newGuestSessions,(await userStats()).newAccounts],[4,1]);
 for(let i=0;i<4;i++){await clients[i].until(()=>clients[i].room?.phase==='battle');assert.equal(clients[i].room.matchId,saved[i].room.matchId);assert.deepEqual(clients[i].room.hand,saved[i].room.hand);}
 assert.equal(clients[saved.findIndex(s=>s.token===actor.token)].room.storage[0].id,trashCard.id);
 const persistedAudit=await (await mf.dispatchFetch('http://localhost/admin/logs?q='+message.requestId,{headers:adminHeaders})).json();assert.ok(persistedAudit.logs.some(e=>e.id===auditId&&e.note==='재시작 저장 검사'));
 assert.equal((await mf.dispatchFetch('http://localhost/admin/logs',{headers:sessionHeaders})).status,200);
 const persistedStats=await (await mf.dispatchFetch('http://localhost/admin/logs/sentences',{headers:adminHeaders})).json();assert.equal(persistedStats.total,sentenceStats.total);assert.equal(persistedStats.unique,sentenceStats.unique);
 const restored=clients[saved.findIndex(s=>s.token===actor.token)];restored.send('submit',message);await restored.until(()=>restored.messages.some(m=>m.duplicate));
 await wait(Math.max(0,restored.room.actionAt-Date.now())+30);const retrieve={requestId:randomUUID(),cardId:trashCard.id,handVersion:restored.room.handVersion,storageVersion:restored.room.storageVersion};restored.send('retrieveCard',retrieve);restored.send('retrieveCard',retrieve);await restored.until(()=>restored.room.storage.length===0&&restored.room.hand.some(c=>c.id===trashCard.id));await restored.until(()=>restored.messages.some(m=>m.requestId===retrieve.requestId&&m.duplicate));assert.equal(restored.room.hand.filter(c=>c.id===trashCard.id).length,1);
 const beforeDraw=clients[0].room.deckCount,voteId=clients[0].room.drawVote.id,handSizes=clients.map(c=>c.room.hand.length);for(const c of clients)c.send('drawVote',{voteId,approve:true});for(let i=0;i<clients.length;i++)await clients[i].until(()=>clients[i].room.hand.length===handSizes[i]+1);assert.equal(clients[0].room.deckCount,beforeDraw-4);
 // Reach the countdown through real unanimous distribution, then restart SQLite.
 while(clients[0].room.deckCount>=4){const vote=clients[0].room.drawVote.id,before=clients[0].room.deckCount;for(const c of clients)c.send('drawVote',{voteId:vote,approve:true});for(const c of clients)await c.until(()=>c.room.deckCount===before-4);}
 const countdownEnd=clients[0].room.endsAt,countdownStart=clients[0].room.countdownStartedAt;assert.equal(clients[0].room.finalRound,true);assert.equal(countdownEnd-countdownStart,60000);assert.ok(countdownEnd-clients[0].room.serverNow>=59000);
 const clockTokens=clients.map(c=>c.token);for(const c of clients)c.ws.close();await wait(250);await mf.dispose();mf=make();url=new URL('/socket',await mf.ready);url.protocol='ws:';clients=await Promise.all(clockTokens.map((token,i)=>new Client(url).hello('clock restored',token,i===0?accountToken:undefined)));for(const c of clients){await c.until(()=>c.room?.phase==='battle');assert.equal(c.room.endsAt,countdownEnd);assert.equal(c.room.countdownStartedAt,countdownStart);}
 console.log('PASS: exhausted deck starts sixty seconds; the exact countdown survives SQLite restart.');
 clients[0].send('leave');for(const c of clients.slice(1))await c.until(()=>c.room?.phase==='result');
 for(const c of clients.slice(1))c.send('retryMatch');for(const c of clients.slice(1))await c.until(()=>c.room?.phase==='battle'&&c.room.matchId!==saved[0].room.matchId);
 // Production default: gameplay persists while automatic diagnostics stay off.
 const beforeRestart=clients.slice(1).map(c=>({token:c.token,hand:c.room.hand,matchId:c.room.matchId}));
 for(const c of clients)c.ws.close();await wait(250);await mf.dispose();mf=make('0');url=new URL('/socket',await mf.ready);url.protocol='ws:';
 clients=await Promise.all(beforeRestart.map(s=>new Client(url).hello('restored',s.token)));
 for(let i=0;i<clients.length;i++){await clients[i].until(()=>clients[i].room?.phase==='battle');assert.deepEqual(clients[i].room.hand,beforeRestart[i].hand);}
 const special=['rob','exchange','protect','get2','get3','nothing'];const probe=clients.find(c=>c.room.hand.some(x=>!special.includes(x.kind)));assert.ok(probe);const quietId=randomUUID(),card=probe.room.hand.find(x=>!special.includes(x.kind));
 await wait(Math.max(0,probe.room.actionAt-Date.now())+30);
 probe.send('submit',{requestId:quietId,handVersion:probe.room.handVersion,cards:[card.id]});
 await probe.until(()=>probe.room.judgment?.submissionId===quietId);
 const quiet=await(await mf.dispatchFetch('http://localhost/admin/logs?q='+quietId)).json();assert.equal(quiet.logs.length,0);
 probe.send('discard',{requestId:randomUUID(),cardId:card.id,handVersion:probe.room.handVersion});
 // A rejected action must still obey cooldown. Send the actual discard after it.
 await wait(Math.max(0,probe.room.actionAt-Date.now())+30);
 if(probe.room.hand.some(c=>c.id===card.id))probe.send('discard',{requestId:randomUUID(),cardId:card.id,handVersion:probe.room.handVersion});
 await probe.until(()=>!probe.room.hand.some(c=>c.id===card.id));
 const quietSaved=clients.map(c=>({token:c.token,hand:c.room.hand}));for(const c of clients)c.ws.close();await wait(250);await mf.dispose();mf=make('0');url=new URL('/socket',await mf.ready);url.protocol='ws:';
 clients=await Promise.all(quietSaved.map(s=>new Client(url).hello('restored',s.token)));for(let i=0;i<clients.length;i++){await clients[i].until(()=>clients[i].room?.phase==='battle');assert.deepEqual(clients[i].room.hand,quietSaved[i].hand);}
 // A distinct synthetic account verifies destructive account deletion locally.
 // No production account or real user data is involved.
 const victim=await new Client(url).hello('Deletion fixture');clients.push(victim);
 assert.equal((await userStats()).newGuestSessions,5);
 victim.send('register',{username:'cloud_delete',password:'synthetic delete password'});await victim.until(()=>victim.messages.some(m=>m.type==='auth'));
 assert.equal((await userStats()).newAccounts,2);
 const deletionAuth=victim.messages.find(m=>m.type==='auth').authToken,deletedToken=victim.token;
 victim.send('deleteAccount',{authToken:deletionAuth,confirmation:'탈퇴',acknowledge:false});await victim.until(()=>victim.messages.some(m=>m.type==='accountDeletionResult'&&m.ok===false));
 victim.send('deleteAccount',{authToken:deletionAuth,confirmation:'탈퇴',acknowledge:true});await victim.until(()=>victim.messages.some(m=>m.type==='accountDeleted'));
 assert.equal((await(await mf.dispatchFetch('http://localhost/admin/accounts?name=cloud_delete',{headers:adminHeaders})).json()).accounts.length,0);
 for(const c of clients)c.ws.close();await wait(250);await mf.dispose();mf=make('0');url=new URL('/socket',await mf.ready);url.protocol='ws:';
 const deleted=await new Client(url).hello('Deleted check',deletedToken,deletionAuth);clients.push(deleted);assert.equal(deleted.messages.find(m=>m.type==='session').account,null);
 assert.equal((await(await mf.dispatchFetch('http://localhost/admin/accounts?name=cloud_delete',{headers:adminHeaders})).json()).accounts.length,0);
 console.log('PASS: authenticated account deletion persists across SQLite restart; deleted auth cannot restore the account.');
 console.log('PASS: production diagnostics disabled, human judgment/discard and restart recovery persist without new audit records.');
 console.log(`PASS: real Cloudflare runtime: 4 WebSockets, unique deck, ${naturalCorrect?'Correct':'invalid natural submission'} retention/dedupe, discard/dedupe, SQLite process restart recovery, unanimous draw, forfeit, rematch, rejected origin. No forced score/hand/winner.`);
}finally{for(const c of clients)c.ws.close();await mf.dispose();}

