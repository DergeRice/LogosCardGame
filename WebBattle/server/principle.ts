import { lessons, STUDY_SECONDS } from '../shared/principle.js';
import { advanceQuest } from './dailyQuests.js';
import { changeCoins,homeState } from './homeProgress.js';
import type { Game } from './game.js';

type Player=ReturnType<Game['newPlayer']>;
type Reading={id:string;run:string;account:string;socket:Player['socket'];start:number;last:number};
// A reading session belongs to one connection, never to a persisted account snapshot.
const readings=new WeakMap<Player,Reading>();
export function lessonAction(game:Game,p:Player,msg:Record<string,unknown>,now=Date.now()){
 const current=readings.get(p),run=msg.run;
 if(typeof run!=='string'||!run||run.length>64)return;
 if(msg.type==='lessonLeave'){
  if(current?.run===run)readings.delete(p);
  return;
 }
 const id=msg.lesson;
 if(p.room||!p.accountId||typeof id!=='string'||!lessons.some(row=>row.id===id)){
  readings.delete(p);
  return game.fail(p,'학습 정보를 확인해 주세요.');
 }
 if(msg.type==='lessonStart'){
  readings.set(p,{id,run,account:p.accountId,socket:p.socket,start:now,last:now});
  return;
 }
 if(!current||current.run!==run||id!==current.id)return;
 if(current.socket!==p.socket||current.account!==p.accountId||now-current.last>12000){
  readings.delete(p);
  return game.send(p.socket,{type:'lessonResult',run,gold:0});
 }
 current.last=now;
 if(now-current.start<STUDY_SECONDS*1000)return;
 readings.delete(p);
 const home=homeState(game,p),today=home.daily!.lessons??=[],completed=home.completedLessons??=[];
 const gold=completed.includes(id)?50:500;
 if(gold===500)completed.push(id);
 if(!today.includes(id)){
  today.push(id);
  advanceQuest(home,'principle',1);
 }
 changeCoins(game,p,gold);
 game.community.send(p);
 game.send(p.socket,{type:'lessonResult',run,gold});
}
