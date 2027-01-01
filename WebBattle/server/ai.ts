import { judgeCards, cardEffect, type Card, type Difficulty, type Kind } from '../shared/rules.js';
// Syntax-shaped candidates prevent impossible prefixes exhausting the budget.
// Templates are public grammar, never opponent information. judge is authoritative.
const nounPhrases: Kind[][] = [['pronoun'], ['mass']];
for (const d of ['article', 'indefinite', 'possessive'] as const) for (const n of ['count', 'mass'] as const) nounPhrases.push([d, n], [d, 'adjective', n]);
const templates: Kind[][] = [['verb']];
for (const s of nounPhrases) {
 templates.push([...s, 'verb'], [...s, 'be', 'adjective'], [...s, 'verb', 'to-infinitive'], [...s, 'be', 'to-infinitive']);
 templates.push([...s,'verb','adverb','to-infinitive']);
 for (const o of nounPhrases) {
  templates.push([...s, 'be', ...o], [...s, 'verb', ...o], [...s, 'verb', ...o, 'adjective'],[...s,'verb',...o,'to-infinitive']);
  templates.push([...s,'verb','to-infinitive',...o]);
  for (const o2 of nounPhrases) templates.push([...s, 'verb', ...o, ...o2]);
 }
}
templates.push(['to-infinitive','be','adjective'],['to-infinitive','indefinite','count','be','adjective']);
// Try short and bonus-bearing plays before more expensive templates.
templates.push(['be','adjective'],['be','adverb']);
for(const n of nounPhrases)templates.push(['be',...n]);
const phrases:Kind[][]=[];
for(const kind of ['gerund','to-infinitive'] as const){
 for(const o of [[],...nounPhrases,['pronoun','adjective'] as Kind[],['pronoun','indefinite','count'] as Kind[]]){
  const phrase=[kind,...o];
  phrases.push([...phrase,'verb'],[...phrase,'be','adjective']);
  for(const s of nounPhrases){
   phrases.push([...s,'verb',...phrase],[...s,'be',...phrase],[...phrase,'verb',...s]);
   if(kind==='gerund')phrases.push([...s,'verb','preposition',...phrase]);
  }
 }
}
const expanded:Kind[][]=[...templates,...phrases];
for(const template of templates){
 const verbAt=template.findIndex(k=>k==='verb'||k==='be');
 if(verbAt<0)continue;
 const before=template.slice(0,verbAt),after=template.slice(verbAt);
 expanded.push([...before,'modal',...after],[...before,'frequency',...after],[...template,'adverb']);
 if(after[0]==='verb')expanded.push([...before,'do','not',...after]);
 else expanded.push([...before,'be','not',...after.slice(1)]);

 for(const noun of [['pronoun'],['mass']] as Kind[][])expanded.push([...template,'preposition',...noun]);
}
const candidates = [...new Map(expanded.filter(t=>t.length<=8).map(t=>[t.join(','),t])).values()].sort((a,b)=>a.length-b.length);
const byLength = Array.from({length:9},(_,n)=>candidates.filter(c=>c.length<=n));
export function chooseMove(hand: Card[], difficulty: Difficulty): string[] | null {
 const budget = { easy: 450, normal: 900, hard: 5000, veryHard: 7500 }[difficulty];
 const started = performance.now(); let nodes = 0, best: string[] | null = null, score = -1;
 const ranked = [...hand].sort((a,b)=>{const x=cardEffect(a),y=cardEffect(b);return (y.multiply-x.multiply)*100+y.add-x.add;});
 const present=new Set(hand.map(c=>c.kind));
 for (const candidate of byLength[Math.min(hand.length,8)]) {
  if(candidate.some(kind=>!present.has(kind)))continue;
  if (nodes >= budget || (best&&nodes>=128&&performance.now() - started > 8)) break;
  if (difficulty === 'easy' && candidate.length > 7) break;
  const chosen: Card[] = [];
  for (const kind of candidate) {
   if (++nodes > budget) break;
   const card = ranked.find(c => c.kind === kind && !chosen.some(used => used.id === c.id));
   if (!card) break;
   chosen.push(card);
  }
  if (chosen.length !== candidate.length) continue;
  const result = judgeCards(chosen);
  if (result.valid && result.points > score) { best = chosen.slice(result.usedStartIndex, result.usedStartIndex + result.usedLength).map(c => c.id); score = result.points; if (difficulty === 'easy'&&result.points>20) break; }
 }
 return best;
}
export const thinkMs = (d: Difficulty) => ({ easy: 12000, normal: 9500, hard: 2400, veryHard: 1100 }[d]);

