import {DECK_FACES,judgeCards,CARD_POS,RULES,type Card,type Difficulty} from '../shared/rules.js';
import {cardSentenceExample} from '../shared/card-sentence-example.js';
import {chooseMove} from '../server/ai.js';
const deck=DECK_FACES.map((f,i)=>({...f,id:String(i)})),normal=deck.filter(f=>!['gerund','to-infinitive'].includes(f.kind));
const hard=[...normal,...deck.filter(f=>f.kind==='to-infinitive'),{kind:'to-infinitive' as const,id:'base'}];
let seed=279;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const counts=(a:Card[])=>a.reduce((m,c)=>m.set(c.kind,(m.get(c.kind)??0)+1),new Map<Card['kind'],number>());
const kinds=[...counts(deck).keys()].filter(k=>CARD_POS[k]!==null);
const V=kinds.indexOf('verb'),B=kinds.indexOf('be');
const signatures:number[][]=[[],[]];
function covered(a:number[],mode:number){return signatures[mode].some(row=>row.every((v,i)=>a[i]>=v))}
// Check every permutation of a multiset until a complete play and an explicit subject are found.
// Only a finite verb or be can form a clause. A smaller playable subset stays playable.
function explore(a:number[],size:number){
 const key=[...a],pool=a.flatMap((v,i)=>Array.from({length:v},()=>i));
 let game=covered(a,0),subject=covered(a,1);
 if(subject)return;
 const chosen:Card[]=[];
 function visit(){
  if(chosen.length===size){
   const j=judgeCards(chosen);
   if(j.valid&&j.usedLength===size){
    if(!game){signatures[0].push(key);game=true}
    const ex=cardSentenceExample(chosen,j).example!;
    if(!ex.imperative&&ex.parts.some(p=>p.role==='subject')){signatures[1].push(key);subject=true}
   }
   return;
  }
  for(let i=0;i<a.length&&!subject;i++)if(a[i]){
   a[i]--;chosen.push({kind:kinds[i],id:String(chosen.length)});visit();chosen.pop();a[i]++;
  }
 }
 if(pool.length===size)visit();
}
const choose=(n:number,k:number)=>{let r=1;for(let i=1;i<=k;i++)r=r*(n-i+1)/i;return r};
function sets(stock:Card[],size:number,learn=false){
 const m=counts(stock),limit=kinds.map(k=>m.get(k)??0),a=limit.map(()=>0);
 const other=stock.length-limit.reduce((x,y)=>x+y,0);
 const total=choose(stock.length,size),missing=[0,0];
 function step(i:number,left:number,w:number){
  if(!left||i===limit.length){
   if(learn){if(!left&&(a[V]||a[B]))explore(a,size);return}
   const n=w*choose(other,left);
   for(const mode of [0,1])if(!covered(a,mode))missing[mode]+=n;
   return;
  }
  for(let j=0;j<=Math.min(left,limit[i]);j++){a[i]=j;step(i+1,left-j,w*choose(limit[i],j))}a[i]=0;
 }
 step(0,size,1);return {total,missing,percent:missing.map(n=>100*n/total)};
}
for(let n=1;n<=RULES.handSize+1;n++){
 sets(deck,n,true);
 console.log('minimal',n,signatures.map(rows=>rows.filter(a=>a.reduce((x,y)=>x+y,0)===n).map(a=>a.flatMap((v,i)=>Array(v).fill(kinds[i])).join(' '))));
}
const runs=100000;
for(const stock of [normal,hard,deck]){
 for(const n of [5,6]){
  console.log(stock.length,n,sets(stock,n));
  const any=[0,0],all=[0,0],a=[...stock];
  for(let t=0;t<runs;t++){
   const misses=[0,0];
   for(let p=0;p<4;p++){
    const hand=kinds.map(()=>0);
    for(let i=p*n;i<(p+1)*n;i++){
     const j=i+Math.floor(rand()*(a.length-i));[a[i],a[j]]=[a[j],a[i]];
     const ix=kinds.indexOf(a[i].kind);if(ix>=0)hand[ix]++;
    }
    for(const mode of [0,1])if(!covered(hand,mode))misses[mode]++;
    if(p===1||p===3){const idx=p===1?0:1;any[idx]+=Number(misses[0]>0);all[idx]+=Number(misses[0]===p+1)}
   }
  }
  console.log({runs,any,all});
 }
 for(const d of ['easy','normal','hard','veryHard'] as Difficulty[]){
  let missed=0,illegal=0,points=0,plays=0,bonus=0;
  seed=279;
  for(let t=0;t<1000;t++){
   const a=[...stock];for(let i=0;i<5;i++){const j=i+Math.floor(rand()*(a.length-i));[a[i],a[j]]=[a[j],a[i]]}
   const hand=a.slice(0,5),m=counts(hand),can=covered(kinds.map(k=>m.get(k)??0),0);
   const ids=chooseMove(hand,d);
   if(!ids){if(can)missed++;continue}
   const selected=ids.map(id=>hand.find(c=>c.id===id)!);
   const r=judgeCards(selected);
   if(!can||!r.valid||r.usedLength!==ids.length||new Set(ids).size!==ids.length)illegal++;
   if(selected.some(c=>c.kind==='gerund'||c.kind==='to-infinitive'))bonus++;
   plays++;points+=r.points;
  }
  console.log(stock.length,d,{plays,missed,illegal,bonus,points});
 }
}
