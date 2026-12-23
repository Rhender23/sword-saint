/* Musashi's last act. He sinks to his knees, lays the long sword down before him, takes the short one in both hands, turns the point to himself and falls forward over it.
   seppukuArm: the same with his left arm gone: the long sword slips from his hand where he kneels, and the right hand does the rest. */
(function () {
'use strict';
const act = (I, def, one) => {
  const K = (b, o) => Object.assign({}, b, o), G = K(def.poses.guard, { tF: 0, tB: 0 }), D = Math.PI / 180, B0 = a => [-Math.sin(a * D), Math.cos(a * D), 0];
  /* on both knees, then back on his heels */
  const legs = (px, py) => ({ px, py, fF: [px - .47, 0, -.1], fB: [px - .52, 0, .14], rF: -72, rB: -72 });
  const drop = K(G, { px: -.03, py: .515, lean: 9, cyaw: 66, pyaw: 56, head: 10, look: 22, hF: [.5, .6, -.25], sF: -6, hB: [-.2, .56, .4], sB: -34, rB: -56 });
  const knees = K(G, Object.assign(legs(.08, .47), { lean: 6, cyaw: 60, pyaw: 50, head: 12, look: 22, hF: [.48, .5, -.26], sF: -14, hB: [-.06, .46, .4], sB: -28 }));
  const heels = K(knees, Object.assign(legs(.02, .29), { lean: 6, head: 14, hF: [.5, .32, -.28], sF: -8, hB: [.02, .34, .4], sB: -14 }));
  const lay = K(heels, { px: .06, py: .31, lean: 42, head: 10, hF: [.56, .075, -.3], sF: 0, hB: [.16, .2, .4], sB: -8 });
  const calm = K(heels, { lean: 3, head: 4, look: 18, cyaw: 56, hF: [.3, .3, -.2], sF: 60, hB: [.3, .36, .3], sB: 20 });
  /* g: how far up the blade the right hand is; the left one follows .11 behind it */
  const both = (q, x, y, a, g) => { const c = Math.cos(a * D), n = Math.sin(a * D), b = Math.max(-.085, g - .11) - g; return K(q, { hB: [x, y, .2], sB: a, zB: 0, hF: one ? [.24, .24, -.24] : [x + c * b, y + n * b, .17], sF: a, zF: 0, up: g }); };
  const up = both(K(calm, { lean: 2, head: 14 }), .34, .46, 88, 0), slid = both(K(calm, { lean: 4, head: 16 }), .35, .6, 90, .43), turn = both(K(calm, { lean: 7, head: 14 }), .4, .46, 132, .43), out = both(K(calm, { lean: 8, head: 14 }), .43, .35, 176, .43), breath = both(K(calm, { lean: 3, head: -2 }), .43, .36, 176, .43);
  const into = both(K(calm, { lean: 15, head: 20 }), .34, .35, 177, .43), deep = both(K(calm, { lean: 24, head: 8 }), .31, .35, 178, .43), bent = both(K(calm, { px: .06, py: .3, lean: 55, head: 26 }), .34, .27, 180, .43), down = both(K(calm, { px: .1, py: .3, lean: 90, head: 34 }), .34, .11, 182, .43);
  for (const q of [drop, knees, heels, lay, calm, up, slid, turn, out, breath, into, deep, bent, down]) Object.assign(q, { eF: [-.15, -1, -.25], eB: [-.45, -1, .35] }); G.eF = [.1, -1, -.5]; G.eB = [-.8, -.2, .6];
  for (const q of [G, drop, knees, heels, lay, calm]) q.up = 0;
  const m = I.flow([[0, G], [26, drop], [48, knees], [84, heels], [118, lay], [132, lay], [172, calm], [200, up], [230, up], [256, slid], [274, turn], [292, out], [308, breath], [346, breath], [358, into, { e: 'a' }], [372, deep, { e: 'o' }], [412, K(deep, { lean: 28, head: 18 })], [460, bent], [484, down, { e: 'a' }], [490, K(down, { py: .305 }), { e: 'o' }], [498, down], [530, down]], { hold: 1, once: 1 });
  const go = m.pose, LET = 126, ramp = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }; let at = null;
  m.pose = t => { const q = go(t); q.last = 1; if (t >= LET) { at = at || go(LET); q.laid = [at.px + at.hF[0], at.hF[1] - .012 * ramp(LET, LET + 10, t), at.hF[2], at.sF, ramp(LET, LET + 12, t)]; q.empty = 1; }
    if (t < 188) delete q.up; if (t >= 346) q.inside = 1; q.furl = ramp(204, 262, t); const u = q.turned = ramp(258, 284, t), a = q.sB; if (u > 0) { q.dB = [Math.cos(a * D), Math.sin(a * D), 0]; q.bB = [B0(a)[0] * (1 - 2 * u), B0(a)[1] * (1 - 2 * u), Math.sin(Math.PI * u) + .001]; } return q; };
  m.fitted = 1; return m; };   // elbows are given above
Duel.last('musashi', { pick: f => f.d.wound && /^arm/.test(f.d.wound) ? 'seppukuArm' : 'seppuku', extra(I, def) { def.moves.seppuku = act(I, def, 0); def.moves.seppukuArm = act(I, def, 1); },
  moves: { seppuku: { ticks: 530, in: 354, dies: 480 }, seppukuArm: { ticks: 530, in: 354, dies: 480 } } });
})();
