/* The Sword Saint: what makes a duel flow, as in the original first version. Loaded after base.js, before the fighters. FLOW.md explains it.
   1. tempo: how quickly a fighter plays the drawings he has. { wind, rec, stun, walk } multiply the ticks before a blow lands, after it, off balance after the first shock, and of one stride.
   2. carry: blows that take him forward. For each move named there he also gets <move>In: the same cut, but the back foot is gathered first and he recovers up to his front foot, instead of sliding back to where he began.
   3. strides (baking only): the walk. The hips never stop; the feet take turns and stand still while they carry him, so one stride runs into the next. */
(function (G) {
'use strict';
const D = G.Duel, add = D.fighter, TEMPO = { wind: .88, rec: .74, stun: .72, walk: 1.4 };
/* stretch the ticks from `from` on by k */
const from = (m, a, k) => { const f = g => g <= a ? g : Math.round(a + (g - a) * k); m.warp = m.warp.map(([g, d]) => [f(g), d]); if (m.act) m.act = m.act.map(f); };
/* the ticks before the blow: the edge stays live for as long as before */
const wind = (m, k) => { const a = m.act[0], by = a - Math.round(a * k); m.warp = m.warp.map(([g, d]) => [g <= a ? Math.round(g * k) : g - by, d]); m.act = m.act.map(g => g - by); };
const pace = (m, T) => { m.warp = m.warp.map(w => w.slice());
  if (m.k === 'atk' && !m.shot) { if (T.wind !== 1) wind(m, T.wind); from(m, m.act[1] + 2, T.rec); }
  else if (m.k === 'step') from(m, 0, T.walk);
  else if (m.k === 'stun' && !m.hold) from(m, 8, T.stun); };
D.fighter = (id, def) => { const T = Object.assign({}, TEMPO, def.tempo);
  for (const n in def.moves) if (def.moves[n].k !== 'show') def.moves[n] = Object.assign({}, def.moves[n], { src: def.moves[n].src || n });
  for (const F of Object.values(def.forms || {})) for (const n in F.moves) F.moves[n] = Object.assign({}, F.moves[n], { src: F.moves[n].src || n });
  for (const F of [def, ...Object.values(def.forms || {})]) for (const n in F.moves) pace(F.moves[n], T);
  for (const n of def.carry || []) { const m = def.moves[n]; def.moves[n + 'In'] = Object.assign({}, m, { src: m.src + 'In', carries: m.src, cost: m.cost + 2, brk: m.brk }); }
  add(id, def); };
/* special moves keep their own wind-up; what follows the blow has the fighter's own pace. A move may set its own rec */
const special = D.special; D.special = (id, x) => { const T = Object.assign({}, TEMPO, D.fighters[id].tempo, { wind: 1 }); for (const n in x.moves) { const m = x.moves[n]; pace(m, Object.assign({}, T, m.rec && { rec: m.rec })); } special(id, x); };

const ease = (a, b, t) => { const r = Math.min(1, Math.max(0, (t - a) / (b - a))); return r * r * (3 - 2 * r); };
/* the same cut, carried forward by the length of its own lunge */
D.carried = (mv, act, unit = 1) => { const T = mv.ticks, x = t => mv.pose(t).fF[0], x0 = x(0); let h = 0; for (let t = 1; t <= act[1]; t++) if (x(t) > x(h) + .002) h = t;
  const top = mv.pose(h), c = top.fF[0] - x0; if (c < .15) return null; const need = Math.max(c, .3), more = need - c, x0px = mv.pose(0).px, k = Math.max(.35, Math.min(.7, 1 - (top.px - x0px) / need)), g0 = h * .08, g1 = h * .66;
  return { ticks: T, travel: need * unit, hit: mv.hit, pose: t => { const q = Object.assign({}, mv.pose(t)), u = ease(g0, g1, t), y = u > 0 && u < 1 ? Math.sqrt(Math.sin(Math.PI * u)) * .05 : 0, s = need * (k * ease(g0, h, t) + (1 - k) * ease(h + 2, T * .9, t));
      q.px = t <= h ? q.px + s : (top.px + need * k) + (x0px + need - top.px - need * k) * ease(h, T * .85, t); q.fB = [q.fB[0] + need * u, q.fB[1] + y, q.fB[2]]; q.fF = t < h ? [q.fF[0] + more * ease(h * .5, h, t), q.fF[1], q.fF[2]] : [x0 + need, top.fF[1], q.fF[2]]; return q; } }; };
/* a cut drives him back: the rear foot catches him first, then the front one follows */
D.driven = (mv, far, unit = 1) => { const T = mv.ticks, d = far / unit; return Object.assign({}, mv, { travel: -far, pose: t => { const q = Object.assign({}, mv.pose(t)), hop = u => u > 0 && u < 1 ? Math.sqrt(Math.sin(Math.PI * u)) * .045 : 0, b = ease(2, T * .4, t), f = ease(T * .34, T * .86, t); q.px -= d * ease(1, T * .7, t); q.fB = [q.fB[0] - d * b, q.fB[1] + hop(b), q.fB[2]]; q.fF = [q.fF[0] - d * f, q.fF[1] + hop(f), q.fF[2]]; return q; } }); };
D.stride = (mv, unit = 1) => { const T = mv.ticks, g = mv.pose(0), d = mv.travel / unit, one = d > 0 ? 'fF' : 'fB', two = d > 0 ? 'fB' : 'fF';
  const foot = (k, u) => { const p = g[k], e = ease(0, 1, u); return [p[0] + d * e, p[1] + (u > 0 && u < 1 ? Math.sqrt(Math.sin(Math.PI * u)) * .035 : 0), p[2]]; };
  return { ticks: T, travel: mv.travel, walk: 1, pose: t => { const u = Math.min(1, Math.max(0, t / T)), w = Math.sin(2 * Math.PI * u), b = (1 - Math.cos(4 * Math.PI * u)) / 2, q = Object.assign({}, g); q.px += d * u; q.py -= .012 * b; q.lean += 1.2 * Math.sign(d) * (1 - Math.cos(2 * Math.PI * u)) / 2; if (typeof q.cyaw === 'number') q.cyaw += 2.5 * w; q[one] = foot(one, Math.min(1, u / .54)); q[two] = foot(two, Math.max(0, (u - .46) / .54)); return q; } }; };
/* called when baking, after extra() and before the wounded twins are made */
D.strides = (def, duel) => { const all = D.flat(duel); for (const n in all) { const m = all[n], mv = def.moves[m.src]; if (m.lame) continue;
  if (m.carries) { const b = def.moves[m.carries], w = D.warpMap(m.warp), c = b && !b.travel && D.carried(b, [0, Math.round(w[m.act[1]])], def.unit); if (c) def.moves[m.src] = c; }
  else if (n === 'hurt' && mv && !mv.travel && !duel.ownStride) def.moves[m.src] = D.driven(mv, .5, def.unit);
  else if (m.k === 'step' && mv && !mv.walk && !duel.ownStride) def.moves[m.src] = D.stride(mv, def.unit); } };
})(typeof window !== 'undefined' ? window : globalThis);
