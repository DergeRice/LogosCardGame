import test from 'node:test';
import assert from 'node:assert/strict';
import {acknowledgePendingFlight,pendingFlight,resendPendingFlight,savePendingFlight} from '../src/flightSubmission.js';

test('pending flight results survive a reload and are cleared only by matching acknowledgement',()=>{
 const values=new Map<string,string>();
 const previous=globalThis.localStorage;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}}});
 try{
  const submission={runId:'flight-12345678',steps:[]};
  assert.equal(savePendingFlight('player-a',submission),true);
  assert.deepEqual(pendingFlight('player-a'),submission);
  assert.equal(pendingFlight('player-b'),null);
  const sent:unknown[]=[];
  assert.equal(resendPendingFlight('player-a',(type,data)=>{sent.push({type,...data});return true;}),true);
  assert.deepEqual(sent,[{type:'flightSubmit',...submission}]);
  assert.equal(acknowledgePendingFlight('player-a','other-run'),false);
  assert.deepEqual(pendingFlight('player-a'),submission);
  assert.equal(acknowledgePendingFlight('player-a',submission.runId),true);
  assert.equal(pendingFlight('player-a'),null);
 }finally{if(previous===undefined)delete (globalThis as {localStorage?:Storage}).localStorage;else Object.defineProperty(globalThis,'localStorage',{configurable:true,value:previous});}
});
