/* Baking only: draws a wounded man. Each posture of fighters/<id>/injury.js is laid over the moves he already has, so every drawn move gets a wounded twin called <move>_<posture>.
   posture.adj(q, t, move, m) returns the changed pose; posture.draw(I, def) may give whole new moves instead (a one-handed cut, a limping step).
   Every twin starts and ends in the same wounded guard, because the same change is laid over the guard itself. */
(function (G) {
'use strict';
const D = G.Duel;
const RAD = Math.PI / 180, rot = (v, a) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
/* ---- shared by all wounded sheets ---- */
const num = v => typeof v === 'number', wave = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const memo = new WeakMap(), once = (m, key, make) => { let c = memo.get(m); if (!c) memo.set(m, c = {}); return c[key] || (c[key] = make()); }, every = (m, f) => Array.from({ length: m.ticks + 1 }, (_, t) => f(m.pose(t), t));
/* The lame leg. It is the rear one, and he tows it: the toes stay where they are until the leg is stretched, then they are dragged after the hips; going back they are pushed along.
   m: the healthy move. foot: the length of the leg, how high the ankle is over the toes and how far the hip lies behind the ankle, and unit: metres to one of his pose numbers (D.footOf(rB) for bodies made of numbers). read(q): [place of the hips, height of the hips], as the wounded pose will have them. Returns how far from the start the toes are at every tick. h: his size, 1 for 1.75 m */
D.footOf = tip => { const a = -tip * Math.PI / 180, lift = .208 * Math.sin(a) + .085 * Math.cos(a), back = .234 - .208 * Math.cos(a) + .085 * Math.sin(a); return { len: .825, lift, back }; }; /* where the ankle is, over toes on the ground */
D.tow = (m, name, h, foot, read) => once(m, 'tow' + name, () => { const { len, lift, back } = foot; const P = every(m, read), T = m.ticks, far = y => Math.sqrt(Math.max(.05, len ** 2 - (Math.max(.3, y) - lift) ** 2)) * h + back * h, x = [P[0][0] - .94 * far(P[0][1])], d0 = P[0][0] - x[0], end = x[0] + (m.travel || 0) / (foot.unit || 1);
  for (let t = 1; t <= T; t++) { const [p, y] = P[t], most = far(y); x.push(Math.min(Math.max(x[t - 1], p - most), p - .72 * d0)); }
  const miss = m.loop ? 0 : end - x[T], from = T * .45; return x.map((v, t) => v + miss * wave(from, T, t)); });
/* The slack arm: a pendulum of two parts on a moving shoulder. shoulder(q): where the shoulder is, in metres. Returns [upper arm, forearm] in degrees from straight down for every tick; it starts and ends at rest */
const A0 = 7, B0 = 15;
D.dangle = (m, name, shoulder) => once(m, 'arm' + name, () => { const T = m.ticks; if (m.loop) return Array.from({ length: T + 1 }, (_, t) => { const s = Math.sin(t / T * 2 * Math.PI), c = Math.sin(t / T * 4 * Math.PI); return [A0 + 3 * s + 1.5 * c, B0 + 5 * Math.sin(t / T * 2 * Math.PI - .7) + 3.2 + 2 * c]; });
  const X = every(m, shoulder), R = 180 / Math.PI, at = t => X[Math.max(0, Math.min(T, t))], out = [[A0, B0 ]]; let a = A0, b = B0, va = 0, vb = 0;
  for (let t = 1; t <= T; t++) { const acc = Math.max(-26, Math.min(26, (at(t + 2) - 2 * at(t) + at(t - 2)) / 4 * 3600)); for (let i = 0; i < 4; i++) { const dt = 1 / 240; va += (-(a - A0) * 34 - acc * 1.9 * R * .35 - va * 4.2) * dt; a += va * dt; vb += (-(b - a - (B0 - A0)) * 55 - va * 1.5 - acc * .8 * R * .35 - vb * 5) * dt; b += vb * dt; if (a > 48) { a = 48; va = Math.min(0, va); } if (a < -30) { a = -30; va = Math.max(0, va); } if (b < a + 1) { b = a + 1; vb = Math.max(va, vb); } if (b > a + 55) { b = a + 55; vb = Math.min(va, vb); } } out.push([a, b]); }
  return out.map(([a, b], t) => { const k = 1 - wave(T * .7, T, t); return [A0 + (a - A0) * k, B0 + (b - B0) * k]; }); });
/* where a shoulder is, near enough for the swing */
D.shoulder = q => q.px + .435 * Math.sin((q.lean || 0) * Math.PI / 180);
/* the arm hangs: the pose with its field `slack`. k: how far it has dropped */
D.slack = (q, t, m, k = 1, where = D.shoulder) => Object.assign({}, q, { slack: [...D.dangle(m, '', where)[Math.max(0, Math.min(m.ticks, Math.round(t)))], k] });
/* 1 while he stands in his guard, 0 far out in a blow: he slumps when he rests, but a blow still goes where he means it */
D.calm = (m, q) => { const g = once(m, 'calm', () => m.pose(0)); let d = 0; for (const k of ['hF', 'hB']) if (q[k]) d = Math.max(d, Math.hypot(q[k][0] - g[k][0], q[k][1] - g[k][1])); return 1 - wave(.06, .34, Math.max(d, Math.abs(q.py - g.py) * 2)); };
/* how far into the sinking of a step he is: the bad leg gives way as soon as it has to carry him */
D.sink = (m, t, s) => /^step|^dash/.test(s) ? Math.sin(Math.PI * Math.min(1, t / m.ticks / .66)) ** 2 /* starts at once: a hurt man's step must answer the press as fast as a whole one's */ : 0;
/* lays the lame leg over a pose made of numbers (px, py, lean, fB). o: { px, py, lean, head, dip, tip, name } */
D.lameLeg = (q, t, s, m, h, o = {}) => { const px0 = o.px === undefined ? .09 : o.px, on = r => px0 - (o.hold === undefined ? .16 : o.hold) * (1 - D.calm(m, r)) /* the bad leg cannot drive him into a blow: he comes less far */, px = on(q), py = o.py === undefined ? -.03 : o.py, dip = o.dip || .055, tip = o.tip || -47, low = (r, u) => r.py + py - dip * D.sink(m, u, s), c = D.calm(m, q), k = D.sink(m, t, s), x = D.tow(m, o.name || '', h, o.foot || D.footOf(tip), (r, u) => [r.px + on(r), low(r, u)])[Math.max(0, Math.min(m.ticks, Math.round(t)))];
  const w = D.lay(q, { px, py: py - dip * k, lean: (o.lean === undefined ? 12 : o.lean) * (.45 + .55 * c) + (s === 'stepB' ? -10 : 9) * k /* going back he is pulled upright */, head: (o.head === undefined ? 6 : o.head) * (.3 + .7 * c) + 5 * k }); w.fB = [x, o.lift || 0, q.fB[2]]; w.rB = tip - 5 * k; w.drag = 1; return w; };
/* adds numbers to a pose: a list for places, a number for angles. `sF` also turns a weapon that is given as a direction. */
D.lay = (q, add) => { const o = Object.assign({}, q); for (const k in add) { const v = add[k]; if (k === 'sF' && q.dF) { o.dF = rot(q.dF, v); if (q.bF) o.bF = rot(q.bF, v); } else if (Array.isArray(v)) o[k] = q[k].map((n, i) => n + v[i]); else o[k] = (q[k] || 0) + v; } return o; };
D.limp = (I, def, id) => { const inj = D.injuries && D.injuries[id]; if (!inj) return;
  const duel = D.fighters[id]; for (const name in inj.postures) { const P = inj.postures[name], { p, F } = D.base(duel, name), own = P.draw ? P.draw(I, def) : {}; for (const n in P.moves) { const s = P.moves[n].src || F.moves[n] && F.moves[n].src || n, key = s + '_' + p; if (def.moves[key]) continue;
    if (own[s]) { def.moves[key] = own[s]; continue; } const base = def.moves[s]; if (!base) continue; def.moves[key] = Object.assign({}, base, { pose: t => P.adj(base.pose(t), t, s, base) }); } } };
})(typeof window !== 'undefined' ? window : globalThis);
