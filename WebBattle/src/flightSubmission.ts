import type {FlightStep} from '../shared/flightLocal.js';

export type PendingFlightSubmission={runId:string;steps:FlightStep[]};
const key=(playerId:string)=>`logos-pending-flight-v1:${playerId}`;

export function pendingFlight(playerId:string):PendingFlightSubmission|null{
 if(!playerId)return null;
 try{
  const raw=localStorage.getItem(key(playerId));if(!raw)return null;
  const data=JSON.parse(raw);
  return typeof data?.runId==='string'&&data.runId.length>=8&&Array.isArray(data.steps)?data:null;
 }catch{return null;}
}

export function savePendingFlight(playerId:string,submission:PendingFlightSubmission):boolean{
 if(!playerId)return false;
 try{localStorage.setItem(key(playerId),JSON.stringify(submission));return true;}catch{return false;}
}

export function acknowledgePendingFlight(playerId:string,runId:string|undefined):boolean{
 if(!runId||pendingFlight(playerId)?.runId!==runId)return false;
 try{localStorage.removeItem(key(playerId));return true;}catch{return false;}
}

export function resendPendingFlight(playerId:string,send:(type:string,data:PendingFlightSubmission)=>unknown):boolean{
 const submission=pendingFlight(playerId);
 return Boolean(submission&&send('flightSubmit',submission));
}
