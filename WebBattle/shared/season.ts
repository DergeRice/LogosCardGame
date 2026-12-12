export type Season={id:string;startAt:number;endAt:number};
export function seasonAt(now=Date.now()):Season{
 const local=new Date(now+9*3600000),year=local.getUTCFullYear(),month=local.getUTCMonth();
 const startAt=Date.UTC(year,month,1)-9*3600000,endAt=Date.UTC(year,month+1,1)-9*3600000;
 return {id:new Date(startAt+9*3600000).toISOString().slice(0,10),startAt,endAt};
}
export function nextSeason(id:string):Season{
 const local=new Date(Date.parse(`${id}T00:00:00+09:00`)+9*3600000);
 return seasonAt(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+1,1)-9*3600000);
}
export function seasonStartingRating(previous:number):number{return previous<1000?900:Math.max(1000,Math.round(previous*0.4));}
