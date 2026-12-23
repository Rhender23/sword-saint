/* The last act: a man who gives up kneels and ends it himself, and the other lowers his weapon and bows when it is over. Each fighter has his own in fighters/<id>/seppuku.js, loaded after his other files:
   Duel.last(id, { moves: { seppuku: { ticks, in: the tick at which the point goes in, dies: the tick at which he is dead }, ... }, pick(f): which of them a man so wounded can still do, extra(I, def): the drawings }).
   All ticks are ticks of the duel. Every sheet of his (wounded, stance, dagger) gets the same moves.
   Last.giveUp(s, f): he does it now, whatever he is doing. Last.step runs in every tick of the duel (sim.js). s.mine: 'a' or 'b' is held by a person, who alone decides; any other man may choose it himself when he is crippled, and mostly does not.
   He can still be struck down on his knees. A mind (brain.js) never does that. */
(function (G) {
'use strict';
const D = G.Duel, IN = 26, WAIT = 70, KNEELS = .4, ARMS = .35, S = () => G.Sim;
D.last = (id, x) => { const def = D.fighters[id], was = def.extra; def.last = x.pick || (() => 'seppuku'); for (const n in x.moves) { const m = Object.assign({ k: 'show', src: n, last: 1, warp: [[0, 0], [x.moves[n].ticks, x.moves[n].ticks / 2]], hold: 1, helpless: 1, brk: IN, join: IN }, x.moves[n]); for (const F of [def, ...Object.values(def.forms || {})]) F.moves[n] = m; }
  def.extra = (I, d) => { was(I, d); x.extra(I, d); /* slow moves: every second drawing is kept, and the page draws the ones between */ for (const n in x.moves) { const m = d.moves[n], p = m.pose; if (!m.slow) d.moves[n] = Object.assign({}, m, { slow: 1, ticks: x.moves[n].ticks / 2, pose: t => p(t * 2) }); } }; };
/* the bow each man makes before a duel, played backwards and stopped: out of his guard to stand upright with his weapon down; later the bow itself */
const made = (d, n, warp) => { if (d.mv[n]) return d.mv[n]; /* his own */ const b = d.mv.bow; if (!b || d.wound) return null; return (d.mv[n] = Object.assign({}, b, { name: n, key: D.keyOf(d.form, n), warp, map: D.warpMap(warp), total: warp[warp.length - 1][0], hold: 1, brk: 12, join: 12 })); };
/* the monk stands with his spear levelled, so he keeps its point down */
const lower = d => made(d, 'lower', d.id === 'monk' ? [[0, 124], [30, 94], [60, 62], [62, 60]] : [[0, 124], [44, 94], [46, 92]]), salute = d => made(d, 'salute', d.id === 'monk' ? [[0, 60], [40, 92], [80, 60], [82, 58]] : [[0, 92], [46, 62], [74, 46], [124, 12]]);
/* what he throws for himself, apart from the dice of the blows */
const dice = (s, f) => D.rng(((s.seed || 1) * 31 + f.n * 7919 + (f.face > 0 ? 1 : 2)) | 0)();
const who = f => f.face > 0 ? 'a' : 'b';
G.Last = {
  on: f => !!S().move(f).last,
  giveUp(s, f) { const n = f.d.def.last && f.d.def.last(f), o = f === s.a ? s.b : s.a; if (s.over || f.dead || o.dead || !f.d.mv[n] || this.on(f) || this.on(o)) return false; f.towN = 0; const m = S().move(o); /* a blow not yet on its way is held back */ if (s.mine !== who(o) && m.k === 'atk' && o.t < m.act[0] - 2) S().enter(o, 'idle', 1); S().enter(f, n, 1); s.last = s.t; return true; },
  /* crippled: down on his knees for a while, or both arms gone (or both legs, if he is one who does not go down on his knees). He is asked once each time it comes to that */
  tired(s, f) { const m = S().move(f); return f.act === 'kneel' && f.legs >= 2 ? (s.knelt = s.kneels === f.n ? s.knelt + 1 : 0, s.kneels = f.n, s.knelt === WAIT) && dice(s, f) < KNEELS : m.k === 'idle' && (f.arms >= 2 || f.legs >= 2 && !f.d.mv.kneel) && !f.br && s.asked !== who(f) ? (s.asked = who(f), dice(s, f) < ARMS) : false; },
  step(s, live) { for (const [f, o] of [[s.a, s.b], [s.b, s.a]]) { const m = S().move(f);
    if (m.last) { s.last = s.t; if (!o.dead && S().move(o).k === 'idle' && !o.br && f.t > 20 && lower(o.d) && !(s.mine === who(o) && !f.dead)) S().enter(o, 'lower', 1);
      if (!live || f.br) continue; const at = [f.x + f.face * (m.belly || .15), .3]; if (f.t === m.in) s.ev.push({ e: 'pierce', who: who(f), p: at });
      if (f.t === m.dies && !s.over) { f.dead = 1; s.over = 1; s.ev.push({ e: 'gone', who: who(f), p: at }); s.gone = 0; } if (f.dead) { s.gone++; if (s.gone % 9 === 0 && s.gone < 130) s.ev.push({ e: 'seep', who: who(f), p: at, n: s.gone / 9 }); if (s.gone === 70 && o.act === 'lower') { salute(o.d); S().enter(o, 'salute', 1); } } }
    else if (live && !s.over && s.mine !== who(f) && f.d.def.last && this.tired(s, f)) this.giveUp(s, f); } },
};
})(typeof window !== 'undefined' ? window : globalThis);
