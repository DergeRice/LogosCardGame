import type {MatchTier} from './commerce.js';
import type {HomeProgress,SeasonReward} from './homeProgress.js';
import type {Kind} from './rules.js';
import type {HubSave,LootReward} from './store.js';
export type Peer={id:string;name:string;avatar:Kind;profileId?:string;characterId?:string;frameId?:string;online:boolean};
export type Invitation={id:string;from:Peer;code:string;roomName:string;expiresAt:number};
export type CommunityView={legacyPurchases?:boolean;planGate?:boolean;planStores?:string[];membershipSales?:boolean;home?:HomeProgress;seasonRewards?:SeasonReward[];leaguePlayers?:Record<MatchTier,number>;leaguePoints?:Partial<Record<MatchTier,number>>;serverNow?:number;adEnabled?:boolean;superUser?:boolean;rankGames?:number;gamesPlayed?:number;activeDays?:number;ratingHistory?:{season:string;rating:number;rank:number|null;games:number}[];miniGameHistory?:{season:string;best:number;rank:number|null;plays:number;correct:number;wrong:number}[];flightHistory?:{season:string;bestDistance:number;bestScore:number;rank:number|null;plays:number}[];friends:Peer[];incoming:Peer[];outgoing:string[];invites:Invitation[];store:HubSave};
export type StoreResult={source?:'box'|'redeem';box?:string;requestId:string;rewards:LootReward[]};

export type RankedPeer={id:string;name:string;avatar:Kind;profileId?:string;characterId?:string;frameId?:string;points:number};
