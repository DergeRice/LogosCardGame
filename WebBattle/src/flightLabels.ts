const meanings:Record<string,[string,string,string]>={
 bear:['give birth','生育','産む'],ride:['ride a bike','騎自行車','自転車に乗る'],rise:['move up','上升','上がる'],wake:['wake up','醒來、叫醒','起きる・起こす'],wear:['have on','穿著','着る'],break:['damage','打破','壊す'],drive:['operate a car','開車','運転する'],speak:['talk','說話','話す'],steal:['take without permission','偷竊','盗む'],write:['put into words','寫字','書く'],fly:['move through the air','飛翔','飛ぶ'],blow:['move air','吹風','吹く'],draw:['pull or sketch','拉、畫','引く・描く'],grow:['get bigger','成長','育つ'],know:['be aware of','知道','知っている'],throw:['toss','投擲','投げる'],withdraw:['take out or take back','提領、撤回','引き出す・撤回する'],overthrow:['remove from power','推翻','打ち倒す'],
 ring:['make a ringing sound','響起','鳴る'],sing:['perform a song','唱歌','歌う'],sink:['go under','下沉','沈む'],spin:['turn around','旋轉','回す'],swim:['move through water','游泳','泳ぐ'],begin:['start','開始','始める'],drink:['take a sip','喝','飲む'],shrink:['get smaller','縮小','縮む'],spring:['jump up','躍起','跳び上がる'],lay:['put down','放下、使躺下','置く・寝かせる'],pay:['give money','付款','支払う'],say:['speak words','說','言う'],find:['discover','找到','見つける'],hear:['perceive sound','聽見','聞こえる'],hold:['keep in hand','握住','持つ'],lead:['guide','引導','導く'],make:['create','製作','作る'],sell:['trade for money','販賣','売る'],tell:['inform','告訴','伝える'],
 feel:['sense','感覺','感じる'],keep:['retain','保持','保つ'],lend:['let someone borrow','借出','貸す'],lose:['misplace','遺失','なくす'],meet:['come together','見面','会う'],send:['dispatch','寄送','送る'],build:['construct','建造','建てる'],leave:['go away or leave behind','離開、留下','去る・残す'],sleep:['rest at night','睡覺','眠る'],spend:['use time or money','花費時間或金錢','お金や時間を使う'],buy:['purchase','購買','買う'],bring:['carry here','帶來','持ってくる'],catch:['grab or receive','抓住、接住','捕まえる・受け取る'],fight:['battle','戰鬥','戦う'],seek:['look for','尋找、追求','探し求める'],teach:['instruct','教導','教える'],think:['consider','思考','考える']
};
export function flightMeaning(base:string,original:string,lang:string){
 return meanings[base]?.[['en','zh-TW','ja'].indexOf(lang)]??original;
}
export function flightPrompt(word:string,stage:string,lang:string){
 const past=stage==='past',base=word.charAt(0).toUpperCase()+word.slice(1);
 if(lang==='en')return base+' · '+(past?'Past tense':'Past participle');
 if(lang==='ja')return base+'の'+(past?'過去形':'過去分詞');
 if(lang==='zh-TW')return base+' 的'+(past?'過去式':'過去分詞');
 return base+'의 '+(past?'과거형':'과거분사');
}
