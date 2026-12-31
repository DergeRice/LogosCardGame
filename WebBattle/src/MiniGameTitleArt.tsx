import {useLocale} from './Language.js';
import {translate} from './localize.js';
type Props={game:'flight'|'verb';placement:'entry'|'ranking';className?:string};

export function MiniGameTitleArt({game,placement,className=''}:Props){
 const label=game==='flight'?'불규칙 동사 플라이트 게임':'동사 분류 게임';
 const lang=useLocale(),folder=lang==='ko'?'':lang+'/';
 return <picture className={`mini-title-art ${className}`}>
  {lang==='ko'&&placement==='entry'&&<source media="(orientation: landscape)" srcSet={`/mini-games/${game}-portrait.webp`}/>}
  <img src={`/mini-games/${folder}${game}-landscape.webp`} alt={translate(label,lang)} draggable={false}/>
 </picture>;
}
