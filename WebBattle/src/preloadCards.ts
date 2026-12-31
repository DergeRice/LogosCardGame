import { DECK_FACES } from '../shared/rules.js';
import {cardArt} from './cardArt.js';

const faces=[...new Set(DECK_FACES.map(card=>card.variant??card.kind))];
export const CARD_FACE_URLS=faces.map(face=>cardArt(face,'ko'));
const loads=new Map<string,Promise<{failed:number}>>();
export function preloadCardFaces(lang:string){
 const existing=loads.get(lang);
 if(existing)return existing;
 let next=0,failed=0;
 const worker=async()=>{
  while(next<faces.length){
   const url=cardArt(faces[next++],lang);
   try{
    const response=await fetch(url,{cache:'force-cache'});
    await response.blob();
    if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))failed++;
   }catch{failed++}
  }
 };
 const count=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches?2:4;
 const load=Promise.all(Array.from({length:count},worker)).then(()=>{
  if(failed)loads.delete(lang);
  return {failed};
 });
 loads.set(lang,load);
 return load;
}
