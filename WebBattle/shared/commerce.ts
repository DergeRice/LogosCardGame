export const MATCH_TIERS = {
 silver: { label: '실버', league: '루키', price: 1000 },
 gold: { label: '골드', league: '프로', price: 5000 },
 platinum: { label: '플래티넘', league: '챔피언', price: 20000 },
 diamond: { label: '다이아', league: '챌린저', price: 100000 },
} as const;
export type MatchTier = keyof typeof MATCH_TIERS;
export const LEAGUE_LOSS_POINTS=25;
export const DAILY_FREE_PLAYS=10;
export const unifiedPoints=(points?:Partial<Record<MatchTier,number>>,legacy=0)=>Math.max(0,legacy+Object.values(points??{}).reduce((sum,value)=>sum+value,0));
export const MATCH_TIER_IDS=Object.keys(MATCH_TIERS) as MatchTier[];
export const MINI_TICKET_PRICE = 100;
export type Ticket = MatchTier | 'mini';
export type Tickets = Record<Ticket, number>;
export const emptyTickets = ():Tickets => ({silver:0,gold:0,platinum:0,diamond:0,mini:0});
export const isMatchTier = (value:unknown):value is MatchTier =>
 typeof value === 'string' && Object.hasOwn(MATCH_TIERS,value);
export const MEMBERSHIPS = {
 membership_naro: {label:'나로 멤버십',won:5900,silver:1},
 membership_dudu: {label:'두두 멤버십',won:12900,silver:5},
 membership_corish: {label:'코리쉬 멤버십',won:23900,silver:20},
} as const;
export type MembershipId = keyof typeof MEMBERSHIPS;
export type Membership = {id:MembershipId;endAt:number;startAt?:number;lastGiftDay?:string};
export const isMembership = (id:string):id is MembershipId => Object.hasOwn(MEMBERSHIPS,id);
export const sessionPrize = (tier:MatchTier,people:number,go:number) =>
 MATCH_TIERS[tier].price * Math.max(0,people-1) * (go>=3?7:go===2?3:1);
