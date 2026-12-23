/* The archer's last act. She lets the bow go, draws her dagger, kneels very upright, turns the point to herself in both hands and falls forward.
   seppukuDagger: the bow has gone already. ...Arm: with her far arm hanging. lower, salute: what she does while the other one kneels (..Dag: with the dagger). */
(function () {
'use strict';
const K = (b, o) => Object.assign({}, b, o), ramp = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const act = (I, def, T0, one) => {
  const G = def.moves.guard.pose(0), draw = def.moves.draw, D = I.D, x = G.fF[0];
  const half = K(G, { px: 0, py: .52, lean: 8, head: 8, fF: [.24, 0, G.fF[2]], hB: [.26, .72, .30], sB: 402, hF: [.36, .60, .1] });
  const knees = K(half, { px: .0, py: .36, lean: 7, head: 8, fF: [.06, 0, G.fF[2]], fB: [-.44, 0, G.fB[2]], hB: [.28, .56, .30], sB: 396, hF: [.34, .46, .12] }), sit = K(knees, { py: .33, lean: 1, head: 2, cyaw: 56, hB: [.27, .50, .30], sB: 400, hF: [.30, .42, .14] });
  const at = (q, X, Y, a, o) => K(q, Object.assign({ hB: [X, Y, .30], sB: a, hF: [X + .02, Y - .05, .2], eB: [-.6, -1, .3], eF: [-.2, -1, -.2] }, o));
  const up = at(sit, .34, .66, 448, { head: 4 }), bow = at(sit, .33, .62, 450, { lean: 5, head: 20 }), turn = at(sit, .46, .64, 505, { eB: [-1, .1, .6], lean: 3, head: 10 }), aim = at(sit, .50, .56, 562, { eB: [-1, .5, .6], lean: 2, head: 10 }), breath = K(aim, { lean: -2, head: -6 });
  const into = at(sit, .36, .50, 560, { eB: [-1, .5, .6], lean: 9, head: 16 }), deep = at(sit, .34, .48, 560, { eB: [-1, .4, .6], lean: 17, head: 8 }), bent = at(sit, .36, .41, 556, { eB: [-1, .2, .6], px: .03, py: .33, lean: 34, head: 22 }), tip = at(sit, .40, .32, 542, { px: .05, py: .33, lean: 50, head: 18 });
  const F = 452, L = 472, m = I.flow([[0, G], [30, half], [56, knees], [90, sit], [116, sit], [146, up], [170, bow], [204, bow], [224, turn], [246, aim], [262, breath], [290, breath], [303, into, { e: 'a' }], [318, deep, { e: 'o' }], [362, K(deep, { lean: 21, head: 18 })], [424, bent], [F, tip, { e: 'a' }], [F + 80, tip]], { hold: 1, once: 1 }), go = m.pose, last = draw.pose(80).drop;
  return { ticks: T0 + F + 78, hold: 1, once: 1, fitted: 1, pose: t => { let q; if (t < T0) q = K(draw.pose(80 * Math.pow(t / T0, .9))); else { const s = t - T0; q = K(go(s), { dagger: 1, out: 1, empty: 1, near: 1, noBow: 1, held: 0, arrow: 0, open: 0, loose: 300, turn: 250, grip: 'Thrust', roll: 1 }); if (s < 8) q.grip = 'Guard';
    if (T0) { q.drop = last; delete q.noBow; } if (s >= 292) q.within = .15; if (s >= F) { const u = Math.min(1, (s - F) / (L - F)), v = u * u, b = s > L ? Math.sin(Math.min(1, (s - L) / 10) * Math.PI) : 0; q.dead = { x: .02, y: .17 * (1 - v), a: 42 * (1 - v) + 1.6 * b, air: Math.exp(-Math.max(0, s - L) / 9) }; } }
    if (one) q.slack = [4 + .2 * q.lean, 18 + .2 * q.lean, 1]; q.last = 1; return q; } }; };
const T0 = 110, WITH = { ticks: 638, in: T0 + 299, dies: T0 + 462, belly: .2 }, WITHOUT = { ticks: 528, in: 299, dies: 462, belly: .2 }, SHOW = { last: 0, helpless: 0, brk: 30, join: 30 };
Duel.last('archer', { pick: f => (/^dagger/.test(f.d.form) || f.d.wound && /arm|body/.test(f.d.wound) ? 'seppukuDagger' : 'seppuku') + (/arm/.test(f.d.wound || '') ? 'Arm' : ''),
  extra(I, def) { const M = def.moves; for (const n of ['seppuku', 'seppukuArm']) { M[n] = act(I, def, T0, /Arm/.test(n)); M[n.replace('ku', 'kuDagger').replace('kuDaggerDagger', 'kuDagger')] = act(I, def, 0, /Arm/.test(n)); }
    /* she stands up straight, the bow or the dagger low; then she bows and comes up again */
    const stand = (b, hands) => { const A = K(b, Object.assign({ py: .79, lean: 1, head: 2, fF: [b.fF[0] - .14, 0, b.fF[2]], fB: [b.fB[0] + .14, 0, b.fB[2]] }, hands)), B = K(A, { lean: 24, head: 14 }), f = (keys, n) => { const m = I.flow(keys); return { ticks: n, hold: 1, once: 1, fitted: 1, pose: t => { const q = m.pose(t); for (const k in b) if (q[k] === undefined || typeof b[k] === 'string') q[k] = b[k]; return q; } }; }; return [f([[0, b], [44, A], [60, A]], 60), f([[0, A], [46, B], [66, B], [120, A], [124, A]], 124)]; };
    [M.lower, M.salute] = stand(M.walkF.pose(0), {}); [M.lowerDag, M.saluteDag] = stand(M.guard.pose(0), { hB: [.10, .72, .30], sB: 312, hF: [.22, .70, .02] }); },
  moves: { seppuku: WITH, seppukuArm: WITH, seppukuDagger: WITHOUT, seppukuDaggerArm: WITHOUT, lower: K(SHOW, { ticks: 60 }), salute: K(SHOW, { ticks: 124 }), lowerDag: K(SHOW, { ticks: 60 }), saluteDag: K(SHOW, { ticks: 124 }) } });
for (const [n, F] of Object.entries(Duel.fighters.archer.forms)) if (/^dagger/.test(n)) { F.moves.lower = F.moves.lowerDag; F.moves.salute = F.moves.saluteDag; }
})();
