import {cardArt} from './cardArt.js';
import {CATALOG,VARIANTS,effectLabel,type Kind,type Card} from '../shared/rules.js';
import {useLocale} from './Language.js';
import {translate} from './localize.js';

export function CardFace({kind,card,className=''}:{kind:Kind;card?:Card;className?:string}){
 const lang=useLocale(),face=card?.variant&&VARIANTS[card.variant]?.kind===kind?card.variant:kind;
 const label=translate(CATALOG[kind].name,lang)+(card?' '+effectLabel(card):'');
 return <img className={'illustration '+className} src={cardArt(face,lang)} alt={label.trim()} draggable={false}/>;
}
