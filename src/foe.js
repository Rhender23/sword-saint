/* The engine's own mind, with a rhythm a person can read: after a blow of his own, and at the opening, he takes a moment before the next.
   mercy: how often he lets a man who has lost his balance find it again.
   least: the shortest wind-up a blow may have, in ticks. A quicker one is slowed evenly from its first tick, with no stop in it that gives it away.
   rest: ticks between his attacks. He still guards, steps and gets away while he waits, and he does not wait to finish a man who is down or off balance. */
(function (G) {
'use strict';
const S = G.Sim, PATIENCE = 300, SHY = 300, CHAIN = 420;   // CHAIN: ticks before he may throw the chain again. SHY: the longest he goes without a blow of his own
class Foe extends G.Brain {
  constructor(d, seed, o) { super(d, seed, { sims: o.sims }); this.rest = o.rest || 0; this.until = 40 + this.rest * .7; this.blow = -1; this.mercy = o.mercy || 0; this.threw = 0; this.least = o.least || 0; this.owed = 0; }
  /* think, but with no blow to choose from; or, with only, with every blow but the chain */
  hold(s, me, opp, only) { const can = S.can, bars = m => m && (only ? m.binds || m.looks && me.d.mv[m.looks].binds : /^(atk|feint)$/.test(m.k)); S.can = (f, o, n) => !(f === me && bars(f.d.mv[n])) && can(f, o, n); try { super.think(s, me, opp); } finally { S.can = can; } }
  /* when neither has struck for a while he stops weighing it and comes */
  come(s, me, opp) { const far = Math.abs(S.place(opp) - S.place(me)), l = me.d.attacks.filter(n => far < me.d.mv[n].reach + .1 && !(me.d.mv[n].binds && s.t < this.threw) && S.can(me, opp, n)); const sw = (me.d.switches || []).find(n => me.d.mv[n].when(far, me, opp) > 0 && S.can(me, opp, n)); if (l.length) S.begin(me, opp, l[this.r() * l.length | 0]); else if (sw) S.begin(me, opp, sw); else for (const n of far > S.apart(me, opp) + .2 ? ['stepF', 'dashF', 'stepB'] : ['stepB', 'stepF']) if (me.d.mv[n] && S.begin(me, opp, n)) return;
    if (S.free(me) && !l.length) for (const n of me.d.attacks) { const m = me.d.mv[n], min = m.min; if (!min || far >= m.reach) continue; m.min = 0; const went = S.begin(me, opp, n); m.min = min; if (went) return; } }   // his back to the edge and too close for his long weapon: he strikes anyway, or he would stand there for good
  think(s, me, opp) { if (G.Last.on(me) || G.Last.on(opp)) return; if (S.move(opp).k === 'atk') this.struck = s.t; const m = S.move(me); if ((m.k === 'atk' || m.k === 'feint') && this.blow !== me.n) { this.blow = me.n; this.struck = this.mine = s.t; if (m.binds) this.threw = s.t + CHAIN; this.until = s.t + m.total + this.rest * (.6 + .8 * this.r()); }
    const l = m.looks ? me.d.mv[m.looks] : m; if (!me.br && !me.dead && l.k === 'atk' && l.act[0] < this.least && me.t > 1 && me.t < l.act[0]) { this.owed += 1 - l.act[0] / this.least; if (this.owed >= 1) { this.owed--; me.t--; } } else this.owed = 0;
    if ((s.t - (this.struck || 0) > PATIENCE || s.t - (this.mine || 0) > SHY) && S.free(me) && !opp.dead) { this.come(s, me, opp); return; }
    if (S.isHelpless(opp) && this.fallen !== opp.n) { this.fallen = opp.n; this.spares = !S.move(opp).hold && this.r() < this.mercy; }
    if (s.t < this.until && !S.isHelpless(opp) && !S.move(opp).hold || this.spares && this.fallen === opp.n) this.hold(s, me, opp); else if (s.t < this.threw) this.hold(s, me, opp, true); else super.think(s, me, opp); }
}
G.Foe = Foe;
})(typeof window !== 'undefined' ? window : globalThis);
