import {advanceQuest} from './dailyQuests.js';
import {emptyTickets,isMatchTier,isMembership,unifiedPoints,type MatchTier,type MembershipId} from '../shared/commerce.js';
import {homeState,changeCoins} from './homeProgress.js';
import type {HomeProgress,SeasonReward} from '../shared/homeProgress.js';
import {FREE_BOX_INTERVALS,type FreeBox} from '../shared/freeBoxes.js';
import {AD_DAILY_LIMIT,AD_TICKET_MS,adDay,adRemaining,type AdBox} from '../shared/adRewards.js';
import {BASIC_PROFILES} from '../shared/profiles.js';
import {migrateProfiles,migrateEmoteCatalog} from '../shared/store.js';
import {BASIC_EMOTES,emoteSlots,type EmoteSlots} from '../shared/emotes.js';
import {randomInt,randomUUID} from 'node:crypto';
import type {Game} from './game.js';
import type {Peer,CommunityView,Invitation,StoreResult} from '../shared/community.js';
import {COSMETICS,dustPrice,leagueFor,defaultHubSave,openDemoBox,type HubSave} from '../shared/store.js';
import {seasonAt} from '../shared/season.js';
import {VERB_CATEGORIES,interleaveVerbCards,type MiniGameProgress,type MiniGameRun,type MiniGameView} from '../shared/miniGame.js';
import {flightSpeedForStreak,flightWindow,FLIGHT_ARRIVAL_GRACE_MS,FLIGHT_GATE_SPACING_MS,FLIGHT_ROUND_MS,type FlightChallenge,type FlightLane,type FlightProgress,type FlightRun,type FlightView} from '../shared/flightGame.js';
import {verifyFlightSteps} from '../shared/flightLocal.js';
import {FLIGHT_VERBS} from './flightWords.js';
import {kstDay} from './userStats.js';
type Player=ReturnType<Game['newPlayer']>;
export type AdTicket={id:string;box:AdBox;day:string;expiresAt:number;eventId?:string;result?:StoreResult};
export type CommunityRecord={receipt?:import("./subscription.js").Receipt;legacyPurchases?:boolean;welcomeRewardGranted?:boolean;flightPermit?:{id:string;at:number};home?:HomeProgress;seasonRewards?:SeasonReward[];adTicket?:AdTicket;superUser?:boolean;superCatalogSize?:number;nicknameChanges?:{requestId:string;name:string;cost:number}[];id:string;name:string;avatar:Player['avatar'];friends:string[];incoming:string[];store:HubSave;results:StoreResult[];lastRequest?:number;legacyRookiePoints?:number;leaguePoints?:Partial<Record<MatchTier,number>>;rankGames?:number;seasonGames?:number;gamesPlayed?:number;activeDays?:number;lastActiveDay?:string;rating?:number;ratingHistory?:{season:string;rating:number;rank:number|null;games:number}[];miniGame?:MiniGameProgress;flight?:FlightProgress;grants?:string[]};
export type CommunityInvite=Invitation & {to:string};
export class Community {
 records=new Map<string,CommunityRecord>();invites=new Map<string,CommunityInvite>();
 constructor(private game:Game){}
 id(p:Pick<Player,'id'|'accountId'>){return p.accountId??p.id;}
 record(p:Pick<Player,'id'|'accountId'|'name'|'avatar'|'profileId'|'rating'>){const id=this.id(p);let record=this.records.get(id);if(!record){const initial=defaultHubSave();initial.profile=p.profileId??BASIC_PROFILES[randomInt(BASIC_PROFILES.length)].id;initial.gold=0;initial.diamonds=0;record={id,name:p.name,avatar:p.avatar,friends:[],incoming:[],store:initial,results:[]};this.records.set(id,record);}delete (record as CommunityRecord&{playTimeMs?:number}).playTimeMs;migrateProfiles(record.store,id);record.store.board??='board-classic';record.store.emote??='emote-hello';migrateEmoteCatalog(record.store);if(!record.store.owned.includes('board-classic'))record.store.owned.push('board-classic');if(record.superUser&&record.superCatalogSize!==COSMETICS.length){record.store.owned=[...new Set([...record.store.owned,...COSMETICS.map(c=>c.id)])];record.superCatalogSize=COSMETICS.length;}record.rating=p.rating;record.name=p.name;record.avatar=p.avatar;return record;}
 grantWelcomeReward(record:CommunityRecord):boolean{
  if(record.welcomeRewardGranted)return false;
  const home=record.home??={};
  if(!this.game.unifiedPlay){
   const tickets=home.tickets??=emptyTickets();
   tickets.silver+=10;
  }
  record.welcomeRewardGranted=true;
  record.store.revision=(record.store.revision??0)+1;
  return true;
 }
 markActive(p:Player){const record=this.record(p),day=kstDay();if(record.lastActiveDay!==day){record.lastActiveDay=day;record.activeDays=(record.activeDays??0)+1;}return record;}
 player(id:string){return [...this.game.sessions.values()].find(p=>this.id(p)===id);}
 peer(id:string):Peer|undefined{const p=this.player(id),r=p?this.record(p):this.records.get(id);return r?{id,name:r.name,avatar:r.avatar,profileId:r.store.profile,characterId:r.store.character,frameId:r.store.frame,online:Boolean(p?.socket?.readyState===1)}:undefined;}
 view(p:Player):CommunityView{const r=this.markActive(p);this.rollMiniSeason();this.rollFlightSeason();const {studyRun,usedCoupons,...home}=homeState(this.game,p);return {legacyPurchases:r.legacyPurchases,planGate:this.game.planEnabled(p),planStores:this.game.storesFor(p),membershipSales:false,home,seasonRewards:r.seasonRewards??[],leaguePlayers:this.game.leaguePlayers(),leaguePoints:this.game.unifiedPlay?{silver:unifiedPoints(r.leaguePoints,r.legacyRookiePoints)}:{...r.leaguePoints,silver:(r.leaguePoints?.silver??0)+(r.legacyRookiePoints??0)},serverNow:Date.now(),adEnabled:this.game.adRewardsEnabled&&!(r.home?.membership&&r.home.membership.endAt>Date.now()),...(r.superUser?{superUser:true}:{}),rankGames:r.rankGames??0,gamesPlayed:r.gamesPlayed??0,activeDays:r.activeDays??0,ratingHistory:r.ratingHistory??[],miniGameHistory:r.miniGame?.history??[],flightHistory:r.flight?.history??[],friends:r.friends.map(id=>this.peer(id)).filter((x):x is Peer=>Boolean(x)),incoming:r.incoming.map(id=>this.peer(id)).filter((x):x is Peer=>Boolean(x)),outgoing:[...this.records.values()].filter(x=>x.incoming.includes(r.id)).map(x=>x.id),invites:[...this.invites.values()].filter(i=>i.to===r.id&&i.expiresAt>Date.now()).map(({to,...i})=>i),store:{...r.store,gold:p.coins??0}};}
 send(p:Player){this.game.send(p.socket,{type:'community',community:this.view(p)});}
 publish(){for(const p of this.game.sessions.values())if(p.socket?.readyState===1)this.send(p);}
 migrate(p:Player,oldId:string){const nextId=this.id(p),old=this.records.get(oldId);if(oldId===nextId||!old)return;const target=this.records.get(nextId);if(!target){old.id=nextId;this.records.set(nextId,old);}else{target.friends=[...new Set([...target.friends,...old.friends])].filter(x=>x!==nextId);target.incoming=[...new Set([...target.incoming,...old.incoming])].filter(x=>x!==nextId);}this.records.delete(oldId);for(const r of this.records.values()){r.friends=[...new Set(r.friends.map(x=>x===oldId?nextId:x))].filter(x=>x!==r.id);r.incoming=[...new Set(r.incoming.map(x=>x===oldId?nextId:x))].filter(x=>x!==r.id);}}
 request(p:Player,msg:Record<string,unknown>){const room=p.room&&this.game.rooms.get(p.room),target=room&&room.phase==='result'&&(room.resultPlayers??this.game.view(room,p).players).find(x=>x.id===msg.targetId&&!x.ai),r=this.record(p);if(!target||target.id===p.id)return this.game.fail(p,'결과 화면의 다른 참가자에게 요청해 주세요.');const targetSession=[...this.game.sessions.values()].find(x=>x.id===target.id)??this.player(target.socialId??''),other=targetSession?this.record(targetSession):this.records.get(target.socialId??target.id);if(!other)return this.game.fail(p,'만료된 참가자예요.');if(r.friends.includes(other.id)){this.send(p);return;}if(other.incoming.includes(r.id)){this.send(p);return;}if(Date.now()-(r.lastRequest??0)<1000)return this.game.fail(p,'친구 요청은 잠시 뒤 다시 보내 주세요.');if(r.friends.length>=100||other.friends.length>=100||other.incoming.length>=50)return this.game.fail(p,'친구 또는 요청 목록이 가득 찼어요.');r.lastRequest=Date.now();other.incoming.push(r.id);advanceQuest(homeState(this.game,p),'friend');this.publish();}
 reply(p:Player,msg:Record<string,unknown>){const r=this.record(p),id=typeof msg.id==='string'?msg.id:'',other=this.records.get(id);if(!other||!r.incoming.includes(id))return this.game.fail(p,'유효한 친구 요청이 없어요.');if(msg.accept===true){if(r.friends.length>=100||other.friends.length>=100)return this.game.fail(p,'친구 목록이 가득 찼어요.');r.friends=[...new Set([...r.friends,id])];other.friends=[...new Set([...other.friends,r.id])];other.incoming=other.incoming.filter(x=>x!==r.id);}r.incoming=r.incoming.filter(x=>x!==id);this.publish();}
 invite(p:Player,msg:Record<string,unknown>){const room=this.game.lobbyRoom(p),r=this.record(p),id=typeof msg.id==='string'?msg.id:'',other=this.player(id);if(!room||room.hostId!==p.id||room.players.length>=6)return this.game.fail(p,'여유 있는 대기방의 방장만 초대할 수 있어요.');if(!r.friends.includes(id)||!other||other.socket?.readyState!==1||other.room)return this.game.fail(p,'홈에 접속 중인 친구를 초대해 주세요.');const existing=[...this.invites.values()].find(i=>i.to===id&&i.code===room.code&&i.expiresAt>Date.now());if(existing)return this.game.fail(p,'이미 초대를 보냈어요.');const invitation={id:randomUUID(),from:this.peer(r.id)!,to:id,code:room.code,roomName:room.name??'친구의 방',expiresAt:Date.now()+120000};this.invites.set(invitation.id,invitation);this.send(other);this.game.send(p.socket,{type:'notice',message:'친구에게 초대를 보냈어요.'});}
 acceptInvite(p:Player,msg:Record<string,unknown>){const i=this.invites.get(String(msg.id));if(!i||i.to!==this.id(p)||i.expiresAt<=Date.now())return this.game.fail(p,'초대가 만료되었어요.');if(msg.accept===true){if(p.room)return this.game.fail(p,'현재 방에서 나온 뒤 초대를 받아 주세요.');this.game.joinRoom(p,i.code);}this.invites.delete(i.id);this.send(p);}
 issueAdTicket(p:Player,msg:Record<string,unknown>){
  if(!this.game.adRewardsEnabled||((homeState(this.game,p).membership?.endAt??0)>Date.now()))return this.game.fail(p,'광고를 이용할 수 없어요.');
  if(p.room)return this.game.fail(p,'광고 상자는 홈에서 열어 주세요.');
  const box=msg.box;if(this.game.ticketEconomy&&box==='gold')return this.game.fail(p,'골드 박스 판매가 종료됐어요.');if(box!=='silver'&&box!=='gold')return this.game.fail(p,'실버 또는 골드 상자를 선택해 주세요.');
  const r=this.record(p),now=Date.now();
  if(adRemaining(r.store.adUsage,now)<=0)return this.game.fail(p,'오늘 광고 상자를 모두 열었어요.');
  const active=r.adTicket;
  if(active&&!active.result&&active.expiresAt>now&&/^[a-f0-9]{32}$/.test(active.id)){if(active.box!==box)return this.game.fail(p,'진행 중인 광고를 마친 뒤 다시 시도해 주세요.');this.game.send(p.socket,{type:'adTicket',ticket:active.id,box,expiresAt:active.expiresAt});return;}
  const ticket:AdTicket={id:randomUUID().replaceAll('-',''),box,day:adDay(now),expiresAt:now+AD_TICKET_MS};r.adTicket=ticket;
  this.game.send(p.socket,{type:'adTicket',ticket:ticket.id,box,expiresAt:ticket.expiresAt});
 }
 adStatus(p:Player,msg:Record<string,unknown>){const ticket=String(msg.ticket??''),r=this.record(p),active=r.adTicket;if(!active||active.id!==ticket)return this.game.fail(p,'광고 요청을 찾을 수 없어요.');if(active.result){this.game.send(p.socket,{type:'storeResult',...active.result});return;}this.game.send(p.socket,{type:'adStatus',ticket,pending:active.expiresAt>Date.now()});}
 claimClientAdReward(p:Player,msg:Record<string,unknown>){
  if(!this.game.adRewardsEnabled||p.room)return this.game.fail(p,'광고 보상을 받을 수 없어요.');
  const ticketId=typeof msg.ticket==='string'?msg.ticket:'';
  const ticket=this.record(p).adTicket;
  if(!/^[a-f0-9]{32}$/.test(ticketId)||ticket?.id!==ticketId)return this.game.fail(p,'광고 요청을 찾을 수 없어요.');
  if(ticket.result){this.adStatus(p,{ticket:ticketId});return;}
  // LevelPlay's OnAdRewarded event is the completion signal used by QTlingo.
  // Keep the server-issued ticket, one-time result, and daily cap in charge of credit.
  const result=this.claimAdTicket(ticketId,`sdk-${ticketId}`);
  if(result!=='granted'&&result!=='duplicate')this.game.fail(p,result==='expired'?'광고 요청이 만료됐어요.':'광고 보상을 지급하지 못했어요.');
 }
 claimAdTicket(ticketId:string,eventId:string,now=Date.now()):'granted'|'duplicate'|'missing'|'expired'|'limit'{
  const r=[...this.records.values()].find(record=>record.adTicket?.id===ticketId),ticket=r?.adTicket;
  if(!r||!ticket)return 'missing';
  // A late signed S2S callback may follow the SDK reward. Acknowledge it without paying twice.
  if(ticket.result)return 'duplicate';
  if(now>ticket.expiresAt+60_000)return 'expired';
  if((r.store.adUsage?.[ticket.day]??0)>=AD_DAILY_LIMIT)return 'limit';
  const opened=openDemoBox(r.store,ticket.box,1,()=>randomInt(1000000000)/1000000000,true);
  opened.next.adUsage={...r.store.adUsage,[ticket.day]:(r.store.adUsage?.[ticket.day]??0)+1};
  opened.next.revision=(r.store.revision??0)+1;r.store=opened.next;
  const result:StoreResult={requestId:ticket.id,source:'box',box:ticket.box,rewards:opened.rewards};ticket.result=result;ticket.eventId=eventId;
  r.results.push(result);r.results=r.results.slice(-20);
  const player=this.player(r.id);if(player){this.send(player);this.game.send(player.socket,{type:'storeResult',...result});}
  return 'granted';
 }
 store(p:Player,msg:Record<string,unknown>){if(p.room)return this.game.fail(p,'상점은 홈에서 이용해 주세요.');const r=this.record(p),requestId=typeof msg.requestId==='string'?msg.requestId:'';if(!requestId||requestId.length>80)return this.game.fail(p,'유효한 구매 요청이 필요해요.');const prior=r.results.find(x=>x.requestId===requestId);if(prior){this.send(p);this.game.send(p.socket,{type:'storeResult',...prior});return;}if(msg.storeVersion!==(r.store.revision??0)){this.send(p);return this.game.fail(p,'상점 정보가 바뀌었어요. 다시 선택해 주세요.');}let result:StoreResult;
 if(this.game.ticketEconomy&&msg.box==='gold')return this.game.fail(p,'골드 박스 판매가 종료됐어요.');
 if(msg.type==='storeOpenFree'){const box=String(msg.box);if(!Object.hasOwn(FREE_BOX_INTERVALS,box)||msg.count!==1)return this.game.fail(p,'무료 상자는 실버 또는 골드 1개만 열 수 있어요.');const nextAt=r.store.freeBoxAt?.[box as FreeBox]??0;if(Date.now()<nextAt){this.send(p);return this.game.fail(p,'아직 무료 상자를 열 수 없어요.');}const opened=openDemoBox({...r.store,gold:p.coins??0},box,1,()=>randomInt(1000000000)/1000000000,true);opened.next.freeBoxAt={...r.store.freeBoxAt,[box]:Date.now()+FREE_BOX_INTERVALS[box as FreeBox]};r.store=opened.next;result={requestId,source:'box',box,rewards:opened.rewards};}
 else if(msg.type==='storeOpen'){const opened=openDemoBox({...r.store,gold:p.coins??0},String(msg.box),Number(msg.count),()=>randomInt(1000000000)/1000000000,r.superUser===true);r.store=opened.next;p.coins=opened.next.gold;result={requestId,source:'box',box:String(msg.box),rewards:opened.rewards};}
 else{const item=COSMETICS.find(c=>c.id===msg.id);if(!item||r.store.owned.includes(item.id))return this.game.fail(p,'아직 보유하지 않은 치장을 선택해 주세요.');const price=r.superUser?0:dustPrice(item.type);if(r.store.dust<price)return this.game.fail(p,`별가루 ${price}개가 필요해요.`);r.store.dust-=price;r.store.owned.push(item.id);result={requestId,source:'redeem',rewards:[{name:item.name,type:item.type,duplicate:false,image:item.image,itemId:item.id}]};}
 r.store.revision=(r.store.revision??0)+1;const account=[...this.game.accounts.values()].find(a=>a.id===p.accountId);if(account)account.coins=p.coins;r.results.push(result);r.results=r.results.slice(-20);if(msg.type!=='storeOpenFree')advanceQuest(homeState(this.game,p),'purchase');this.send(p);this.game.send(p.socket,{type:'storeResult',...result});}
 setEmotes(p:Player,msg:Record<string,unknown>){
  if(p.room)return this.game.fail(p,'감정표현은 홈에서 장착해 주세요.');
  const r=this.record(p),slots=msg.slots;
  if(!Array.isArray(slots)||slots.length!==4||slots.some(id=>id!==null&&(typeof id!=='string'||!r.store.owned.includes(id)||!COSMETICS.some(c=>c.type==='emote'&&c.id===id)))||new Set(slots.filter(Boolean)).size!==slots.filter(Boolean).length)return this.game.fail(p,'서로 다른 보유 감정표현을 최대 4개 선택해 주세요.');
  r.store.emotes=[...slots] as EmoteSlots;r.store.emote=r.store.emotes.find((id):id is string=>Boolean(id))??'emote-hello';this.send(p);
 }
 equip(p:Player,msg:Record<string,unknown>){const r=this.record(p),item=COSMETICS.find(c=>c.id===msg.id);if(!item||!r.store.owned.includes(item.id))return this.game.fail(p,'보유한 치장만 장착할 수 있어요.');if(item.type==='emote'){const slots=emoteSlots(r.store).map(id=>id===item.id?null:id);slots[0]=item.id;return this.setEmotes(p,{slots});}if((item.type==='profile'||item.type==='character'||item.type==='background'||item.type==='frame'||item.type==='board')&&r.store[item.type]!==item.id){r.store[item.type]=item.id;advanceQuest(homeState(this.game,p),item.type);}this.send(p);}

 ranking(p:Player,tier:unknown){
  if(isMatchTier(tier)){
   const rows=[...this.records.values()].flatMap(r=>{
    const points=this.game.unifiedPlay?unifiedPoints(r.leaguePoints,r.legacyRookiePoints):(r.leaguePoints?.[tier]??0)+(tier==='silver'?r.legacyRookiePoints??0:0);
    return points>0||(tier==='silver'&&r.legacyRookiePoints!==undefined)?[{id:r.id,name:r.name,avatar:r.avatar,profileId:r.store.profile,frameId:r.store.frame,points}]:[];
   }).sort((a,b)=>b.points-a.points||a.id.localeCompare(b.id));
   this.game.send(p.socket,{type:'ranking',tier,players:rows.slice(0,100),total:rows.length});
   return;
  }
  if(!Number.isInteger(tier)||Number(tier)<0||Number(tier)>7)return this.game.fail(p,'올바른 리그를 선택해 주세요.');for(const player of this.game.sessions.values())this.record(player);const rows=[...this.records.values()].filter(r=>(r.rankGames??0)>=3&&leagueFor(r.rating??1000).tier===tier).map(r=>({id:r.id,name:r.name,avatar:r.avatar,profileId:r.store.profile,characterId:r.store.character,frameId:r.store.frame,rating:r.rating??1000})).sort((a,b)=>b.rating-a.rating||a.id.localeCompare(b.id));this.game.send(p.socket,{type:'ranking',tier,players:rows.slice(0,100),total:rows.length});}
 grantGold(name:string,amount:number,grantId:string,playerId?:string){const candidates=[...this.game.sessions.values()].filter(p=>!p.ai&&p.name===name&&(!playerId||p.id===playerId));if(candidates.length!==1)throw Error(`대상 ${candidates.length}명: 고유한 닉네임/ID 확인이 필요합니다.`);const p=candidates[0],record=this.record(p);if(!Number.isSafeInteger(amount)||amount<0||amount>99999999||!grantId||grantId.length>80)throw Error('잘못된 지급 요청');if(record.grants?.includes(grantId))return {id:p.id,name:p.name,gold:p.coins,duplicate:true};p.coins=amount;const account=[...this.game.accounts.values()].find(a=>a.id===p.accountId);if(account)account.coins=amount;record.grants=[...(record.grants??[]),grantId].slice(-50);this.game.audit(p,'admin_gold_grant','info',{reason:`관리자 테스트 골드 잔액 ${amount}`,requestId:grantId});this.send(p);return {id:p.id,name:p.name,gold:p.coins,duplicate:false};}
 seedTestFriends(name:string,grantId:string,playerId?:string){
  if(typeof name!=='string'||!grantId||typeof grantId!=='string'||grantId.length>80)throw Error('잘못된 테스트 친구 요청');
  const candidates=[...this.game.sessions.values()].filter(p=>!p.ai&&p.name===name&&(!playerId||p.id===playerId));
  if(candidates.length!==1)throw Error(`대상 ${candidates.length}명: 고유한 닉네임/ID 확인이 필요합니다.`);
  const p=candidates[0],record=this.record(p),seeds=[['naro','테스트 나로','pronoun'],['tori','테스트 토리','verb'],['bora','테스트 보라','adjective'],['mori','테스트 모리','count'],['ruri','테스트 루리','mass']] as const;
  const response=(added:number,duplicate:boolean)=>({id:p.id,name:p.name,added,duplicate,total:record.friends.length,friends:this.view(p).friends.filter(f=>f.id.startsWith('test-friend-'))});
  if(record.grants?.includes(grantId))return response(0,true);
  const missing=seeds.filter(([key])=>!record.friends.includes('test-friend-'+key));if(record.friends.length+missing.length>100)throw Error('친구 목록이 가득 찼어요.');
  for(const [key,name,avatar]of seeds){const id='test-friend-'+key;let friend=this.records.get(id);if(!friend){friend={id,name,avatar,friends:[],incoming:[],store:defaultHubSave(),results:[],rankGames:0};this.records.set(id,friend)}if(!friend.friends.includes(record.id))friend.friends.push(record.id);if(!record.friends.includes(id))record.friends.push(id);}
  record.grants=[...(record.grants??[]),grantId].slice(-50);this.game.audit(p,'admin_test_friends_grant','info',{reason:`테스트 친구 ${missing.length}명 추가`,requestId:grantId});this.send(p);return response(missing.length,false);
 }
 grantItems(name:string,items:unknown,grantId:string,playerId?:string){
  if(typeof name!=='string'||typeof grantId!=='string'||!grantId||grantId.length>80||!Array.isArray(items)||items.length<1||items.length>20||items.some(id=>typeof id!=='string'||!COSMETICS.some(c=>c.id===id)))throw Error('잘못된 아이템 지급 요청');
  const candidates=[...this.game.sessions.values()].filter(p=>!p.ai&&p.name===name&&(!playerId||p.id===playerId));
  if(candidates.length!==1)throw Error(`대상 ${candidates.length}명: 고유한 닉네임/ID 확인이 필요합니다.`);
  const p=candidates[0],r=this.record(p),ids=[...new Set(items as string[])];
  const response=(added:string[],duplicate:boolean)=>({id:p.id,name:p.name,added,duplicate,owned:ids.filter(id=>r.store.owned.includes(id))});
  if(r.grants?.includes(grantId))return response([],true);
  const added=ids.filter(id=>!r.store.owned.includes(id));r.store.owned.push(...added);
  if(added.length)r.store.revision=(r.store.revision??0)+1;
  r.grants=[...(r.grants??[]),grantId].slice(-50);
  this.game.audit(p,'admin_items_grant','info',{reason:`관리자 아이템 ${added.length}개 지급`,requestId:grantId});this.send(p);return response(added,false);
 }
 private finishMiniRun(progress:MiniGameProgress,record:CommunityRecord){const run=progress.run;if(!run)return;progress.best=Math.max(progress.best,run.correct);progress.plays++;progress.correct+=run.correct;progress.wrong+=run.wrong;progress.run=undefined;if(run.correct+run.wrong>0&&kstDay(run.endsAt)===kstDay())advanceQuest(record.home??={},'miniComplete');}
 private finishExpiredMiniRuns(now=Date.now()){for(const record of this.records.values())if(record.miniGame?.run&&record.miniGame.run.endsAt<=now)this.finishMiniRun(record.miniGame,record);}
 rollMiniSeason(now=Date.now()){
  const season=seasonAt(now);
  const ending=[...this.records.values()].filter(r=>r.miniGame&&r.miniGame.season!==season.id);
  if(!ending.length)return;
  for(const record of ending)this.finishMiniRun(record.miniGame!,record);
  const ranked=ending.filter(r=>(r.miniGame?.best??0)>0).sort((a,b)=>(b.miniGame?.best??0)-(a.miniGame?.best??0)||a.id.localeCompare(b.id));
  for(const record of ending){const progress=record.miniGame!,rank=ranked.findIndex(r=>r.id===record.id);progress.history=[...progress.history,{season:progress.season,best:progress.best,rank:rank<0?null:rank+1,plays:progress.plays,correct:progress.correct,wrong:progress.wrong}].slice(-12);progress.season=season.id;progress.best=0;progress.plays=0;progress.correct=0;progress.wrong=0;}
 }
 private miniProgress(p:Player){this.rollMiniSeason();this.finishExpiredMiniRuns();const record=this.record(p),season=seasonAt();return record.miniGame??(record.miniGame={season:season.id,best:0,plays:0,correct:0,wrong:0,history:[]});}
 private nextMiniPair(run:MiniGameRun){
  const pairs=VERB_CATEGORIES.flatMap((a,index)=>VERB_CATEGORIES.slice(index+1).map(b=>[a,b] as const));
  const choices=pairs.filter(([a,b])=>run.lastPair!==a.id+':'+b.id);
  const [a,b]=(choices.length?choices:pairs)[randomInt(choices.length||pairs.length)];
  run.lastPair=a.id+':'+b.id;run.pair=[a.id,b.id];
  run.queue=interleaveVerbCards(a,b,run.nextCardId);run.nextCardId+=run.queue.length;
 }
 private miniView(progress:MiniGameProgress):MiniGameView{
  this.finishExpiredMiniRuns();
  const season=seasonAt(),run=progress.run;
  const visibleCategory=(id:string)=>{const category=VERB_CATEGORIES.find(c=>c.id===id)!;return {id:category.id,label:category.label,line:category.line};};
  const ranking=[...this.records.values()].filter(r=>r.miniGame?.season===season.id&&(r.miniGame?.best??0)>0).map(r=>({id:r.id,name:r.name,profileId:r.store.profile,frameId:r.store.frame,score:r.miniGame!.best})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,100);
  return {serverNow:Date.now(),season:season.id,seasonEndsAt:season.endAt,best:progress.best,plays:progress.plays,history:progress.history,ranking,...(run&&run.queue[0]?{run:{id:run.id,startsAt:run.startsAt??run.startedAt,endsAt:run.endsAt,lockedUntil:run.lockedUntil,correct:run.correct,wrong:run.wrong,combo:run.combo??0,lastClientSeq:run.lastClientSeq??0,left:visibleCategory(run.pair[0]),right:visibleCategory(run.pair[1]),card:{id:run.queue[0].id,word:run.queue[0].word},cards:run.queue.map(card=>({...card})),upcoming:run.queue.slice(1,3).map(card=>({id:card.id,word:card.word})),audioWords:[...new Set(run.queue.map(card=>card.word))],feedback:run.feedback,missedWord:run.missedWord}}:{})};
 }
 miniStatus(p:Player){const progress=this.miniProgress(p);if(progress.run&&Date.now()>=progress.run.endsAt){this.finishMiniRun(progress,this.record(p));this.send(p);}this.game.send(p.socket,{type:'miniGameState',data:this.miniView(progress)});}
 private useMiniTicket(p:Player){
  if(!this.game.ticketEconomy||this.game.unifiedPlay)return true;
  const tickets=homeState(this.game,p).tickets!;
  if(tickets.mini<1){this.game.send(p.socket,{type:'miniTicketRequired'});return false;}
  tickets.mini--;this.send(p);return true;
 }
 grantMembership(id:string,plan:MembershipId,days:number,grantId?:string,queueConflict=false){
  const record=this.records.get(id);
  if(!record||!isMembership(plan)||!Number.isInteger(days)||days<1||days>186)throw Error('계정 또는 멤버십 정보가 잘못됐어요.');
  record.home??={};
  if(grantId&&record.grants?.includes(grantId))return record.home.membership;
  const now=Date.now();
  if(record.home.membership && record.home.membership.endAt<=now){
   const player=this.player(id);
   if(player)homeState(this.game,player);
  }
  const previous=record.home.membership;
  if(previous&&previous.endAt>now&&previous.id!==plan){
   if(queueConflict){(record.home.membershipQueue??=[]).push({id:plan,days});return previous;}
   throw Error('기존 멤버십이 끝난 뒤 다른 멤버십을 시작할 수 있어요.');
  }
  const extendsCurrent=previous&&previous.endAt>now;
  record.home.membership={id:plan,startAt:extendsCurrent?(previous.startAt??now):now,endAt:Math.max(now,previous?.endAt??0)+days*86400000,lastGiftDay:previous?.lastGiftDay};
  if(grantId)(record.grants??=[]).push(grantId);
  return record.home.membership;
 }
 miniStart(p:Player){if(p.room)return this.game.fail(p,'미니게임은 홈에서 시작해 주세요.');const progress=this.miniProgress(p),now=Date.now(),season=seasonAt(now);if(progress.run&&now>=progress.run.endsAt)this.finishMiniRun(progress,this.record(p));if(!progress.run){if(season.endAt-now<64_000)return this.game.fail(p,'새 시즌이 곧 시작돼요. 잠시 후 다시 시작해 주세요.');if(!this.useMiniTicket(p))return;const startsAt=now+3500,run:MiniGameRun={id:randomUUID(),startedAt:now,startsAt,endsAt:startsAt+60_000,lockedUntil:0,correct:0,wrong:0,pair:['',''],queue:[],nextCardId:0};this.nextMiniPair(run);progress.run=run;advanceQuest(homeState(this.game,p),'miniStart');this.send(p);}this.miniStatus(p);}
 miniChoose(p:Player,msg:Record<string,unknown>){const progress=this.miniProgress(p),run=progress.run;if(!run)return this.miniStatus(p);const seq=Number(msg.seq);if(msg.runId===run.id&&Number.isSafeInteger(seq)&&seq>0)run.lastClientSeq=Math.max(run.lastClientSeq??0,seq);const now=Date.now();if(now>=run.endsAt)return this.miniStatus(p);if(now<(run.startsAt??run.startedAt))return this.miniStatus(p);if(msg.runId!==run.id||msg.cardId!==run.queue[0]?.id||!['left','right'].includes(String(msg.side)))return this.miniStatus(p);if(now<run.lockedUntil)return this.miniStatus(p);const card=run.queue[0],chosen=run.pair[msg.side==='left'?0:1],chosenCategory=VERB_CATEGORIES.find(category=>category.id===chosen)!;run.queue.shift();if(!run.queue.length)this.nextMiniPair(run);if(chosenCategory.words.some(word=>word.toLowerCase()===card.word.toLowerCase())){run.correct++;
 if(this.game.unifiedPlay){
  const daily=homeState(this.game,p).daily!;
  if((daily.miniCoins??0)<500){
   daily.miniCoins=(daily.miniCoins??0)+5;
   changeCoins(this.game,p,5);
   if(run.correct%5===0)this.send(p);
  }
 }
 run.combo=(run.combo??0)+1;run.feedback=undefined;run.missedWord=undefined;}else{run.wrong++;run.combo=0;run.lockedUntil=now+1000;const category=VERB_CATEGORIES.find(c=>c.id===card.categoryId)!;run.feedback=`${card.word}은 ${category.description} 카드예요.`;run.missedWord=card.word;}this.miniStatus(p);}
 private flightProgress(p:Player){this.rollFlightSeason();const record=this.record(p),season=seasonAt(),progress=record.flight??(record.flight={season:season.id,bestDistance:0,bestScore:0,plays:0,history:[]});if(progress.run?.challenge.kind==='approach')this.nextFlightChallenge(progress.run,Date.now());if(progress.run){progress.run.challenge.coinLane=undefined;progress.run.challenge.hazardLane=undefined;progress.run.coinResolved=true;progress.run.hazardResolved=true;}return progress;}
 private finishFlight(progress:FlightProgress){const run=progress.run;if(!run)return;if(run.score>progress.bestScore){progress.bestDistance=run.distance;progress.bestScore=run.score;}progress.plays++;progress.lastResult={distance:run.distance,score:run.score,coins:run.coins};progress.run=undefined;}
 rollFlightSeason(now=Date.now()){
  const season=seasonAt(now),ending=[...this.records.values()].filter(record=>record.flight&&record.flight.season!==season.id);
  for(const record of ending)this.finishFlight(record.flight!);
  const ranked=ending.filter(record=>(record.flight?.bestScore??0)>0).sort((a,b)=>(b.flight!.bestScore-a.flight!.bestScore)||a.id.localeCompare(b.id));
  for(const record of ending){const progress=record.flight!,rank=ranked.findIndex(item=>item.id===record.id);progress.history=[...progress.history,{season:progress.season,bestDistance:progress.bestDistance,bestScore:progress.bestScore,rank:rank<0?null:rank+1,plays:progress.plays}].slice(-12);progress.season=season.id;progress.bestDistance=0;progress.bestScore=0;progress.plays=0;progress.lastResult=undefined;}
 }
 private nextFlightChallenge(run:FlightRun,now=Date.now(),awaitingReady=false){
  const verb=FLIGHT_VERBS[run.verbIndex%FLIGHT_VERBS.length],correctLane:FlightLane=randomInt(2)===0?'left':'right';
  const wrong=run.stage==='past'?verb.wrongPast:verb.wrongParticiple,answer=verb[run.stage],distractor=wrong[randomInt(wrong.length)];
  const startsAt=awaitingReady?(run.endsAt??run.startedAt+FLIGHT_ROUND_MS):now;
  const challenge:FlightChallenge={id:++run.challengeId,kind:'gate',verbIndex:run.verbIndex,stage:run.stage,left:correctLane==='left'?answer:distractor,right:correctLane==='right'?answer:distractor,correctLane,startsAt,deadline:startsAt+flightWindow(run.speed),...(awaitingReady?{awaitingReady:true}:{})};
  run.challenge=challenge;run.coinResolved=true;run.hazardResolved=true;
 }
 private shuffledFlightVerbs(previous?:number){
  const order=Array.from({length:FLIGHT_VERBS.length},(_,index)=>index);
  for(let i=order.length-1;i>0;i--){const j=randomInt(i+1);[order[i],order[j]]=[order[j],order[i]];}
  if(previous!==undefined&&order[0]===previous)[order[0],order[1]]=[order[1],order[0]];
  return order;
 }
 private flightView(progress:FlightProgress):FlightView{
  const season=seasonAt(),ranking=[...this.records.values()].filter(record=>record.flight?.season===season.id&&(record.flight?.bestScore??0)>0).map(record=>({id:record.id,name:record.name,profileId:record.store.profile,frameId:record.store.frame,distance:record.flight!.bestDistance,score:record.flight!.bestScore})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,100);
  const run=progress.run,publicRun=run?(()=>{const {correctLane:_secret,...challenge}=run.challenge,{verbIndex:_index,verbOrder:_order,verbPosition:_position,...visible}=run,verb=FLIGHT_VERBS[run.verbIndex%FLIGHT_VERBS.length];return {...visible,challenge,verb:{base:verb.base,meaning:verb.meaning}};})():undefined;
  return {serverNow:Date.now(),season:season.id,seasonEndsAt:season.endAt,bestDistance:progress.bestDistance,bestScore:progress.bestScore,plays:progress.plays,history:progress.history,ranking,...(publicRun?{run:publicRun}:{}),...(progress.lastResult?{lastResult:progress.lastResult}:{}),...(progress.lastSubmittedRunId?{lastSubmittedRunId:progress.lastSubmittedRunId}:{})};
 }
 private flightCollision(progress:FlightProgress,now=Date.now(),reason:'gate'|'hazard'|'timeout'='gate'){
  const run=progress.run;if(!run)return;
  const previous=run.challenge;
  run.hearts--;run.speedSteps=0;run.speed=flightSpeedForStreak(0);run.lastActionAt=now;run.lastResult='collision';run.collisionReason=reason;run.lastWord=FLIGHT_VERBS[run.verbIndex%FLIGHT_VERBS.length].base;
  if(run.hearts<=0)this.finishFlight(progress);else{const startsAt=now+FLIGHT_GATE_SPACING_MS;run.challenge={...previous,id:++run.challengeId,coinLane:undefined,hazardLane:undefined,startsAt,deadline:startsAt+flightWindow(run.speed),awaitingReady:false};run.coinResolved=true;run.hazardResolved=true;}
 }
 flightStatus(p:Player){const progress=this.flightProgress(p),run=progress.run,now=Date.now();if(run&&now>=run.startedAt+FLIGHT_ROUND_MS)this.finishFlight(progress);else if(run&&!run.challenge.awaitingReady&&now>run.challenge.deadline+FLIGHT_ARRIVAL_GRACE_MS)this.flightCollision(progress,now,'timeout');this.game.send(p.socket,{type:'flightState',data:this.flightView(progress)});}
 flightPermit(p:Player,msg:Record<string,unknown>){
  if(p.room||typeof msg.runId!=='string'||!/^[-a-zA-Z0-9]{8,80}$/.test(msg.runId))return this.game.fail(p,'플라이트를 시작할 수 없어요.');
  const record=this.record(p),old=record.flightPermit;
  if(old?.id!==msg.runId||Date.now()-old.at>180000){
   if(seasonAt().endAt-Date.now()<FLIGHT_ROUND_MS||!this.useMiniTicket(p))return;
   record.flightPermit={id:msg.runId,at:Date.now()};advanceQuest(homeState(this.game,p),'miniStart');this.send(p);
  }
  this.game.send(p.socket,{type:'flightPermit',runId:msg.runId});
 }
 flightSubmit(p:Player,msg:Record<string,unknown>){
  if(p.room)return this.game.fail(p,'미니게임은 홈에서 진행해 주세요.');
  const progress=this.flightProgress(p),runId=msg.runId;
  if(typeof runId!=='string'||runId.length<8||runId.length>80)return this.game.fail(p,'비행 기록이 올바르지 않습니다.');
  if(progress.lastSubmittedRunId===runId)return this.flightStatus(p);
  const record=this.record(p);
  if(this.game.ticketEconomy&&(record.flightPermit?.id!==runId||Date.now()-record.flightPermit.at>900000))return this.game.fail(p,'정상적으로 시작한 경기만 기록할 수 있어요.');
  const result=verifyFlightSteps(msg.steps);
  if(!result)return this.game.fail(p,'비행 기록을 확인할 수 없습니다.');
  record.flightPermit=undefined;progress.run=undefined;progress.lastSubmittedRunId=runId;progress.plays++;
  progress.lastResult={distance:result.distance,score:result.score,coins:0};advanceQuest(homeState(this.game,p),'miniComplete');this.send(p);
  if(result.score>progress.bestScore){progress.bestScore=result.score;progress.bestDistance=result.distance;}
  this.flightStatus(p);
 }
 flightStart(p:Player){if(p.room)return this.game.fail(p,'미니게임은 홈에서 시작해 주세요.');const progress=this.flightProgress(p);if(progress.run)return this.flightStatus(p);if(seasonAt().endAt-Date.now()<FLIGHT_ROUND_MS)return this.game.fail(p,'새 시즌이 곧 시작돼요. 잠시 후 다시 시작해 주세요.');if(!this.useMiniTicket(p))return;progress.lastResult=undefined;const now=Date.now(),verbOrder=this.shuffledFlightVerbs(),verbIndex=verbOrder[0],initial:FlightChallenge={id:0,kind:'gate',verbIndex,stage:'past',left:'',right:'',correctLane:'left',deadline:now};const run:FlightRun={id:randomUUID(),startedAt:now,endsAt:now+FLIGHT_ROUND_MS,speedSteps:0,hearts:3,distance:0,score:0,coins:0,speed:flightSpeedForStreak(0),verbIndex,verbOrder,verbPosition:0,stage:'past',challengeId:0,challenge:initial,lastActionAt:0};this.nextFlightChallenge(run,now+FLIGHT_GATE_SPACING_MS);progress.run=run;this.flightStatus(p);}
 flightGateReady(p:Player,msg:Record<string,unknown>){const progress=this.flightProgress(p),run=progress.run;if(!run)return this.flightStatus(p);if(Date.now()>=run.startedAt+FLIGHT_ROUND_MS)return this.flightStatus(p);const challenge=run.challenge;if(msg.runId!==run.id||msg.challengeId!==challenge.id||!challenge.awaitingReady)return this.flightStatus(p);const now=Date.now();if(challenge.id===1){run.startedAt=now;run.endsAt=now+FLIGHT_ROUND_MS;}const startsAt=now+FLIGHT_GATE_SPACING_MS;challenge.startsAt=startsAt;challenge.deadline=startsAt+flightWindow(run.speed);challenge.awaitingReady=false;this.flightStatus(p);}
 flightHazard(p:Player,_msg:Record<string,unknown>){this.flightStatus(p);}
 flightPickup(p:Player,_msg:Record<string,unknown>){this.flightStatus(p);}
 flightChoose(p:Player,msg:Record<string,unknown>){const progress=this.flightProgress(p),run=progress.run;if(!run)return this.flightStatus(p);const now=Date.now();if(now>=run.startedAt+FLIGHT_ROUND_MS)return this.flightStatus(p);const challenge=run.challenge;if(challenge.awaitingReady)return this.flightStatus(p);
  if(msg.runId!==run.id||msg.challengeId!==challenge.id||!['left','right','center'].includes(String(msg.side)))return this.flightStatus(p);
  if(now<challenge.deadline-Math.round(flightWindow(run.speed)*.28))return this.flightStatus(p);
  if(now>challenge.deadline+FLIGHT_ARRIVAL_GRACE_MS){this.flightCollision(progress,now,'timeout');return this.flightStatus(p);}
  if(!run.hazardResolved){this.flightCollision(progress,now,'hazard');return this.flightStatus(p);}
  const side=msg.side as FlightLane;run.lastActionAt=now;
  if(side!==challenge.correctLane){this.flightCollision(progress,now);return this.flightStatus(p);}
  run.distance+=100;run.score+=30;run.speedSteps=(run.speedSteps??0)+1;run.speed=flightSpeedForStreak(run.speedSteps);run.lastResult='correct';run.lastWord=FLIGHT_VERBS[run.verbIndex%FLIGHT_VERBS.length][run.stage];if(run.stage==='past')run.stage='participle';else{if(!run.verbOrder){run.verbOrder=this.shuffledFlightVerbs(run.verbIndex);run.verbPosition=-1;}run.verbPosition=(run.verbPosition??-1)+1;if(run.verbPosition>=run.verbOrder.length){run.verbOrder=this.shuffledFlightVerbs(run.verbIndex);run.verbPosition=0;}run.verbIndex=run.verbOrder[run.verbPosition];run.stage='past';}this.nextFlightChallenge(run,now+FLIGHT_GATE_SPACING_MS);
  this.flightStatus(p);
 }
 cleanup(){for(const [id,i]of this.invites)if(i.expiresAt<=Date.now())this.invites.delete(id);}
}
