import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../server/game.js';
import {homeState} from '../server/homeProgress.js';
import {sessionPrize} from '../shared/commerce.js';

const socket=()=>({readyState:1,bufferedAmount:0,send(){},close(){},terminate(){}});
test('four-player session prize and host boost settle once, draws refund',()=>{
 const game=new Game({ticketEconomy:true});
 const players=Array.from({length:4},(_,i)=>game.hello(socket(),null,'player '+i));
 const host=players[0],tickets=homeState(game,host).tickets!;
 tickets.silver=4;
 game.createRoom(host,'silver');
 const room=game.rooms.get(host.room!)!;
 game.handle(host,{type:'roomBoost',enabled:true});
 for(const player of players.slice(1))game.joinRoom(player,room.code);
 tickets.silver=3;game.startRoom(host);assert.equal(room.phase,'lobby');assert.equal(tickets.silver,3);
 tickets.silver=4;game.startRoom(host);assert.equal(tickets.silver,0);
 game.begin(room);const before=host.coins;host.score=30;host.goHits=2;game.finish(room,'end');game.finish(room,'end');
 assert.equal(host.coins-before,9000);
 assert.equal(sessionPrize('silver',4,3),15000);
 tickets.silver=4;game.reveal(room);game.begin(room);game.finish(room,'draw');assert.equal(tickets.silver,4);
});
test('quest rewards, membership daily gifts and flight tickets are single-use',t=>{
 let now=Date.parse('2026-12-08T10:00:00+09:00');t.mock.method(Date,'now',()=>now);
 const game=new Game({ticketEconomy:true}),player=game.hello(socket(),null,'test');
 const home=homeState(game,player);
 game.community.grantMembership(game.community.id(player),'membership_dudu',30);
 assert.equal(homeState(game,player).tickets?.silver,5);
 now+=2*86400000;
 assert.equal(homeState(game,player).tickets?.silver,15);
 assert.equal(homeState(game,player).tickets?.silver,15);
 const claim={type:'claimDaily',id:'login',day:home.daily?.day};
 game.handle(player,claim);game.handle(player,claim);
 assert.equal(home.tickets?.mini,1);
 game.community.flightPermit(player,{runId:'test-flight-1'});game.community.flightPermit(player,{runId:'test-flight-1'});
 assert.equal(home.tickets?.mini,0);
});
