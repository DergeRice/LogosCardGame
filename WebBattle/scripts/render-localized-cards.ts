import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
import {CATALOG,VARIANTS,effectLabel,type Kind} from '../shared/rules.js';
import order from '../assets-source/localized/order.json' with {type:'json'};
import {copy,scenes} from './localized-card-copy.js';

const langs=['en','ja','zh-TW'];
if(scenes.length!==order.length||Object.keys({...CATALOG,...VARIANTS}).some(n=>!order.includes(n)))throw Error('Card artwork manifest mismatch');
for(const lang of langs)await mkdir('public/cards/'+lang,{recursive:true});
const atlases=await Promise.all([0,1,2].map(i=>sharp('assets-source/localized/'+i+'.png').raw().toBuffer({resolveWithObject:true})));
for(const [i,face] of order.entries()){
 const kind=VARIANTS[face]?.kind??face as Kind, example=kind==='to-infinitive'?'to + verb':CATALOG[kind].example;
 const effect=effectLabel({kind,id:'',variant:face}),[en,ja,zh,...rules]=copy[kind];
 const {data,info}=atlases[Math.floor(i/24)];
 const art=await sharp(data,{raw:info}).extract({left:i%6*256+8,top:Math.floor(i/6)%4*256+8,width:240,height:240}).resize(412,338,{fit:'fill'}).composite([{input:Buffer.from('<svg width="412" height="338"><rect width="412" height="338" rx="24" fill="white"/></svg>'),blend:'dest-in'}]).png().toBuffer();
 const src='public/cards/'+face+'.webp';
 const pixel=await sharp(src).extract({left:8,top:202,width:1,height:1}).removeAlpha().raw().toBuffer();
 const specialFrame=kind==='nothing'||kind==='to-infinitive';
 const legacy=face==='to-infinitive-plus3';
 const ink='#'+pixel.toString('hex');
 for(const [j,lang] of langs.entries()){
  const title=[en,ja,zh][j], line=scenes[i][j], rule=rules[j];
  if(!title||!line||!rule)throw Error(face);
  const text=(s:string,x:number,y:number,w:number,size:number,color='#222739')=>{
   const units=[...s].reduce((v,c)=>v+(/[^\x00-\x7F]/.test(c)?1.04:/[il.,' !]/.test(c)?.32:/[MW]/.test(c)?.97:.67),0);
   return '<text x="'+x+'" y="'+y+'" font-size="'+Math.min(size,w/units)+'" fill="'+color+'">'+s+'</text>';
  };
  const words=/[가-힣]/.test(example)?'':example;
  const svg=Buffer.from(`<svg width="488" height="693" xmlns="http://www.w3.org/2000/svg" text-anchor="middle" font-family="${['Arial','Hiragino Sans','PingFang TC'][j]},sans-serif" font-weight="bold">
  <rect x="114" y="26" width="${legacy?220:276}" height="69" fill="white"/>
  <defs><pattern id="checks" width="32" height="32" patternUnits="userSpaceOnUse"><rect width="32" height="32" fill="${ink}"/><path fill="#fff" fill-opacity=".1" d="M0 0h16v16H0ZM16 16h16v16H16Z"/></pattern></defs>
  <rect x="2" y="${specialFrame?149:131}" width="484" height="510" fill="url(#checks)"/>
  ${text(title,legacy?218:246,72,legacy?206:253,42)}
  <rect x="36" y="${specialFrame?149:134}" width="416" height="${specialFrame?378:393}" rx="26" fill="#fffdf4" stroke="#253850" stroke-width="3"/>
  <image x="38" y="${specialFrame?152:137}" width="412" height="338" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="data:image/png;base64,${art.toString("base64")}"/>
  <path d="M38 459H450V500Q450 525 426 525H62Q38 525 38 500Z M82 461L95 443L111 461" fill="#fffdf4"/>
  ${text(line,244,500,396,28)}
  <rect x="11" y="531" width="466" height="151" rx="25" fill="white"/>
  ${text(title,effect?191:244,words?584:596,effect?306:426,44)}
  ${effect?text('('+effect+')',410,584,112,45,'#cb281e'):''}
  ${words?text(words,244,625,424,30,'#247154'):''}
  ${text(rule,244,words?660:643,426,26)}
  </svg>`);
  await sharp(src).composite([{input:svg}]).webp({quality:91,smartSubsample:true})
  .toFile('public/cards/'+lang+'/'+face+'.webp');
 }
}
