import {CATALOG,VARIANTS,effectLabel,type Kind,type Card} from '../shared/rules.js';
import {useLocale} from './Language.js';
import {translate} from './localize.js';

export function CardFace({kind,card,className=''}:{kind:Kind;card?:Card;className?:string}){
 const lang=useLocale(),face=card?.variant&&VARIANTS[card.variant]?.kind===kind?card.variant:kind;
 const src='/cards/'+face+'.webp',entry=CATALOG[kind];
 const style='illustration '+className;
 if(lang==='ko')return <img className={style} src={src} alt={entry.name+' 원본 카드'} aria-label={entry.name+' 원본 카드'} draggable={false}/>;
 const name=translate(entry.name,lang),effect=card?effectLabel(card):'';
 const example=kind==='to-infinitive'?'to + verb':kind==='nothing'?({en:'Store this card',ja:'保管庫へ','zh-TW':'放入收納箱'})[lang]:translate(entry.example,lang);
 return <svg className={style} viewBox="0 0 488 693" role="img" aria-label={name+' '+effect} style={{pointerEvents:'none'}}>
  <image href={src} width="488" height="693" preserveAspectRatio="none"/>
  <g fill="#fffef9"><rect x="78" y="14" width="332" height="85" rx="10"/><rect x="37" y="134" width="414" height="131" rx="20"/><rect x="16" y="520" width="456" height="158" rx="23"/></g>
  <g textAnchor="middle" fontFamily="system-ui" fontWeight="900" fill="#203347">
   <text x="244" y="72" fontSize={Math.min(51,Math.floor(496/name.length))}>{name}</text>
   <text x="244" y="216" fontSize={Math.min(37,Math.floor(660/example.length))}>{example}</text>
   <text x="244" y="594" fontSize={Math.min(54,Math.floor(670/name.length))}>{name}</text>
   <text x="244" y="651" fill="#b63a27" fontSize="48">{effect||entry.symbol}</text>
  </g>
 </svg>
}
