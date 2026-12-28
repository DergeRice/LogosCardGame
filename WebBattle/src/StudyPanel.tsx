import {useEffect,useRef,useState} from 'react';
import curriculum from '../shared/logosvoca.json' with {type:'json'};
import {prepareStudyVoice,preloadStudyWords,speakStudyWord,unlockStudyVoice} from './studyVoice.js';
import './study-panel.css';

type Mode='learn'|'test';
type Round={id:string;bookId:string;mode?:Mode;questions:{word:string;reverse?:boolean;choices:string[]}[]};
type Result={id:string;correct:number[];hits?:number;total?:number;score:number|null};
type Props={connected:boolean;send:(type:string,data:Record<string,unknown>)=>boolean};

export function StudyPanel({connected,send}:Props){
 const settingsDialog=useRef<HTMLDialogElement>(null);
 const [bookId,setBookId]=useState('');
 const [round,setRound]=useState<Round|null>(null);
 const [result,setResult]=useState<Result|null>(null);
 const answers=useRef<number[]>([]);
 const [index,setIndex]=useState(0);
 const [choice,setChoice]=useState<number|null>(null);
 const [remaining,setRemaining]=useState(0);
 const [timerLength,setTimerLength]=useState(5000);
 const [rounds,setRounds]=useState(1),[repeats,setRepeats]=useState(1),[delay,setDelay]=useState(2);
 const [fontSize,setFontSize]=useState(4);
 const [readMeaning,setReadMeaning]=useState(false);
 const [learnQueue,setLearnQueue]=useState<{kor:string;eng:string}[]>([]);
 const [pending,setPending]=useState(false);
 const [treeId,setTreeId]=useState('');
 const [branchId,setBranchId]=useState('');
 const tree=curriculum.trees.find(item=>item.id===treeId);
 const branch=tree?.branches.find(item=>item.id===branchId);
 const book=curriculum.books.find(item=>item.id===bookId);
 const selectBook=(id:string)=>{setBookId(id);setRound(null);setResult(null);answers.current=[];};
 useEffect(()=>{
  const receiveRound=(event:Event)=>{
   setRound((event as CustomEvent<Round>).detail);answers.current=[];setIndex(0);setChoice(null);setResult(null);setPending(false);
  };
  const receiveResult=(event:Event)=>{setResult((event as CustomEvent<Result>).detail);setPending(false);};
  const failed=()=>setPending(false);
  addEventListener('logos-study-round',receiveRound);
  addEventListener('logos-study-result',receiveResult);
  addEventListener('logos-study-error',failed);
  return ()=>{
   removeEventListener('logos-study-round',receiveRound);
   removeEventListener('logos-study-result',receiveResult);
   removeEventListener('logos-study-error',failed);
  };
 },[]);
 useEffect(()=>{
  if(!pending)return;
  const timer=setTimeout(()=>setPending(false),8000);
  return ()=>clearTimeout(timer);
 },[pending]);
 const start=(mode:Mode)=>{
  unlockStudyVoice();
  if(!book||!send('studyStart',{bookId,mode}))return;
  preloadStudyWords(book.words.map(word=>word.eng));
  if(mode==='learn')setLearnQueue(Array.from({length:rounds},()=>{
   const words=[...book.words];
   for(let i=words.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [words[i],words[j]]=[words[j],words[i]];
   }
   return words.flatMap(word=>Array(repeats).fill(word));
  }).flat());
  setPending(true);
 };
 const limit=round?.mode==='learn'?learnQueue.length:round?.questions.length??0;
 const word=round?.mode==='learn'?learnQueue[index]:undefined;
 const question=round?.questions[index];
 const submit=()=>{
  if(round&&send('studySubmit',{id:round.id,answers:answers.current}))setPending(true);
 };
 const answer=(value:number)=>{
  if(answers.current.length!==index)return;
  answers.current.push(value);setChoice(value);
 };
 useEffect(()=>{
  const timer=setTimeout(prepareStudyVoice,300);
  return ()=>clearTimeout(timer);
 },[]);
 useEffect(()=>{
  if(!round||result||index>=limit||choice!==null)return;
  const controller=new AbortController();
  const duration=word?30000:5000;
  let end=performance.now()+duration;
  setTimerLength(duration);
  if(word)void (async()=>{
   if(readMeaning&&!/[가-힣]/.test(word.eng))await speakStudyWord(word.kor,controller.signal);
   await speakStudyWord(word.eng,controller.signal);
   if(!controller.signal.aborted){end=performance.now()+delay*1000;setTimerLength(delay*1000);}
  })();
  else if(question&&!question.reverse)void speakStudyWord(question.word,controller.signal);
  const tick=()=>{
   const left=Math.max(0,end-performance.now());setRemaining(left);
   if(left>0||controller.signal.aborted)return;
   if(word)setIndex(index+1);
   else answer(-1);
  };
  tick();
  const timer=setInterval(tick,50);
  return ()=>{clearInterval(timer);controller.abort();};
 },[round,result,index,choice,word,question,limit,delay,readMeaning]);
 useEffect(()=>{
  if(choice===null)return;
  const timer=setTimeout(()=>{setIndex(index+1);setChoice(null);},420);
  return ()=>clearTimeout(timer);
 },[choice,index]);
 useEffect(()=>{
  if(round&&limit>0&&index===limit)submit();
 },[round,index,limit]);
 return <section className={"hub-page study-page"+(round?"":" study-browser")} aria-label="단어 학습">
  {round&&<h1>단어 학습</h1>}
  {!round&&<>
   <div className="study-catalog-scroll">
    <header className="study-catalog-heading"><h1>단어 학습</h1><button type="button" aria-haspopup="dialog" onClick={()=>settingsDialog.current?.showModal()}>학습 설정</button></header>
    <div className="study-catalog" data-step={!treeId?'tree':!branchId?'branch':'leaf'}>
     <section aria-labelledby="study-tree"><h2 id="study-tree">Tree</h2><div className="study-options">{curriculum.trees.map(item=><button key={item.id} aria-pressed={treeId===item.id} disabled={pending} onClick={()=>{setTreeId(item.id);setBranchId('');selectBook('');}}>{item.title} <small>분류 {item.branches.length}</small></button>)}</div></section>
     <section aria-labelledby="study-branch"><h2 id="study-branch">Branch</h2><div className="study-options" key={treeId}>{tree?.branches.length?tree.branches.map(item=><button key={item.id} aria-pressed={branchId===item.id} disabled={pending} onClick={()=>{setBranchId(item.id);selectBook('');}}>{item.title} <small>{item.books.length}</small></button>):<small>Tree를 선택해 주세요.</small>}</div></section>
     <section aria-labelledby="study-leaf"><h2 id="study-leaf">Leaf</h2><div className="study-options" key={branchId}>{branch?.books.map(id=>{const item=curriculum.books.find(value=>value.id===id);return item&&<button key={id} aria-pressed={bookId===id} disabled={pending} onClick={()=>selectBook(id)}>{item.title}</button>;})??<small>Branch를 선택해 주세요.</small>}</div></section>
    </div>
   </div>
   <dialog className="study-settings-dialog" ref={settingsDialog} aria-labelledby="study-settings-title" onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close();}}>
    <div className="study-settings-content">
     <h2 id="study-settings-title">학습 설정</h2>
     <label>전체 반복 <select value={rounds} onChange={event=>setRounds(Number(event.target.value))}>{[1,2,3].map(value=><option key={value}>{value}</option>)}</select></label>
     <label>단어마다 반복 <select value={repeats} onChange={event=>setRepeats(Number(event.target.value))}>{[1,2,3].map(value=><option key={value}>{value}</option>)}</select></label>
     <label>낭독 후 대기 <select value={delay} onChange={event=>setDelay(Number(event.target.value))}>{[2,3,4,5].map(value=><option key={value} value={value}>{value}초</option>)}</select></label>
     <label><input type="checkbox" checked={readMeaning} onChange={event=>setReadMeaning(event.target.checked)}/> 한국어 뜻도 읽기</label>
    </div>
   </dialog>
   <div className="study-launch">
    <button disabled={!book?.words.length||!connected||pending} onClick={()=>start('learn')}>{book?book.words.length?book.title+' 학습 시작':'공개 단어가 아직 없어요':'항목을 선택해 주세요'}</button>
    {Boolean(book?.words.length)&&<button disabled={!connected||pending} onClick={()=>start('test')}>테스트 시작</button>}
   </div>
  </>}
  {round&&!result&&index<limit&&<div className="study-session">
   <header><div><b>{book?.title}</b><small>{word?'진행':'문항'} {index+1}/{limit}</small></div>
    {word&&<div className="study-text-size"><button aria-label="글자 작게" disabled={fontSize<=1} onClick={()=>setFontSize(fontSize-1)}>−</button>{fontSize}/5<button aria-label="글자 크게" disabled={fontSize>=5} onClick={()=>setFontSize(fontSize+1)}>＋</button></div>}
    <button onClick={()=>{if(confirm('나가면 이번 기록은 저장되지 않아요. 나갈까요?'))selectBook(bookId);}}>나가기</button>
   </header>
   {word&&<div className="study-word"><p style={{fontSize:22+fontSize*4}}>{word.kor}</p><b style={{fontSize:29+fontSize*5}}>{word.eng}</b></div>}
   {question&&<div className="study-word"><small>{question.reverse?'뜻을 보고 영어 고르기':'영어를 보고 뜻 고르기'}</small><b>{question.word}</b></div>}
   <progress aria-label="남은 시간" max={timerLength} value={remaining}/>
   {question&&<div className="study-choices">{question.choices.map((label,i)=><button key={label} disabled={choice!==null} aria-pressed={choice===i} onClick={()=>answer(i)}>{label}</button>)}</div>}
  </div>}
  {round&&index>=limit&&!result&&<div className="study-session">{pending?<p>학습 기록 저장 중…</p>:<><button disabled={!connected} onClick={submit}>다시 저장</button><button onClick={()=>selectBook(bookId)}>단어장 목록</button></>}</div>}
  {round&&result&&<div className="study-session study-result"><h2 role="status">{result.score===null?'학습 완료':result.score+'점 · 테스트 완료'}</h2>
   {result.total&&<p>정답 {result.hits}/{result.total}</p>}
   <button disabled={!connected||pending} onClick={()=>start('test')}>{result.score===null?'바로 테스트':'다시 테스트'}</button>
   <button disabled={pending} onClick={()=>selectBook(bookId)}>단어장 목록</button>
  </div>}
 </section>;
}
