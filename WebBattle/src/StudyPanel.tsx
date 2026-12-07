import {useEffect,useState} from 'react';
import curriculum from '../shared/logosvoca.json' with {type:'json'};
import './study-panel.css';

type Round={id:string;bookId:string;questions:{word:string;choices:string[]}[]};
type Result={id:string;correct:number[];score:number};
type Props={connected:boolean;send:(type:string,data:Record<string,unknown>)=>boolean};

export function StudyPanel({connected,send}:Props){
 const [bookId,setBookId]=useState('');
 const [round,setRound]=useState<Round|null>(null);
 const [result,setResult]=useState<Result|null>(null);
 const [answers,setAnswers]=useState<number[]>([]);
 const [pending,setPending]=useState(false);
 const [treeId,setTreeId]=useState(curriculum.trees[0].id);
 const [branchId,setBranchId]=useState('');
 const tree=curriculum.trees.find(item=>item.id===treeId);
 const branch=tree?.branches.find(item=>item.id===branchId);
 const book=curriculum.books.find(item=>item.id===bookId);
 const selectBook=(id:string)=>{setBookId(id);setRound(null);setResult(null);setAnswers([]);};
 useEffect(()=>{
  const receiveRound=(event:Event)=>{
   setRound((event as CustomEvent<Round>).detail);setAnswers([]);setResult(null);setPending(false);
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
 return <section className="hub-page study-page" aria-label="단어 학습">
  <h1>단어 학습</h1>
  {!round&&<div className="study-catalog">
   <section><h2>Tree</h2>{curriculum.trees.map(item=><button key={item.id} aria-pressed={treeId===item.id} disabled={pending} onClick={()=>{setTreeId(item.id);setBranchId('');selectBook('');}}>{item.title} <small>{item.branches.length}</small></button>)}</section>
   <section><h2>Branch</h2>{tree?.branches.map(item=><button key={item.id} aria-pressed={branchId===item.id} disabled={pending} onClick={()=>{setBranchId(item.id);selectBook('');}}>{item.title} <small>{item.books.length}</small></button>)}</section>
   <section><h2>Leaf</h2>{branch?.books.map(id=>{const item=curriculum.books.find(value=>value.id===id);return item&&<button key={id} aria-pressed={bookId===id} disabled={pending} onClick={()=>selectBook(id)}>{item.title}</button>;})}</section>
   <section><h2>학습 시작</h2>{book?<><b>{book.title}</b>{book.words.length?<>
    <details><summary>단어 미리 보기 ({book.words.length}개)</summary><dl>{book.words.map((word,index)=><div key={index}><dt>{word.eng}</dt><dd>{word.kor}</dd></div>)}</dl></details>
    <button disabled={!connected||pending} onClick={()=>{if(send('studyStart',{bookId}))setPending(true)}}>학습 시작</button>
   </>:<small>공개 단어가 아직 없어요.</small>}</>:<small>Leaf를 선택하세요.</small>}</section>
  </div>}
  {round&&<form onSubmit={event=>{
   event.preventDefault();
   if(!pending&&answers.filter(value=>value!==undefined).length===round.questions.length&&send('studySubmit',{id:round.id,answers}))setPending(true);
  }}>
   {result?.id===round.id&&<strong role="status">{result.score}점 · 학습 완료</strong>}
   {round.questions.map((question,i)=><fieldset key={i} disabled={pending||Boolean(result)}>
    <legend>{i+1}. {question.word}</legend>
    {question.choices.map((choice,j)=><label key={j}>
     <input type="radio" name={`question-${i}`} checked={answers[i]===j}
      onChange={()=>setAnswers(previous=>{const next=[...previous];next[i]=j;return next;})}/>
     {choice}{result?.correct[i]===j&&<strong> · 정답</strong>}
    </label>)}
   </fieldset>)}
   {!result&&<button type="submit" disabled={!connected||pending||answers.filter(value=>value!==undefined).length!==round.questions.length}>답안 제출</button>}
  </form>}
  {round&&<button disabled={pending} onClick={()=>selectBook(bookId)}>단어장 목록</button>}
  {result&&<button disabled={!connected||pending} onClick={()=>{if(send('studyStart',{bookId}))setPending(true)}}>
   {result?'다시 학습':'학습 시작'}
  </button>}
 </section>;
}
