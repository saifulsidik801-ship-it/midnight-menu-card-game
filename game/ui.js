// THE MIDNIGHT MENU — rendering, input (mouse, drag, keyboard), campaign flow,
// and deterministic ?shot= states driven through the real engine for screenshots.
'use strict';
const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const SEED = parseInt(params.get('seed') || '7', 10);
let rng = mulberry32(SEED);
const Game = { screen:'title', night:0, boons:[], extraCards:[], duel:null,
  selected:null, hint:null, banner:null, draftStep:null, draftChoices:[] };

function artStyle(artIdx){
  const sheet = artIdx < 12 ? 'art/sheet-a.webp' : 'art/sheet-b.webp';
  const i = artIdx % 12, col = i % 4, row = Math.floor(i / 4);
  return "background-image:url('" + sheet + "');background-size:400% 300%;background-position:" +
    (col / 3 * 100) + '% ' + (row / 2 * 100) + '%';
}
function faceStyle(p){
  if (p.sheet === 'rivals')
    return "background-image:url('art/rivals.webp');background-size:200% 200%;background-position:" +
      (p.col * 100) + '% ' + (p.row * 100) + '%';
  const col = p.col, row = p.row;
  return "background-image:url('art/sheet-a.webp');background-size:400% 300%;background-position:" +
    (col / 3 * 100) + '% ' + (row / 2 * 100) + '%';
}
const PLAYER_FACE = { sheet:'rivals', col:1, row:1 };
function esc(s){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;'); }
function cardHTML(c, opts){
  opts = opts || {};
  const s = SUITS[c.suit];
  const tags = (opts.tags || []).map(t =>
    '<div class="tag' + (t === 'HINT' ? ' hint' : '') + '">' + t + '</div>').join('');
  return '<div class="card' + (opts.mini ? ' mini' : '') + (opts.selected ? ' selected' : '') +
    (opts.unaffordable ? ' unaffordable' : '') + '" data-card="' + c.id + '" draggable="' + (!opts.mini) +
    '" style="border-color:' + s.color + '" title="' + esc(c.name) + ' — ' + esc(abilityLine(c)) + '">' +
    '<div class="art" style="' + artStyle(c.art) + '"></div><div class="shade"></div>' +
    '<div class="cost">' + c.cost + '</div><div class="pow">' + c.power + '</div>' +
    '<div class="suit" style="color:' + s.color + '">' + s.icon + '</div>' +
    (c.royal ? '<div class="royal">♛ ROYAL</div>' : '') + tags +
    '<div class="txt"><div class="name">' + esc(c.name) + '</div>' +
    '<div class="ability">' + esc(abilityLine(c)) + '</div></div></div>';
}
function showScreen(name){
  Game.screen = name;
  document.querySelectorAll('.screen').forEach(el => el.classList.toggle('on', el.id === name));
}
function lifeBox(life, max){
  return '<div class="lifebox"><small>LIFE</small><b>' + life + '</b>' +
    '<div class="bar"><i style="width:' + Math.max(0, life / max * 100) + '%"></i></div></div>';
}
function renderTitle(){
  $('#rivalStrip').innerHTML = RIVALS.map((r,i) =>
    '<div class="rival-chip panel"><div class="face" style="' + faceStyle(r.portrait) + '"></div>' +
    '<div><b>Night ' + (i+1) + ': ' + r.name + '</b><span>' + r.title + ' · life ' + r.life + '</span></div></div>').join('');
  showScreen('title');
}
function startCampaign(){ Game.night = 0; Game.boons = []; Game.extraCards = []; rng = mulberry32(SEED); startNight(); }
function startNight(){
  Game.duel = new Duel(Game.night, Game.boons, Game.extraCards, rng);
  Game.selected = null; Game.hint = null; Game.banner = null;
  renderTable();
}
function counterTagsForHand(d){
  const tags = {};
  const glimpsedSuits = new Set();
  d.rivalLanes.flat().forEach(id => { if (d.glimpsed.has(id)) glimpsedSuits.add(cardById(id).suit); });
  for (const id of d.playerHand){ const c = cardById(id);
    if (glimpsedSuits.has(SUITS[c.suit].beats)) tags[id] = ['COUNTER']; }
  if (Game.hint) for (const mv of Game.hint.moves)
    tags[mv.id] = (tags[mv.id] || []).concat(['HINT · ' + LANES[mv.lane].key]);
  return tags;
}
function renderTable(){
  const d = Game.duel, r = d.rival;
  $('#rivalFighter').innerHTML = '<div class="face" style="' + faceStyle(r.portrait) + '"></div>' +
    '<div class="who"><b>' + r.name + '</b><span>' + r.title + '</span></div>' + lifeBox(d.rivalLife, d.rivalMax);
  $('#rivalHand').innerHTML = '<div class="backs">' +
    d.rivalHand.map(() => '<div class="cardback">MENU</div>').join('') + '</div>' +
    '<small>RIVAL HAND · ' + d.rivalHand.length + ' &nbsp; deck ' + d.rivalDeck.length +
    ' · discard ' + d.rivalDiscard.length + '</small>';
  $('#logBox').innerHTML = '<h4>MARKET LOG</h4>' + d.log.slice(0, 3).map(l => '<p>• ' + esc(l) + '</p>').join('');
  $('#roundBox').innerHTML = '<b>ROUND ' + d.round + '</b><span>' +
    (d.over ? (d.over === 'win' ? 'DUEL WON' : 'DUEL LOST') : d.served ? 'SERVED!' : 'PLAN YOUR STALLS') +
    '</span><small>NIGHT ' + (Game.night + 1) + ' OF 5 · ' + r.taunt + '</small>';
  $('#lanes').innerHTML = LANES.map((lane, l) => {
    const p = d.laneTotals('player', l);
    const rivalCards = d.rivalLanes[l].map(id => {
      const c = cardById(id);
      return (d.served || d.glimpsed.has(id)) ? cardHTML(c, { mini:true })
        : '<div class="cardback" style="width:80px;height:114px">MENU</div>';
    }).join('');
    const hiddenN = d.rivalLanes[l].filter(id => !d.served && !d.glimpsed.has(id)).length;
    const rKnown = d.rivalLanes[l].filter(id => d.served || d.glimpsed.has(id))
      .reduce((n,id)=>n+cardById(id).power,0);
    const rTotal = d.served ? d.laneTotals('rival', l).total : null;
    const comboTxt = p.combos.length ? p.combos.map(c=>c.label).join(' · ')
      : (d.playerLanes[l].length ? 'No combo yet' : 'Play cards here');
    return '<div class="lane' + (Game.selected !== null ? ' target' : '') + '" data-lane="' + l + '">' +
      '<div class="lane-head"><b>' + lane.name + '</b><kbd>' + lane.key + '</kbd></div>' +
      '<div class="cond">' + d.conditions[l].name + '<small>' + d.conditions[l].text + ' · ' + lane.note + '</small></div>' +
      '<div class="played rival-side">' + (rivalCards || '<span class="drop">rival committed nothing</span>') + '</div>' +
      '<div class="lane-total"><span class="you">YOU <b>' + p.total + '</b></span>' +
      '<span class="combo">' + esc(comboTxt) + '</span>' +
      '<span class="them"><b>' + (rTotal !== null ? rTotal : (hiddenN ? (rKnown ? rKnown + '+?' : '?') : rKnown)) +
      '</b> RIVAL</span></div>' +
      '<div class="played">' + d.playerLanes[l].map(id => cardHTML(cardById(id), { mini:true })).join('') +
      (d.playerLanes[l].length ? '' : '<span class="drop">click a card, then this stall — or drag</span>') + '</div></div>';
  }).join('');
  const intent = d.intentText.replace(/READS YOU:[^.]+\./, m => '<span class="reads">' + m + '</span>');
  $('#intentBox').innerHTML = '<h4>' + r.name.toUpperCase() + ' INTENDS</h4><p>' + intent + '</p>';
  $('#wheelBox').innerHTML = '<h4>COUNTER WHEEL · +2</h4>' +
    SUIT_ORDER.map(s => '<div class="ring"><span style="color:' + SUITS[s].color + '">' + SUITS[s].icon + ' ' +
      SUITS[s].name + '</span><span>beats →</span><span style="color:' + SUITS[SUITS[s].beats].color + '">' +
      SUITS[SUITS[s].beats].icon + ' ' + SUITS[SUITS[s].beats].name + '</span></div>').join('') +
    '<small>each countering card scores +2 in its stall</small>';
  $('#comboBox').innerHTML = '<h4>COMBOS</h4><p>Banquet: same flavour +2 per extra card<br>' +
    'Tasting Sequence: powers in a run of 3+ → +4<br>Matched Pair: equal powers → +2<br>' +
    'Full Menu: 3 flavours in one stall → +3<br>Stall favourite flavour: +1 each</p>';
  $('#playerFighter').innerHTML = '<div class="face" style="' + faceStyle(PLAYER_FACE) + '"></div>' +
    '<div class="who"><b>You — Mina</b><span>apprentice of the floating market' +
    (Game.boons.length ? ' · ' + Game.boons.map(b=>BOONS.find(x=>x.id===b).icon).join(' ') : '') + '</span>' +
    '<div class="steam">STEAM <b>' + d.steam + '</b> <span class="pips">' +
    '●'.repeat(Math.min(d.steam,9)) + '○'.repeat(Math.max(0, 9 - d.steam)) + '</span></div></div>' +
    lifeBox(d.playerLife, d.playerMax);
  const tags = counterTagsForHand(d);
  $('#hand').innerHTML = d.playerHand.map(id => { const c = cardById(id);
    return cardHTML(c, { selected: Game.selected === id, unaffordable: c.cost > d.steam || d.served,
      tags: tags[id] }); }).join('') ||
    '<p style="align-self:center;font-style:italic">Hand empty — serve to draw more.</p>';
  $('#deckBox').innerHTML = '<small>YOUR DECK <b>' + d.playerDeck.length + '</b> · DISCARD <b>' +
    d.playerDiscard.length + '</b> · 44-card pool</small>';
  $('#serveBtn').textContent = d.over ? (d.over === 'win' ? 'CLAIM THE NIGHT →' : 'FACE THE DAWN →')
    : d.served ? 'NEXT ROUND →' : 'SERVE! ⏎';
  const hb = $('#hintBar');
  if (Game.hint && !d.served){ hb.textContent = Game.hint.text + '  — press T again to play this line'; hb.classList.add('on'); }
  else hb.classList.remove('on');
  const bn = $('#banner');
  if (Game.banner){ bn.innerHTML = Game.banner; bn.classList.add('on'); } else bn.classList.remove('on');
  showScreen('table');
}
function applyHint(){
  const d = Game.duel; if (!Game.hint) return;
  for (const mv of Game.hint.moves) d.playCard(mv.id, mv.lane);
  Game.hint = null; Game.selected = null; Sound.place(); renderTable();
}
function doHint(){
  const d = Game.duel; if (d.served || d.over) return;
  if (Game.hint){ applyHint(); return; }
  Game.hint = d.hint(); Sound.hint(); renderTable();
}
function doServe(){
  const d = Game.duel;
  if (d.over){ renderEnd(); return; }
  if (d.served){ d.nextRound(); Game.hint = null; Game.banner = null; renderTable(); return; }
  const res = d.serve(); Sound.serve();
  const best = res.lanes.map((l,i)=>({l,i})).sort((a,b)=>b.l.margin-a.l.margin)[0];
  Game.banner = res.dmgToRival >= res.dmgToPlayer
    ? 'SERVED! ' + LANES[best.i].name + ' ' + best.l.p + '–' + best.l.r +
      '<small>' + res.dmgToRival + ' damage to ' + d.rival.name + ' · you take ' + res.dmgToPlayer +
      (res.events.length ? ' · ' + res.events[0] : '') + '</small>'
    : 'OUT-COOKED!<small>you take ' + res.dmgToPlayer + ' · ' + d.rival.name + ' takes ' + res.dmgToRival + '</small>';
  Game.hint = null; Game.selected = null;
  if (d.over === 'win') Sound.win(); if (d.over === 'loss') Sound.lose();
  renderTable();
}
function renderEnd(){
  const d = Game.duel, r = d.rival, won = d.over === 'win';
  const finalNight = Game.night >= 4;
  let html = '<div class="endwrap"><h1>' + (won ? (finalNight ? 'QUEEN OF THE MIDNIGHT MENU' : 'NIGHT ' + (Game.night+1) + ' WON!') : 'THE MARKET CLOSES…') + '</h1>' +
    '<div class="faces"><div class="face" style="' + faceStyle(PLAYER_FACE) + '"></div>' +
    '<div style="font-size:44px">' + (won ? '🏆' : '🌧') + '</div>' +
    '<div class="face" style="' + faceStyle(r.portrait) + '"></div></div>' +
    '<div class="panel"><p>' + (won
      ? 'You out-cooked <b>' + r.name + '</b>, ' + r.title + ', in ' + d.round + ' rounds with ' +
        d.playerLife + ' life to spare.' + (finalNight
        ? ' The floating market is yours, Mina — every stall flies your flag by dawn.'
        : ' The market cheers. Choose a boon, draft a card, and sail to Night ' + (Game.night + 2) + '.')
      : '<b>' + r.name + '</b> takes the night in ' + d.round + ' rounds. ' + r.taunt +
        ' The river keeps your recipes… this time. Run the market again?') + '</p>' +
    '<p style="margin-top:6px;color:#a5f3fc">Final life — You ' + d.playerLife + '/' + d.playerMax +
    ' · ' + r.name + ' ' + d.rivalLife + '/' + d.rivalMax + ' · boons: ' +
    (Game.boons.length ? Game.boons.map(b=>BOONS.find(x=>x.id===b).name).join(', ') : 'none yet') + '</p></div>';
  if (won && !finalNight && !Game.draftStep){
    Game.draftStep = 'boon';
    Game.draftChoices = shuffled(BOONS.filter(b=>!Game.boons.includes(b.id)), rng).slice(0,3);
  }
  if (won && !finalNight && Game.draftStep === 'boon'){
    html += '<div class="draft-cards">' + Game.draftChoices.map(b =>
      '<div class="boon panel" data-boon="' + b.id + '"><div class="icon">' + b.icon + '</div><b>' + b.name +
      '</b><p>' + b.text + '</p></div>').join('') + '</div>';
  } else if (won && !finalNight && Game.draftStep === 'card'){
    html += '<p style="font-size:18px">Draft one card into your deck:</p><div class="draft-cards">' +
      Game.draftChoices.map(id => cardHTML(cardById(id))).join('') + '</div>';
  } else {
    html += '<button class="btn" id="againBtn">' + (won ? 'PLAY AGAIN — NEW MARKET' : 'TRY AGAIN') + ' ⏎</button>';
  }
  html += '</div>';
  $('#end').innerHTML = html;
  showScreen('end');
  const again = $('#againBtn'); if (again) again.onclick = () => { Sound.coin(); startCampaign(); };
  document.querySelectorAll('[data-boon]').forEach(el => el.onclick = () => {
    Game.boons.push(el.dataset.boon); Sound.coin();
    Game.draftStep = 'card';
    Game.draftChoices = shuffled(ALL_CARDS.map(c=>c.id), rng).slice(0,3);
    renderEnd();
  });
  if (Game.draftStep === 'card') document.querySelectorAll('#end .card').forEach(el => el.onclick = () => {
    Game.extraCards.push(parseInt(el.dataset.card, 10)); Sound.coin();
    Game.draftStep = null; Game.night++; startNight();
  });
}
// ---- input ----
document.addEventListener('click', e => {
  Sound.ensure();
  const cardEl = e.target.closest('#hand .card');
  const laneEl = e.target.closest('.lane');
  const d = Game.duel;
  if (Game.screen === 'table' && d && !d.served && !d.over){
    if (cardEl){ const id = parseInt(cardEl.dataset.card, 10);
      Game.selected = Game.selected === id ? null : id; Sound.pick(); renderTable(); return; }
    if (laneEl && Game.selected !== null){
      if (d.playCard(Game.selected, parseInt(laneEl.dataset.lane, 10))){ Sound.place(); Game.selected = null; Game.hint = null; }
      renderTable(); return; }
  }
});
document.addEventListener('dragstart', e => {
  const cardEl = e.target.closest('#hand .card');
  if (cardEl) e.dataTransfer.setData('text/plain', cardEl.dataset.card);
});
document.addEventListener('dragover', e => { if (e.target.closest('.lane')) e.preventDefault(); });
document.addEventListener('drop', e => {
  const laneEl = e.target.closest('.lane'); const d = Game.duel;
  if (!laneEl || !d || d.served) return;
  e.preventDefault();
  const id = parseInt(e.dataTransfer.getData('text/plain'), 10);
  if (d.playCard(id, parseInt(laneEl.dataset.lane, 10))){ Sound.place(); Game.selected = null; Game.hint = null; }
  renderTable();
});
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); const d = Game.duel;
  if (k === 'm'){ Sound.muted = !Sound.muted; return; }
  if (k === 'h'){ $('#rules').classList.toggle('on'); return; }
  if (Game.screen === 'title' && (k === 'enter' || k === ' ')){ startCampaign(); return; }
  if (Game.screen === 'end' && k === 'enter' && !Game.draftStep){ startCampaign(); return; }
  if (Game.screen !== 'table' || !d) return;
  if (k >= '1' && k <= '8'){ const id = d.playerHand[parseInt(k,10)-1];
    if (id !== undefined){ Game.selected = id; Sound.pick(); renderTable(); } return; }
  const laneKeys = { q:0, w:1, e:2 };
  if (k in laneKeys && Game.selected !== null && !d.served){
    if (d.playCard(Game.selected, laneKeys[k])){ Sound.place(); Game.selected = null; Game.hint = null; }
    renderTable(); return; }
  if (k === 'z'){ if (d.undo()) Sound.undo(); Game.hint = null; renderTable(); }
  if (k === 't') doHint();
  if (k === ' ' || k === 'enter'){ e.preventDefault(); doServe(); }
});
function fitStage(){
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  $('#stage').style.transform = 'scale(' + s + ')';
}
addEventListener('resize', fitStage);
// ---- deterministic screenshot states, played through the real engine ----
function autoplayRound(d, useHint){
  if (useHint){ const h = d.hint(); if (h) for (const mv of h.moves) d.playCard(mv.id, mv.lane); }
  d.serve(); if (!d.over) d.nextRound();
}
function shotState(kind){
  if (kind === 'title'){ renderTitle(); return; }
  if (kind === 'table'){
    Game.night = 3; Game.boons = ['knife','bellows','menu']; Game.extraCards = [];
    for (let s = SEED; s < SEED + 80; s++){
      rng = mulberry32(s);
      Game.duel = new Duel(3, Game.boons, [], rng);
      for (let i = 0; i < 3 && !Game.duel.over; i++) autoplayRound(Game.duel, true);
      const d = Game.duel;
      if (!d.over && d.playerLife >= 9 && d.rivalLife >= 9 && d.playerHand.length >= 5 &&
          d.rivalHand.length >= 2 && d.rivalLanes.flat().length >= 4) break;
    }
    Game.hint = Game.duel.hint();
    // play two hinted cards so stalls show live totals, then re-hint the rest
    if (Game.hint && Game.hint.moves.length){
      for (const mv of Game.hint.moves.slice(0, 2)) Game.duel.playCard(mv.id, mv.lane);
      Game.hint = Game.duel.hint();
    }
    renderTable(); return;
  }
  if (kind === 'win'){
    for (let s = SEED; s < SEED + 60; s++){
      rng = mulberry32(s); Game.night = 4; Game.boons = ['knife','bellows','bigpot','spice'];
      Game.duel = new Duel(4, Game.boons, [], rng);
      let guard = 0;
      while (!Game.duel.over && guard++ < 30) autoplayRound(Game.duel, true);
      if (Game.duel.over === 'win') break;
    }
    Game.draftStep = null; renderEnd(); return;
  }
  if (kind === 'loss'){
    rng = mulberry32(SEED); Game.night = 4; Game.boons = [];
    Game.duel = new Duel(4, [], [], rng);
    let guard = 0;
    while (!Game.duel.over && guard++ < 30) autoplayRound(Game.duel, false);
    renderEnd(); return;
  }
  renderTitle();
}
$('#startBtn').onclick = () => { Sound.ensure(); Sound.coin(); startCampaign(); };
$('#rulesBtn').onclick = () => $('#rules').classList.toggle('on');
$('#hintBtn').onclick = doHint;
$('#undoBtn').onclick = () => { if (Game.duel && Game.duel.undo()) Sound.undo(); Game.hint = null; renderTable(); };
$('#serveBtn').onclick = doServe;
fitStage();
shotState(params.get('shot') || 'title');
