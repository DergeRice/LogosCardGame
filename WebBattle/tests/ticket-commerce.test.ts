import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../server/game.js';
import {snapshot,restore} from '../server/persistence.js';
import {homeState} from '../server/homeProgress.js';
import {sessionPrize} from '../shared/commerce.js';

const socket=()=>({readyState:1,bufferedAmount:0,send(){},close(){},terminate(){}});
test('league presence prefers a connected room over a saved league and excludes practice',()=>{
 const game=new Game({ticketEconomy:true});
 const host=game.hello(socket(),null,'host'),guest=game.hello(socket(),null,'guest');
 game.handle(host,{type:'setMatchTier',tier:'diamond'});
 game.handle(guest,{type:'setMatchTier',tier:'gold'});
 assert.deepEqual(game.leaguePlayers(),{silver:0,gold:1,platinum:0,diamond:1});
 game.createRoom(host,'silver');
 assert.deepEqual(game.leaguePlayers(),{silver:1,gold:1,platinum:0,diamond:0});
 game.handle(guest,{type:'practiceBattle'});
 assert.deepEqual(game.leaguePlayers(),{silver:1,gold:0,platinum:0,diamond:0});
 game.disconnected(host,host.socket!);
 assert.deepEqual(game.leaguePlayers(),{silver:0,gold:0,platinum:0,diamond:0});
});
test('league points stay on their own leaderboard after restore and across months',t=>{
 let now=Date.parse('2026-12-12T00:00:00+09:00');t.mock.method(Date,'now',()=>now);
 const game=new Game({ticketEconomy:true}),messages:any[]=[];
 const a=game.hello({...socket(),send(data){messages.push(JSON.parse(data))}},null,'first');
 const b=game.hello(socket(),null,'second');
 game.community.record(a).leaguePoints={silver:50,gold:300};
 game.community.record(b).leaguePoints={silver:100};
 const restored=new Game({ticketEconomy:true});
 restore(restored,snapshot(game));
 for(const [tier,points] of [['silver',[100,50]],['gold',[300]],['diamond',[]]] as const){
  restored.community.ranking(a,tier);
  assert.deepEqual(messages.at(-1).players.map((row:{points:number})=>row.points),points);
 }
 now=Date.parse('2027-01-01T00:00:00+09:00');restored.tick();
 restored.community.ranking(a,'silver');
 assert.deepEqual(messages.at(-1).players.map((row:{points:number})=>row.points),[100,50]);
});
test('four-player session prize and host boost settle once, draws refund',()=>{
 const game=new Game({ticketEconomy:true});
 const players=Array.from({length:4},(_,i)=>game.hello(socket(),null,'player '+i));
 const host=players[0],tickets=homeState(game,host).tickets!;
 const opponent=game.community.record(players[1]);
 opponent.legacyRookiePoints=20;
 opponent.leaguePoints={gold:85};
 tickets.silver=4;
 game.createRoom(host,'silver');
 const room=game.rooms.get(host.room!)!;
 game.handle(host,{type:'roomBoost',enabled:true});
 for(const player of players.slice(1))game.joinRoom(player,room.code);
 game.startRoom(host);assert.equal(room.phase,'lobby');assert.equal(tickets.silver,4);
 for(const player of players.slice(1))game.handle(player,{type:'roomReady',ready:true});
 game.handle(host,{type:'roomBoost',enabled:false});
 assert.ok(players.slice(1).every(player=>!player.ready));
 game.handle(host,{type:'roomBoost',enabled:true});
 for(const player of players.slice(1))game.handle(player,{type:'roomReady',ready:true});
 tickets.silver=3;game.startRoom(host);assert.equal(room.phase,'lobby');assert.equal(tickets.silver,3);
 tickets.silver=4;game.startRoom(host);assert.equal(tickets.silver,0);
 game.begin(room);const before=host.coins;host.score=30;host.goHits=2;game.finish(room,'end');game.finish(room,'end');
 assert.equal(host.coins-before,9000);
 assert.equal(game.community.record(host).leaguePoints?.silver,host.reward);
 assert.ok(host.reward>0);
 assert.equal(game.community.record(host).leaguePoints?.gold,undefined);
 assert.equal(host.leaguePoints,host.reward);
 assert.equal(players[1].leaguePoints,0);
 assert.equal(players[1].leaguePointsDelta,-20);
 assert.equal(opponent.leaguePoints.gold,85);
 assert.equal(sessionPrize('silver',2,0),1000);
 assert.equal(sessionPrize('silver',2,2),3000);
 assert.equal(sessionPrize('silver',2,3),7000);
 assert.equal(sessionPrize('silver',4,3),21000);
 tickets.silver=4;game.reveal(room);game.begin(room);game.finish(room,'draw');assert.equal(tickets.silver,4);
 assert.equal(host.leaguePointsDelta,0);
});
test('quest rewards, membership daily gifts and flight tickets are single-use',t=>{
 let now=Date.parse('2026-12-08T10:00:00+09:00');t.mock.method(Date,'now',()=>now);
 const game=new Game({ticketEconomy:true}),player=game.hello(socket(),null,'test');
 player.accountId="membership-tester";
 const home=homeState(game,player);
 game.community.grantMembership(game.community.id(player),'membership_dudu',30);
 const first=homeState(game,player).mail![0];
 assert.equal(first.silver,5);
 assert.equal(home.tickets?.silver,0);
 now+=2*86400000;
 const claimMail=(day:string)=>game.handle(player,{type:'claimMail',day});
 homeState(game,player);
 assert.equal(home.mail?.length,2);
 const latest=home.mail![0];
 assert.notEqual(latest.day,first.day);
 assert.equal(latest.silver,5);
 claimMail(first.day);claimMail(first.day);
 claimMail(latest.day);claimMail(latest.day);
 assert.equal(home.mail?.length,0);
 assert.equal(home.tickets?.silver,10);
 home.quests!.ids=['profile','login','sentences','card-do'];
 home.quests!.progress.profile=1;
 const claim={type:'claimDaily',id:'profile',day:home.quests!.day};
 game.handle(player,claim);game.handle(player,claim);
 assert.equal(home.tickets?.mini,1);
 game.community.flightPermit(player,{runId:'test-flight-1'});game.community.flightPermit(player,{runId:'test-flight-1'});
 assert.equal(home.tickets?.mini,0);
});

test('starter rewards backfill saved players and credit newly registered accounts only once',()=>{
 const legacy=new Game(),guest=legacy.hello(socket(),null,'Existing guest');
 guest.coins=42;homeState(legacy,guest).tickets!.silver=2;
 const accountPlayer=legacy.hello(socket(),null,'Account');
 legacy.loginGoogle(accountPlayer,{sub:'existing-google'});
 legacy.sessions.delete(accountPlayer.token);
 const restored=new Game({ticketEconomy:true});restore(restored,snapshot(legacy));
 restored.grantExistingWelcomeRewards();
 const migratedGuest=restored.sessions.get(guest.token)!;
 assert.equal(migratedGuest.coins,3042);
 assert.equal(homeState(restored,migratedGuest).tickets?.silver,12);
 assert.equal([...restored.accounts.values()][0].coins,3000);
 assert.equal(restored.community.records.get(accountPlayer.accountId!)?.home?.tickets?.silver,10);
 restored.loginApple(migratedGuest,{sub:'first-apple'},'NewAccount');
 assert.equal(migratedGuest.coins,3042);
 assert.equal(homeState(restored,migratedGuest).tickets?.silver,12);
 restored.loginGoogle(migratedGuest,{sub:'linked-google'});
 assert.equal(migratedGuest.coins,3042);
 const fresh=restored.hello(socket(),null,'Fresh');
 assert.equal(fresh.coins,0);
 restored.handle(fresh,{type:'register',username:'freshplayer',password:'longpassword1'});
 assert.equal(fresh.coins,3000);
 assert.equal(homeState(restored,fresh).tickets?.silver,10);
 const restarted=new Game({ticketEconomy:true});restore(restarted,snapshot(restored));
 restarted.grantExistingWelcomeRewards();
 const reconnect=restarted.hello(socket(),null,'Reconnect');
 restarted.loginGoogle(reconnect,{sub:'existing-google'});
 assert.equal(reconnect.coins,3000);
 assert.equal(homeState(restarted,reconnect).tickets?.silver,10);
});

test('mini tickets cost 100 gold and both mini-game starts report a missing ticket',()=>{
 const messages:{type:string}[]=[];
 const game=new Game({ticketEconomy:true});
 const player=game.hello({...socket(),send(raw:string){messages.push(JSON.parse(raw));}},null,'Mini ticket');
 player.coins=100;
 game.handle(player,{type:'miniGameStart'});
 game.handle(player,{type:'flightPermit',runId:'missing-flight'});
 assert.equal(messages.filter(message=>message.type==='miniTicketRequired').length,2);
 game.handle(player,{type:'buyTicket',ticket:'mini',revision:game.community.record(player).store.revision});
 assert.equal(player.coins,0);
 assert.equal(homeState(game,player).tickets?.mini,1);
 game.handle(player,{type:'flightPermit',runId:'paid-flight'});
 assert.equal(messages.at(-1)?.type,'flightPermit');
 assert.equal(homeState(game,player).tickets?.mini,0);
});

for (const [plan, silver] of [
 ['membership_naro', 1], ['membership_dudu', 5], ['membership_corish', 20],
] as const) {
 test(plan + ' delivers one claimable gift per Korean calendar day for 30 days', t => {
  const start = Date.parse('2026-12-14T23:59:59+09:00');
  let now = start;
  t.mock.method(Date, 'now', () => now);
  const game = new Game({ ticketEconomy: true });
  const player = game.hello(socket(), null, 'tester');
  player.accountId = 'daily-' + plan;
  homeState(game, player);
  game.community.grantMembership(game.community.id(player), plan, 30);
  for (let day = 0; day < 30; day++) {
   now = day === 0 ? start : start + 1000 + (day - 1) * 86400000;
   const home = homeState(game, player);
   const mail = home.mail!;
   assert.equal(mail.length, 1);
   assert.equal(mail[0].silver, silver);
   const claim = { type: 'claimMail', day: mail[0].day };
   game.handle(player, claim);
   game.handle(player, claim);
   assert.equal(homeState(game, player).mail!.length, 0);
   assert.equal(home.tickets!.silver, (day + 1) * silver);
  }
  now += 86400000;
  assert.equal(homeState(game, player).mail!.length, 0);
  now = start + 30 * 86400000;
  assert.equal(homeState(game, player).mail!.length, 0);
 });
}

test('a verified purchase preserves a queued membership at the renewal boundary', t => {
 let now = Date.parse('2026-12-14T10:00:00+09:00');
 t.mock.method(Date, 'now', () => now);
 const game = new Game({ ticketEconomy: true });
 const player = game.hello(socket(), null, 'tester');
 player.accountId = 'renewal-tester';
 homeState(game, player);
 const grant = (plan: 'membership_naro' | 'membership_dudu' | 'membership_corish') =>
  game.community.grantMembership(player.accountId!, plan, 30, undefined, true);
 grant('membership_naro');
 grant('membership_dudu');
 now += 30 * 86400000;
 grant('membership_corish');
 const home = homeState(game, player);
 assert.equal(home.membership?.id, 'membership_dudu');
 assert.equal(home.membershipQueue?.[0]?.id, 'membership_corish');
});
