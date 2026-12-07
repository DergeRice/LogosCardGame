import {AccountLoginButtons} from './GoogleLogin.js';
import {useCallback,useState} from 'react';
import {PixiLanding} from './PixiLanding.js';

export function LoginLanding({onGuest,departing=false,loading,restoring=false}:{onGuest:()=>void;departing?:boolean;loading?:{ready:boolean;percent:number;failed:number};restoring?:boolean}){
 const [ready,setReady]=useState(false),show=useCallback(()=>setReady(true),[]);
 return <><main className={`login-landing ${ready?'landing-ready':''} ${departing?'landing-departing':''}`} aria-label="로고스 카드게임 로그인">
  <div className="landing-background" aria-hidden="true"/>
  <div className="landing-content">
   <PixiLanding onReady={show}/>
   <h1 className="landing-visually-hidden">로고스 카드게임</h1>
   <div className={loading&&!loading.ready?"landing-cta landing-cta-preloading":"landing-cta"}>
    {loading&&!loading.ready?<div className="entry-preload" role="status">
     <label htmlFor="entry-progress">{loading.failed?'리소스를 불러오지 못했어요.':'게임 리소스를 불러오는 중'} · {loading.percent}%</label>
     <progress id="entry-progress" max={100} value={loading.percent}/>
     {!!loading.failed&&<button onClick={()=>location.reload()}>다시 불러오기</button>}
    </div>:!restoring&&<><p>어떤 방식으로 로그인할까요?</p><div className="entry-login-options" aria-label="로그인 방식">
     <AccountLoginButtons onSuccess={()=>{const url=new URL(location.href);url.searchParams.delete('intro');location.replace(url);}}/>
     <button className="guest-login" onClick={onGuest}>게스트로 로그인 <span aria-hidden="true">→</span></button>
    </div></>}
   </div>
  </div>
  <div className="landing-footer"><nav className="landing-policy-links" aria-label="서비스 안내"><a href="/about.html" target="_blank" rel="noopener">서비스 소개</a><a href="/privacy.html" target="_blank" rel="noopener">개인정보처리방침</a></nav><small className="landing-copyright">@copyright all reserves in BaraGames 2026</small></div>
 </main></>;
}
