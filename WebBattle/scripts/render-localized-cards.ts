import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
import {CATALOG,VARIANTS,effectLabel,type Kind} from '../shared/rules.js';
import order from '../assets-source/localized/order.json' with {type:'json'};
import {copy,scenes} from './localized-card-copy.js';
import {bubbles} from './comic-lettering.js';

const langs=['en','ja','zh-TW'];
if(bubbles.length!==order.length||scenes.length!==order.length||Object.keys({...CATALOG,...VARIANTS}).some(n=>!n.startsWith('gerund')&&!order.includes(n)))throw Error('Card artwork manifest mismatch');
for(const lang of langs)await mkdir('public/cards/'+lang,{recursive:true});
const samples:Record<string,string>={
 count:'pen, book, doll, cat, girl, apple, desk',adjective:'big, old, kind, cold, red, rich, happy',mass:'water, milk, salt, bread, sand',frequency:'always, usually, often, sometimes, never',possessive:'my, your, his, her, our, their, its',pronoun:'you, he, we, me, us, him, mine, his',preposition:'in, on, at, by, to, for, with, about',adverb:'now, then, there, soon, early, away','to-infinitive':'to + verb'
};
// Clean only the lettered regions of each original panel. Keep the Korean frame, stars and art.
const patches:Record<number,number[][]>={
 1:[[207,355,156,29]],10:[[110,0,109,92]],11:[[306,219,102,73]],15:[[211,208,197,176]],17:[[155,285,100,75]],22:[[249,5,159,127],[2,329,57,55]],25:[[96,292,122,92]],27:[[0,107,86,137]],29:[[0,0,225,93],[60,151,80,54]],30:[[288,0,120,110]],31:[[0,218,139,91]],35:[[25,228,61,66]],36:[[0,276,119,108]],37:[[314,94,94,71]],38:[[205,288,180,96]],41:[[292,19,116,108]],45:[[48,277,272,107]],46:[[21,0,179,110]],47:[[63,153,109,42],[240,131,139,37]],50:[[64,81,38,29],[8,215,34,44],[343,208,65,43],[348,343,47,39]],63:[[342,133,66,171]]
};
const units=(s:string)=>[...s].reduce((v,c)=>v+(/[^\x00-\x7F]/.test(c)?1.04:/[il.,' !]/.test(c)?.32:/[MW]/.test(c)?.97:.62),0);
function letter(s:string,x:number,y:number,w:number,h:number,angle=0){
 const tokens=s.match(/[a-zA-Z0-9’']+|./gu)!;
 let lines:string[]=[],size=angle?44:25;
 for(;size>=9;size--){
  lines=[''];
  for(const t of tokens){
   if(units(lines.at(-1)+t)*size>w&&lines.at(-1)&&t.trim()&&!/[!?。！？、，]/.test(t))lines.push(t);
   else lines[lines.length-1]+=t;
  }
  if(lines.length*size*1.15<=h&&lines.every(l=>units(l.trim())*size<w*1.06))break;
 }
 return '<g transform="translate('+x+' '+y+') rotate('+angle+')" font-size="'+size+'" font-weight="'+(angle?900:600)+'">'+lines.map((l,k)=>'<text y="'+((k-(lines.length-1)/2)*size*1.15+size*.34)+'">'+l.trim()+'</text>').join('')+'</g>';
}
for(const [i,face] of order.entries()){
 const kind=VARIANTS[face]?.kind??face as Kind, example=samples[kind]??CATALOG[kind].example;
 const effect=effectLabel({kind,id:'',variant:face}),[en,ja,zh,...rules]=copy[kind];
 const src='public/cards/'+face+'.webp',legacy=face==='to-infinitive-plus3',special=kind==='nothing';
 const region={left:40,top:138,width:408,height:384};
 const panel=await sharp(src).extract(region).removeAlpha().raw().toBuffer();
 const clean=await sharp('assets-source/localized/comic-'+Math.floor(i/12)+'.webp').extract({...region,left:i%4*408,top:Math.floor(i/4)%3*384}).removeAlpha().raw().toBuffer();
 // A generated white balloon can differ slightly at its edges. Use it only within the original dialogue area.
 const inked=bubbles[i].filter(b=>!b[5]&&b[1]!==367);
 for(let y=0;y<384;y++)for(let x=0;x<408;x++){
  const p=(y*408+x)*3;
  const patch=patches[i]?.find(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h);
  if([29,35,47,50,61,63].includes(i)){clean.copy(panel,p,p,p+3);continue}
  if(patch){
   const [a,b,w,h]=patch;
   const weight=Math.min(1,a?(x-a)/8:1,b?(y-b)/8:1,a+w<408?(a+w-x)/8:1,b+h<384?(b+h-y)/8:1);
   for(let c=p;c<p+3;c++)panel[c]=Math.round(clean[c]*weight+panel[c]*(1-weight));
  }
  else if(inked.length&&Math.min(clean[p],clean[p+1],clean[p+2])>245&&inked.some(([cx,cy,w,h])=>Math.abs(x-cx)<w/2+55&&Math.abs(y-cy)<h/2+33))panel.fill(255,p,p+3);
 }
 const art=await sharp(panel,{raw:{width:408,height:384,channels:3}}).png().toBuffer();
 for(const [j,lang] of langs.entries()){
  const title=[en,ja,zh][j],line=scenes[i][j],rule=rules[j];
  const text=(s:string,x:number,y:number,w:number,size:number,color='#161416')=>'<text x="'+x+'" y="'+y+'" font-size="'+Math.min(size,w/units(s))+'" fill="'+color+'">'+s+'</text>';
  const words=/[가-힣]/.test(example)?'':example;
  const dialogue=bubbles[i].map(([x,y,w,h,alt,a])=>letter(alt?.split('|')[j]??line,x,y,w,h,a)).join('');
  const svg=Buffer.from(`<svg width="488" height="693" xmlns="http://www.w3.org/2000/svg" text-anchor="middle" font-family="${['Arial','Hiragino Sans','PingFang TC'][j]},sans-serif" font-weight="bold">
  <rect x="120" y="${special?31:23}" width="${legacy?217:272}" height="69" fill="white"/>
  ${text(title,legacy?225:250,special?82:72,legacy?204:251,43)}
  ${kind==='to-infinitive'&&!legacy?'<rect x="60" y="514" width="368" height="60" fill="white"/>':''}
  ${i===39?'<rect x="310" y="508" width="115" height="29" fill="white"/>':''}
  ${i===41?'<rect x="445" y="187" width="9" height="22" fill="#f9f6ff"/>':''}
  ${i===14?'<ellipse cx="282" cy="224" rx="26" ry="14" fill="#d8e2d2"/><ellipse cx="433" cy="292" rx="15" ry="16" fill="#61869a"/>':''}
  ${i===50?text('人',124,211,64,46,'#ec590a')+text('指',81,337,64,44,'#ec590a')+text('疑',407,337,64,44,'#ec590a')+text('不',374,482,64,44,'#ec590a'):''}
  <g transform="translate(40 138)">${dialogue}</g>
  <rect x="19" y="${special?557:538}" width="450" height="${special?116:136}" rx="22" fill="white"/>
  ${text(title,effect?191:244,words?584:606,effect?306:426,43)}
  ${effect?text('('+effect+')',410,584,112,45,'#cb281e'):''}
  ${words?text(words,244,625,424,27):''}
  ${text(rule,244,words?660:649,426,26)}
  </svg>`);
  await sharp(src).composite([{input:art,left:40,top:138},{input:svg}]).webp({quality:94,smartSubsample:true}).toFile('public/cards/'+lang+'/'+face+'.webp');
 }
}
