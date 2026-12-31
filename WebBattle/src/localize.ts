import catalog from './catalog.json' with {type:'json'};
const strings:Record<string,string[]>=catalog;
const original=new WeakMap<Node,{source:string;shown:string}>();
const fields=['aria-label','placeholder','alt','title'];
const skip='[translate=no],script,style,textarea,code,[contenteditable=true],[data-testid=guest-name],.hub-profile-summary h2,.friends-expanded b,.ranking-list b';
export function translate(source:string,lang:string){
 const index=['en','zh-TW','ja'].indexOf(lang);
 if(index<0)return source;
 const key=source.trim(),literal=strings[key]?.[index];
 if(literal)return source.replace(key,()=>lang==="en"&&["장","명 온라인","명 플레이 중","점","판","개","회","일"].includes(key)?" "+literal:literal);
 if(/^로고스 AI \d+$/.test(key))return key.replace('로고스','Logos');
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
  if(!/[가-힣]/.test(source))return;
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
