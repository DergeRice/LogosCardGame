import {gunzipSync} from 'node:zlib';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';import {createHash} from 'node:crypto';
import {judgeCards,DECK_FACES,CARD_POS,type Kind} from '../shared/rules.js';import {cardSentenceExample} from '../shared/card-sentence-example.js';
mkdirSync('.runtime',{recursive:true});const frozen=process.argv.includes('--frozen');
const known=new Map<string,string>(),all=new Map<string,Kind[]>(),missing=new Map<string,{key:string;english:string;source:string}>();
for(const [path,archive] of [['public/audio/sentences/manifest.json',''],['.runtime/kokoro-catalog/manifest.json','docs/audio-audit/base-manifest.json.gz'],['.runtime/kokoro-expanded/manifest.json','docs/audio-audit/expanded-manifest.json.gz']])for(const e of JSON.parse((existsSync(path)&&(!frozen||!archive))?readFileSync(path,'utf8'):gunzipSync(readFileSync(archive)).toString()).entries){known.set(e.text,e.file);if(e.posKey&&e.posKey.split(' ').every((s:string)=>s in CARD_POS))all.set(e.posKey,e.posKey.split(' '));}
if(process.argv.includes('--verify-complete')){const path='docs/audio-audit/kokoro-gaps-v72-manifest.json.gz';for(const e of JSON.parse(gunzipSync(readFileSync(path)).toString()).entries)known.set(e.text,e.file);}
 // The frozen v72 audio inventory predates both nonfinite cards in the common deck.
const stockFaces=frozen?DECK_FACES.filter(c=>c.kind!=="to-infinitive"&&c.kind!=="gerund"):DECK_FACES;
const posToKind=Object.fromEntries(Object.entries(CARD_POS).filter(([kind,v])=>v!==null&&stockFaces.some(card=>card.kind===kind)).map(([k,v])=>[v,k]));
import {LearningPosType} from '../shared/LearningLocalGrammarChecker.js';
for(const row of readFileSync('docs/one-example-per-pos/examples.jsonl','utf8').trim().split('\n').map(s=>JSON.parse(s)))if(row.availableInCurrentDeck){const seq=row.pos.map((p:string)=>posToKind[LearningPosType[p as keyof typeof LearningPosType]]);all.set(seq.join(' '),seq);}
const observed=JSON.parse(readFileSync(!frozen&&existsSync('.runtime/v72-observed.json')?'.runtime/v72-observed.json':'docs/audio-audit/played-pos-v72.json','utf8'));for(const row of observed)all.set(row.kinds.join(' '),row.kinds);
const np:Kind[][]=[['pronoun'],['mass'],['article','count'],['indefinite','count'],['possessive','count'],['article','mass'],['possessive','mass']];
const adj:Kind[][]=[['adjective'],['adjective','adjective'],['adjective','adjective','adjective']];
const basic:Kind[][]=[[],...adj,...np,...np.flatMap(a=>np.map(b=>[...a,...b])),...np.flatMap(a=>adj.map(b=>[...a,...b]))];
const tails=[...basic,...np.flatMap(object=>basic.map(tail=>[...object,'verb',...tail] as Kind[]))];
function add(seq:Kind[]){if(seq.length<=15)all.set(seq.join(' '),seq);}
for(const tail of tails){add(['verb',...tail]);add(['do','not','verb',...tail]);for(const subject of np){add([...subject,'verb',...tail]);for(const aux of ['do','modal'] as Kind[]){add([...subject,aux,'verb',...tail]);add([aux,...subject,'verb',...tail]);add([...subject,aux,'not','verb',...tail]);add([aux,...subject,'not','verb',...tail]);}}}
const stock=new Map<Kind,number>();for(const c of stockFaces)stock.set(c.kind,(stock.get(c.kind)??0)+1);let accepted=0,skippedStock=0;
for(const [key,seq] of all){const used=new Map<Kind,number>();let fits=true;for(const kind of seq){const count=(used.get(kind)??0)+1;used.set(kind,count);if(count>(stock.get(kind)??0)){fits=false;break}}if(!fits){skippedStock++;continue;}const cards=seq.map((kind,i)=>({id:String(i),kind})),j=judgeCards(cards);if(!j.valid||j.usedLength!==seq.length)continue;const e=cardSentenceExample(cards,j,0).example;if(!e)continue;accepted++;if(!known.has(e.english))missing.set(e.english,{key,english:e.english,source:'systematic-current-generator'});}
for(const text of JSON.parse(readFileSync(!frozen&&existsSync('.runtime/v72-failures.json')?'.runtime/v72-failures.json':'docs/audio-audit/reported-sentences-v72.json','utf8')))if(!known.has(text))missing.set(text,{key:'reported-'+createHash('sha256').update(text).digest('hex').slice(0,16),english:text,source:'actual-audio-failure'});
const rows=[...missing.values()];const result={scope:'All currently inventoried POS, latest played POS, and systematic subject/auxiliary/object/complement/nested-VP grid up to 15 cards; not all possible 15-card arrays.',checked:all.size,accepted,skippedStock,known:known.size,observed:observed.length,missing:rows.length,characters:rows.reduce((n,e)=>n+e.english.length,0),rows};writeFileSync(process.argv.find(arg=>arg.startsWith('--output='))?.slice(9)??(process.argv.includes('--verify-complete')?'.runtime/v72-complete-coverage.json':'.runtime/v72-missing-sentences.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({...result,rows:rows.slice(0,3)}));

if(process.argv.includes('--verify-complete')&&rows.length)throw Error('Uncovered generated examples remain');
