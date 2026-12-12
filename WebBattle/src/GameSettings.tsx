import {SettingsIcon} from './SettingsIcon.js';
import {AccountSupport} from './AccountSupport.js';
import {BUILD_VERSION} from './buildVersion.js';
import {AccountLoginButtons} from './GoogleLogin.js';
import {useState} from 'react';
import './game-settings.css';
export function GameSettings({uuid,account,nickname,provider,providers=[],volume,onVolume,showExamples,onShowExamples,onClose,onLogout,onSurrender,canSurrender=true,socket,canLink=false,inGame=false,onCoupon}:{uuid:string;account:string|null;nickname?:string;provider:string|null;providers?:string[];volume:number;onVolume:(value:number)=>void;showExamples:boolean;onShowExamples:(value:boolean)=>void;onClose:()=>void;onLogout?:()=>void;onSurrender?:()=>void;socket?:WebSocket|null;canLink?:boolean;canSurrender?:boolean;inGame?:boolean;onCoupon?:(code:string)=>boolean}){
 const [coupon,setCoupon]=useState('');
 const [support,setSupport]=useState<'delete'|'contact'|null>(()=>new URLSearchParams(location.search).get('account')==='delete'?'delete':null),[copied,setCopied]=useState(false),[confirmSurrender,setConfirmSurrender]=useState(false);
 return <><div className="settings-backdrop" onClick={confirmSurrender?()=>setConfirmSurrender(false):onClose}/><section className="game-settings clean-settings" role="dialog" aria-modal="true" aria-label="게임 설정"><div className="settings-heading"><b>{confirmSurrender?'항복하기':'설정'}</b></div>
 {confirmSurrender&&onSurrender?<div className="settings-surrender"><p>항복하고 결과를 볼까요?<br/>현재 경기는 패배로 처리됩니다.</p><div><button onClick={()=>setConfirmSurrender(false)}>계속 플레이</button><button disabled={!canSurrender} onClick={onSurrender}>항복하고 결과 보기</button></div></div>:!inGame&&support?<AccountSupport key={support} mode={support} name={nickname??account??''} uuid={uuid} account={account} socket={socket} canDelete={canLink} onBack={()=>setSupport(null)}/>:<>
 {!inGame&&<><div className="settings-uuid"><small>UUID</small><div><code>{uuid||'서버에 연결 중'}</code><button disabled={!uuid} aria-label="UUID 복사" onClick={()=>{void navigator.clipboard?.writeText(uuid).then(()=>setCopied(true)).catch(()=>{})}}><SettingsIcon name="copy"/>{copied?'복사됨':'복사'}</button></div></div><section className="settings-account"><h2>계정 연동</h2>{account&&<p>연동됨</p>}<AccountLoginButtons socket={socket} available={canLink} linked={[...new Set([...providers,...(provider?[provider]:[])])]} onSuccess={onClose}/>{account&&onLogout&&<button type="button" className="settings-logout" disabled={!canLink} onClick={onLogout}>로그아웃</button>}</section></>}
 {!inGame&&<form className="settings-coupon" onSubmit={event=>{event.preventDefault();if(onCoupon?.(coupon.trim()))setCoupon('')}}>
  <label htmlFor="coupon-code">쿠폰 코드</label>
  <div><input id="coupon-code" value={coupon} maxLength={40} autoComplete="off" onChange={event=>setCoupon(event.target.value)}/>
  <button disabled={!account||!canLink||!coupon.trim()}>등록</button></div>
 </form>}
 <section className="settings-volume"><div><label htmlFor="sfx-level">효과음</label><output htmlFor="sfx-level" data-testid="sfx-level">{volume} / 10</output></div><input id="sfx-level" aria-label="효과음 단계" type="range" min="1" max="10" step="1" value={volume} onChange={event=>onVolume(Number(event.target.value))}/><div className="settings-range-labels"><small>작게</small><small>크게</small></div></section><label className="settings-example"><span>예문 보이기</span><button role="switch" aria-label="예문 보이기" aria-checked={showExamples} onClick={()=>onShowExamples(!showExamples)}><span>{showExamples?'ON':'OFF'}</span><i/></button></label>{onSurrender&&<div className="settings-surrender"><button disabled={!canSurrender} onClick={()=>setConfirmSurrender(true)}>항복하기</button></div>}
 {!inGame&&<nav className="settings-support-links" aria-label="개인정보 및 계정"><a href="/privacy.html" target="_blank" rel="noopener">개인정보</a><button onClick={()=>setSupport('delete')}>회원 탈퇴</button><button onClick={()=>setSupport('contact')}>문의</button></nav>}</>}
 <small className="settings-version" aria-label="게임 버전">버전 <code>{BUILD_VERSION}</code></small></section></>;
}
