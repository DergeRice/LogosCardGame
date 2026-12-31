import {useRef,useState,useSyncExternalStore} from 'react';
import './language.css';
export const locales=['ko','en','zh-TW','ja'] as const;
type Locale=typeof locales[number];
const labels={
 ko:['한국어','언어 선택','확인','Kor','그래머 카드'],
 en:['English','Language','Confirm','Eng','Grammar Card'],
 'zh-TW':['繁體中文','選擇語言','確認','Twn','英文文法卡'],
 ja:['日本語','言語を選択','決定','Jpn','英文法カード']
};
const key='grammar-card-language';
function initial():Locale {
 try{const stored=localStorage.getItem(key);if(locales.includes(stored as Locale))return stored as Locale}catch{}
 const lang=navigator.language;
 return /^ko\b/i.test(lang)?'ko':/^ja\b/i.test(lang)?'ja':/^zh-(Hant|TW)/i.test(lang)?'zh-TW':'en';
}
let current=initial();
function apply(locale:Locale){
 current=locale;
 document.documentElement.lang=locale;
 document.title=labels[locale][4];
 window.dispatchEvent(new Event('game-language'));
}
apply(current);
const subscribe=(fn:()=>void)=>{window.addEventListener('game-language',fn);return()=>window.removeEventListener('game-language',fn)};
export const useLocale=()=>useSyncExternalStore(subscribe,()=>current);
export function LanguageButton(){
 const locale=useLocale(),[choice,choose]=useState(locale);
 const ref=useRef<HTMLDialogElement>(null);
 const flag=(code:Locale)=><img alt="" src={'/language/'+labels[code][3]+'.png'}/>;
 return <div className="language-control" translate="no">
  <button className="language-open" aria-label={labels[locale][1]} aria-haspopup="dialog" onClick={()=>{choose(locale);ref.current?.showModal()}}>{flag(locale)}<span>{labels[locale][0]}</span> ▾</button>
  <dialog ref={ref} aria-label={labels[choice][1]} onClick={e=>{if(e.target===ref.current)ref.current.close()}}>
   <section><h2>{labels[choice][1]}</h2>
   {locales.map(code=><button lang={code} key={code} aria-pressed={choice===code} onClick={()=>choose(code)}>{flag(code)}{labels[code][0]}<span aria-hidden="true">{choice===code?'✓':''}</span></button>)}
   <button className="language-confirm" onClick={()=>{try{localStorage.setItem(key,choice)}catch{}ref.current?.close();apply(choice)}}>{labels[choice][2]}</button>
   </section>
  </dialog>
 </div>
}
export function LandingLogo(){
 const code=useLocale();
 return code==='ko'?null:<div aria-hidden="true" translate="no" className="local-logo">{labels[code][4]}</div>
}
