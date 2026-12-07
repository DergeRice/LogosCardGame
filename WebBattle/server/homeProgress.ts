import {COSMETICS} from '../shared/store.js';
import {dailyProgress,type HomeProgress,type HomePlacement} from '../shared/homeProgress.js';
import type {Game} from './game.js';
type Player=ReturnType<Game['newPlayer']>;
export function homeState(game:Game,p:Player):HomeProgress{
 const record=game.community.record(p);record.home??={};record.home.materials??={wood:0,fabric:0};dailyProgress(record.home);return record.home;
}
export function homeAction(game:Game,p:Player,msg:Record<string,unknown>){
 if(p.room)return game.fail(p,'홈에서 이용해 주세요.');
 const record=game.community.record(p),home=homeState(game,p);
 if(msg.type==='tutorialComplete'){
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
