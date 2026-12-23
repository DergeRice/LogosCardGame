import {unlockGameAudio} from './exampleAudio.js';

type StudyVoiceManifest={engine:string;voice:string;clips:Record<string,string>};
let manifest:Promise<StudyVoiceManifest>|undefined;

function loadManifest(){
 return manifest??=fetch('/audio/study/manifest-v1.json').then(response=>{
  if(!response.ok)throw Error('Study recordings unavailable');
  return response.json() as Promise<StudyVoiceManifest>;
 }).catch(error=>{manifest=undefined;throw error;});
}

export function prepareStudyVoice(){
 void loadManifest().catch(()=>{});
}

export function preloadStudyWords(words:readonly string[]){
 void loadManifest().then(({clips})=>{
  for(const word of new Set(words)){
   const filename=clips[word];
   if(filename)void fetch('/audio/study/'+filename,{cache:'force-cache'}).then(response=>response.arrayBuffer()).catch(()=>{});
  }
 }).catch(()=>{});
}

export function unlockStudyVoice(){
 unlockGameAudio();
 prepareStudyVoice();
 if('speechSynthesis' in window)window.speechSynthesis.getVoices();
}

function browserVoice(text:string,lang:string,signal:AbortSignal){
 return new Promise<void>(resolve=>{
  if(signal.aborted||!('speechSynthesis' in window))return resolve();
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.lang=lang;
  const done=()=>{clearTimeout(deadline);signal.removeEventListener('abort',stop);resolve();};
  const stop=()=>{speechSynthesis.cancel();done();};
  const deadline=setTimeout(stop,Math.min(15000,2500+text.length*120));
  utterance.onend=done;utterance.onerror=done;
  signal.addEventListener('abort',stop,{once:true});speechSynthesis.speak(utterance);
 });
}

export async function speakStudyWord(text:string,signal:AbortSignal){
 if(!text.trim()||signal.aborted)return;
 if(/[가-힣]/.test(text))return browserVoice(text,'ko-KR',signal);
 try{
  const {clips}=await loadManifest();
  const filename=clips[text];
  if(!filename||signal.aborted)return;
  const url='/audio/study/'+filename;
  const context=unlockGameAudio();
  if(context?.state==='running'){
   const response=await fetch(url,{signal,cache:'force-cache'});
   if(!response.ok)throw Error('Study recording unavailable');
   const buffer=await context.decodeAudioData(await response.arrayBuffer());
   if(signal.aborted)return;
   await new Promise<void>(resolve=>{
    const source=context.createBufferSource();
    source.buffer=buffer;source.connect(context.destination);
    const done=()=>{
     source.onended=null;
     signal.removeEventListener('abort',stop);
     source.disconnect();
     resolve();
    };
    const stop=()=>{try{source.stop();}catch{}done();};
    signal.addEventListener('abort',stop,{once:true});
    source.onended=done;source.start();
   });
   return;
  }
  if(signal.aborted)return;
  const audio=new Audio(url);
  await new Promise<void>((resolve,reject)=>{
   const done=()=>{clearTimeout(deadline);signal.removeEventListener('abort',done);audio.onended=null;audio.onerror=null;audio.pause();resolve();};
   audio.onended=done;audio.onerror=done;
   signal.addEventListener('abort',done,{once:true});
   const deadline=setTimeout(done,12000);
   audio.play().catch(error=>{reject(error);done();});
  });
 }catch{
  // Playback must not block the study timer if a recording is unavailable.
 }
}
