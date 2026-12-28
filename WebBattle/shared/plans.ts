import type { HomeProgress } from './homeProgress.js';
export const PLANS = {
 grammar_monthly:{duration:'1개월',won:5900},
 grammar_yearly:{duration:'1년',won:59000}
} as const;
export type PlanId=keyof typeof PLANS;
export type Subscription={product:PlanId;platform:'ios'|'android';expiresAt:number;renews:boolean;storeTrial?:boolean;consentDueAt?:number};
export const isPlan=(v:unknown):v is PlanId=>typeof v==='string'&&Object.hasOwn(PLANS,v);
export const hasPlan=(home?:HomeProgress,now=Date.now())=>
 (home?.trialEndsAt??0)>now||(home?.subscription?.expiresAt??0)>now||(home?.membership?.endAt??0)>now;
