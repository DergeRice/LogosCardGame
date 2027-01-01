import type {Card,Kind} from './rules.js';
import {SENTENCE_EXAMPLES,type SentenceExample,type ExampleRole} from './sentence-examples.js';

// Reuse the reviewed verb and its argument frame together. The inflection belongs
// to the nonfinite card, while each determiner/modifier/object keeps its own ID.
const sources=new Map(SENTENCE_EXAMPLES.map(e=>[e.id,e]));
type Word=[string,string];
type Item=[ExampleRole,...Word];
type Frame={pattern:number;items:Item[];korean:string;source:string};
const det=['indefinite','article','possessive'];
export function nonfinite(k:readonly Kind[]):Frame|null{
 if(!k.includes('gerund')&&!k.includes('to-infinitive'))return null;
 let i=0;
 const items:Item[]=[];
 const put=(role:ExampleRole,en:string,ko:string)=>{items.push([role,en,ko]);i++};
 const noun=(role:ExampleRole,word:Word,mass:Word):string=>{
  const start=i;
  if(k[i]==='pronoun')put(role,...(role==='subject'?['I','나']:['them','그들']) as Word);
  else if(k[i]==='proper')put(role,'Naro','나로');
  else{
   const d=k[i];
   if(det.includes(d)){
    if(d==='article')put(role,'the','그');
    else if(d==='possessive')put(role,'my','내');
    else put(role,k[i+1]==='adjective'?'an':'a','한');
   }
   let j=0;
   while(k[i]==='adjective'&&j<3){put(role,...([['interesting','흥미로운'],['new','새로운'],['little','작은']] as Word[])[j++])}
   if(k[i]==='count'&&det.includes(d))put(role,...word);
   else if(k[i]==='mass'&&d!=='indefinite')put(role,...mass);
   else return '';
  }
  return items.slice(start).map(t=>t[2]).join(' ');
 };
 const particle=(s:string,a:string,b:string)=>s+((s.charCodeAt(s.length-1)-44032)%28?a:b);
 const obj=(s:string)=>particle(s,'을','를');
 let source='';
 function phrase(role:ExampleRole){
  const ing=k[i]==='gerund';
  if(!ing&&k[i]!=='to-infinitive')return '';
  const at=i;put(role,'','');
  let stem=ing?'swim':'work',ko=ing?'수영하기':'일하기',prefix='';
  if(k[i]==='pronoun'&&k[i+1]==='adjective'){
   source='form-5-1-1';
   const seed=sources.get(source)!;
   stem=seed.parts.find(p=>p.role==='verb')!.text.replace(/s$/,'');
   put('object','them','그들');
   put('objectComplement',seed.parts.at(-1)!.text,'행복한');
   ko='그들을 행복하게 만들기';
  }else if(k[i]==='pronoun'&&det.includes(k[i+1])){
   source='form-4-1-1';
   const indirect=noun('indirect',['friend','친구'],['staff','직원']);
   prefix=indirect+'에게 ';
  }
  if(!source.startsWith('form-5')&&(det.includes(k[i])||['mass','pronoun','proper'].includes(k[i]))){
   const person=k[i]==='pronoun'||k[i]==='proper';
   const arg=noun(prefix?'direct':'object',['book','책'],['music','음악']);
   if(!arg)return '';
   if(prefix&&k[i-1]!=='count')return '';
   if(prefix||k[i-1]==='count'){
    source=prefix?'form-4-1-1':'form-3-2-1';
    const seed=sources.get(source)!;
    stem=seed.parts.find(p=>p.role==='verb')!.text.replace(/s$/,'');
    const head=seed.parts.find(p=>p.role===(prefix?'direct':'object'))!.text.split(' ').at(-1)!;
    items[i-1][1]=head;ko=prefix?'주기':'읽기';
   }else{stem=person?'help':'play';ko=person?'돕기':'연주하기'}
   ko=prefix+obj(arg)+' '+ko;
  }
  const form=ing?(stem==='swim'?'swimming':stem.replace(/e$/,'')+'ing'):'to '+stem;
  items[at]=[role,form,ko];return ko;
 }
 const isPhrase=k[0]==='gerund'||k[0]==='to-infinitive';
 const subject=isPhrase?phrase('subject'):noun('subject',k.includes('be')?['hobby','취미']:['teacher','선생님'],['management','경영진']);
 if(!subject)return null;
 const topic=particle(subject,'은','는'),singular=subject!=='나';
 let pattern=1,ko='';
 if(k[i]==='be'){
  put('verb',singular?'is':'am','이다');pattern=2;
  if(isPhrase&&k[i]==='adjective'){put('subjectComplement','useful','유익하다');ko=topic+' 유익하다.'}
  else if(!isPhrase&&k[i]==='gerund'&&k[i-2]==='count'){
   const action=phrase('subjectComplement');if(!action)return null;ko=topic+' '+action+'이다.';
  }else return null;
 }else if(k[i]==='verb'){
  if(isPhrase){
   if(k[0]==='to-infinitive'&&k[1]==='pronoun')return null;
   put('verb','helps','도움이 된다');
   if(i===k.length)ko=topic+' 도움이 된다.';
   else{const target=noun('object',['student','학생'],['staff','직원']);if(!target)return null;ko=topic+' '+target+'에게 도움이 된다.';pattern=3}
  }else{
   const prep=k[i+1]==='preposition';
   if(prep){
    put('verb',singular?'learns':'learn','배우다');put('manner','by','통해');
    if(k[i]!=='gerund')return null;
   }else{
    const ing=k[i+1]==='gerund';
    put('verb',(ing?'enjoy':'want')+(singular?'s':''),ing?'즐기다':'원하다');pattern=3;
   }
   const ing=k[i]==='gerund';
   const action=phrase(prep?'manner':'object');if(!action)return null;
   ko=topic+' '+action+(prep?'를 통해 배운다.':ing?'를 즐긴다.':'를 원한다.');
  }
 }else return null;
 if(i!==k.length)return null;
 return {items,korean:ko,pattern,source};
}
export function nonfiniteExample(cards:Card[],f:Frame):SentenceExample{
 const parts=f.items.map(([role,text],i)=>({role,text,kind:cards[i].kind,cardId:cards[i].id}));
 return {parts,english:parts.map(p=>p.text).join(' ').replace(/^./,c=>c.toUpperCase())+'.',korean:f.korean,cardAligned:true,patternType:f.pattern,id:'phrase-'+f.source+'-'+cards.map(c=>c.id).join('-')};
}
