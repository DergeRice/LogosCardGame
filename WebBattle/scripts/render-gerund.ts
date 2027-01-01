import sharp from 'sharp';
const titles=['동명사','Gerund','動名詞','動名詞'];
const roles=['주어 · 목적어 · 보어','Subject · Object · Complement','主語・目的語・補語','主詞・受詞・補語'];
const source='assets-source/Gerund.png';
const {width,height}=await sharp(source).metadata();
for(const [n,variant] of ['plus2','x2'].entries()){
 const half=Math.floor(width/2);
 const image=await sharp(source).extract({left:n*half+2,top:0,width:half-4,height}).resize(440,353,{fit:'cover',position:'centre'}).composite([{input:Buffer.from('<svg width="440" height="353"><rect width="440" height="353" rx="25" fill="white"/></svg>'),blend:'dest-in'}]).png().toBuffer();
 for(const [j,dir] of ['','en/','ja/','zh-TW/'].entries()){
  const line=(y:number)=>`<text x="247" y="${y}" font-size="${j===1?37:42}" font-weight="bold">${titles[j]}<tspan fill="${n?'#c52314':'#075bdd'}">(${n?'×':'+'}2)</tspan></text>`;
  const svg=Buffer.from(`<svg width="488" height="693" xmlns="http://www.w3.org/2000/svg" text-anchor="middle" font-family="${['Apple SD Gothic Neo','Arial','Hiragino Sans','PingFang TC'][j]}" fill="#161416">
  <rect x="124" y="26" width="250" height="79" fill="white"/>${line(80)}
  <rect x="27" y="515" width="431" height="155" rx="20" fill="white"/>${line(564)}
  <text x="244" y="610" font-size="29">verb + ing · ${n?'swimming':'reading'}</text>
  <text x="244" y="650" font-size="26">${roles[j]}</text></svg>`);
  await sharp('public/cards/to-infinitive-'+variant+'.webp').composite([{input:image,left:24,top:153},{input:svg}]).webp({quality:95,smartSubsample:true}).toFile('public/cards/'+dir+'gerund-'+variant+'.webp');
 }
}
