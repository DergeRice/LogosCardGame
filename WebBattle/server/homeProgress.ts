import { hasPlan } from '../shared/plans.js';
import {dailyQuest} from '../shared/dailyQuests.js';
import {advanceQuest,dailyQuests} from './dailyQuests.js';
import {studyAction} from './study.js';
import {koreanDay} from '../shared/homeProgress.js';
import {emptyTickets,isMatchTier,MATCH_TIERS,MEMBERSHIPS,MINI_TICKET_PRICE,DAILY_FREE_PLAYS} from '../shared/commerce.js';
import {COSMETICS} from '../shared/store.js';
import {dailyProgress,type HomeProgress,type HomePlacement} from '../shared/homeProgress.js';
import type {Game} from './game.js';
type Player=ReturnType<Game['newPlayer']>;
const legacyGifts=new Map<string,number>(Object.values(MEMBERSHIPS).map(plan=>[plan.label+' 일일 보상',plan.silver]));

export function homeState(game:Game,p:Player):HomeProgress{
 const record=game.community.record(p);record.home??={};record.home.materials??={wood:0,fabric:0};const daily=dailyProgress(record.home);
 dailyQuests(record.home);
 record.home.tickets??=emptyTickets();
 if(game.unifiedPlay&&record.home.tickets){
  const tickets=record.home.tickets;
  const credit=tickets.mini*MINI_TICKET_PRICE+Object.entries(MATCH_TIERS).reduce((sum,[tier,plan])=>sum+tickets[tier as keyof typeof MATCH_TIERS]*plan.price,0);
  if(credit>0)changeCoins(game,p,credit);
  record.home.tickets=emptyTickets();
 }
 const today=Date.now();
 const home=record.home;
 // Convert only outstanding legacy gifts. The wallet and mailbox persist together.
 if(game.unifiedPlay&&p.accountId&&p.socket?.readyState===1&&home.mail?.length){
  let silver=0,hadTodaysGift=false;
  const remaining=home.mail.filter(mail=>{
   if(legacyGifts.get(mail.title)!==mail.silver||!Number.isSafeInteger(mail.silver))return true;
   silver+=mail.silver;
   if(mail.day===daily.day)hadTodaysGift=true;
   return false;
  });
  if(silver>0){
   changeCoins(game,p,silver*MATCH_TIERS.silver.price);
   home.mail=remaining;
   // A saved mail can predate lastGiftDay. Never pay today's gift twice.
   if(home.membership&&hadTodaysGift)home.membership.lastGiftDay=daily.day;
  }
 }
 const next=home.membershipQueue?.[0];
 if(p.accountId&&p.socket?.readyState===1&&next&&(home.membership?.endAt??0)<=today){
  home.membershipQueue!.shift();
  home.membership={id:next.id,startAt:today,endAt:today+next.days*86400000,lastGiftDay:home.membership?.lastGiftDay};
 }
 const membership=home.membership;
 if(p.accountId&&p.socket?.readyState===1&&membership&&membership.endAt>today&&membership.lastGiftDay!==daily.day){
  const dayNumber=(day:string)=>Date.parse(day+'T00:00:00Z')/86400000;
  const first=membership.startAt===undefined?dayNumber(daily.day):dayNumber(koreanDay(membership.startAt));
  const duration=membership.startAt===undefined?Infinity:Math.round((membership.endAt-membership.startAt)/86400000);
  if(dayNumber(daily.day)-first<duration){
   const plan=MEMBERSHIPS[membership.id];
   if(game.unifiedPlay)changeCoins(game,p,plan.silver*MATCH_TIERS.silver.price);
   else (record.home.mail??=[]).unshift({day:daily.day,title:plan.label+' 일일 보상',silver:plan.silver});
   membership.lastGiftDay=daily.day;
  }
 }
 return record.home;
}
export function homeAction(game:Game,p:Player,msg:Record<string,unknown>){
 if(p.room)return game.fail(p,'홈에서 이용해 주세요.');
 const record=game.community.record(p),home=homeState(game,p);
 if(msg.type==='studyStart'||msg.type==='studySubmit')return studyAction(game,p,home,msg);
 if(msg.type==='claimMail'){
  const index=home.mail?.findIndex(mail=>mail.day===msg.day)??-1;
  if(!p.accountId||index<0)return game.fail(p,'받을 수 있는 우편이 없어요.');
  const [mail]=home.mail!.splice(index,1);
  if(game.unifiedPlay)changeCoins(game,p,mail.silver*MATCH_TIERS.silver.price);else home.tickets!.silver+=mail.silver;
 }else if(msg.type==='buyTicket'){
  if(game.unifiedPlay)return game.fail(p,'티켓 판매가 종료됐어요.');
  const ticket=msg.ticket;
  if(ticket!=='mini'&&!isMatchTier(ticket))return game.fail(p,'티켓을 선택해 주세요.');
  const price=ticket==='mini'?MINI_TICKET_PRICE:MATCH_TIERS[ticket].price;
  if((record.store.revision??0)!==msg.revision)return game.fail(p,'잔액을 새로고침한 뒤 다시 시도해 주세요.');
  if(p.coins<price)return game.fail(p,'골드가 부족해요.');
  changeCoins(game,p,-price);
  home.tickets![ticket]++;
  record.store.revision=(record.store.revision??0)+1;
  advanceQuest(home,'purchase');
 }else if(msg.type==='claimDaily'){
  const quest=typeof msg.id==='string'?dailyQuest(msg.id):undefined,state=dailyQuests(home);
  if(!quest||msg.day!==state.day||!state.ids.includes(quest.id)||(state.progress[quest.id]??0)<quest.target||state.claimed.includes(quest.id))
   return game.fail(p,'받을 수 있는 퀘스트 보상이 없어요.');
  state.claimed.push(quest.id);
  if('gold' in quest.reward)changeCoins(game,p,quest.reward.gold);
  else if(game.unifiedPlay)changeCoins(game,p,quest.reward.ticket==='mini'?MINI_TICKET_PRICE:MATCH_TIERS.silver.price);
  else home.tickets![quest.reward.ticket]++;
 }else if(msg.type==='tutorialComplete'){
  if(!p.accountId)return game.fail(p,'계정 로그인 후 튜토리얼을 완료해 주세요.');
  home.tutorialCompletedAt??=Date.now();
 }else if(msg.type==='homeSave'){
  if(!p.accountId)return game.fail(p,'계정 로그인 후 집을 저장해 주세요.');
  if(!Array.isArray(msg.placements)||msg.placements.length>6)return game.fail(p,'최대 6개까지 배치할 수 있어요.');
  const placements:HomePlacement[]=[],ids=new Set<string>();
  for(const item of msg.placements){
   if(!item||typeof item!=='object')return game.fail(p,'올바른 배치가 아니에요.');
   const {id,itemId,x,y}=item;
   if(typeof id!=='string'||!/^[-\w]{1,40}$/.test(id)||ids.has(id)||typeof itemId!=='string'||!record.store.owned.includes(itemId)||!COSMETICS.some(c=>c.id===itemId&&c.type==='character')||typeof x!=='number'||typeof y!=='number'||!Number.isFinite(x)||!Number.isFinite(y)||x<5||x>95||y<10||y>90)return game.fail(p,'보유한 캐릭터를 집 안에 배치해 주세요.');
   ids.add(id);placements.push({id,itemId,x:Math.round(x),y:Math.round(y)});
  }
  home.placements=placements;
 }else if(msg.type==='homeVisit'){
  const ownerId=typeof msg.ownerId==='string'?msg.ownerId:'',owner=game.community.records.get(ownerId);
  if(!owner||(ownerId!==record.id&&!record.friends.includes(ownerId)))return game.fail(p,'친구의 집만 방문할 수 있어요.');
  game.send(p.socket,{type:'homeVisit',home:{ownerId,ownerName:owner.name,background:owner.store.background,placements:owner.home?.placements??[]}});return;
 }
 game.community.send(p);
}

export function canPlayFree(game:Game,p:Player){
 const home=homeState(game,p);
 return !game.planEnabled(p)||game.community.record(p).superUser===true||hasPlan(home)||(home.daily?.freePlaysUsed??0)<DAILY_FREE_PLAYS;
}
export function consumeFreePlay(game:Game,p:Player){
 const home=homeState(game,p);
 if(!game.planEnabled(p)||game.community.record(p).superUser||hasPlan(home))return;
 const daily=dailyProgress(home);daily.freePlaysUsed=(daily.freePlaysUsed??0)+1;
}

export function changeCoins(game:Game,p:Player,delta:number){
 p.coins+=delta;
 if(p.accountId){
  const account=[...game.accounts.values()].find(account=>account.id===p.accountId);
  if(account)account.coins=p.coins;
  for(const session of game.sessions.values())if(session.accountId===p.accountId)session.coins=p.coins;
 }
}
