export function prepareStudyVoice(){
 void import('./kokoroClient.js').then(({prepareKokoro})=>prepareKokoro()).catch(()=>{});
}

export function unlockStudyVoice(){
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
 const audio=new Audio();
 let deadline:ReturnType<typeof setTimeout>|undefined;
 let url:string|undefined;
 try{
  const {generateKokoroAudio}=await import('./kokoroClient.js');
  const {bytes}=await Promise.race([generateKokoroAudio(text),new Promise<never>((_,reject)=>{
   deadline=setTimeout(()=>reject(Error('Study voice is still preparing')),1600);
  })]);
  clearTimeout(deadline);
  if(signal.aborted)return;
  url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
  audio.src=url;
  await new Promise<void>((resolve,reject)=>{
   const done=()=>{clearTimeout(deadline);signal.removeEventListener('abort',done);audio.pause();resolve();};
   audio.onended=done;audio.onerror=()=>{done();};
   signal.addEventListener('abort',done,{once:true});
   deadline=setTimeout(done,12000);
   audio.play().catch(error=>{reject(error);done();});
  });
 }catch{
  await browserVoice(text,'en-US',signal);
 }finally{
  clearTimeout(deadline);if(url)URL.revokeObjectURL(url);
 }
}
