import {dailyQuest} from '../shared/dailyQuests.js';
import {advanceQuest,dailyQuests} from './dailyQuests.js';
import {studyAction} from './study.js';
import {koreanDay} from '../shared/homeProgress.js';
import {emptyTickets,isMatchTier,MATCH_TIERS,MEMBERSHIPS,MINI_TICKET_PRICE} from '../shared/commerce.js';
import {COSMETICS} from '../shared/store.js';
import {dailyProgress,type HomeProgress,type HomePlacement} from '../shared/homeProgress.js';
import type {Game} from './game.js';
type Player=ReturnType<Game['newPlayer']>;
export function homeState(game:Game,p:Player):HomeProgress{
 const record=game.community.record(p);record.home??={};record.home.materials??={wood:0,fabric:0};const daily=dailyProgress(record.home);
 dailyQuests(record.home);
 record.home.tickets??=emptyTickets();
 const membership=record.home.membership;
 if(membership){
  const lastEligible=koreanDay(Math.min(Date.now(),membership.endAt-1));
  const toDay=(value:string)=>Date.parse(value+'T00:00:00Z')/86400000;
  const first=membership.startAt===undefined?toDay(daily.day):toDay(koreanDay(membership.startAt));
  const afterPrevious=membership.lastGiftDay?toDay(membership.lastGiftDay)+1:first;
  const last=membership.startAt===undefined?toDay(lastEligible):Math.min(toDay(lastEligible),first+Math.round((membership.endAt-membership.startAt)/86400000)-1);
  const days=last-Math.max(first,afterPrevious)+1;
  if(days>0){
   record.home.tickets.silver+=days*MEMBERSHIPS[membership.id].silver;
   membership.lastGiftDay=lastEligible;
  }
 }
 return record.home;
}
export function homeAction(game:Game,p:Player,msg:Record<string,unknown>){
 if(p.room)return game.fail(p,'홈에서 이용해 주세요.');
 const record=game.community.record(p),home=homeState(game,p);
 if(msg.type==='studyStart'||msg.type==='studySubmit')return studyAction(game,p,home,msg);
 if(msg.type==='buyTicket'){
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

export function changeCoins(game:Game,p:Player,delta:number){
 p.coins+=delta;
 if(p.accountId){
  const account=[...game.accounts.values()].find(account=>account.id===p.accountId);
  if(account)account.coins=p.coins;
  for(const session of game.sessions.values())if(session.accountId===p.accountId)session.coins=p.coins;
 }
}
