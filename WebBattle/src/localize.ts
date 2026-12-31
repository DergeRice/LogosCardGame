import catalog from './catalog.json' with {type:'json'};
const strings:Record<string,string[]>=catalog;
const original=new WeakMap<Node,{source:string;shown:string}>();
const fields=['aria-label','placeholder','alt','title'];
const skip='[translate=no],script,style,textarea,code,[contenteditable=true],[data-testid=guest-name],.hub-profile-summary h2,.friends-expanded b,.ranking-list b';
export function translate(source:string,lang:string):string{
 const index=['en','zh-TW','ja'].indexOf(lang);
 if(index<0)return source;
 const key=source.trim(),literal=strings[key]?.[index];
 if(literal)return source.replace(key,()=>lang==="en"&&["장","명 온라인","명 플레이 중","점","판","개","회","일"].includes(key)?" "+literal:literal);
 if(/^로고스 AI \d+$/.test(key))return key.replace('로고스','Logos');
 const remaining=key.match(/^(\d+)시간 (\d+)분 남음$/);
 if(remaining){const [,h,m]=remaining;return [`${h}h ${m}m left`,`剩餘 ${h} 小時 ${m} 分`,`残り${h}時間${m}分`][index]}
 const box=key.match(/^(.+ 박스)(을 여는 중| 무료 1회)$/);
 if(box){const title=translate(box[1],lang);return box[2]==='을 여는 중'?[`Opening ${title}…`,`正在開啟${title}…`,`${title}を開封中…`][index]:[`Open ${title} for free`,`免費開啟${title}`,`${title}を無料で開ける`][index]}
 const preview=key.match(/^(.+?)(?: 프레임 크게 보기| 미리보기)$/);
 if(preview){const name=translate(preview[1],lang);return ['Preview '+name,'預覽'+name,name+'のプレビュー'][index]}
 const feedback=key.match(/^(.+)은 (.+) 카드예요\.$/);
 if(feedback)return feedback[1]+' · '+translate(feedback[2],lang);
 const rank=key.match(/^(\d+)위$/);
 if(rank)return ['#'+rank[1],'第'+rank[1]+'名',rank[1]+'位'][index];
 const best=key.match(/^최고 기록 ([\d,]+)점$/);
 if(best)return [`Best: ${best[1]} pts`,`最佳紀錄：${best[1]} 分`,`ベスト：${best[1]}点`][index];
 const amount=key.match(/^(별가루|다이아몬드) ([\d,]+)개?$/);
 if(amount)return translate(amount[1],lang)+' '+amount[2];
 const reward=key.match(/^(\d+)번째 보상( 공개 대기|: .+)?$/);
 if(reward)return ['Reward ','獎勵 ','報酬 '][index]+reward[1]+(reward[2]?.startsWith(': ')?' · '+translate(reward[2].slice(2),lang):reward[2]?[' (waiting)','（等待中）','（待機中）'][index]:'');
 const time=key.match(/^남은 (시간|하트) (\d+)[초개]$/);
 if(time)return time[1]==='시간'?[time[2]+'s remaining','剩餘'+time[2]+'秒','残り'+time[2]+'秒'][index]:'♥ '+time[2];
 if(key.endsWith(' 발음 듣기'))return ['Listen to ','聆聽','発音を聞く '][index]+key.slice(0,-6);
 if(key.startsWith('오답 '))return ['Incorrect: ','答錯：','不正解：'][index]+key.slice(3);
 const quest=key.match(/^(.+)로 점수 내기$/);
 if(quest){const name=strings[quest[1]]?.[index]??quest[1];return [`Score with: ${name}`,`以${name}得分`,`${name}で得点`][index]}
 if(/^\d+\/\d+판$/.test(key))return key.slice(0,-1)+[" games"," 局"," 回"][index];
 const games=/^오늘 무료 (\d+\/\d+)판$/.exec(key);
 if(games)return ['Free today','今日免費','本日無料'][index]+' '+games[1];
 return source;
}
export function localize(){
 let lang=document.documentElement.lang;
 function update(node:Node){
  const value=node.nodeValue;
  if(!value)return;
  const last=original.get(node);
  const source=last?.shown===value?last.source:value;
  if(!/[가-힣]/.test(source)&&!/^style \d+$/.test(source))return;
  const shown=translate(source,lang);
  original.set(node,{source,shown});
  if(shown!==value)node.nodeValue=shown;
 }
 function walk(node:Node){
  if(node.nodeType===Node.TEXT_NODE){update(node);return}
  if(!(node instanceof Element)||node.matches(skip))return;
  for(const field of fields){const attr=node.getAttributeNode(field);if(attr)update(attr)}
  for(const child of node.childNodes)walk(child);
 }
 const observer=new MutationObserver(records=>{
  for(const r of records){
   const owner=r.target instanceof Element?r.target:r.target.parentElement;
   if(!owner?.isConnected||owner.closest(skip))continue;
   if(r.type==='childList')r.addedNodes.forEach(walk);
   else if(r.attributeName){const attr=owner.getAttributeNode(r.attributeName);if(attr)update(attr)}
   else update(r.target);
  }
 });
 const change=()=>{
  observer.disconnect();
  lang=document.documentElement.lang;
  walk(document.body);
  if(lang!=='ko')observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributeFilter:fields});
 };
 window.addEventListener('game-language',change);
 change();
}
