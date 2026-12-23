/* The giant's last act. He comes down on both knees like a wall, lays the great sword before him, takes a short blade in both fists, and does not fall: he sinks into his armour and stays there with his head down.
   seppukuArm: the same with his near arm hanging. */
(function () {
'use strict';
const act = (I, def, one) => {
  const K = (b, o) => Object.assign({}, b, o), D = I.D, H = 2.4 / 1.75, G = def.poses.guard, P = def.moves.kneel.pose(40), LET = 124, line = a => ({ dF: [Math.cos(a * D), Math.sin(a * D), 0], bF: [-Math.sin(a * D), Math.cos(a * D), 0] });
  const E = { eF: [-.3, -1, -.4], eB: [-.7, -1, .5] }, knees = K(P, Object.assign({ py: .49, lean: 18, head: 14, hF: [.44, .60, .06] }, E)), sit = K(knees, { py: .47, lean: 6, head: 8, hF: [.42, .50, .06] });
  const lay = K(sit, { py: .43, lean: 66, head: -6, hF: [.60, .07, .06] }), calm = K(sit, { lean: 3, head: 2, hF: [.30, .46, .06] }), take = K(sit, { lean: 8, head: 16, hF: [.22, .47, .06] }), show = K(sit, { lean: 4, head: 6, hF: [.42, .66, .06] }), bow = K(show, { lean: 9, head: 24, hF: [.40, .62, .06] });
  const turn = K(show, { lean: 7, head: 12, hF: [.52, .60, .06] }), aim = K(show, { lean: 5, head: 12, hF: [.55, .50, .06] }), breath = K(aim, { lean: 1, head: -6 }), into = K(aim, { lean: 11, head: 14, hF: [.37, .47, .06] }), deep = K(into, { lean: 20, head: 8, hF: [.34, .46, .06] }), sink = K(deep, { py: .455, lean: 30, head: 30, hF: [.36, .42, .06] }), dead = K(sink, { py: .43, lean: 42, head: 48, hF: [.38, .37, .06] });
  const m = I.flow([[0, G], [30, K(knees, { py: .47, lean: 24 })], [44, knees], [78, sit], [112, lay], [LET + 6, lay], [160, calm], [172, take], [180, take], [206, show], [230, bow], [264, bow], [284, turn], [304, aim], [320, breath], [346, breath], [360, into, { e: 'a' }], [376, deep, { e: 'o' }], [418, K(deep, { lean: 19, head: 18 })], [464, sink], [490, dead, { e: 'a' }], [498, K(dead, { py: .435, lean: 40 }), { e: 'o' }], [508, dead], [530, dead]], { hold: 1, once: 1 }), go = m.pose;
  const ramp = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (L, t) => { let i = 0; while (i < L.length - 2 && t >= L[i + 1][0]) i++; return L[i][1] + (L[i + 1][1] - L[i][1]) * ramp(L[i][0], L[i + 1][0], t); };
  const SW = [[0, 50], [30, 4], [78, -6], [112, 0], [530, 0]], KN = [[172, 20], [206, 84], [264, 87], [304, 179], [530, 180]];
  let at = null; m.pose = t => { const q = go(t); q.last = 1; Object.assign(q, line(mix(SW, t))); if (t >= LET) { at = at || I.skeleton(Object.assign(go(LET), line(0), one ? { slack: [0, 20, 1] } : {}), def.sheet); const g = one ? at.grip : at.gR, u = Math.min(1, (t - LET) / 12); q.laid = [g[0], g[1] + (.05 - g[1]) * u * u, 0, ramp(LET, LET + 14, t)]; const a = t < 172 ? 20 * ramp(LET, 160, t) : mix(KN, t); q.fists = [a, 1 - 2 * ramp(272, 298, t)]; Object.assign(q, line(a)); }
    if (t >= 174) q.knife = [q.fists[0], ramp(176, 202, t), .19 * ramp(264, 292, t), q.fists[1]]; if (t >= 348) q.within = .30; if (one) { q.limp = 1; q.slack = [4 + .2 * q.lean, 18 + .2 * q.lean, 1]; } return q; };
  m.fitted = 1; return m; };
Duel.last('giant', { pick: f => f.d.wound && /^arm/.test(f.d.wound) ? 'seppukuArm' : 'seppuku', extra(I, def) { def.moves.seppuku = act(I, def, 0); def.moves.seppukuArm = act(I, def, 1); },
  moves: { seppuku: { ticks: 530, in: 356, dies: 488, belly: .4 }, seppukuArm: { ticks: 530, in: 356, dies: 488, belly: .4 } } });
})();
