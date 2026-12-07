import {DustIcon} from './DustIcon.js';
import {useEffect,useRef} from 'react';import {createPortal} from 'react-dom';
import {dustPrice} from '../shared/store.js';import {CosmeticArt} from './CosmeticArt.js';
export function CosmeticPreview({item,onClose}:{item:{id:string;type:Parameters<typeof dustPrice>[0];name:string;image:string;basic?:boolean};onClose:()=>void}){
 const close=useRef<HTMLElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null,shell=document.querySelector<HTMLElement>('.shell'),wasInert=shell?.inert;if(shell)shell.inert=true;close.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();onClose();}else if(e.key==='Tab'){e.preventDefault();close.current?.focus();}};addEventListener('keydown',key,true);return()=>{removeEventListener('keydown',key,true);if(shell)shell.inert=wasInert??false;if(previous?.isConnected)previous.focus({preventScroll:true});};},[onClose]);
 return createPortal(<div className="community-backdrop cosmetic-inspection-backdrop" onClick={onClose}><section ref={close} tabIndex={-1} className={`community-modal cosmetic-inspection preview-${item.type}`} role="dialog" aria-modal="true" aria-label={`${item.name} 미리보기`} onClick={e=>e.stopPropagation()}><h2>{item.name}</h2><div className="cosmetic-inspection-stage"><CosmeticArt image={item.image} name={item.name}/></div><small>{item.basic||['character-naro','board-classic','background-garden'].includes(item.id)?'기본 제공':<><DustIcon/>{dustPrice(item.type)}</>}</small></section></div>,document.body);
}
