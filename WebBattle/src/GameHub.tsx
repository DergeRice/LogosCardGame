import {StudyPanel} from './StudyPanel.js';
import {createPortal} from 'react-dom';
import {MATCH_TIERS,isMatchTier,sessionPrize,type MatchTier,type Ticket} from '../shared/commerce.js';
import {HomeActivities} from './HomeActivities.js';
import {SettingsIcon} from './SettingsIcon.js';
import {CurrencyIcon} from './CurrencyIcon.js';
import {HubTabs} from './HubTabs.js';
import {NicknameChange} from './NicknameChange.js';
import type {NicknameResult} from '../shared/nickname.js';
import {pickHomeDialogue} from './homeDialogue.js';
import {HomeCharacter} from './HomeCharacter.js';
import {CosmeticArt} from './CosmeticArt.js';
import {TierBadge} from './TierBadge.js';
import {ControlIcon} from './ControlIcon.js';
import './hub-motion.css';
import {EmoteLoadout} from './EmoteLoadout.js';
import type {CommunityView,StoreResult,RankedPeer} from '../shared/community.js';
import {StorePanel} from './StorePanel.js';
import {FriendsPanel} from './CommunityPanels.js';
import {MiniGamePanel} from './MiniGamePanel.js';
import {ProfileActivity} from './ProfileActivity.js';
import type {MiniGameView} from '../shared/miniGame.js';
import type {FlightView} from '../shared/flightGame.js';
import {seasonAt} from '../shared/season.js';
import {useEffect,useState,type CSSProperties} from 'react';
import type {Kind,RoomListing} from '../shared/rules.js';
import {Avatar} from './MatchPresentation.js';
import {COSMETICS,LEAGUES,leagueFor,leagueTierRangeLabel,dummyRanking,readHubSave,type HubSave} from './hubModel.js';
import type {AdTicketResponse} from '../shared/adRewards.js';
import './game-hub.css';
type Props={adTicket?:AdTicketResponse|null;nicknameResult?:NicknameResult|null;rankings:Record<number,RankedPeer[]>;communityId:string;community:CommunityView|null;miniGame:MiniGameView|null;flight:FlightView|null;storeResult:StoreResult|null;name:string;account:string|null;profile:{avatar:Kind;rating:number;coins:number;points:number};rooms:RoomListing[];connected:boolean;send:(type:string,extra?:Record<string,unknown>)=>boolean;onSettings:()=>void;onLogin:()=>void;onRegister:()=>void;onLogout:()=>void};
const tabs=[['home','home','홈'],['mini','count','미니게임'],['study','count','학습'],['friends','friends','친구'],['shop','shop','상점'],['profile','profile','프로필']] as const;
const tutorial=[['함께 시작해요','대전 시작으로 상대를 찾거나 방 목록에서 친구의 방에 입장하세요. 대전 시작 시 공용 덱에서 카드를 받습니다.'],['문장을 만들어요','손패를 누르거나 드래그해 필드에 올리세요. 필드 카드를 다시 누르면 손으로 돌아옵니다. 품사 순서로 문법을 판정하며 의미 전체를 검사하는 기능은 아닙니다.'],['작은 점수도 쌓아요','인정된 연속 구간의 카드당 1점에 카드의 곱셈·나눗셈을 먼저, 덧셈을 나중에 적용해요. 20점 이하도 득점하며, 누적 20점부터 최고점 갱신 시 고/스톱을 선택합니다.'],['고, 스톱!','최고점을 먼저 갱신하면 계속할지 결정해요. 카드는 자동으로 배분되며 모두 동의하면 먼저 받을 수 있어요. GET·ROB·EXCHANGE·PROTECT로 흐름을 바꿔 보세요.']];
function ItemArt({image,name}:{image?:string;name:string}){return <CosmeticArt image={image} name={name}/>;}
export function GameHub(p:Props){
 const tutorialRequired=Boolean(p.account&&p.community?.home&&!p.community.home.tutorialCompletedAt);
 const [tab,setTab]=useState<typeof tabs[number][0]|'ranking'>('home'),[tier,setTier]=useState(()=>leagueFor(p.profile.rating).tier),[page,setPage]=useState(0),[tutorialStep,setTutorialStep]=useState<number|null>(null),[dialog,setDialog]=useState<{title:string;body:string}|null>(null),[editProfile,setEditProfile]=useState(false);
 useEffect(()=>{if(tutorialRequired)setTutorialStep(0);else if(p.account&&p.community?.home?.tutorialCompletedAt)setTutorialStep(null)},[tutorialRequired,p.account]);
 const [ticketPrompt,setTicketPrompt]=useState(false);
 const [shopInitialTab,setShopInitialTab]=useState<'tickets'|undefined>();
 useEffect(()=>{
  if(tab!=='mini')return;
  const showPrompt=()=>setTicketPrompt(true);
  window.addEventListener('logos-mini-ticket-required',showPrompt);
  return ()=>window.removeEventListener('logos-mini-ticket-required',showPrompt);
 },[tab]);
 const [mailOpen,setMailOpen]=useState(false);
 const [tierPicker,setTierPicker]=useState(false);
 const [matchTier,setMatchTier]=useState<MatchTier>(()=>{const value=localStorage.getItem('logos-match-tier');return isMatchTier(value)?value:'silver';});
 const [seasonClock,setSeasonClock]=useState(Date.now());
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
 useEffect(()=>{setTier(leagueFor(p.profile.rating).tier);},[p.profile.rating]);
 useEffect(()=>{setPage(old=>Math.min(old,Math.max(0,Math.ceil(p.rooms.length/3)-1)));},[p.rooms.length]);
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMailOpen(false);setTicketPrompt(false);setTierPicker(false);setTab(current=>current==='ranking'?'home':current);if(!tutorialRequired)setTutorialStep(null);setDialog(null);setEditProfile(false);setRoomsOpen(false);setCharacterPicker(false);}};addEventListener('keydown',close);return()=>removeEventListener('keydown',close)},[tutorialRequired]);
 const update=(next:HubSave)=>{setSave(next);try{localStorage.setItem(key,JSON.stringify(next));}catch{setDialog({title:'저장 공간 확인',body:'기기 저장 공간이 부족해 설정을 저장하지 못했어요.'});}};
 const league=leagueFor(p.profile.rating),character=COSMETICS.find(c=>c.id===save.character)!,background=COSMETICS.find(c=>c.id===save.background)!,frame=COSMETICS.find(c=>c.id===save.frame);
 const [speech,setSpeech]=useState(()=>({text:pickHomeDialogue(character.id),serial:0,characterId:character.id}));
 const speak=()=>setSpeech(old=>({text:pickHomeDialogue(character.id,old.text),serial:old.serial+1,characterId:character.id}));
 useEffect(()=>{setSpeech(old=>old.characterId===character.id?old:{text:pickHomeDialogue(character.id,old.text),serial:old.serial+1,characterId:character.id});},[character.id]);
 const switchTab=(next:typeof tab,shopTab?:'tickets')=>{setShopInitialTab(shopTab);setRoomsOpen(false);setTab(next);if(next==='home')speak();if(next==='ranking')setTier(league.tier);};
 const equip=(id:string)=>{const item=COSMETICS.find(c=>c.id===id);if(!item||!save.owned.includes(id))return;if(item.type==='profile'||item.type==='character'||item.type==='background'||item.type==='board'||item.type==='frame'){if(p.community)p.send('storeEquip',{id});else update({...save,[item.type]:id});}else setDialog({title:item.name,body:'이 감정표현을 보유하고 있어요. 대전 감정표현 장착은 다음 단계에서 연결합니다.'});};
 const rankGames=p.community?.rankGames??0;
 const realRanking=p.rankings[tier]??[];
 const rows=realRanking.filter(x=>x.id!==p.communityId);
 if(tier===league.tier)rows.push({id:p.communityId,name:p.name,avatar:p.profile.avatar,profileId:save.profile,characterId:save.character,frameId:save.frame,rating:p.profile.rating});
 const ranking:RankedPeer[]=[...rows.sort((a,b)=>b.rating-a.rating||a.id.localeCompare(b.id)),...dummyRanking(tier)];
 useEffect(()=>{
  if(tab!=='ranking')return;
  const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setTab('home');};
  window.addEventListener('keydown',close);
  return ()=>window.removeEventListener('keydown',close);
 },[tab]);
 useEffect(()=>{if(tab==='ranking'&&p.connected)p.send('ranking',{tier})},[tab,tier,p.connected,rankGames]);
 useEffect(()=>{if(tab==='mini'&&p.connected)p.send('miniGameStatus');},[tab,p.connected]);
 useEffect(()=>{if(tab!=='ranking')return;setSeasonClock(Date.now());const timer=setInterval(()=>setSeasonClock(Date.now()),1000);return()=>clearInterval(timer);},[tab]);
 const season=seasonAt(seasonClock),seasonLeft=Math.max(0,Math.ceil((season.endAt-seasonClock)/60000));
 const seasonDays=Math.floor(seasonLeft/1440),seasonHours=Math.floor(seasonLeft%1440/60),seasonMinutes=seasonLeft%60;
 const seasonRemaining=`${String(seasonDays).padStart(2,'0')}:${String(seasonHours).padStart(2,'0')}:${String(seasonMinutes).padStart(2,'0')} 후 시즌 종료`;
 const roomPanel=<section className="hub-room-list" aria-label="방 목록"><div className="hub-section-title"><h2>방 목록</h2><button disabled={!p.connected} onClick={()=>p.send('roomList')} aria-label="방 목록 새로고침">↻</button><button className="hub-pill" disabled={!p.connected} onClick={()=>p.send('createRoom',{tier:matchTier})}>＋ 방 만들기</button></div><div className="hub-rooms">{p.rooms.slice(page*3,page*3+3).map(room=><article key={room.code}><span><b>{room.name}</b><small>{room.hostName} · {MATCH_TIERS[room.tier??"silver"].league+" 리그"}{room.boost?" · 부스팅":""} · {room.humans+room.aiCount}/{room.maxPlayers}명</small></span><button disabled={!p.connected||room.humans+room.aiCount>=room.maxPlayers} onClick={()=>p.send('joinRoom',{code:room.code})}>입장</button></article>)}{!p.rooms.length&&<div className="hub-empty"><ControlIcon name="count"/><b>방이 없습니다.</b></div>}</div><div className="hub-pagination"><button aria-label="이전 방 목록" disabled={page===0} onClick={()=>setPage(page-1)}>‹</button><span>{page+1} / {Math.max(1,Math.ceil(p.rooms.length/3))}</span><button aria-label="다음 방 목록" disabled={(page+1)*3>=p.rooms.length} onClick={()=>setPage(page+1)}>›</button></div></section>;
 return <main className="game-hub" data-hub-tab={tab==='ranking'?'home':tab} data-compact={compact} style={{'--hub-frame':'transparent','--hub-background':`url(${JSON.stringify(background.image)})`} as CSSProperties}>
  <header className="hub-top"><button className="hub-identity" onClick={()=>switchTab('profile')}><span className="hub-avatar-frame"><Avatar kind={p.profile.avatar} profileId={save.profile}/>{frame?.image.startsWith('/')&&<img className="equipped-frame" src={frame.image} alt={frame.name}/>}</span><span><b data-testid="guest-name">{p.name}</b><small><TierBadge tier={league.tier}/>{league.label}</small></span></button><div className="hub-wallet"><button className="hub-mail-button" aria-label="우편함" onClick={()=>setMailOpen(true)}>✉{Boolean(p.community?.home?.mail?.length)&&<small className="hub-mail-badge">{p.community?.home?.mail?.length}</small>}</button> {tab!=='home'&&tab!=='ranking'&&<span aria-label={'보유 코인 '+p.profile.coins.toLocaleString()}><CurrencyIcon currency="coin"/><b>{p.profile.coins.toLocaleString()}</b></span>}
   {tab==='shop'&&<><span aria-label={`보유 다이아 ${save.diamonds.toLocaleString()}`}><CurrencyIcon currency="diamond"/><b>{save.diamonds.toLocaleString()}</b></span><span aria-label={`보유 별가루 ${save.dust.toLocaleString()}`}><CurrencyIcon currency="dust"/><b>{save.dust.toLocaleString()}</b></span></>}
   {(tab==='home'||tab==='ranking'||tab==='shop')&&<div className="hub-ticket-wallet" role="group" aria-label="보유 티켓">
    {(['mini','silver','gold','platinum','diamond'] as Ticket[]).map(id=>{
     const label=id==='mini'?'미니게임':MATCH_TIERS[id].label,count=p.community?.home?.tickets?.[id]??0;
     return <span key={id} aria-label={label+' 티켓 '+count.toLocaleString('ko-KR')+'장'} title={label+' 티켓'}><img src={'/shop/tickets/'+id+'.webp'} alt=""/><b>{count.toLocaleString('ko-KR')}</b></span>;
    })}
   </div>}<button onClick={()=>p.onSettings()} aria-label="홈 설정 열기"><SettingsIcon/></button></div></header>
  <div className="hub-content" key={tab}>
   {(tab==='home'||tab==='ranking')&&<section className="hub-home" aria-label="홈">
    <div className="hub-hero">
     <div className="hub-home-top-actions">
      <HomeActivities community={p.community} send={p.send} connected={p.connected}/>
      <button type="button" className="hub-ranking-trigger" aria-label="랭킹" aria-haspopup="dialog" onClick={()=>switchTab('ranking')}><ControlIcon name="ranking"/></button>
     </div>
     <HomeCharacter key={character.id} character={character} speech={speech} onInteract={speak}/>
     <div className="hub-play">
      <div className="session-quick">
       <button className="hub-quick" disabled={!p.connected} onClick={()=>p.send('sessionQuick',{tier:matchTier})}>
        <img className="quick-league-icon" src={'/shop/league-icons/'+matchTier+'.webp'} alt="" draggable={false}/>
        <span><small>{MATCH_TIERS[matchTier].league} 리그</small>대전 시작</span>
       </button>
       <button aria-label="대전 등급 설정" onClick={()=>setTierPicker(true)}><SettingsIcon/></button>
      </div>
      <div className="hub-play-side">
       <span className="hub-live-users" role="status" aria-label={`현재 접속 ${p.community?.onlinePlayers??0}명`}>
        <ControlIcon name="friends"/>{p.community?.onlinePlayers??0}
       </span>
       <button disabled={!p.connected} onClick={()=>p.send('practiceBattle')}>AI 연습</button>
       <button aria-expanded={roomsOpen} onClick={()=>{p.send('roomList');setRoomsOpen(true)}}>방 목록</button>
      </div>
     </div>
    </div>
   </section>}
   {tab==='ranking'&&createPortal(<div className="hub-modal-backdrop overlaid-hub ranking-backdrop" onClick={event=>{if(event.target===event.currentTarget)switchTab('home')}}><section role="dialog" aria-modal="true" className="hub-page hub-ranking" aria-label="리그 랭킹"><div className="hub-page-heading"><div><h1>{`${season.id.slice(0,4)}년 ${Number(season.id.slice(5,7))}월 시즌`}</h1></div><small className="hub-season-countdown" title="일:시간:분" aria-label={`${seasonDays}일 ${seasonHours}시간 ${seasonMinutes}분 후 시즌 종료`}>{seasonRemaining}</small></div><div className="hub-league-switch"><button aria-label="이전 리그" disabled={tier===0} onClick={()=>setTier(tier-1)}>‹</button><div><TierBadge tier={tier}/><div><h2>{LEAGUES[tier]} 리그</h2><small>{leagueTierRangeLabel(tier)}</small></div></div><button aria-label="다음 리그" disabled={tier===7} onClick={()=>setTier(tier+1)}>›</button></div><div className="hub-ranking-list" role="list">{ranking.map((player,index)=><div role="listitem" key={player.id} className={player.id===p.communityId?'is-me':''}><span className="hub-rank-position">{player.id.startsWith('demo-')?'—':index+1}</span><Avatar kind={player.avatar} profileId={player.profileId} frameId={player.frameId}/><b>{player.name}{player.id===p.communityId?<small>나</small>:player.id.startsWith('demo-')?<small>예시</small>:null}</b><span><TierBadge tier={leagueFor(player.rating).tier}/>{leagueFor(player.rating).label}</span><strong>{player.rating.toLocaleString()}</strong></div>)}</div></section></div>,document.body)}
   {tab==='study'&&<StudyPanel connected={p.connected} send={p.send}/>}
   {tab==='mini'&&<MiniGamePanel data={p.miniGame} flight={p.flight} connected={p.connected} myId={p.communityId} send={p.send}/>}
   {tab==='friends'&&<FriendsPanel data={p.community} send={p.send} connected={p.connected}/>}
   {tab==='shop'&&<StorePanel initialTab={shopInitialTab} home={p.community?.home} membershipSales={p.community?.membershipSales} accountId={p.account?p.communityId:''} adTicket={p.adTicket} adEnabled={p.community?.adEnabled===true} serverNow={p.community?.serverNow} superUser={p.community?.superUser} save={p.community?.store??null} result={p.storeResult} send={p.send} connected={p.connected}/>}
   {tab==='profile'&&<section className="hub-page hub-profile" aria-label="프로필"><div className="hub-page-heading"><div><h1>프로필</h1></div><button className="hub-pill" onClick={()=>setEditProfile(true)}>프로필 설정</button></div><div className="hub-profile-summary"><span className="hub-avatar-frame"><Avatar kind={p.profile.avatar} profileId={save.profile}/>{frame?.image.startsWith('/')&&<img className="equipped-frame" src={frame.image} alt={frame.name}/>}</span><div><h2>{p.name}</h2><span><TierBadge tier={league.tier}/>{`${league.label} · ${p.profile.rating.toLocaleString()}점`}</span><small>{p.account?'계정 연결됨':'게스트로 플레이 중'}</small></div><button className="hub-pill" aria-label="홈 캐릭터 선택" onClick={()=>setCharacterPicker(true)}>캐릭터</button><button className="hub-pill" onClick={()=>setTutorialStep(0)}>튜토리얼</button></div><div className="hub-stats"><div><small>현재 리그</small><b>{league.label}</b></div><div><small>최고 점수</small><b>{Math.max(save.bestScore,Number(localStorage.getItem('logos-best-score')??0)||0)}점</b></div><div><small>최고 리그</small><b>{leagueFor(Math.max(save.bestRating,p.profile.rating,Number(localStorage.getItem('logos-best-rating')??0)||0)).label}</b></div></div><ProfileActivity community={p.community} owned={save.owned.length}/><EmoteLoadout save={save} connected={p.connected} onSave={slots=>p.send('storeEmotes',{slots})}/><div className="hub-collection-title"><h2>내 치장 용품</h2><small>{COSMETICS.filter(c=>save.owned.includes(c.id)&&c.type===collectionFilter).length}개</small></div><div className="hub-collection-tabs" role="tablist" aria-label="치장 분류">{([['profile','프로필'],['character','캐릭터'],['background','홈 배경'],['board','보드판'],['frame','프레임']] as const).map(([id,label])=><button key={id} role="tab" aria-selected={collectionFilter===id} onClick={()=>setCollectionFilter(id)}>{label}</button>)}</div><div className="hub-collection">{COSMETICS.filter(c=>save.owned.includes(c.id)&&c.type===collectionFilter).map(item=><button key={item.id} className={[save.profile,save.character,save.background,save.board,save.frame].includes(item.id)?'equipped':''} onClick={()=>equip(item.id)}><ItemArt image={item.image} name={item.name}/>{item.type!=='frame'&&<b>{item.name}</b>}<small>{[save.profile,save.character,save.background,save.board,save.frame].includes(item.id)?'장착 중':item.type==='emote'?'보유 중':'장착하기'}</small></button>)}</div><div className="hub-account">{p.account?<button onClick={p.onLogout}>로그아웃</button>:<><button onClick={p.onLogin}>계정 로그인</button><button onClick={p.onRegister}>계정 만들기</button></>}</div></section>}
  </div>
  <HubTabs items={tabs} active={tab==='ranking'?'home':tab} onChange={next=>switchTab(next)}/>
  {mailOpen&&createPortal(<div className="hub-modal-backdrop overlaid-hub" onClick={event=>{if(event.target===event.currentTarget)setMailOpen(false)}}>
   <section className="home-activity-panel" role="dialog" aria-modal="true" aria-label="우편함">
    <h2>우편함</h2>
    {p.community?.home?.mail?.length?p.community.home.mail.map(mail=><article key={mail.day}>
     <h3>{mail.title}</h3><p>실버 티켓 {mail.silver}장</p>
     <time dateTime={mail.day}>{mail.day}</time>
     <button disabled={!p.connected} onClick={()=>p.send('claimMail',{day:mail.day})}>
      보상 받기
     </button>
    </article>):<p>받은 우편이 없어요.</p>}
   </section>
  </div>,document.body)}
  {tierPicker&&createPortal(<div className="hub-modal-backdrop overlaid-hub" onClick={event=>{if(event.target===event.currentTarget)setTierPicker(false)}}><section className="hub-modal match-tier-dialog" role="dialog" aria-modal="true" aria-label="대전 등급 설정">
   <h2>대전 등급</h2><p className="match-tier-note">2인 대전 기준 · 참가 인원에 따라 보상이 올라가요.</p>
   <div className="match-tier-grid">{(Object.keys(MATCH_TIERS) as MatchTier[]).map(id=><button key={id} aria-pressed={id===matchTier} onClick={()=>{setMatchTier(id);localStorage.setItem('logos-match-tier',id);setTierPicker(false)}}>
    <img className="match-tier-banner" src={'/shop/leagues/'+id+'.webp'} alt="" draggable={false}/>
    <span className="match-tier-reward"><strong>{MATCH_TIERS[id].league} 리그</strong><CurrencyIcon currency="coin"/><b>{sessionPrize(id,2,0).toLocaleString('ko-KR')}~{sessionPrize(id,2,3).toLocaleString('ko-KR')}</b><span className="match-tier-currency">골드</span></span>
   </button>)}</div>
  </section></div>,document.body)}
  {characterPicker&&<div className="hub-modal-backdrop" onClick={()=>setCharacterPicker(false)}><section className="hub-modal" role="dialog" aria-modal="true" aria-label="홈 캐릭터 선택" onClick={event=>event.stopPropagation()}><h2>캐릭터 선택</h2><div className="home-character-options">{COSMETICS.filter(c=>c.type==='character'&&save.owned.includes(c.id)).map(item=><button key={item.id} aria-pressed={save.character===item.id} onClick={()=>{equip(item.id);if(save.character===item.id)speak();setCharacterPicker(false)}}><img src={item.image} alt={item.name} draggable={false}/><b>{item.name}</b><small>{save.character===item.id?'장착 중':'장착하기'}</small></button>)}</div><button className="hub-pill" onClick={()=>{setCharacterPicker(false);switchTab('shop')}}>상점</button></section></div>}
  {roomsOpen&&tab==='home'&&<div className="hub-mobile-room-backdrop" onClick={()=>setRoomsOpen(false)}><div className="hub-mobile-room-window" role="dialog" aria-modal="true" aria-label="방 목록" onClick={event=>event.stopPropagation()}>{roomPanel}</div></div>}
  {tutorialStep!==null&&<div className="hub-modal-backdrop" onClick={()=>{if(!tutorialRequired)setTutorialStep(null)}}><section className="hub-modal" role="dialog" aria-modal="true" aria-label="튜토리얼" onClick={e=>e.stopPropagation()}><small>튜토리얼 {tutorialStep+1} / {tutorial.length}</small><h2>{tutorial[tutorialStep][0]}</h2><p>{tutorial[tutorialStep][1]}</p><div className="hub-modal-actions"><button disabled={tutorialStep===0} onClick={()=>setTutorialStep(tutorialStep-1)}>이전</button><button className="hub-pill" onClick={()=>tutorialStep===3?(tutorialRequired?p.send('tutorialComplete'):setTutorialStep(null)):setTutorialStep(tutorialStep+1)}>{tutorialStep===3?'시작할게요':'다음'}</button></div></section></div>}
  {ticketPrompt&&createPortal(<div className="hub-modal-backdrop overlaid-hub" onClick={event=>{if(event.target===event.currentTarget)setTicketPrompt(false);}}>
   <section className="hub-modal" role="dialog" aria-modal="true" aria-label="미니게임 티켓 부족">
    <h2>미니게임 티켓이 없어요</h2><p>상점 티켓 탭으로 이동하시겠어요?</p>
    <div className="hub-modal-actions"><button autoFocus onClick={()=>setTicketPrompt(false)}>취소</button><button onClick={()=>{setTicketPrompt(false);switchTab('shop','tickets');}}>상점으로 이동</button></div>
   </section></div>,document.body)}
  {dialog&&<div className="hub-modal-backdrop" onClick={()=>setDialog(null)}><section className="hub-modal" role="dialog" aria-modal="true" aria-label={dialog.title} onClick={e=>e.stopPropagation()}><h2>{dialog.title}</h2><p>{dialog.body}</p></section></div>}
  {editProfile&&<div className="hub-modal-backdrop" onClick={()=>setEditProfile(false)}><section className="hub-modal" role="dialog" aria-modal="true" aria-label="프로필 설정" onClick={e=>e.stopPropagation()}><h2>나의 프로필</h2>{p.community?.superUser&&<small>슈퍼계정</small>}<Avatar kind={p.profile.avatar} profileId={save.profile} frameId={save.frame}/><NicknameChange name={p.name} coins={p.profile.coins} revision={save.revision??0} free={p.community?.superUser===true} connected={p.connected} result={p.nicknameResult??null} send={p.send}/><div className="profile-picker" role="group" aria-label="보유 프로필">{COSMETICS.filter(c=>c.type==='profile'&&save.owned.includes(c.id)).map(c=><button key={c.id} aria-label={c.name+' 선택'} aria-pressed={save.profile===c.id} disabled={!p.connected} onClick={()=>equip(c.id)}><img src={c.image} alt={c.name}/></button>)}</div></section></div>}
 </main>;
}
