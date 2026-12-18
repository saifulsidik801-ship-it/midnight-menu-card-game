// THE MIDNIGHT MENU — card pool, suits, rivals, conditions, boons.
// 44 distinct spirit-chef cards: 11 per flavour suit.
'use strict';
const SUITS = {
  ember:  { name:'Ember',  icon:'▲', color:'#ff5a3c', dark:'#5c1a10', beats:'verdant', blurb:'wok-fire & chilli' },
  verdant:{ name:'Verdant',icon:'✿', color:'#7ed957', dark:'#1e4d1a', beats:'umbral',  blurb:'herb & garden' },
  umbral: { name:'Umbral', icon:'☾', color:'#b388ff', dark:'#33195c', beats:'brine',   blurb:'smoke & midnight' },
  brine:  { name:'Brine',  icon:'≈', color:'#4fc3f7', dark:'#123c5c', beats:'ember',   blurb:'river & sea' },
};
const SUIT_ORDER = ['ember','verdant','umbral','brine'];
// ability: strike=dmg on serve, mend=heal, glimpse=reveal rival card when played,
// draw, steam, guard=reduce damage taken, hex=-2 rival lane total, feast=+3 if combo
const ABILITY_TEXT = {
  strike:'STRIKE: deals {n} to the rival on serve.',
  mend:'MEND: your kitchen heals {n} on serve.',
  glimpse:'GLIMPSE: flips a hidden rival card face up.',
  draw:'TASTE: draw {n} card on serve.',
  steam:'STEAM: gain {n} steam on serve.',
  guard:'GUARD: take {n} less damage this round.',
  hex:'HEX: rival lane total −{n}.',
  feast:'FEAST: +{n} power inside any combo.',
  none:'No trick — pure flavour.',
};
// [name, power, cost, ability, abilityN, artIndex(0-23), royal?]
const CARD_DEFS = {
  ember: [
    ['Pippa the Wok Dancer',7,3,'strike',3,0,1],['General Tso Tiger',6,3,'strike',2,4,0],
    ['Boar of a Thousand Skewers',5,2,'feast',3,8,0],['Ember Dragon Dumpling',8,4,'strike',2,12,1],
    ['Monkey Pepper Juggler',4,2,'draw',1,14,0],['Bear Pancake Tosser',6,2,'guard',2,18,0],
    ['Snake in the Chilli Patch',5,2,'hex',2,21,0],['Crab Claw Searmaster',4,1,'strike',1,9,0],
    ['Little Coal Sprite',2,0,'steam',1,0,0],['Saffron Salamander',3,1,'feast',2,12,0],
    ['Grandma Volcano',7,4,'mend',2,18,1],
  ],
  verdant: [
    ['Old Frog of the Mortar',6,3,'mend',3,2,1],['Mushroom Basket Sprite',3,1,'draw',1,6,0],
    ['Rabbit Carrot Duelist',5,2,'strike',1,10,0],['Goat of the Herb Wreath',5,2,'mend',2,16,0],
    ['Deer Hung with Garlic',6,3,'guard',3,20,0],['Penguin Mint Shaver',4,2,'glimpse',1,22,0],
    ['Pea-Shoot Pixie',2,0,'steam',1,6,0],['Basil Basilisk',7,3,'hex',2,21,1],
    ['Turnip Town Crier',3,1,'feast',2,2,0],['Lotus Root Lancer',4,1,'strike',1,10,0],
    ['The Verdant Abbess',8,4,'mend',2,16,1],
  ],
  umbral: [
    ['Mother Owl of Incense',7,3,'glimpse',1,3,1],['Black Cat Cauldron Witch',6,3,'hex',3,7,0],
    ['Fox with the Violet Pipe',5,2,'draw',1,11,0],['Crow of Nine Spice Jars',4,2,'glimpse',1,17,0],
    ['Bat over the Night Grill',5,2,'strike',2,23,0],['Moth Veil Acolyte',3,1,'hex',2,3,0],
    ['Ash Mouse Taster',2,0,'steam',1,7,0],['Midnight Truffle Hog',6,2,'feast',3,8,0],
    ['Widow of the Smoked Eel',7,4,'hex',2,15,1],['Charcoal Imp',3,1,'strike',1,23,0],
    ['The Umbral Sommelier',8,4,'draw',2,11,1],
  ],
  brine: [
    ['Koi Ladle Knight',6,3,'guard',2,5,1],['Octopus of Eight Knives',7,3,'strike',2,1,1],
    ['Turtle Soup Patriarch',5,2,'mend',3,13,0],['Eel of the Steamer Basket',5,2,'hex',2,15,0],
    ['Jellyfish Tea Oracle',4,2,'glimpse',1,19,0],['Crab of the Seaweed Scarf',4,1,'guard',2,9,0],
    ['River Minnow Runner',2,0,'draw',1,5,0],['Oyster Pearl Gambler',3,1,'steam',2,19,0],
    ['Catfish Noodle Baron',6,2,'feast',3,13,0],['Squid Ink Calligrapher',5,3,'draw',1,1,0],
    ['Queen of the Brine Court',8,4,'mend',2,5,1],
  ],
};
let _cid = 0;
const ALL_CARDS = [];
for (const suit of SUIT_ORDER) for (const d of CARD_DEFS[suit]) {
  ALL_CARDS.push({ id:_cid++, name:d[0], power:d[1], cost:d[2], ability:d[3], an:d[4], art:d[5], royal:!!d[6], suit });
}
const LANES = [
  { name:'Wok Row',      key:'Q', favours:'ember',   note:'Ember +1 each' },
  { name:'Steam Dock',   key:'W', favours:'brine',   note:'Brine +1 each' },
  { name:'Moon Terrace', key:'E', favours:'umbral',  note:'Umbral +1 each' },
];
const CONDITIONS = [
  { id:'rush',   name:'Festival Rush',  text:'Sequences score +2 extra here', laneBonus:(cards,side)=>0, seqExtra:2 },
  { id:'squall', name:'Rain Squall',    text:'Brine +2, Ember −1 here', suitMod:{brine:2,ember:-1} },
  { id:'haze',   name:'Incense Haze',   text:'Umbral +2 here, glimpse is free', suitMod:{umbral:2} },
  { id:'crowd',  name:'Hungry Crowd',   text:'Lane winner heals 2', winnerHeals:2 },
  { id:'judge',  name:'Secret Judge',   text:'Pairs score +3 extra here', pairExtra:3 },
  { id:'breeze', name:'River Breeze',   text:'Verdant +2 here', suitMod:{verdant:2} },
  { id:'embers', name:'Banked Embers',  text:'Ember +2 here', suitMod:{ember:2} },
  { id:'tide',   name:'High Tide',      text:'Brine +2 here', suitMod:{brine:2} },
];
const RIVALS = [
  { name:'Captain Snapjaw', title:'The Crocodile of Steam Dock', portrait:{sheet:'rivals',col:1,row:0},
    life:18, steam:5, skill:0.55, favours:['brine','ember'],
    taunt:'“My river, my rules, little chef.”', readStyle:'stacks his strongest stall' },
  { name:'Madame Vesper', title:'The Moth of the Violet Veil', portrait:{sheet:'rivals',col:0,row:1},
    life:22, steam:6, skill:0.7, favours:['umbral','verdant'],
    taunt:'“I have tasted your future. It needs salt.”', readStyle:'hunts your favourite flavour' },
  { name:'General Tso Tiger', title:'Cleaver of the Chilli Garland', portrait:{sheet:'a',col:0,row:1},
    life:26, steam:6, skill:0.8, favours:['ember','ember'],
    taunt:'“More chilli. Always more chilli.”', readStyle:'slams one stall and dares you' },
  { name:'Mother Owl', title:'Abbess of Incense & Ash', portrait:{sheet:'a',col:3,row:0},
    life:30, steam:7, skill:0.9, favours:['umbral','brine'],
    taunt:'“Every secret has a flavour, child.”', readStyle:'reads your last menu like a book' },
  { name:'Duchess Longbeak', title:'Crane of the Midnight Menu', portrait:{sheet:'rivals',col:0,row:0},
    life:34, steam:8, skill:1.0, favours:['verdant','umbral'],
    taunt:'“Darling, I invented this market.”', readStyle:'counters whatever you served last' },
];
const BOONS = [
  { id:'bigpot',  name:'Grandmother’s Pot', text:'+6 max life, heal 6 now', icon:'🍲' },
  { id:'bellows', name:'Dragon Bellows',    text:'+1 steam every round', icon:'🔥' },
  { id:'knife',   name:'Moonsteel Knife',   text:'Counter bonus +1 (now +3)', icon:'🔪' },
  { id:'menu',    name:'Stolen Menu',       text:'Start each duel with a glimpse', icon:'📜' },
  { id:'apron',   name:'Iron Apron',        text:'Take 1 less damage each round', icon:'🛡' },
  { id:'spice',   name:'Nine-Spice Pouch',  text:'Your sequences score +2', icon:'✨' },
  { id:'basket',  name:'Bottomless Basket', text:'Draw +1 card each round', icon:'🧺' },
  { id:'taster',  name:'Royal Taster',      text:'Mend abilities heal +1', icon:'👑' },
];
function cardById(id){ return ALL_CARDS[id]; }
function abilityLine(c){ return ABILITY_TEXT[c.ability].replace('{n}', c.an); }
