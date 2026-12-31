// Name, rule and dialogue in en, ja, zh-TW order. Keep the English examples on all faces.
export const copy:Record<string,string[]>={
adjective:['Adjective','形容詞','形容詞','Describes a noun or follows be','名詞を修飾したり、be動詞の後に置く','修飾名詞，或接在 be 動詞後'],
adverb:['Adverb','副詞','副詞','Modifies a verb, adjective or adverb','動詞・形容詞・副詞などを修飾','修飾動詞、形容詞或其他副詞'],
article:['Definite article','定冠詞','定冠詞','Use with a specific noun','特定の名詞の前に置く','放在特定名詞前面'],
be:['Be verb','be動詞','be 動詞','Links the subject to a description','主語の状態や特徴を表す','表示主詞的狀態或特徵'],
count:['Countable noun','可算名詞','可數名詞','Use with an article or possessive','冠詞や所有格と使う','搭配冠詞或所有格'],
do:['Do','助動詞 do','助動詞 do','Use with a base verb','動詞の原形と一緒に使う','搭配原形動詞'],
exchange:['Exchange','交換','交換','Request a card swap','カードの交換を申し込む','向對手提出換牌要求'],
frequency:['Frequency adverb','頻度副詞','頻率副詞','Before a main verb or after be','一般動詞の前、be動詞の後','放在一般動詞前或 be 動詞後'],
get2:['Get 2','2枚引く','抽 2 張','Draw two more cards','カードを2枚追加で引く','再抽兩張牌'],
get3:['Get 3','3枚引く','抽 3 張','Draw three more cards','カードを3枚追加で引く','再抽三張牌'],
indefinite:['Indefinite article','不定冠詞','不定冠詞','Use with a singular countable noun','単数の可算名詞の前に置く','搭配單數可數名詞'],
mass:['Uncountable noun','不可算名詞','不可數名詞','Do not use a or an directly','直接 a や an を付けない','前面不能直接加 a 或 an'],
modal:['Modal verb','法助動詞','情態助動詞','Use before a base verb','動詞の原形の前に置く','放在原形動詞前'],
not:['Not','否定語 not','否定詞 not','Use after be or an auxiliary','be動詞や助動詞の後に置く','放在 be 動詞或助動詞後'],
nothing:['Nothing','はずれ','空牌','No points. Move it to storage.','得点なし。保管庫に移そう','沒有分數，請移到收納箱'],
possessive:['Possessive','所有格','所有格','Shows who something belongs to','名詞の前で持ち主を示す','放在名詞前表示所屬關係'],
preposition:['Preposition','前置詞','介系詞','Use before a noun or pronoun','名詞や代名詞の前に置く','放在名詞或代名詞前'],
pronoun:['Pronoun','代名詞','代名詞','Takes the place of a noun','名詞の代わりに使う','代替名詞'],
proper:['Proper noun','固有名詞','專有名詞','Names a particular person or place','人や場所などの固有の名前','特定人或地點的名稱'],
protect:['Protect','防御','防護','Blocks Rob while held','持っていると強奪を防ぐ','持有時可防止搶奪'],
rob:['Rob','強奪','搶奪','Take one card from a rival','相手のカードを1枚奪う','搶走對手一張牌'],
'to-infinitive':['To-infinitive','to不定詞','to 不定詞','Acts as a noun, adjective or adverb','名詞・形容詞・副詞の働き','可當名詞、形容詞或副詞使用'],
verb:['Main verb','一般動詞','一般動詞','Expresses an action or state','動作や状態を表す','表示動作或狀態'],
very:['Very','程度副詞 very','程度副詞 very','Intensifies an adjective or adverb','形容詞や副詞を強める','加強形容詞或副詞的語氣']
};
export const scenes=`What does an adjective do?|形容詞って何をするの？|形容詞有什麼作用？
Oh no! An adjective monster!|あっ、形容詞モンスター！|糟了！形容詞怪獸！
Adverbs modify verbs, adjectives, adverbs or sentences!|副詞は文全体も修飾するよ！|副詞還能修飾整句話！
Adverbs have so many jobs!|副詞は大忙しだね！|副詞的工作真多！
Oops! I forgot the!|しまった！the が抜けてる！|糟了！我忘了加 the！
The articles are a, an and the.|冠詞は a、an、the だよ。|冠詞有 a、an 和 the。
Can the go with both noun types? Yes!|どちらの名詞にも the？ そう！|兩種名詞都能用 the 嗎？能！
Use be to halve the score!|be動詞で得点を半分に！|用 be 動詞讓分數減半！
Go after the be verb first!|まずはbe動詞を狙え！|先對付 be 動詞！
Who did this? Be monsters! Run!|be動詞の怪物だ！逃げろ！|be 動詞怪獸來了！快跑！
Behold the power of be!|be動詞の力を見せよう！|見識一下 be 動詞的力量！
Let’s get rid of be!|be動詞をやっつけろ！|打倒 be 動詞！
Captain! A be monster!|隊長！be動詞の怪物です！|隊長！有 be 動詞怪獸！
I need an article or a possessive!|冠詞か所有格が必要だ！|我需要冠詞或所有格！
Countable nouns for dinner!|可算名詞はごちそうだ！|可數名詞是我們的大餐！
Feel the power of countable nouns!|これが可算名詞の力だ！|見識可數名詞的力量！
Countable nouns need A or S!|冠詞と複数形に注意！|注意冠詞和複數形式！
A noun can even be the subject!|名詞は主語にもなれるよ！|名詞也能當主詞！
I need a, the or a possessive!|冠詞か所有格がないと呼べない！|沒有冠詞或所有格就召喚不了！
I’ll never reveal how to use do!|do の使い方は秘密だ！|我才不說 do 怎麼用！
Do, does, did! Come forth!|do、does、did、出てこい！|do、does、did，出來吧！
I order you to trade cards!|カードを交換するのじゃ！|我命令你們交換卡牌！
My mission is complete!|頻度副詞の任務完了！|頻率副詞的任務完成！
Those are frequency monsters!|あれは頻度副詞の怪物だ！|是頻率副詞怪獸！
Get two more!|もう2枚！|再抽兩張！
Find Get 3 for three more cards!|あと3枚なら Get 3 だ！|想再抽三張就找 Get 3！
I need an indefinite article!|不定冠詞が足りない！|我少了不定冠詞！
Double up with a or an!|不定冠詞で得点2倍！|用不定冠詞讓分數加倍！
Indefinite article, transform!|不定冠詞、変身！|不定冠詞，變身！
I’m an uncountable monster!|不可算名詞の怪物だぞ！|我是不可數名詞怪獸！
Catch that runaway noun!|逃げた不可算名詞を捕まえろ！|快抓住逃跑的不可數名詞！
You can’t count me, but…|数えられないけど…|雖然我不能數……
I summon the noun monsters!|名詞の怪物を召喚するぞ！|我要召喚名詞怪獸！
One at a time! Two bonus points!|順番に呼んで2点ゲット！|依序召喚，再得兩分！
Are they really uncountable?|本当に数えられないの？|真的不能數嗎？
Can this horn summon modal verbs?|この笛で助動詞を呼べる？|這號角能召喚助動詞嗎？
All together now, modal verbs!|助動詞たちよ、集まれ！|助動詞們，集合！
We need not for a negative!|否定文には not が必要だ！|否定句需要 not！
All my strength for three points!|力を合わせて3点だ！|集中力量拿三分！
Phew! It’s Nothing.|ふう、はずれか。|呼，是空牌啊。
Disrupt the game with Nothing!|はずれで邪魔をしろ！|用空牌擾亂遊戲！
Take down the eight warriors!|8人の戦士を倒せ！|打倒八名戰士！
I told you I’m not a pronoun!|代名詞じゃないってば！|我就說我不是代名詞！
A possessive needs a noun!|所有格には名詞が必要です！|所有格需要名詞！
Stop them using the possessive!|所有格を使わせるな！|別讓他們用所有格！
A preposition appears!|前置詞が現れた！|介系詞登場！
Behold the preposition!|前置詞の力を見よ！|看介系詞的力量！
Surrender! We’re prepositions!|降参しろ！前置詞だぞ！|投降吧！我們是介系詞！
How is a pronoun different?|名詞と代名詞はどう違うの？|名詞和代名詞有何不同？
Protect the pronouns!|代名詞を守れ！|保護代名詞！
Face me, the mighty pronoun!|代名詞の私が相手だ！|讓我這個代名詞來對付你！
I can be a subject or an object!|主語にも目的語にもなれるよ！|我能當主詞或受詞！
You, he, we… all pronouns!|you、he、we も代名詞だ！|you、he、we 都是代名詞！
My name is Naro!|僕の名前はナロだ！|我的名字是 Naro！
Protect keeps my cards safe!|防御があるから安心だ！|有防護牌就安全了！
Attack with Rob!|強奪カードで攻撃だ！|用搶奪牌攻擊！
So much to learn…|勉強することがいっぱい…|好多東西要學……
I want to learn!|もっと学びたい！|我想學習！
To learn is fun!|学ぶって楽しい！|學習真有趣！
Time to run!|走る時間だ！|該跑了！
I love to read.|本を読むのが大好き。|我喜歡閱讀。
Attack the main verbs!|一般動詞を攻撃しろ！|攻擊一般動詞！
Verbs come in many forms!|一般動詞にも種類がある！|一般動詞有很多種！
Wipe out every main verb!|一般動詞を全て倒せ！|打倒所有一般動詞！
Oh no! The dark army!|あっ、闇の軍団だ！|糟了！黑暗軍團！
I’m a main verb monster!|一般動詞の怪物だぞ！|我是一般動詞怪獸！
Summon a main verb first!|先に一般動詞を呼ぼう！|先召喚一般動詞！
Take very for three more points!|very でさらに3点だ！|拿到 very 再得三分！
Thank you very much!|どうもありがとう！|非常感謝！`.split('\n').map(row=>row.split('|'));
