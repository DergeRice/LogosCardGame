import {useLocale} from "./Language.js";
import {Learning,PlanCover,Plans,OnlineFriends} from './PlanPanels.js';
import {hasPlan} from '../shared/plans.js';
import {dailyQuest} from '../shared/dailyQuests.js';
import {createPortal} from 'react-dom';
import {DAILY_FREE_PLAYS,type MatchTier} from '../shared/commerce.js';
import {HomeActivities} from './HomeActivities.js';

import {CurrencyIcon} from './CurrencyIcon.js';
import {HubTabs} from './HubTabs.js';
import {NicknameChange} from './NicknameChange.js';
import type {NicknameResult} from '../shared/nickname.js';
import {pickHomeDialogue} from './homeDialogue.js';
import {HomeCharacter} from './HomeCharacter.js';
import {CosmeticArt} from './CosmeticArt.js';

import {ControlIcon} from './ControlIcon.js';
import './hub-motion.css';
import {EmoteLoadout} from './EmoteLoadout.js';
import type {CommunityView,StoreResult,RankedPeer} from '../shared/community.js';
import {StorePanel} from './StorePanel.js';

import {MiniGamePanel} from './MiniGamePanel.js';
import {ProfileActivity} from './ProfileActivity.js';
import type {MiniGameView} from '../shared/miniGame.js';
import type {FlightView} from '../shared/flightGame.js';
import {useEffect,useState,type CSSProperties} from 'react';
import type {Kind,RoomListing} from '../shared/rules.js';
import {Avatar} from './MatchPresentation.js';
import {COSMETICS,readHubSave,type HubSave} from './hubModel.js';

import './game-hub.css';
type Props={socket?:WebSocket|null;nicknameResult?:NicknameResult|null;rankings:Partial<Record<MatchTier,RankedPeer[]>>;communityId:string;community:CommunityView|null;miniGame:MiniGameView|null;flight:FlightView|null;storeResult:StoreResult|null;name:string;account:string|null;profile:{avatar:Kind;rating:number;coins:number;points:number};rooms:RoomListing[];connected:boolean;send:(type:string,extra?:Record<string,unknown>)=>boolean;onSettings:()=>void;onLogin:()=>void;onLogout:()=>void};
const tabs=[['home','home','홈'],['mini','mini','미니게임'],['study','study','학습'],['missions','missions','미션'],['shop','shop','상점'],['profile','profile','프로필']] as const;
const tutorial=[['함께 시작해요','대전 시작으로 상대를 찾거나 방 목록에서 친구의 방에 입장하세요. 대전 시작 시 공용 덱에서 카드를 받습니다.'],['문장을 만들어요','손패를 누르거나 드래그해 필드에 올리세요. 필드 카드를 다시 누르면 손으로 돌아옵니다. 품사 순서로 문법을 판정하며 의미 전체를 검사하는 기능은 아닙니다.'],['작은 점수도 쌓아요','인정된 연속 구간의 카드당 1점에 카드의 곱셈·나눗셈을 먼저, 덧셈을 나중에 적용해요. 20점 이하도 득점하며, 누적 20점부터 최고점 갱신 시 고/스톱을 선택합니다.'],['고, 스톱!','최고점을 먼저 갱신하면 계속할지 결정해요. 카드는 자동으로 배분되며 모두 동의하면 먼저 받을 수 있어요. GET·ROB·EXCHANGE·PROTECT로 흐름을 바꿔 보세요.']];
function ItemArt({image,name}:{image?:string;name:string}){return <CosmeticArt image={image} name={name}/>;}
export function GameHub(p:Props){
 const tutorialRequired=Boolean(p.account&&p.community?.home&&!p.community.home.tutorialCompletedAt);
 const [tab,setTab]=useState<typeof tabs[number][0]|'ranking'>('home'),[page,setPage]=useState(0),[tutorialStep,setTutorialStep]=useState<number|null>(null),[dialog,setDialog]=useState<{title:string;body:string}|null>(null),[editProfile,setEditProfile]=useState(false);
 useEffect(()=>{if(tutorialRequired)setTutorialStep(0);else if(p.account&&p.community?.home?.tutorialCompletedAt)setTutorialStep(null)},[tutorialRequired,p.account]);
 const [mailOpen,setMailOpen]=useState(false);
 const [planStart,setPlanStart]=useState(false),[publicVideos,setPublicVideos]=useState(false);
 const [characterPicker,setCharacterPicker]=useState(false);
 const [collectionFilter,setCollectionFilter]=useState<'profile'|'character'|'background'|'board'|'frame'>('profile');
 const [compact,setCompact]=useState(()=>matchMedia('(max-width: 1023px), (pointer: coarse)').matches),[roomsOpen,setRoomsOpen]=useState(false);
 useEffect(()=>{const media=matchMedia('(max-width: 1023px), (pointer: coarse)');const update=()=>{setCompact(media.matches);setRoomsOpen(false)};media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 const key='logos-hub-demo-v1:'+encodeURIComponent(p.account??p.name),[cachedSave,setSave]=useState<HubSave>(()=>readHubSave(key));
 const save=p.community?{...cachedSave,...p.community.store}:cachedSave;
 useEffect(()=>setSave(p.community?{...readHubSave(key),...p.community.store}:readHubSave(key)),[key]);
 useEffect(()=>{if(p.community)setSave(old=>({...old,...p.community!.store}));},[p.community]);
 useEffect(()=>{const board=p.community?.store.board??save.board;if(board)sessionStorage.setItem('logos-equipped-board-id',board);},[p.community?.store.board,save.board]);
 useEffect(()=>{if(!p.connected)return;p.send('roomList');const timer=setInterval(()=>p.send('roomList'),15000);return()=>clearInterval(timer);},[p.connected]);
 useEffect(()=>{setPage(old=>Math.min(old,Math.max(0,Math.ceil(p.rooms.length/3)-1)));},[p.rooms.length]);
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMailOpen(false);setPublicVideos(false);setTab(current=>current==='ranking'?'home':current);if(!tutorialRequired)setTutorialStep(null);setDialog(null);setEditProfile(false);setRoomsOpen(false);setCharacterPicker(false);}};addEventListener('keydown',close);return()=>removeEventListener('keydown',close)},[tutorialRequired]);
 const update=(next:HubSave)=>{setSave(next);try{localStorage.setItem(key,JSON.stringify(next));}catch{setDialog({title:'저장 공간 확인',body:'기기 저장 공간이 부족해 설정을 저장하지 못했어요.'});}};
 const leaguePoints=p.community?.leaguePoints?.silver??0,character=COSMETICS.find(c=>c.id===save.character)!,background=COSMETICS.find(c=>c.id===save.background)!,frame=COSMETICS.find(c=>c.id===save.frame);
 const locale=useLocale();
 const [speech,setSpeech]=useState(()=>({text:pickHomeDialogue(character.id),serial:0,characterId:character.id}));
 const speak=()=>setSpeech(old=>({text:pickHomeDialogue(character.id,old.text),serial:old.serial+1,characterId:character.id}));
 useEffect(()=>{setSpeech(old=>old.characterId===character.id?old:{text:pickHomeDialogue(character.id,old.text),serial:old.serial+1,characterId:character.id});},[character.id]);
 const switchTab=(next:typeof tab)=>{setPublicVideos(false);setPlanStart(false);setDirection(tabs.findIndex(t=>t[0]===next)<tabs.findIndex(t=>t[0]===tab)?-1:1);setRoomsOpen(false);setTab(next);if(next==='home')speak();};
 const equip=(id:string)=>{const item=COSMETICS.find(c=>c.id===id);if(!item||!save.owned.includes(id))return;if(item.type==='profile'||item.type==='character'||item.type==='background'||item.type==='board'||item.type==='frame'){if(p.community)p.send('storeEquip',{id});else update({...save,[item.type]:id});}else setDialog({title:item.name,body:'이 감정표현을 보유하고 있어요. 대전 감정표현 장착은 다음 단계에서 연결합니다.'});};
 const ranking=p.rankings.silver;
 const onlineCount=p.community?.leaguePlayers?.silver??0;
 const expiry=p.community?.home?.trialEndsAt;
 useEffect(()=>{
  if(!expiry||!p.connected)return;
  const remaining=expiry-(p.community?.serverNow??Date.now());
  if(remaining<=0)return;
  const timer=setTimeout(()=>p.send('community'),remaining+100);
  return()=>clearTimeout(timer);
 },[expiry,p.connected,p.community?.serverNow]);
 const subscribed=hasPlan(p.community?.home,p.community?.serverNow??Date.now())||Boolean(p.community?.superUser);
 useEffect(()=>{
  if(!p.connected||!p.account||!p.community?.home?.subscription)return;
  const refresh=()=>{if(!document.hidden)p.send('planRefresh')};
  refresh();
  const timer=setInterval(refresh,240000);
  addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return()=>{clearInterval(timer);removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[p.connected,p.account,!!p.community?.home?.subscription]);
 const gated=p.community?.planGate!==false&&!subscribed;
 const openPlans=()=>{switchTab('shop');setPlanStart(true)};
 const locked=gated&&(tab==='mini'||tab==='missions'||(tab==='study'&&!publicVideos));
 const quests=p.community?.home?.quests;
 const canClaim=quests?.ids.some(id=>!quests.claimed.includes(id)&&(quests.progress[id]??0)>=(dailyQuest(id)?.target??Infinity));
 const [direction,setDirection]=useState(1);
 const remaining=Math.max(0,DAILY_FREE_PLAYS-(p.community?.home?.daily?.freePlaysUsed??0));
 const enterBattle=(type:string,extra?:Record<string,unknown>)=>{
  if(gated&&remaining===0){openPlans();return;}
  if(p.send(type,extra))setRoomsOpen(false);
 };
 useEffect(()=>{
  if(tab!=='ranking')return;
  const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setTab('home');};
  window.addEventListener('keydown',close);
  return ()=>window.removeEventListener('keydown',close);
 },[tab]);
 useEffect(()=>{if(tab==='ranking'&&p.connected)p.send('ranking',{tier:'silver'})},[tab,p.connected]);
 useEffect(()=>{if(tab==='mini'&&!locked&&p.connected)p.send('miniGameStatus');},[tab,p.connected,locked]);
 const roomPanel=<section className="hub-room-list" aria-label="방 목록"><div className="hub-section-title"><h2>방 목록</h2><button disabled={!p.connected} onClick={()=>p.send('roomList')} aria-label="방 목록 새로고침">↻</button><button className="hub-pill" disabled={!p.connected} onClick={()=>enterBattle('createRoom')}>＋ 방 만들기</button></div><div className="hub-rooms">{p.rooms.slice(page*3,page*3+3).map(room=><article key={room.code}><span><b>{room.name}</b><small>{room.hostName} · {room.humans+room.aiCount}/{room.maxPlayers}명</small></span><button disabled={!p.connected||room.humans+room.aiCount>=room.maxPlayers} onClick={()=>enterBattle('joinRoom',{code:room.code})}>입장</button></article>)}{!p.rooms.length&&<div className="hub-empty"><ControlIcon name="count"/><b>방이 없습니다.</b></div>}</div><div className="hub-pagination"><button aria-label="이전 방 목록" disabled={page===0} onClick={()=>setPage(page-1)}>‹</button><span>{page+1} / {Math.max(1,Math.ceil(p.rooms.length/3))}</span><button aria-label="다음 방 목록" disabled={(page+1)*3>=p.rooms.length} onClick={()=>setPage(page+1)}>›</button></div></section>;
 return <main className="game-hub" data-hub-tab={tab==='ranking'?'home':tab} data-compact={compact} style={{'--hub-frame':'transparent','--hub-background':`url(${JSON.stringify(background.image)})`} as CSSProperties}>
  <header className="hub-top"><button className="hub-identity" onClick={()=>switchTab('profile')}><span className="hub-avatar-frame"><Avatar kind={p.profile.avatar} profileId={save.profile}/>{frame?.image.startsWith('/')&&<img className="equipped-frame" src={frame.image} alt={frame.name}/>}</span><span><b data-testid="guest-name">{p.name}</b><small>{leaguePoints.toLocaleString()} PT</small></span></button><div className="hub-wallet"><button className="hub-mail-button" aria-label="우편함" onClick={()=>setMailOpen(true)}><ControlIcon name="mail"/>{Boolean(p.community?.home?.mail?.length)&&<small className="hub-mail-badge">{p.community?.home?.mail?.length}</small>}</button> <div className="wallet-balances"><span aria-label={'보유 코인 '+p.profile.coins.toLocaleString()}><CurrencyIcon currency="coin"/><b>{p.profile.coins.toLocaleString()}</b></span>
   <span aria-label={`보유 다이아 ${save.diamonds.toLocaleString()}`}><CurrencyIcon currency="diamond"/><b>{save.diamonds.toLocaleString()}</b></span><span aria-label={`보유 별가루 ${save.dust.toLocaleString()}`}><CurrencyIcon currency="dust"/><b>{save.dust.toLocaleString()}</b></span></div>
   <button onClick={()=>p.onSettings()} aria-label="홈 설정 열기"><ControlIcon name="settings"/></button></div></header>
  <div className="hub-content" key={tab} data-direction={direction}>
   {locked&&<PlanCover open={openPlans} videos={tab==='study'?()=>setPublicVideos(true):undefined}/>}
   <div className="plan-body" inert={locked} aria-hidden={locked}>
   {(tab==='home'||tab==='ranking')&&<section className="hub-home" aria-label="홈">
    <div className="hub-hero">
     <div className="hub-home-top-actions">
      <OnlineFriends community={p.community} send={p.send} connected={p.connected}/>
      <button type="button" className="hub-ranking-trigger" aria-label="랭킹" aria-haspopup="dialog" onClick={()=>switchTab('ranking')}><ControlIcon name="ranking"/></button>
     </div>
     <HomeCharacter key={character.id+locale} character={character} speech={locale==="ko"?speech:{...speech,text:homeGreetings[locale][speech.serial%3]}} onInteract={speak}/>
     <div className="hub-play">
      <button type="button" className="current-plan" onClick={openPlans}>{subscribed?'프리미엄 플랜':'무료 플랜'} ›</button>
      <div className="session-quick">
       <button className="hub-quick" disabled={!p.connected} onClick={()=>enterBattle('sessionQuick')}>

        <span><small>{subscribed?'프리미엄 플랜 · 무제한':!gated?'무료 이용 중':`오늘 무료 ${remaining}/${DAILY_FREE_PLAYS}판`}</small>대전 시작<small>현재 {onlineCount.toLocaleString('ko-KR')}명 플레이 중</small></span>
       </button>
      </div>
      <div className="hub-play-side">
       <button disabled={!p.connected} onClick={()=>enterBattle('practiceBattle')}>AI 연습</button>
       <button aria-expanded={roomsOpen} onClick={()=>{p.send('roomList');setRoomsOpen(true)}}>방 목록</button>
      </div>
     </div>
    </div>
   </section>}
   {tab==='ranking'&&createPortal(<div className="hub-modal-backdrop overlaid-hub ranking-backdrop" onClick={event=>{if(event.target===event.currentTarget)switchTab('home')}}><section role="dialog" aria-modal="true" className="hub-page hub-ranking" aria-label="리그 랭킹"><div className="hub-page-heading"><div><h1>리그 랭킹</h1></div></div><div className="hub-ranking-list" role="list">{(ranking??[]).map((player,index)=><div role="listitem" key={player.id} className={player.id===p.communityId?'is-me':''}><span className="hub-rank-position">{player.id.startsWith('demo-')?'—':index+1}</span><Avatar kind={player.avatar} profileId={player.profileId} frameId={player.frameId}/><b>{player.name}{player.id===p.communityId?<small>나</small>:null}</b><strong>{player.points.toLocaleString('ko-KR')} PT</strong></div>)}</div></section></div>,document.body)}
   {tab==='study'&&<Learning community={p.community} connected={p.connected} send={p.send} freeOnly={gated&&publicVideos} exit={()=>setPublicVideos(false)}/>}
   {tab==='mini'&&<MiniGamePanel data={p.miniGame} flight={p.flight} connected={p.connected} myId={p.communityId} send={p.send}/>}
   {tab==='missions'&&<section className="hub-page mission-page"><h1>미션</h1><HomeActivities community={p.community} send={p.send} connected={p.connected}/></section>}
   {tab==='shop'&&<StorePanel initialTab={planStart||gated&&!p.community?.legacyPurchases?'plans':'boxes'} restricted={gated&&!p.community?.legacyPurchases} plans={<Plans onLogin={p.onLogin} community={p.community} account={p.account?p.communityId:''} socket={p.socket} connected={p.connected} send={p.send} subscribed={subscribed}/>} accountId={p.account?p.communityId:''} serverNow={p.community?.serverNow} superUser={p.community?.superUser} save={p.community?.store??null} result={p.storeResult} send={p.send} connected={p.connected}/>}
   {tab==='profile'&&<section className="hub-page hub-profile" aria-label="프로필"><div className="hub-page-heading"><div><h1>프로필</h1></div><button className="hub-pill" onClick={()=>setEditProfile(true)}>프로필 설정</button></div><div className="hub-profile-summary"><span className="hub-avatar-frame"><Avatar kind={p.profile.avatar} profileId={save.profile}/>{frame?.image.startsWith('/')&&<img className="equipped-frame" src={frame.image} alt={frame.name}/>}</span><div><h2>{p.name}</h2><span>{`${leaguePoints.toLocaleString('ko-KR')} PT`}</span><small>{p.account?'계정 연결됨':'게스트로 플레이 중'}</small></div><button className="hub-pill" aria-label="홈 캐릭터 선택" onClick={()=>setCharacterPicker(true)}>캐릭터</button><button className="hub-pill" onClick={()=>setTutorialStep(0)}>튜토리얼</button></div><div className="hub-stats"><div><small>오늘 무료 대전</small><b>{!gated?'무제한':`${remaining}/${DAILY_FREE_PLAYS}판`}</b></div><div><small>최고 점수</small><b>{Math.max(save.bestScore,Number(localStorage.getItem('logos-best-score')??0)||0)}점</b></div><div><small>리그 포인트</small><b>{leaguePoints.toLocaleString('ko-KR')} PT</b></div></div><ProfileActivity community={p.community} owned={save.owned.length}/><EmoteLoadout save={save} connected={p.connected} onSave={slots=>p.send('storeEmotes',{slots})}/><div className="hub-collection-title"><h2>내 치장 용품</h2><small>{COSMETICS.filter(c=>save.owned.includes(c.id)&&c.type===collectionFilter).length}개</small></div><div className="hub-collection-tabs" role="tablist" aria-label="치장 분류">{([['profile','프로필'],['character','캐릭터'],['background','홈 배경'],['board','보드판'],['frame','프레임']] as const).map(([id,label])=><button key={id} role="tab" aria-selected={collectionFilter===id} onClick={()=>setCollectionFilter(id)}>{label}</button>)}</div><div className="hub-collection">{COSMETICS.filter(c=>save.owned.includes(c.id)&&c.type===collectionFilter).map(item=><button key={item.id} className={[save.profile,save.character,save.background,save.board,save.frame].includes(item.id)?'equipped':''} onClick={()=>equip(item.id)}><ItemArt image={item.image} name={item.name}/>{item.type!=='frame'&&<b>{item.name}</b>}<small>{[save.profile,save.character,save.background,save.board,save.frame].includes(item.id)?'장착 중':item.type==='emote'?'보유 중':'장착하기'}</small></button>)}</div><div className="hub-account">{p.account?<button onClick={p.onLogout}>로그아웃</button>:<><button onClick={p.onSettings}>계정 연결</button><button onClick={p.onLogin}>계정 로그인 (심사·테스트용)</button></>}</div></section>}
  </div>
  </div>
  <HubTabs redDot={!gated&&canClaim?'missions':undefined} items={tabs} active={tab==='ranking'?'home':tab} onChange={next=>switchTab(next)}/>
  {mailOpen&&createPortal(<div className="hub-modal-backdrop overlaid-hub" onClick={event=>{if(event.target===event.currentTarget)setMailOpen(false)}}>
   <section className="home-activity-panel" role="dialog" aria-modal="true" aria-label="우편함">
    <h2>우편함</h2>
    {p.community?.home?.mail?.length?p.community.home.mail.map(mail=><article key={mail.day}>
     <h3>{mail.title}</h3><p>{(mail.silver*1000).toLocaleString()} 골드</p>
     <time dateTime={mail.day}>{mail.day}</time>
     <button disabled={!p.connected} onClick={()=>p.send('claimMail',{day:mail.day})}>
      보상 받기
     </button>
    </article>):<p>받은 우편이 없어요.</p>}
   </section>
  </div>,document.body)}
  {characterPicker&&<div className="hub-modal-backdrop" onClick={()=>setCharacterPicker(false)}><section className="hub-modal" role="dialog" aria-modal="true" aria-label="홈 캐릭터 선택" onClick={event=>event.stopPropagation()}><h2>캐릭터 선택</h2><div className="home-character-options">{COSMETICS.filter(c=>c.type==='character'&&save.owned.includes(c.id)).map(item=><button key={item.id} aria-pressed={save.character===item.id} onClick={()=>{equip(item.id);if(save.character===item.id)speak();setCharacterPicker(false)}}><img src={item.image} alt={item.name} draggable={false}/><b>{item.name}</b><small>{save.character===item.id?'장착 중':'장착하기'}</small></button>)}</div><button className="hub-pill" onClick={()=>{setCharacterPicker(false);switchTab('shop')}}>상점</button></section></div>}
  {roomsOpen&&tab==='home'&&<div className="hub-mobile-room-backdrop" onClick={()=>setRoomsOpen(false)}><div className="hub-mobile-room-window" role="dialog" aria-modal="true" aria-label="방 목록" onClick={event=>event.stopPropagation()}>{roomPanel}</div></div>}
  {tutorialStep!==null&&<div className="hub-modal-backdrop" onClick={()=>{if(!tutorialRequired)setTutorialStep(null)}}><section className="hub-modal" role="dialog" aria-modal="true" aria-label="튜토리얼" onClick={e=>e.stopPropagation()}><small>튜토리얼 {tutorialStep+1} / {tutorial.length}</small><h2>{tutorial[tutorialStep][0]}</h2><p>{tutorial[tutorialStep][1]}</p><div className="hub-modal-actions"><button disabled={tutorialStep===0} onClick={()=>setTutorialStep(tutorialStep-1)}>이전</button><button className="hub-pill" onClick={()=>tutorialStep===3?(tutorialRequired?p.send('tutorialComplete'):setTutorialStep(null)):setTutorialStep(tutorialStep+1)}>{tutorialStep===3?'시작할게요':'다음'}</button></div></section></div>}
  {dialog&&<div className="hub-modal-backdrop" onClick={()=>setDialog(null)}><section className="hub-modal" role="dialog" aria-modal="true" aria-label={dialog.title} onClick={e=>e.stopPropagation()}><h2>{dialog.title}</h2><p>{dialog.body}</p></section></div>}
  {editProfile&&<div className="hub-modal-backdrop" onClick={()=>setEditProfile(false)}><section className="hub-modal" role="dialog" aria-modal="true" aria-label="프로필 설정" onClick={e=>e.stopPropagation()}><h2>나의 프로필</h2>{p.community?.superUser&&<small>슈퍼계정</small>}<Avatar kind={p.profile.avatar} profileId={save.profile} frameId={save.frame}/><NicknameChange name={p.name} coins={p.profile.coins} revision={save.revision??0} free={p.community?.superUser===true} connected={p.connected} result={p.nicknameResult??null} send={p.send}/><div className="profile-picker" role="group" aria-label="보유 프로필">{COSMETICS.filter(c=>c.type==='profile'&&save.owned.includes(c.id)).map(c=><button key={c.id} aria-label={c.name+' 선택'} aria-pressed={save.profile===c.id} disabled={!p.connected} onClick={()=>equip(c.id)}><img src={c.image} alt={c.name}/></button>)}</div></section></div>}
 </main>;
}

const homeGreetings={
 en:["Ready to play?","Let's build a sentence!","Try a new card combination!"],
 ja:["準備はいい？","一緒に英文を作ろう！","新しいカードの組み合わせを試そう！"],
 'zh-TW':["準備好了嗎？","一起造英文句子吧！","試試新的卡牌組合！"]
};
