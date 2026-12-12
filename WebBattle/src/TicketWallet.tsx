import {MATCH_TIERS,MATCH_TIER_IDS,type Ticket,type Tickets} from '../shared/commerce.js';

export function TicketAmount({ticket,count}:{ticket:Ticket;count:number}){
 const label=ticket==='mini'?'미니게임':MATCH_TIERS[ticket].label;
 const value=count.toLocaleString('ko-KR');
 return <span className="ticket-amount" aria-label={label+' 티켓 '+value+'장'} title={label+' 티켓'}>
  <img src={'/shop/tickets/'+ticket+'.webp'} alt="" draggable={false}/><b>{value}</b>
 </span>;
}

export function TicketWallet({tickets}:{tickets?:Tickets}){
 return <div className="hub-ticket-wallet" role="group" aria-label="보유 티켓">
  {(['mini',...MATCH_TIER_IDS] as const).map(ticket=><TicketAmount key={ticket} ticket={ticket} count={tickets?.[ticket]??0}/>)}
 </div>;
}
