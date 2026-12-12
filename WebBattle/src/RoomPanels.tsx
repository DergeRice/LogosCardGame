import {TicketAmount,TicketWallet} from './TicketWallet.js';
import {MATCH_TIERS} from '../shared/commerce.js';
import type {CommunityView} from '../shared/community.js';
import {useEffect,useState} from 'react';
import type {RoomListing,RoomView} from '../shared/rules.js';
import {Avatar} from './MatchPresentation.js';
import './room-panels.css';

type Send=(type:string,extra?:Record<string,unknown>)=>boolean;

export function RoomBrowser({rooms,connected,onClose,send}:{rooms:RoomListing[];connected:boolean;onClose:()=>void;send:Send}){
 return <div className="room-browser-backdrop" onClick={onClose}><section className="room-browser" role="dialog" aria-modal="true" aria-label="방 목록" onClick={event=>event.stopPropagation()}>
  <header><div><small>LOGOS · MULTIPLAYER</small><h2>방 목록</h2></div></header>
  <div className="room-browser-actions"><button className="primary" disabled={!connected} onClick={()=>send('createRoom')}>＋ 방 만들기</button><button disabled={!connected} onClick={()=>send('roomList')}>새로고침</button></div>
  <div className="room-browser-list">{rooms.length?rooms.map(room=><article className="room-list-item" key={room.code}><div><b>{room.name}</b><small>방장 {room.hostName} · {room.humans}명 + AI {room.aiCount}명 / {room.maxPlayers}명</small></div><button disabled={!connected||room.humans+room.aiCount>=room.maxPlayers} onClick={()=>send('joinRoom',{code:room.code})}>입장</button></article>):<p className="room-list-empty">대기 중인 방이 없어요. 새 방을 만들어 보세요.</p>}</div>
 </section></div>;
}

export function RoomLobby({room,connected,send,community}:{room:RoomView;connected:boolean;send:Send;community:CommunityView|null}){
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(room.name??''),[picker,setPicker]=useState<'choose'|'friends'|null>(null);
 useEffect(()=>{setDraft(room.name??'');},[room.name]);
 const host=room.hostId===room.you;
 const [boostInfo,setBoostInfo]=useState(false);
 const ready=room.players.find(player=>player.id===room.you)?.ready===true;
 const people=room.players.filter(player=>!player.ai);
 const startDisabled=!connected||people.some(player=>!player.connected)||Boolean(room.tier&&(people.length<2||people.some(player=>player.id!==room.you&&!player.ready)));
 const save=()=>{if(send('renameRoom',{name:draft.trim()}))setEditing(false);};
 return <main className="room-lobby modern-lobby" aria-label="대기방"><div className="room-lobby-card" role="dialog" aria-modal="true" aria-label="대기방">
 <div className="room-lobby-heading"><div className="room-lobby-top"><small>ROOM {room.code}{room.tier&&` · ${MATCH_TIERS[room.tier].league} 리그`}</small><TicketWallet tickets={community?.home?.tickets}/></div>{editing?<form onSubmit={e=>{e.preventDefault();save();}} className="room-name-edit"><input aria-label="방 이름" value={draft} maxLength={30} onChange={e=>setDraft(e.target.value)}/><button disabled={!draft.trim()||!connected}>저장</button><button type="button" onClick={()=>setEditing(false)}>취소</button></form>:<div className="room-title-row"><h1>{room.name}</h1>{host&&<button aria-label="방 이름 편집" onClick={()=>setEditing(true)}><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/></svg></button>}</div>}</div>
 <div className="lobby-six-slots">{Array.from({length:6},(_,i)=>{const player=room.players[i];return player?<article className="lobby-seat room-player" key={player.id}><Avatar kind={player.avatar} profileId={player.profileId} frameId={player.frameId}/><b>{player.name}</b><small>{player.id===room.hostId?'방장':player.ai?'로고스 AI':!player.connected?'재접속 대기':room.tier?(player.ready?'준비 완료':'준비 대기'):'참여 중'}</small>{player.ai&&<>{host&&<button className="lobby-remove" aria-label={`${player.name} 제거`} onClick={()=>send('removeRoomAI',{id:player.id})}>×</button>}</>}</article>:<button className="lobby-seat lobby-empty" key={i} disabled={!host||!connected} aria-label={`${i+1}번 빈자리 추가`} onClick={()=>{send('community');setPicker('choose')}}><span>＋</span><small>초대하기</small></button>})}</div>
 <footer className="room-lobby-footer">
  {room.tier&&<div className="room-boost-controls">
   <button type="button" className="room-boost-toggle" aria-pressed={Boolean(room.boost)} disabled={!host||!connected} onClick={()=>send('roomBoost',{enabled:!room.boost})}>부스팅{room.boost&&' 활성화 됨'}</button>
   <button type="button" className="room-boost-info" aria-label="부스팅 안내" aria-expanded={boostInfo} onClick={()=>setBoostInfo(value=>!value)}>i</button>
   {boostInfo&&<p role="status">해당 방의 모든 사람들의 티켓을 방장이 대신 지불합니다.</p>}
  </div>}
  <div className="room-lobby-actions">
   <button disabled={!connected} onClick={()=>send('leave')}>방 나가기</button>
   {host&&<button className="primary room-match-action" disabled={startDisabled} onClick={()=>send('startRoom')}>
    {room.tier&&<TicketAmount ticket={room.tier} count={room.boost?people.length:1}/>}<span>게임 시작</span>
   </button>}
   {!host&&room.tier&&<button className="primary room-match-action" aria-pressed={ready} disabled={!connected} onClick={()=>send('roomReady',{ready:!ready})}>
    <TicketAmount ticket={room.tier} count={1}/><span>{ready?'준비 취소':'준비'}</span>
   </button>}
  </div>
 </footer>
 </div>{picker&&<div className="community-backdrop" onClick={()=>setPicker(null)}><section className="community-modal" role="dialog" aria-modal="true" aria-label="빈자리 초대" onClick={e=>e.stopPropagation()}><h2>{picker==='choose'?'함께할 상대':'온라인 친구 초대'}</h2>{picker==='choose'?<button onClick={()=>setPicker('friends')}>친구 초대</button>:<div className="friend-rows">{community?.friends.filter(f=>f.online).map(f=><article key={f.id}><Avatar kind={f.avatar} profileId={f.profileId} frameId={f.frameId}/><b>{f.name}</b><button onClick={()=>{send('friendInvite',{id:f.id});setPicker(null)}}>초대</button></article>)}{!community?.friends.some(f=>f.online)&&<p>온라인인 친구가 없어요.</p>}</div>}</section></div>}</main>;
}
