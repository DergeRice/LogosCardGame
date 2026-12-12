import {BASIC_PROFILES,basicProfile} from '../shared/profiles.js';
import {COSMETICS} from '../shared/store.js';
import './cosmetic-frames.css';
import {BASIC_SUPPLY_KINDS,type BasicSupplyKind} from '../shared/basicSupply.js';
import './basic-supply.css';
import {TierBadge} from './TierBadge.js';
import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import { CATALOG, RULES, type Kind, type RoomView, type PublicPlayer } from '../shared/rules.js';
import {leagueFor} from './hubModel.js';


export function Avatar({kind,className='',frameId,profileId}:{kind:Kind;className?:string;frameId?:string;profileId?:string}){
 const safeKind=CATALOG[kind]?kind:'pronoun';
 const character=COSMETICS.find(c=>c.type==='profile'&&c.id===profileId)??BASIC_PROFILES.find(c=>c.id===basicProfile(safeKind))!;
 const src=character.image,[failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[src]);
 const portrait=<span className={`character-avatar equipped-profile-avatar ${className}`} data-profile-id={character.id}><img src={failed?BASIC_PROFILES[0].image:src} onError={()=>setFailed(true)} alt={`${character.name} 프로필`} draggable={false}/></span>;
 const frame=frameId?COSMETICS.find(c=>c.type==='frame'&&c.id===frameId):undefined;
 return frame?.image.startsWith('/')?<span className="avatar-with-frame">{portrait}<img className="avatar-frame-art" src={frame.image} alt="장착한 프레임" draggable={false}/></span>:frame?.image.startsWith('#')?<span className="avatar-with-frame" style={{outline:`3px solid ${frame.image}`,borderRadius:'50%'}}>{portrait}</span>:portrait;
}
export function Profile({ player, mine = false }: { player: PublicPlayer; mine?: boolean }) {
 return <article className={`match-profile ${mine ? 'mine' : 'rival'}`}><Avatar kind={player.avatar} profileId={player.profileId} frameId={player.frameId}/><small>{mine ? 'YOU' : player.ai ? 'AI PLAYER' : 'PLAYER'}</small><h3>{player.name}</h3><span><TierBadge tier={leagueFor(player.rating).tier}/>{leagueFor(player.rating).label}</span></article>;
}
export function MatchPresentation({ room, now, cancel }: { room: RoomView; now: number; cancel: () => void }) {
 const me = room.players.find(p => p.id === room.you)!;
 if (room.phase === 'matching') { const humans=room.players.filter(p=>!p.ai);return <main className="match-screen"><div className="eyebrow">FINDING YOUR NEXT MATCH</div><h1>상대를 찾고 있어요<span className="matching-dots">…</span></h1><div className="matching-orbit"><Avatar kind={me.avatar} profileId={me.profileId} frameId={me.frameId}/></div><strong>{room.mode==='pvp'&&humans.length<2?'다른 플레이어가 접속하기를 기다리고 있어요.':`${Math.max(0, Math.ceil((room.stageEndsAt - now) / 1000))}초 후 매칭 확정`}</strong><div className="matching-slots">{Array.from({ length: RULES.maxPlayers }, (_, i) => <span key={i}>{humans[i] ? <Avatar kind={humans[i].avatar} profileId={humans[i].profileId} frameId={humans[i].frameId}/> : '+'}</span>)}</div><button className="text-button" onClick={cancel}>매칭 취소</button></main>;}
 return <main className="match-screen versus-screen" key={room.matchId}><div className="eyebrow">MATCH FOUND · {room.players.length} PLAYERS</div><h1>매칭 성사!</h1><div className="versus-layout"><Profile player={me} mine/><strong className="vs-mark">VS</strong><div className="rival-profiles">{room.players.filter(p => p.id !== room.you).map((p, i) => <div key={p.id} style={{ '--arrival': `${1 + i * .35}s` } as CSSProperties}><Profile player={p}/></div>)}</div></div><p>하나의 덱. 다섯 장의 시작. 다음 최고점은 누구?</p></main>;
}
export function SharedDeck({ room, now, onApprove,onClaim,claimDisabled=false }: { room: RoomView; now: number; onApprove: () => void;onClaim?:(kind:BasicSupplyKind)=>void;claimDisabled?:boolean }) {
 const dealing=room.phase==='dealing', exhausted=room.deckCount<room.players.length,vote=room.drawVote;
 const approved=Boolean(vote?.approved.includes(room.you)),count=vote?.approved.length??0;
 const seconds=room.nextDealAt?Math.max(0,Math.ceil((room.nextDealAt-now)/1000)):0;
 const progress=room.nextDealAt&&room.dealIntervalMs?Math.min(100,Math.max(0,100*(1-(room.nextDealAt-now)/room.dealIntervalMs))):0;
 const gaugeRunning=room.phase==='battle'&&!room.decision&&!exhausted&&room.nextDealAt>now;
 // Keep the animation's keyframes and duration fixed while the one-second text clock updates.
 const fillTiming=useMemo(()=>{
  const start=room.nextDealAt&&room.dealIntervalMs?Math.min(1,Math.max(0,1-(room.nextDealAt-now)/room.dealIntervalMs)):0;
  return {'--gauge-start':start,'--gauge-duration':`${Math.max(0,room.nextDealAt-now)}ms`} as CSSProperties;
 },[room.nextDealAt,room.dealIntervalMs,gaugeRunning]);
 const canApprove=room.phase==='battle'&&!room.decision&&!exhausted&&Boolean(vote)&&!approved;
 const lastConsent=canApprove&&room.players.every(p=>p.id===room.you||vote!.approved.includes(p.id));
 if(exhausted&&room.phase==='battle'&&!room.basicSupplyUsed&&!(room.basicSupplyAt??0))return <section className="basic-supply" aria-label="이번 경기 카드 1장 선택">{BASIC_SUPPLY_KINDS.map(kind=><button key={kind} aria-label={`${CATALOG[kind].name} 받기`} disabled={claimDisabled||Boolean(room.decision)||!onClaim||(room.endsAt>0&&now>=room.endsAt)} onClick={()=>onClaim?.(kind)}><span className="basic-supply-caption">{CATALOG[kind].name}<small>1회 선택</small></span></button>)}</section>;
 if(exhausted&&room.phase==='battle'){
  const remaining=Math.max(0,room.endsAt-now),total=Math.max(60_000,room.endsAt-(room.countdownStartedAt??room.endsAt-60_000));
  const remainingSeconds=Math.ceil(remaining/1000),clock=`${Math.floor(remainingSeconds/60)}:${String(remainingSeconds%60).padStart(2,'0')}`;
  return <section className="draw-gauge compact-deck draw-request-control match-timer-control" aria-label="경기 제한 시간">
   <div className="deck-charge-card deck-request-button match-timer" role="timer" aria-label={`경기 시간 ${clock} 남음`}>
    <span className="match-timer-fill" style={{transform:`scaleX(${Math.min(1,remaining/total)})`}} aria-hidden="true"/>
    <span className="deck-request-caption">배분 완료</span>
    <span className="match-timer-readout"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><time>{clock}</time></span>
   </div>
  </section>;
 }
 return <section className={`draw-gauge compact-deck draw-request-control ${dealing?'initial-deal':''} ${exhausted?'exhausted':''}`} aria-label="카드 배분">
  <button className={`deck-charge-card deck-request-button ${canApprove?'awaiting-consent':''} ${lastConsent?'last-consent':''}`} disabled={!canApprove} onClick={onApprove} aria-label={exhausted?'배분 완료':canApprove?'카드 배분 동의':approved?'카드 배분 동의 완료':dealing?'배분 중':'카드 배분 대기'} title={exhausted?'모든 카드 배분이 끝났어요':'전원이 동의하면 즉시 1장씩 배분'}><span key={`${room.nextDealAt}-${gaugeRunning}`} className={`deck-request-fill ${gaugeRunning?'gauge-running':''}`} style={fillTiming}/><span className="deck-progress" role="progressbar" aria-label="자동 카드 배분까지" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}/><span className="deck-request-caption">{exhausted?'배분 완료':'카드 요청'}</span>{!exhausted&&<span className="consent-people" aria-label={`${count}명 동의 · 전체 ${room.players.length}명`}>{room.players.map(p=><span key={p.id} className={`consent-person ${vote?.approved.includes(p.id)?'approved':''}`} aria-label={`${p.name} ${vote?.approved.includes(p.id)?'동의 완료':'동의 대기'}`} title={`${p.name} · ${vote?.approved.includes(p.id)?'동의 완료':'동의 대기'}`}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6" r="4"/><path d="M5 23v-6a7 7 0 0 1 14 0v6h-5v-5h-4v5Z"/></svg></span>)}</span>}{!exhausted&&<small className="deck-seconds">{seconds}s</small>}</button>
  {room.dealSerial>0&&<div className="deal-flight" key={room.matchId+room.dealSerial}>{Array.from({length:room.players.length*(dealing?5:1)},(_,i)=><i key={i} style={{'--delay':`${i*.085}s`,'--dx':`${[-180,180,-80,80,-240,240][i%room.players.length]}px`,'--dy':`${i%2?-95:115}px`} as CSSProperties}>◇</i>)}</div>}
 </section>;
}





