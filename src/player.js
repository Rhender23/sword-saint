/* A person's hands in place of a mind. It has the same think(s, me, opp) as Brain, so either can drive a fighter.
   The rules are the engine's own; this only decides which move a press means. Three things hold for a person only:
   a move needs its breath, and a guard that meets nothing costs extra, so swinging and guarding without pause runs him dry;
   and a blow he turns aside costs his opponent more balance (shake), so a few good guards break him.
   Against arrows the engine asks for a guard raised within 4 ticks; a person gets FRESH ticks more, no matter how long the button stays down.
   What answers a press, and when (tools/respond.js measures it):
   walking starts, stops and turns round within the stride; any move may break it off.
   A blow is his word: once begun it lands or misses, and only the second half of its recovery may be broken off, and only by a guard, a roll or a leap.
   A raised guard may turn into anything. The last quarter of a roll or leap too. Off balance or wounded he can do nothing, but what he pressed meanwhile comes at once after it.
   A line chosen a moment after the click (LATE ticks) still counts. A wounded man has fewer moves: spare() gives each button the nearest one he has left, so none is dead.
   On a phone he has stances (S.take): one is taken up at once, whatever he is doing, and gives his two attacks (pair) and his guard their line. A double tap may leave a guard before it is fully up.
   A guard may be held: the swords stay where they block, on that one line, for as long as the button is down and the breath lasts. */
(function (G) {
'use strict';
const S = G.Sim, FRESH = 16, EMPTY_GUARD = 9, HOLD = 45, HOLD_COST = .5, LATE = 4, TAP = 6, HALT = 7, AWAY = /^(roll|dash)$/;
class Player {
  constructor(d, input, shake) {
    this.input = input; input.take(0); this.shake = shake || 0; this.thought = null; this.tired = 0; this.was = null; this.empty = false; this.held = 0; this.guard = { high: 'parryHigh', mid: 'parryMid', low: 'parryLow' };
  }
  /* which of his moves each button means. His sheet can change in the middle of a duel, so it is looked up again when it does */
  hands(d) { if (this.of === d) return; this.of = d; const mv = d.mv, of = f => Object.keys(mv).find(n => f(mv[n])), cut = l => of(m => m.k === 'atk' && !m.chain && !m.point && m.line === l);
    this.cut = { 1: cut('high'), 0: cut('mid'), '-1': cut('low') }; this.thrust = of(m => m.k === 'atk' && m.point); this.chain = of(m => m.chain); this.spare(mv); }
  spare(mv) { const c = this.cut, has = (...l) => l.find(n => n && mv[n]), h = c[1], m = c[0], l = c['-1'], t = this.thrust; this.cut = { 1: has(h, m, t, l), 0: has(m, h, t, l), '-1': has(l, m, t, h) }; this.thrust = has(t, m, h, l);
    this.guard = { high: has('parryHigh', 'parryMid'), mid: has('parryMid', 'parryHigh'), low: has('parryLow', 'parryMid') }; this.off = { rollF: has('rollF', 'dashF', 'stepF'), rollB: has('rollB', 'dashB', 'stepB'), dashF: has('dashF', 'rollF', 'stepF'), dashB: has('dashB', 'rollB', 'stepB') }; }
  /* the line to guard: that of the blow on its way, true or feigned; with none, the one he aims at */
  line(s, me, opp, aim) { const q = this.arrow(s, me); if (q) return q.line; const m = S.move(opp), l = m.k === 'atk' && opp.t <= m.act[1] ? m : m.looks && opp.t < m.shows ? opp.d.mv[m.looks] : null; return l ? l.line : aim > 0 ? 'high' : aim < 0 ? 'low' : 'mid'; }
  arrow(s, me) { return s.shots && s.shots.find(q => (q.vx > 0) === (me.x > q.x)); }
  name(w, s, me, opp) {
    const into = n => w.x > 0 && n && me.d.mv[n + 'In'] && (S.can(me, opp, n + 'In') || me.br && this.halted === me.n && this.fits(me, opp, n + 'In')) ? n + 'In' : n;   // walking forward, he cuts with a step
    if (w.k === 'cut') return this.chain && S.canChain(me) ? this.chain : into(this.cut[w.aim]);
    if (w.k === 'upper' && this.chain && S.canChain(me)) return this.chain; if (w.k === 'upper' || w.k === 'lower') return into(this.pair(me, w.k === 'upper'));
    if (w.k === 'thrust') return into(this.thrust); if (w.k === 'guard') return this.guard[this.line(s, me, opp, w.aim)];
    if (!AWAY.test(w.k) && w.k !== 'leap') return null;   // only its own press ever rolls him
    return this.off[w.k === 'leap' || w.aim < 0 ? (w.x > 0 ? 'dashF' : 'dashB') : w.x > 0 ? 'rollF' : 'rollB'];   // the button rolls; with S (Shift) he leaps
  }
  /* the phone's two attacks, high and low (fighters/musashi/stance.js). High stance: heavy cuts down through the head and at the legs. Middle: a quick cut, a thrust. Low: a cut rising from the ground, a sweep at the legs. Wounded, the nearest he has */
  pair(me, up) { const l = this.input.stance, mv = me.d.mv, n = l > 0 ? (up ? 'chop' : 'fell') : l < 0 ? (up ? 'rise' : 'sweep') : up ? 'flick' : ''; return mv[n] ? n : l > 0 ? this.cut[up ? 1 : -1] : l < 0 ? (up ? this.thrust : this.cut[-1]) : up ? this.cut[0] : this.thrust; }
  think(s, me, opp) {
    if (G.Last.on(me)) return; const i = this.input; S.take(me, i.stance > 0 ? 'high' : i.stance < 0 ? 'low' : ''); this.hands(me.d); i.tick(); if (this.tired > 0) this.tired--;
    const m = S.move(me); if (this.was && this.was !== me.n) { if (this.empty) me.breath = Math.max(0, me.breath - EMPTY_GUARD); this.empty = false; this.held = 0; } this.was = me.n; if (m.k === 'parry') this.empty = !me.turned;
    if (m.k === 'parry' && !me.turned && !me.br && me.t >= m.act[0] && i.held.guard && this.held < HOLD && me.breath > 1) { const at = this.meeting(s, me, opp), end = m.act[1] - 3, go = at === null ? (this.swing(s, me, opp) ? 99 : end) : at; if ((this.arrow(s, me) || S.move(opp).shot) && this.held < FRESH) { me.t--; this.held++; } else if (me.t >= go) { me.t -= me.t > go ? 2 : 1; this.held++; me.breath -= HOLD_COST + .3; } }
    if (me.dead) return; if (m.k === 'stun' && i.held.guard) i.owe = true; this.save(s, me, opp); this.keep(s, me, opp); this.correct(me, i); const w = i.want; this.swift = !!w && !!w.swift;
    if (w) { const n = this.name(w, s, me, opp), v = n && me.d.mv[n]; if (!v) i.used(); else if (me.breath < v.cost) { if (S.can(me, opp, n) || this.breaks(me, v)) { this.tired = 30; i.used(); } } else if (S.begin(me, opp, n) || this.force(s, me, opp, n, v)) { this.new = { n: me.n, aim: w.aim, k: w.k, set: w.set, left: LATE }; if (v.k === 'step') this.whole = me.n; i.used(); i.nudge = 0; if (v.k !== 'parry') this.empty = false; } return; }
    this.walk(me, opp, i); }
  /* may he break off what he is doing for this move? For what the engine itself allows, see S.can */
  breaks(me, v) { const m = S.move(me), t = me.t, away = AWAY.test(v.k) || v.k === 'parry' || v.k === 'step'; if (me.dead || me.bound || me.stuck) return false; if (m.k === 'step') return true; if (m.k === 'idle') return !me.br || me.br.soft || away || this.halted === me.n; if (me.br) return false;
    if (m.k === 'parry') return v.k === 'parry' || v.k === 'step' ? t > m.act[1] : t >= m.act[0] || this.swift; if (m.k === 'atk') return away && v.k !== 'step' && t > m.act[1] + (m.total - m.act[1]) / 2; return AWAY.test(m.k) && t > m.total * .75; }
  /* begins a move the engine would not: one that breaks off another, or a roll or leap with too little ground for all of it (keep() stops him short) */
  force(s, me, opp, n, v) { if (!this.breaks(me, v) || v.k === 'step' && !this.fits(me, opp, n)) return false; me.breath = Math.max(0, me.breath - v.cost); S.enter(me, n, me.act !== 'idle' || !!me.br ? 1 : me.d.stance ? 2 : 0); return true; }
  fits(me, opp, n) { const c = S.clone(me); c.x = S.place(me); c.act = 'idle'; c.t = 0; c.br = null; return S.can(c, opp, n); }
  walk(me, opp, i) { const m = S.move(me), x = i.x || i.nudge, n = x > 0 ? 'stepF' : 'stepB';
    if (m.k === 'step') { if (x && m.travel * x > 0) { if (me.t > 1) i.nudge = 0; return; } if (!x && (me.t < TAP || this.whole === me.n)) return; S.enter(me, 'idle', 1); if (me.br) me.br.len = Math.min(me.br.len, HALT); this.halted = me.n; }
    if (!x) return; if (S.free(me) ? S.begin(me, opp, n) : this.breaks(me, me.d.mv[n]) && this.fits(me, opp, n) && (S.enter(me, n, 1), true)) { i.nudge = 0; } }
  /* W, Shift or E a moment after the click: the blow has only just begun, and goes to that line instead */
  correct(me, i) { const c = this.new; if (!c || c.n !== me.n || c.left-- <= 0 || c.k !== 'cut' || c.set || S.move(me).chain) return; let n = i.held.point ? this.thrust : c.aim === 0 && i.aim ? this.cut[i.aim] : null; if (/In$/.test(me.act) && n && me.d.mv[n + 'In']) n += 'In'; if (!n || n === me.act) return; const t = me.t; S.enter(me, n, 1); me.t = t; this.new = null; }
  keep(s, me, opp) { const m = S.move(me); if (!/^(roll|dash)$/.test(m.k)) { this.gap = null; return; } const f = me.face, at = S.place(me), far = (S.place(opp) - at) * f; if (this.gap === null || this.of2 !== me.n) { this.of2 = me.n; this.gap = Math.min(S.apart(me, opp), far); } if (m.travel > 0 && far < this.gap) me.x -= f * (this.gap - far); const p = S.place(me); if (Math.abs(p) > S.ARENA) me.x += Math.sign(p) * (S.ARENA - Math.abs(p)); }
  /* some blows are met only by a guard in motion: would letting it run on from here meet this one? */
  swing(s, me, opp) { const o = S.move(opp); if (o.k !== 'atk' || o.shot || o.line !== S.move(me).line || opp.t > o.act[1]) return false; const w = { t: s.t, a: S.clone(me), b: S.clone(opp), ev: [], shots: [], over: 0, last: 0 }; for (let k = 0; k < 14 && !w.over && !w.a.turned && w.a.act === me.act; k++) S.step(w, false); return !!w.a.turned; }
  /* a held guard goes to where the coming blow will be met: each place the drawn guard passes through is tried in a copy of the duel */
  meeting(s, me, opp) {
    const o = S.move(opp), m = S.move(me); if (o.k !== 'atk' || o.shot || o.line !== m.line || opp.t > o.act[1]) return null; const key = opp.n + ':' + (opp.t > o.act[0] - 5 ? 1 : 0) + me.n; if (this.met && this.met.key === key) return this.met.at;
    let at = null, near = 99; for (let t = m.act[0]; t < m.act[1] - 1; t++) { if (Math.abs(t - me.t) >= near) continue; const w = { t: s.t, a: S.clone(me), b: S.clone(opp), ev: [], shots: [], over: 0, last: 0 }; w.a.t = t; for (let k = 0; k < 50 && !w.over && !w.a.turned && w.a.act === me.act && w.b.n === opp.n && w.b.t <= o.act[1]; k++) { w.a.t = t - 1; S.step(w, false); } if (w.a.turned) { near = Math.abs(t - me.t); at = t; } }
    this.met = { key, at }; return at; }
  /* a fast short blade can pass a guard between two ticks. If the guard is up on the right line and the blow would still land, the guard has it */
  save(s, me, opp) { const o = S.move(opp), m = S.move(me); if (m.k !== 'parry' || me.br || me.turned || me.t < m.act[0] || me.t >= m.act[1] || o.k !== 'atk' || o.shot || o.crush || o.binds || o.line !== m.line || opp.br || opp.done || opp.t < o.act[0] - 3 || opp.t > o.act[1] + 2) return;
    const w = { t: s.t, a: S.clone(me), b: S.clone(opp), ev: [], shots: [], over: 0, last: 0 }; let hurt = false; for (let k = 0; k < 3 && !hurt; k++) { S.step(w, true); if (w.a.turned) return; hurt = w.ev.some(e => (e.e === 'wound' || e.e === 'kill' || e.e === 'graze') && e.who === 'a'); } if (!hurt) return;
    const A = S.blade(me)[1], B = S.blade(opp, o.off)[1]; opp.done = 2; me.turned = 1; s.last = s.t; opp.poise -= 26; const broke = opp.poise <= 0; if (broke) opp.poise = 70; S.enter(opp, broke ? 'broken' : 'reel', 1); this.saved = [{ e: 'deflect', who: 'b', on: 'a', m: o.name, p: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], gap: 0 }].concat(broke ? [{ e: 'break', who: 'b' }] : []); }
  /* after the tick: a guard that met its blow */
  turns(s) { if (this.saved) { s.ev.push(...this.saved); this.saved = null; } const f = s.b; if (!this.shake || s.over || !s.ev.some(e => e.e === 'deflect' && e.on === 'a')) return; const broke = s.ev.some(e => e.e === 'break' && e.who === 'b'); f.poise -= this.shake; if (broke || f.poise > 0) { f.poise = Math.max(1, f.poise); return; } f.poise = 70; S.enter(f, 'broken', 1); s.ev.push({ e: 'break', who: 'b' }); }
}
G.Player = Player;
})(typeof window !== 'undefined' ? window : globalThis);
