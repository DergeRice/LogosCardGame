import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import curriculum from '../shared/logosvoca.json' with {type:'json'};

test('all supplied VOCA levels contain twenty original rows in every chapter',()=>{
 const levels=[
  [200,'초2',30],[400,'초3',20],[600,'초3',20],
  [800,'초4',20],[1000,'초4',20],
  [1200,'초5',20],[1400,'초5',20],
  [1600,'초6',20],[1800,'초6',20],
  [2000,'중1',20],[2200,'중1',20],[2400,'중1',20],
  [2600,'중2',20],[2800,'중2',20],[3000,'중2',20],
  [3200,'중3',20],[3400,'중3',20],[3600,'중3',20],
 ] as const;
 const books=new Map(curriculum.books.map(book=>[book.id,book]));
 let rows=0;
 for(const [level,name,chapters] of levels){
  const branch=curriculum.trees.flatMap(tree=>tree.branches).find(branch=>branch.title===`VOCA ${level} (${name})`);
  assert.ok(branch,`VOCA ${level}`);
  assert.equal(branch.books.length,chapters);
  branch.books.forEach((id,index)=>{
   const book=books.get(id)!;
   assert.equal(book.title,`VOCA ${level} (${index+1}차)`);
   assert.equal(book.words.length,20);
   for(const word of book.words)assert.ok(word.eng.trim()&&word.kor.trim());
   rows+=book.words.length;
  });
 }
 assert.equal(rows,7400);
});

test('VOCA 100 has all thirty ten-word lessons under its grade label',()=>{
 const branch=curriculum.trees.find(tree=>tree.title==='초등 VOCA')?.branches.find(branch=>branch.title==='VOCA 100 (초1)');
 assert.ok(branch);
 assert.equal(branch.books.length,30);
 const books=new Map(curriculum.books.map(book=>[book.id,book]));
 branch.books.forEach((id,index)=>{
  const book=books.get(id);
  assert.ok(book);
  assert.equal(book.title,`VOCA 100 (${index+1}차)`);
  assert.equal(book.words.length,10);
 });
});

test('every English study prompt has a prerecorded Kokoro clip',()=>{
 const manifest=JSON.parse(readFileSync('public/audio/study/manifest-v1.json','utf8')) as {engine:string;voice:string;clips:Record<string,string>};
 assert.equal(manifest.engine,'Kokoro-82M v1.0');
 assert.equal(manifest.voice,'af_heart');
 const words=new Set(curriculum.books.flatMap(book=>book.words.map(word=>word.eng)).filter(word=>!/[가-힣]/.test(word)));
 assert.equal(Object.keys(manifest.clips).length,words.size);
 for(const word of words){
  const file=manifest.clips[word];
  assert.match(file,/^kokoro-afheart-v1\/[a-f0-9]{20}\.mp3$/);
  assert.ok(existsSync('public/audio/study/'+file),word);
 }
});
