import {test,expect} from './fixtures.js';
import {CARD_FACE_URLS} from '../../src/preloadCards.js';
import {BUILD_VERSION} from '../../src/buildVersion.js';

test('restored guest enters before all unique faces load and cache completion waits for the last image',async({page})=>{
 const requested=new Set<string>();
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>release=resolve);
 await page.route('**/cards/*.webp',async route=>{
  const path=new URL(route.request().url()).pathname;
  requested.add(path);
  if(path===CARD_FACE_URLS[0])await gate;
  await route.continue();
 });
 await page.routeWebSocket('**/socket',route=>{route.onMessage(raw=>{if(JSON.parse(String(raw)).type==='hello')route.send(JSON.stringify({type:'session',token:'preload-fixture',name:'게스트',avatar:'pronoun',rating:1000,points:0}));});});
 try{
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await expect(page.locator('.game-hub')).toBeVisible();
  await expect.poll(()=>requested.size).toBe(CARD_FACE_URLS.length);
  expect(requested).toEqual(new Set(CARD_FACE_URLS));
  expect(await page.evaluate(()=>localStorage.getItem('logos-assets-ready'))).toBeNull();
 }finally{release()}
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('logos-assets-ready'))).toBe(BUILD_VERSION);
});
