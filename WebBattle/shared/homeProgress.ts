import type {DailyQuestState} from './dailyQuests.js';
export type DailyProgress={day:string;login:number;sentences:number;matches:number;freePlaysUsed?:number;lessons?:string[];attempted?:string[];miniCoins?:number};
export type HomePlacement={id:string;itemId:string;x:number;y:number};
import type {Membership,Tickets} from "./commerce.js";
export type StudyRun={id:string;bookId:string;mode?:'learn'|'test';startedAt?:number;rows:{index:number;choices:string[];reverse?:boolean;answer?:number}[];expiresAt:number};
export type MembershipMail={day:string;title:string;silver:number};
export type HomeProgress={trialEndsAt?:number;completedLessons?:string[];subscription?:import('./plans.js').Subscription;membershipQueue?:{id:Membership['id'];days:number}[];mail?:MembershipMail[];usedCoupons?:string[];studyRun?:StudyRun;quests?:DailyQuestState;tickets?:Tickets;membership?:Membership;claimedQuests?:string[];tutorialCompletedAt?:number;daily?:DailyProgress;placements?:HomePlacement[];materials?:{wood:number;fabric:number}};
export type HomeVisit={ownerId:string;ownerName:string;background:string;placements:HomePlacement[]};
export type SeasonReward={season:string;rating:number;rank:number|null;status:'awaiting-design'};
export function koreanDay(now=Date.now()){return new Date(now+9*3600000).toISOString().slice(0,10);}
export function dailyProgress(home:HomeProgress,now=Date.now()):DailyProgress{
 const day=koreanDay(now);if(home.daily?.day!==day){home.daily={day,login:1,sentences:0,matches:0};home.claimedQuests=[];}
 return home.daily!;
}
