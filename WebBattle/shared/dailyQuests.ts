import type {Kind} from './rules.js';

type Reward={gold:number}|{ticket:'mini'|'silver'};
export type DailyQuest={id:string;label:string;reward:Reward;target:number;weight?:number;kind?:Kind};
const gold=(id:string,label:string,amount:number,target=1,weight=1):DailyQuest=>({id,label,reward:{gold:amount},target,weight});
const card=(kind:Kind,label:string,ticket:'mini'|'silver'):DailyQuest=>({id:'card-'+kind,label:label+'로 점수 내기',reward:{ticket},target:1,kind});
export const DAILY_QUESTS:DailyQuest[]=[
 gold('purchase','상점에서 구매하기',400),gold('match','카드 대전 참여하기',200),
 gold('miniComplete','미니게임 완료하기',100),gold('board','보드판 변경하기',100),
 gold('frame','프레임 변경하기',100),gold('character','캐릭터 변경하기',200),
 gold('storage','보관함에 카드 넣기',100),gold('win','승리하기',200),
 gold('win2','2GO로 승리하기',900),gold('win3','3GO로 승리하기',1900),
 gold('principle','프린서플 학습 카드 3개 완료',200,3),gold('room','게임방 만들기',100),
 gold('login','접속하기',50),gold('sentences','문장 3번 완성하기',200,3),
 gold('miniStart','미니게임 플레이하기',100),
 gold('study','단어 학습 하기',100,1,4),gold('perfect','단어 학습 100점 맞기',200,1,4),
 gold('studyDifferent','서로 다른 단어장 2개 학습하기',300,2,4),gold('studyThree','단어 학습 3번 하기',300,3,4),
 {id:'emote',label:'감정표현 3번 사용하기',reward:{ticket:'mini'},target:3},
 {id:'profile',label:'프로필 변경하기',reward:{ticket:'mini'},target:1},
 card('verb','일반동사','mini'),card('mass','셀 수 없는 명사','mini'),card('count','셀 수 있는 명사','mini'),
 card('be','Be동사','mini'),card('pronoun','대명사','mini'),
 {id:'patterns',label:'서로 다른 문장 구조로 점수 3번 내기',reward:{ticket:'mini'},target:3},
 card('preposition','전치사','silver'),card('indefinite','부정관사','silver'),card('article','정관사','silver'),
 card('frequency','빈도부사','silver'),card('do','Do','silver'),card('modal','조동사','silver'),
];
export const dailyQuest=(id:string)=>DAILY_QUESTS.find(q=>q.id===id);
export type DailyQuestState={day:string;ids:string[];progress:Record<string,number>;claimed:string[];patterns:number[];books:string[]};
