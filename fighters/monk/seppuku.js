/* The monk's last act. On his knees he stands the spear before him and bows his head to it; then its foot runs out ahead of him while his hands climb to the spear head, and he leans into the point. The shaft holds him up when he is dead.
   seppukuArm: the same with his far arm gone, hanging. */
(function () {
'use strict';
const act = (I, def, one) => {
  const K = (b, o) => Object.assign({}, b, o), H = 1.9 / 1.75, R = 180 / Math.PI, G = K(def.poses.guard, { slide: 0, shaft: def.poses.guard.sB, far: 1.2 }), X = .02;
  /* on both knees; far: metres from the near hand to the far one along the shaft; hands stand level round it */
  const knees = (px, py, o) => K(G, Object.assign({ px, py, cyaw: 60, pyaw: 50, fF: [px - .14, 0, -.06], fB: [px - .66, 0, .32], rF: -50, rB: -55, hang: .7, press: 1, zB: 0, zF: 0, eB: [-.6, -1, .5], eF: [-.2, -1, -.3] }, o));
  const half = K(G, { px: X, py: .56, lean: 18, head: 8, sB: -6, shaft: -6, far: 1.1, hang: .5 });
  const down = knees(X, .445, { lean: 14, head: 14, hB: [-.10, .68, .34], sB: -13, shaft: -13, far: 1 });
  const lift = knees(X, .44, { lean: 6, head: 4, hB: [.20, .66, .30], sB: 0, shaft: 42, slide: .28, far: .5 });
  const stood = knees(X, .43, { lean: 4, head: 4, hB: [.42, .72, .26], sB: 0, shaft: 90, slide: .55, far: .26 });
  const pray = K(stood, { lean: 11, head: 26, py: .425 });
  const climb = K(stood, { lean: 5, head: 8, hB: [.44, .66, .26], shaft: 150, slide: 1.35, far: .2 }), set = K(stood, { lean: 5, head: 16, hB: [.58, .53, .26], shaft: 167, slide: 2.29, far: -.17 });
  const breath = K(set, { lean: 1, head: -4 }), into = K(set, { px: X + .15, lean: 13, head: 14 }), deep = K(set, { px: X + .23, lean: 22, head: 8 }), sink = K(set, { px: X + .25, py: .40, lean: 38, head: 30 }), dead = K(sink, { py: .385, lean: 47, head: 40 });
  /* his hands stay on the shaft, which stays where it stands, while his body moves over it */
  const hold = q => { q.hB = [q.hB[0] - (q.px - X) / H, q.hB[1], q.hB[2]]; return q; }; for (const q of [into, deep, sink, dead]) hold(q);
  const m = I.flow([[0, G], [26, half], [50, down], [92, lift], [120, stood], [150, pray], [196, pray], [216, K(stood, { head: 6 })], [250, climb], [286, set], [306, breath], [340, breath], [354, into, { e: 'a' }], [368, deep, { e: 'o' }], [410, K(deep, { lean: 26, head: 20 })], [462, sink], [486, dead, { e: 'a' }], [494, K(dead, { py: .39, lean: 45 }), { e: 'o' }], [506, dead], [530, dead]], { hold: 1, once: 1 }), go = m.pose;
  m.pose = t => { const q = go(t); /* the foot of the shaft stands on the ground */ if (t >= 120) q.shaft = 180 - R * Math.asin(Math.min(1, (q.hB[1] * H - .012) / (q.slide + .265))); if (t >= 120 && t < 216) q.shaft = 90;
    const a = q.shaft / R, f = q.far / H; q.hF = [q.hB[0] + Math.cos(a) * f, q.hB[1] + Math.sin(a) * f, q.hB[2]]; q.sF = q.sB; if (one) { q.limp = 1; q.slack = [4 + .2 * q.lean, 18 + .2 * q.lean + .8 * Math.max(0, q.lean - 22), 1]; } if (t >= 340) q.within = .17; q.last = 1; delete q.far; return q; };
  m.fitted = 1; return m; };
Duel.last('monk', { pick: f => f.d.wound && /^arm/.test(f.d.wound) ? 'seppukuArm' : 'seppuku', extra(I, def) { def.moves.seppuku = act(I, def, 0); def.moves.seppukuArm = act(I, def, 1); },
  moves: { seppuku: { ticks: 530, in: 350, dies: 484, belly: .5 }, seppukuArm: { ticks: 530, in: 350, dies: 484, belly: .5 } } });
})();
