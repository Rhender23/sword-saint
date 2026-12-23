/* The Sword Saint: the fighters' minds. The same brain drives every fighter; only the sheet differs.
   1. It sees its opponent late (reaction time), and a feint looks like the real cut.
   2. It keeps a running picture of the opponent's habits.
   3. For each thing it could do now, it plays the next second and a half forward several times against that picture, and takes what turns out best. */
(function (G) {
'use strict';
const S = G.Sim, J = G.Injury, PARRY = { high: 'parryHigh', mid: 'parryMid', low: 'parryLow' }, AWAY = 1.9; // AWAY: how far past the blade's reach a body is safe
/* a blow that kills is watched for: one to the head begins with raised arms and is seen soonest, one to the trunk sooner than one to the legs */
const sight = (d, m) => m.k === 'atk' && !m.shot && WARY[m.line] ? Math.round(d.react * WARY[m.line]) : d.react, WARY = { high: .3, mid: .6 };
const TOUCH = .25; // a blade reaches this much further than its tip, because bodies are thick

/* Quick instinct used inside the imagined futures, for both sides. h = habits of the fighter being moved. */
function instinct(f, o, h, r, w) {
  const mv = f.d.mv; if (S.canChain(f)) { if (mv.cross && r() < h.chain * .15) S.begin(f, o, 'cross'); return; }
  const fr = S.free(f); if (!fr && !S.canStep(f)) return;
  const dist = Math.abs(S.place(o) - S.place(f)), om = S.move(o);
  /* an arrow in the air, or about to be: strike it down or go under it */
  const sh = w && w.shots.length && w.shots.find(q => (q.vx > 0) === (f.x > q.x)); if (sh || om.shot && o.t < om.act[0] && o.t > f.d.react) { const left = sh ? (Math.abs(f.x - sh.x) - .3) / S.SPEED : om.act[0] - o.t + (dist - 1.2) / S.SPEED, line = sh ? sh.line : om.line;
    if (f.plan !== 'arrow') { f.plan = 'arrow'; const q = r(); f.how = mv[PARRY[line]] && q < h.parry[line] ? 'p' : q < h.parry[line] + h.evade ? 'e' : 'n'; f.when = 8 + (r() - .5) * 2 * f.d.slip; }
    if (left < 40) { if (f.how === 'p') { if (left <= f.when) S.begin(f, o, PARRY[line]); return; } if (f.how === 'e') { if (left <= 12 && fr) S.begin(f, o, 'rollF') || S.begin(f, o, 'rollB'); return; } } }
  else if (om.k === 'atk' && !om.shot && o.t < om.act[1] && !o.done) {
    if (o.t < sight(f.d, om) || dist > om.reach + TOUCH + .1) return;
    if (f.plan !== o.n) { f.plan = o.n; const q = r(); f.how = om.crush ? (q < .3 + h.evade ? 'e' : 'n') : mv[PARRY[om.line]] && q < h.parry[om.line] ? 'p' : q < h.parry[om.line] + h.evade ? 'e' : 'n'; f.when = 6 + (r() - .5) * 2 * f.d.slip; }
    const left = om.act[0] - o.t;
    if (f.how === 'p') { if (left <= f.when) S.begin(f, o, PARRY[om.line]); } else if (f.how === 'e') { if (left <= 12) S.begin(f, o, mv.rollB && r() < h.roll ? 'rollB' : 'dashB') || S.begin(f, o, 'stepB'); } else if (fr && r() < .08) S.begin(f, o, f.d.attacks[r() * f.d.attacks.length | 0]);
    return;
  }
  f.plan = null; for (const n of f.d.switches) if (mv[n].when(dist, f, o) > 0 && r() < .15) { S.begin(f, o, n); return; }
  if (S.isOpen(o)) { const left = S.left(o); let best = null, bv = 0;
    for (const n of f.d.attacks) { const m = mv[n]; if (dist < m.reach + TOUCH * .5 && m.wind <= left + 2) { const v = 3 - m.wind * .04 + r(); if (v > bv) { bv = v; best = n; } } }
    if (best) { S.begin(f, o, best); return; } if (!f.d.keep && dist > f.d.far) S.begin(f, o, dist > f.d.far + .5 && mv.dashF ? 'dashF' : 'stepF'); return; }
  if (r() < h.attack * .05) { const n = f.d.attacks[r() * f.d.attacks.length | 0]; if (n && dist < mv[n].reach + TOUCH) { S.begin(f, o, n); return; } }
  if (r() < .08) { if (!f.d.keep && dist > f.d.want + .1) S.begin(f, o, 'stepF'); else if (dist < f.d.want - .95) S.begin(f, o, 'stepB'); }
}

class Brain {
  constructor(d, seed, opt) {
    this.d = d; this.r = G.Duel.rng(seed); this.seen = []; this.next = 0; this.quiet = 0; this.sims = (opt && opt.sims) || 6;
    const k = d.def.points.skill * .03; // first guess about any stranger; learned from there
    this.h = { parry: { high: .4, mid: .4, low: .3 }, evade: .3, roll: .3, attack: .6, chain: .4 };
    this.me = { parry: { high: .5 + k, mid: .5 + k, low: .4 + k }, evade: .32, roll: .3, attack: .5 + d.temper.aggression * .5, chain: .5 };
    this.lines = { high: 1, mid: 1, low: 1 }; this.prev = null; this.thought = null; this.used = {};
    /* the mood of the day: in one duel he trusts his thrust, in the next his low cut */
    this.taste = {}; for (const k in d.forms) for (const n in d.forms[k].mv) if (d.forms[k].mv[n].k === 'atk') this.taste[n] = (this.r() - .5) * 20;
  }
  learn(o, me) { // watch what they actually do
    const m = S.move(o), mm = S.move(me), ema = (k, v, a) => k + (v - k) * a, H = this.h;
    if (o.act !== this.prev) {
      if (m.k === 'atk') { this.lines[m.line]++; H.attack = ema(H.attack, 1.2, .1); }
      if (mm.k === 'atk') { if (m.k === 'parry') { H.parry[m.line] = ema(H.parry[m.line], .9, .28); H.evade = ema(H.evade, .15, .15); } else if (m.travel < 0) { H.evade = ema(H.evade, .75, .25); H.parry[mm.line] = ema(H.parry[mm.line], .1, .2); H.roll = ema(H.roll, m.k === 'roll' ? .9 : .1, .3); } }
    }
    H.attack *= .9995; this.prev = o.act;
  }
  perceive(o) { // the opponent as he was `react` ticks ago
    this.seen.push(S.clone(o)); if (this.seen.length > this.d.react + 1) this.seen.shift();
    const L = this.seen.length - 1, early = sight(this.d, S.move(o)), i = early < this.d.react && !o.br && o.t >= early ? Math.max(0, L - early) : 0, g = S.clone(this.seen[i]), m = S.move(g); if (m.looks && g.t < m.shows && g.d.mv[m.looks]) g.act = m.looks; return [g, L - i];
  }
  value(me, o) {
    if (o.dead && !me.dead) return 100; if (me.dead) return -112; const dist = Math.abs(S.place(o) - S.place(me));
    let v = J.worth(o) - J.worth(me) * 1.05;
    const near = dist < me.d.far + .3, danger = dist < o.d.far + .3;
    if (S.isHelpless(o)) v += near ? 14 : 4; else if (S.isOpen(o)) v += near ? 6 : 1; if (S.isHelpless(me)) v -= danger ? 18 : 6; else if (S.isOpen(me)) v -= danger ? 7 : 2;
    v += (me.breath - o.breath) * .05 + (me.poise - o.poise) * .11 - (me.breath < 22 ? 7 : 0) - (me.d.keep ? Math.max(0, me.d.want - dist) : Math.abs(dist - me.d.want)) * 3 - (me.d.keep ? 0 : Math.max(0, dist - 4) * 6 + (o.d.keep ? Math.max(0, dist - 2.4) * 5 : 0) /* give a shooter no room */); if (Math.abs(me.x) > S.ARENA - 1) v -= 5; return v;
  }
  think(s, me, opp) { if (G.Last && (G.Last.on(me) || G.Last.on(opp))) return;
    this.learn(opp, me); const [g, lag] = this.perceive(opp); this.quiet++; const chain = S.canChain(me), fr = S.free(me), walking = S.canStep(me); if (fr && this.strode) this.next = s.t; this.strode = S.move(me).k === 'step';   // one stride runs into the next
    const up = S.move(g); if (up.k === 'atk' && WARY[up.line] && !up.shot && this.alarm !== g.n) { this.alarm = g.n; this.next = s.t; }   // and he answers it at once
    /* who cannot roll strikes arrows down: he watches her fingers, not the arrow, and is ready as it comes */
    const sm = S.move(opp); if (me.d.def.shaft && sm.shot && !opp.br && !me.dead) { const at = (sm.looses || [sm.act[0]]).findIndex(t => t >= opp.t), k = opp.n + ':' + at; if (at >= 0) { const line = sm.lines ? sm.lines[at] : sm.line, p = me.d.mv[PARRY[line]], left = (sm.looses ? sm.looses[at] : sm.act[0]) - opp.t + (Math.abs(S.place(opp) - S.place(me)) - 1) / S.SPEED; if (p && left <= p.act[0] + 5 && left >= p.act[0] && this.shaft !== k) { this.shaft = k; if (this.r() < .95 && S.begin(me, opp, PARRY[line])) return; } } }
    if (this.job && !me.dead && !opp.dead) { const j = this.job; if (j.n === me.n && j.g === g.n) { this.weigh(j, s, me, opp); return; } this.job = null; this.next = s.t; }   // still weighing, unless one of them has begun something new
    if (me.dead || opp.dead || !(fr || chain || S.canStep(me)) || s.t < this.next) return;
    const d = me.d, now = S.clone(g); for (let i = 0; i < lag; i++) S.advance(now); const om = S.move(now), air = s.shots.find(q => (q.vx > 0) === (me.x > q.x)), threat = !!air || om.k === 'atk' && now.t < om.act[1], line = air ? air.line : om.line;
    /* he is on his knees and will not rise: walk up and end it */
    if (fr && S.move(opp).hold && !opp.dead) { this.next = s.t + 8; const far = Math.abs(opp.x - me.x), l = d.attacks.filter(n => d.mv[n].line !== 'low' && far < d.mv[n].reach + .2 && !(this.missed || {})[n] && S.can(me, opp, n)); if (this.quiet < 24) return; if (!d.attacks.length) { for (const n of d.switches) if (d.mv[n].when(9, me, opp) > 0 && S.begin(me, opp, n)) return; return; } if (!l.length) { this.missed = {}; S.begin(me, opp, 'stepF') || S.begin(me, opp, d.attacks[0]); return; } const cuts = l.filter(n => !d.mv[n].point), n = cuts.length && this.r() < .85 ? cuts[this.r() * cuts.length | 0] : l[this.r() * l.length | 0]; if (S.begin(me, opp, n)) { this.quiet = 0; (this.missed = this.missed || {})[n] = 1; this.note(n, d.mv[n], now, s.t); } return; }
    if (!fr && !chain && !threat && !walking) return; this.next = s.t + (threat || S.isOpen(now) || chain ? 2 : 6);
    const dist = Math.abs(S.place(now) - S.place(me)), list = ['wait']; for (const n in d.mv) { const m = d.mv[n]; if (m.k === 'show' || m.k === 'stun' || m.k === 'dead' || m.k === 'idle' || !S.can(me, now, n)) continue; if (m.k === 'parry' && !(threat && line === m.line && !om.crush)) continue; if (m.k === 'atk' && !m.chain && dist > m.reach + TOUCH + .75) continue; if (m.k === 'feint' && (threat || dist > d.far + .8)) continue; list.push(n); }
    const mood = J.mood(me, now), H = 84, calm = S.isOpen(now) || chain ? 0 : mood.wait * 90 * d.temper.patience * Math.max(0, 1 - (s.t - s.last) / (150 + 260 * d.temper.patience)); let steps = 0;
    /* one future of a move, and what a move is worth when its futures average out at a number */
    const play = (n, k) => { const w = { t: k, a: S.clone(me), b: S.clone(now), ev: [], shots: s.shots, over: 0, last: 0 }, A = w.a, B = w.b; A.plan = B.plan = null; if (n !== 'wait') S.begin(A, B, n); let t = 0; const hold = n === 'wait' ? 6 : 0;
      for (; t < H && !w.over; t++) { if (t >= hold) instinct(A, B, this.me, this.r, w); instinct(B, A, this.h, this.r, w); S.step(w, false); }
      steps += t; const v = this.value(A, B); return Math.abs(v) >= 100 ? v * (1 - .25 * t / H) : v; };
    const worth = (n, mean) => { let v = mean + (this.r() - .5) * d.noise; const m = d.mv[n];
      if (m && calm && (m.k === 'atk' || m.k === 'feint' || m.travel > 0)) v -= calm * (m.k === 'step' ? .05 : 1);
      if (m && (m.k === 'atk' || m.k === 'feint')) v += mood.attack + (Math.min(16, this.quiet * .055) + Math.max(0, Math.min(40, (this.quiet - 900) * .06)) /* nor circles for ever */) * d.temper.aggression - (this.used[n] || 0) * 2.4 + (this.taste[n] || 0);
      if (m && mood.room && this.quiet < 300 && m.travel && dist < now.d.far + .3) v += m.travel < 0 ? 5 : -5;   // hurt, he keeps out of reach
      if (m && m.when) v += m.when(dist, me, now);
      if (m && m.travel > 0 && !d.keep && this.quiet > 420) v += Math.min(30, (this.quiet - 420) * .08);   // nobody waits for ever
      if (m && m.travel) v -= (m.k === 'step' ? -1.2 * this.r() * (calm ? 1 : .2) /* he keeps moving, feeling for the distance */ : 2.5) + (this.used[n] || 0) * (m.k === 'step' ? .15 : 2.4);
      return v; };
    if (Brain.lean) { this.job = { n: me.n, g: g.n, now, left: list.map(n => ({ n, sum: 0, k: 0 })), need: Math.ceil(this.sims / 2), i: 0, play: (n, k) => { const was = steps; const v = play(n, k); return [v, steps - was]; }, worth, room: (threat || chain || S.isOpen(now) ? 800 : 300) * Brain.lean }; this.weigh(this.job, s, me, opp); return; }
    let best = 'wait', bv = -1e9; for (const n of list) { let sum = 0; for (let k = 0; k < this.sims; k++) sum += play(n, k); const v = worth(n, sum / this.sims); if (v > bv) { bv = v; best = n; } }
    this.choose(best, now, s, me, opp);
  }
  /* for a weak processor (Brain.lean, from 0 to 1, is the size of a helping): the same weighing in small helpings, one a tick. After half of the futures only the better half of the moves is looked at further */
  weigh(j, s, me, opp) {
    for (let spent = 0; spent < j.room;) { const o = j.left[j.i]; if (o.k < j.need) { const [v, n] = j.play(o.n, o.k++); o.sum += v; spent += n || 1; } if (o.k < j.need) continue; if (o.v === undefined || j.last) o.v = j.worth(o.n, o.sum / o.k); if (++j.i < j.left.length) continue;
      j.left.sort((a, b) => b.v - a.v); if (j.last || j.need >= this.sims) { this.job = null; this.choose(j.left[0].n, j.now, s, me, opp); return; } j.left.length = Math.ceil(j.left.length / 2); j.need = this.sims; j.last = 1; j.i = 0; }
  }
  choose(best, now, s, me, opp) { const d = me.d;
    for (const k in this.used) this.used[k] *= .985;
    if (best !== 'wait' && S.begin(me, opp, best)) { this.used[best] = (this.used[best] || 0) + 1; const m = d.mv[best]; if (m.k === 'atk') this.quiet = 0; this.note(best, m, now, s.t); }
    const w = J.remark(me, opp, this.said = this.said || {}); if (w) this.thought = { w, t: s.t };
  }
  note(n, m, g, t) { // plain words for what just drove the choice
    const H = this.h, L = ['high', 'mid', 'low'], fav = L.slice().sort((a, b) => H.parry[b] - H.parry[a]), top = fav[0], om = S.move(g), sum = this.lines.high + this.lines.mid + this.lines.low, often = L.slice().sort((a, b) => this.lines[b] - this.lines[a])[0], word = { high: 'high', mid: 'middle', low: 'low' }; let w = '';
    if (m.k === 'atk') w = S.isHelpless(g) ? 'Finish it.' : m.chain ? 'Do not let him settle.' : S.isOpen(g) ? 'He is open. Now.' : om.raised && S.inWind(g) ? 'His arms are up. Go under.' : H.parry[top] > .55 && m.line !== top ? `He guards the ${word[top]} line. Go ${word[m.line]}.` : H.evade > .5 ? 'He gives ground. Reach further.' : this.quiet > 200 ? 'Enough waiting.' : m.point ? 'Straight through.' : { high: 'Test his high guard.', mid: 'Cut through the middle.', low: 'Take his legs.' }[m.line];
    else if (m.k === 'feint') w = 'Show him the great cut. Hold it.'; else if (m.k === 'parry') w = sum > 6 && this.lines[often] / sum > .45 && often === m.line ? `The ${word[m.line]} cut again. Turn it aside.` : `${word[m.line][0].toUpperCase() + word[m.line].slice(1)} line. Turn it aside.`; else if (m.k !== 'step' && m.travel < 0) w = 'Out of reach.'; else if (m.k === 'roll') w = 'Inside his blade.';
    if (m.say) w = m.say; if (g.d.def.she) w = w.replace(/\bHe\b/g, 'She').replace(/\bHis\b/g, 'Her').replace(/\bhis\b/g, 'her').replace(/\b(him)\b/g, 'her').replace(/\bhe\b/g, 'she');
    if (w) this.thought = { w, t };
  }
}
G.Brain = Brain;
})(typeof window !== 'undefined' ? window : globalThis);
