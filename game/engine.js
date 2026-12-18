// THE MIDNIGHT MENU — duel engine: scoring, combos, counter wheel,
// rival AI that reads your last menu, and a hint search over real lines.
'use strict';
function mulberry32(seed){ let a = seed >>> 0; return function(){ a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffled(arr, rng){ const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function buildDeck(rng, favours){
  // 30-card deck from the 44-card pool; rivals lean into their flavours.
  const pool = [];
  for (const c of ALL_CARDS){ pool.push(c.id);
    if (favours && favours.includes(c.suit) && c.power >= 4) pool.push(c.id); }
  return shuffled(pool, rng).slice(0, 30);
}

// Score one side of one lane. cards: card objects. foeCards: opposing cards
// (only suits matter for counters; pass null when hidden -> estimate mode).
function laneScore(cards, foeCards, laneIdx, condition, opts){
  opts = opts || {};
  let total = 0; const parts = [];
  for (const c of cards){
    let p = c.power;
    if (LANES[laneIdx].favours === c.suit) p += 1;
    if (condition && condition.suitMod && condition.suitMod[c.suit]) p += condition.suitMod[c.suit];
    total += p;
  }
  // counter wheel: each card whose suit beats any foe suit present scores bonus
  let counters = 0;
  if (foeCards && foeCards.length){
    const foeSuits = new Set(foeCards.map(c => c.suit));
    for (const c of cards) if (foeSuits.has(SUITS[c.suit].beats)) counters++;
  }
  const counterBonus = counters * (opts.counterBonus || 2);
  if (counterBonus){ total += counterBonus; parts.push({label:'Counter ×' + counters, value:counterBonus}); }
  // combos
  const combos = [];
  const bySuit = {}; for (const c of cards) bySuit[c.suit] = (bySuit[c.suit] || 0) + 1;
  for (const s in bySuit) if (bySuit[s] >= 2){
    const v = (bySuit[s] - 1) * 2; total += v;
    combos.push({label:SUITS[s].name + ' Banquet +' + v, value:v}); }
  const powers = cards.map(c => c.power).sort((a,b)=>a-b);
  let run = 1, bestRun = 1;
  for (let i = 1; i < powers.length; i++){ run = powers[i] === powers[i-1] + 1 ? run + 1 : (powers[i] === powers[i-1] ? run : 1); bestRun = Math.max(bestRun, run); }
  if (bestRun >= 3){ let v = 4 + (condition && condition.seqExtra ? condition.seqExtra : 0) + (opts.seqBonus || 0);
    total += v; combos.push({label:'Tasting Sequence +' + v, value:v}); }
  const byPower = {}; for (const c of cards) byPower[c.power] = (byPower[c.power] || 0) + 1;
  for (const p in byPower) if (byPower[p] >= 2){ let v = 2 + (condition && condition.pairExtra ? condition.pairExtra : 0);
    total += v; combos.push({label:'Matched Pair +' + v, value:v}); }
  if (Object.keys(bySuit).length >= 3){ total += 3; combos.push({label:'Full Menu +3', value:3}); }
  if (combos.length) for (const c of cards) if (c.ability === 'feast'){ total += c.an;
    combos.push({label:c.name.split(' ')[0] + ' Feast +' + c.an, value:c.an}); }
  let hex = 0; for (const c of cards) if (c.ability === 'hex') hex += c.an;
  return { total, combos, counters, counterBonus, hex };
}

class Duel {
  constructor(night, boons, extraCards, rng){
    this.rng = rng; this.night = night; this.rival = RIVALS[night];
    this.boons = boons || [];
    this.playerLife = 24 + (this.boons.includes('bigpot') ? 6 : 0);
    this.playerMax = this.playerLife;
    this.rivalLife = this.rival.life; this.rivalMax = this.rival.life;
    this.playerDeck = buildDeck(rng, null).concat(extraCards || []);
    this.rivalDeck = buildDeck(rng, this.rival.favours);
    this.playerDeck = shuffled(this.playerDeck, rng);
    this.playerHand = []; this.rivalHand = [];
    this.playerDiscard = []; this.rivalDiscard = [];
    this.round = 0; this.log = [];
    this.lastPlayerSuits = {}; this.over = null;
    this.drawCards('player', 5); this.drawCards('rival', 5);
    this.startRound();
  }
  hasBoon(id){ return this.boons.includes(id); }
  drawCards(side, n){
    const deck = side === 'player' ? this.playerDeck : this.rivalDeck;
    const hand = side === 'player' ? this.playerHand : this.rivalHand;
    const discard = side === 'player' ? this.playerDiscard : this.rivalDiscard;
    for (let i = 0; i < n; i++){
      if (!deck.length && discard.length){ deck.push(...shuffled(discard.splice(0), this.rng)); }
      if (deck.length && hand.length < 8) hand.push(deck.pop());
    }
  }
  startRound(){
    this.round++;
    this.steam = Math.min(3 + this.round + (this.hasBoon('bellows') ? 1 : 0), 9);
    this.rivalSteam = this.rival.steam;
    this.conditions = shuffled(CONDITIONS, this.rng).slice(0, 3);
    this.playerLanes = [[], [], []]; this.rivalLanes = [[], [], []];
    this.revealed = [false, false, false]; this.glimpsed = new Set();
    this.undoStack = []; this.served = false; this.lastResult = null;
    if (this.round > 1){ this.drawCards('player', 3 + (this.hasBoon('basket') ? 1 : 0)); this.drawCards('rival', 3); }
    this.rivalCommit();
    if (this.round === 1 && this.hasBoon('menu')) this.glimpseRandom();
    this.log.unshift('Night ' + (this.night + 1) + ' · Round ' + this.round + ': ' +
      this.rival.name + ' commits ' + this.rivalCommitCount + ' cards, heaviest at ' +
      LANES[this.rivalHeaviest].name + '.');
  }
  // Rival AI: values cards, prefers the counter to what you served last round,
  // stacks its favoured stall, telegraphs honestly from the real commit.
  rivalCommit(){
    const readSuit = Object.entries(this.lastPlayerSuits).sort((a,b)=>b[1]-a[1])[0];
    this.readSuit = readSuit ? readSuit[0] : null;
    const counterSuit = this.readSuit ? SUIT_ORDER.find(s => SUITS[s].beats === this.readSuit) : null;
    let steam = this.rivalSteam;
    const scored = this.rivalHand.map(id => { const c = cardById(id);
      let v = c.power + c.an * 0.7 - c.cost * 0.4;
      if (counterSuit && c.suit === counterSuit) v += 2.2 * this.rival.skill;
      if (this.rival.favours.includes(c.suit)) v += 1.1;
      v += this.rng() * 2.4 * (1.15 - this.rival.skill);
      return { id, c, v }; }).sort((a,b)=>b.v-a.v);
    const laneLoad = [0,0,0];
    let committed = 0;
    for (const s of scored){
      if (s.c.cost > steam) continue;
      if (committed >= 4) break;
      committed++;
      // pick lane: favoured suit lane, else lightest, sometimes stack heaviest
      let lane = LANES.findIndex(l => l.favours === s.c.suit);
      if (lane < 0 || this.rng() < 0.35) lane = laneLoad.indexOf(Math.min(...laneLoad));
      if (this.rng() < 0.3 * this.rival.skill) lane = laneLoad.indexOf(Math.max(...laneLoad));
      this.rivalLanes[lane].push(s.id); laneLoad[lane] += s.c.power;
      steam -= s.c.cost;
      this.rivalHand.splice(this.rivalHand.indexOf(s.id), 1);
    }
    this.rivalCommitCount = this.rivalLanes.reduce((n,l)=>n+l.length,0);
    const totals = this.rivalLanes.map(l => l.reduce((n,id)=>n+cardById(id).power,0));
    this.rivalHeaviest = totals.indexOf(Math.max(...totals));
    this.intentText = this.rival.name + ' commits ' + this.rivalCommitCount + ' cards, heaviest at ' +
      LANES[this.rivalHeaviest].name + '. ' + this.rival.readStyle + '.' +
      (this.readSuit ? ' READS YOU: you served ' + (this.lastPlayerSuits[this.readSuit]) + '× ' +
        SUITS[this.readSuit].name + ' last round, so ' +
        SUITS[SUIT_ORDER.find(s=>SUITS[s].beats===this.readSuit)].name + ' is coming.' : '');
  }
  glimpseRandom(){
    const hidden = [];
    this.rivalLanes.forEach((l,i)=>l.forEach(id=>{ if(!this.glimpsed.has(id)) hidden.push(id); }));
    if (hidden.length){ const id = hidden[Math.floor(this.rng()*hidden.length)];
      this.glimpsed.add(id); return cardById(id); }
    return null;
  }
  canPlay(id){ const c = cardById(id); return !this.served && this.playerHand.includes(id) && c.cost <= this.steam; }
  playCard(id, lane){
    if (!this.canPlay(id)) return false;
    const c = cardById(id);
    this.playerHand.splice(this.playerHand.indexOf(id), 1);
    this.playerLanes[lane].push(id); this.steam -= c.cost;
    this.undoStack.push({ id, lane });
    if (c.ability === 'glimpse'){ const seen = this.glimpseRandom();
      if (seen) this.log.unshift('GLIMPSE! ' + seen.name + ' (' + SUITS[seen.suit].name + ' ' + seen.power + ') turns face up.'); }
    return true;
  }
  undo(){
    const last = this.undoStack.pop(); if (!last || this.served) return false;
    const c = cardById(last.id);
    this.playerLanes[last.lane].splice(this.playerLanes[last.lane].indexOf(last.id), 1);
    this.playerHand.push(last.id); this.steam += c.cost; return true;
  }
  laneTotals(side, lane){
    const mine = (side === 'player' ? this.playerLanes : this.rivalLanes)[lane].map(cardById);
    const foe = (side === 'player' ? this.rivalLanes : this.playerLanes)[lane].map(cardById);
    const visibleFoe = side === 'player'
      ? foe.filter(c => this.served || this.glimpsed.has(c.id)) : foe;
    const r = laneScore(mine, visibleFoe, lane, this.conditions[lane],
      { counterBonus: this.hasBoon('knife') ? 3 : 2, seqBonus: this.hasBoon('spice') ? 2 : 0 });
    const foeHex = (side === 'player' ? foe : foe).reduce((n,c)=>n+(c.ability==='hex'?c.an:0),0);
    return { ...r, total: Math.max(0, r.total - (this.served || side==='rival' ? foeHex : 0)) };
  }
  // Hint search: every assignment of hand cards to lanes/hold within steam,
  // scored against revealed rival cards + expected hidden power.
  hint(){
    const hand = this.playerHand.slice(0, 6);
    const base = [0,1,2].map(l => this.playerLanes[l].slice());
    const foeEst = [0,1,2].map(l => {
      const cards = this.rivalLanes[l].map(cardById);
      const known = cards.filter(c => this.glimpsed.has(c.id));
      const hiddenN = cards.length - known.length;
      const knownScore = laneScore(known, [], l, this.conditions[l]).total;
      return knownScore + hiddenN * 4.6; });
    let best = null;
    const assign = new Array(hand.length).fill(-1);
    const totalCombos = Math.pow(4, hand.length);
    for (let mask = 0; mask < totalCombos; mask++){
      let m = mask, cost = 0;
      for (let i = 0; i < hand.length; i++){ assign[i] = (m % 4) - 1; m = Math.floor(m / 4);
        if (assign[i] >= 0) cost += cardById(hand[i]).cost; }
      if (cost > this.steam) continue;
      const lanes = base.map(l => l.slice());
      hand.forEach((id,i)=>{ if (assign[i] >= 0) lanes[assign[i]].push(id); });
      let score = -cost * 0.15, lanesWon = 0;
      for (let l = 0; l < 3; l++){
        const mine = lanes[l].map(cardById);
        const foeKnown = this.rivalLanes[l].map(cardById).filter(c=>this.glimpsed.has(c.id));
        const t = laneScore(mine, foeKnown, l, this.conditions[l],
          { counterBonus: this.hasBoon('knife') ? 3 : 2, seqBonus: this.hasBoon('spice') ? 2 : 0 }).total;
        const margin = t - foeEst[l];
        if (margin > 0){ lanesWon++; score += 6 + Math.min(margin, 9); }
        else score += margin * 0.8;
        for (const c of mine) if (c.ability === 'strike') score += c.an * 0.9;
      }
      if (!best || score > best.score) best = { score, assign: assign.slice(), lanesWon, cost };
    }
    if (!best) return null;
    const moves = [];
    hand.forEach((id,i)=>{ if (best.assign[i] >= 0) moves.push({ id, lane: best.assign[i] }); });
    const desc = moves.length
      ? moves.map(mv => cardById(mv.id).name + ' → ' + LANES[mv.lane].name).join('  ·  ')
      : 'Hold everything — bank your steam.';
    return { moves, text: 'Hint: ' + desc + '  (projects ' + best.lanesWon + ' of 3 stalls, ' + best.cost + ' steam)' };
  }
  serve(){
    if (this.served || this.over) return null;
    this.served = true;
    const result = { lanes: [], dmgToRival: 0, dmgToPlayer: 0, events: [] };
    let guard = this.hasBoon('apron') ? 1 : 0;
    for (let l = 0; l < 3; l++){
      const p = this.laneTotals('player', l), r = this.laneTotals('rival', l);
      const margin = p.total - r.total;
      result.lanes.push({ p: p.total, r: r.total, margin, pCombos: p.combos, rCombos: r.combos });
      if (margin > 0){ result.dmgToRival += Math.min(margin, 6);
        if (this.conditions[l].winnerHeals){ this.playerLife = Math.min(this.playerMax, this.playerLife + this.conditions[l].winnerHeals);
          result.events.push(LANES[l].name + ': Hungry Crowd heals you 2'); } }
      else if (margin < 0){ result.dmgToPlayer += Math.min(-margin, 6);
        if (this.conditions[l].winnerHeals) this.rivalLife = Math.min(this.rivalMax, this.rivalLife + this.conditions[l].winnerHeals); }
      this.log.unshift(LANES[l].name + ': you ' + p.total + ' — ' + r.total + ' ' + this.rival.name.split(' ').pop() +
        (margin > 0 ? ', ' + margin + ' damage!' : margin < 0 ? ', you take ' + (-margin) + '.' : ', a draw.'));
    }
    // abilities on serve
    let extraSteam = 0, draws = 0;
    for (const lane of this.playerLanes) for (const id of lane){ const c = cardById(id);
      if (c.ability === 'strike'){ result.dmgToRival += c.an; result.events.push(c.name + ' STRIKES for ' + c.an); }
      if (c.ability === 'mend'){ const h = c.an + (this.hasBoon('taster') ? 1 : 0);
        this.playerLife = Math.min(this.playerMax, this.playerLife + h); result.events.push(c.name + ' MENDS ' + h); }
      if (c.ability === 'guard') guard += c.an;
      if (c.ability === 'steam') extraSteam += c.an;
      if (c.ability === 'draw') draws += c.an; }
    for (const lane of this.rivalLanes) for (const id of lane){ const c = cardById(id);
      if (c.ability === 'strike') result.dmgToPlayer += c.an;
      if (c.ability === 'mend') this.rivalLife = Math.min(this.rivalMax, this.rivalLife + c.an); }
    result.dmgToPlayer = Math.max(0, result.dmgToPlayer - guard);
    if (guard) result.events.push('GUARD blocks ' + guard);
    this.rivalLife -= result.dmgToRival; this.playerLife -= result.dmgToPlayer;
    this.pendingSteam = extraSteam; this.pendingDraws = draws;
    this.lastPlayerSuits = {};
    for (const lane of this.playerLanes) for (const id of lane)
      this.lastPlayerSuits[cardById(id).suit] = (this.lastPlayerSuits[cardById(id).suit] || 0) + 1;
    this.lastResult = result;
    if (this.rivalLife <= 0){ this.rivalLife = 0; this.over = 'win'; }
    else if (this.playerLife <= 0){ this.playerLife = 0; this.over = 'loss'; }
    return result;
  }
  nextRound(){
    if (this.over) return;
    for (let l = 0; l < 3; l++){
      this.playerDiscard.push(...this.playerLanes[l]); this.rivalDiscard.push(...this.rivalLanes[l]); }
    this.startRound();
    if (this.pendingSteam) this.steam = Math.min(9, this.steam + this.pendingSteam);
    if (this.pendingDraws) this.drawCards('player', this.pendingDraws);
    this.pendingSteam = 0; this.pendingDraws = 0;
  }
}
