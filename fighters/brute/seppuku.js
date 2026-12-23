/* The brute's last act. He goes down behind his hammer, stands it on its head before him and lets go of it, takes a short blade from his belt in both fists, and sinks against the handle. The hammer stays standing.
   seppukuArm: the same with his far arm hanging. */
(function () {
'use strict';
const act = (I, def, one) => {
  const K = (b, o) => Object.assign({}, b, o), H = 2.3 / 1.75, G = def.poses.guard, A = def.poses.knee, LET = 104;
  const knee = K(A, { py: .55 }), low = K(A, { py: .53, lean: 27, head: 24 }), set = K(A, { py: .54, lean: 20, head: 14, sF: -88, hF: [.62, .985, 0] });
  const sit = K(set, { py: .53, lean: 12, choke: 0 }), at = (q, x, y, a, o) => K(q, Object.assign({ hF: [x, y, 0], sF: a, slide: .13, bR: -1, bL: 1 }, o));
  const belt = at(sit, .16, .60, 20, { lean: 15, head: 18 }), out = at(sit, .34, .70, 60, { head: 10 }), show = at(sit, .36, .74, 84, { lean: 10, head: 8 }), bow = at(sit, .35, .70, 88, { lean: 15, head: 26 });
  const turn = at(sit, .44, .66, 135, { lean: 14, head: 12, slide: -.13 }), aim = at(sit, .47, .56, 178, { lean: 12, head: 14, slide: -.13 }), breath = K(aim, { lean: 6, head: -6 });
  const into = K(aim, { hF: [.36, .55, 0], lean: 19, head: 16 }), deep = K(into, { hF: [.33, .54, 0], lean: 27, head: 10 }), sink = K(deep, { py: .50, lean: 36, head: 26, hF: [.35, .48, 0] }), dead = K(sink, { py: .47, lean: 47, head: 38, hF: [.36, .43, 0] });
  const m = I.flow([[0, G], [30, knee], [54, low], [92, set], [LET, set], [140, belt], [150, belt], [176, out], [200, show], [226, bow], [262, bow], [282, turn], [302, aim], [318, breath], [344, breath], [357, into, { e: 'a' }], [372, deep, { e: 'o' }], [414, K(deep, { lean: 30, head: 20 })], [462, sink], [486, dead, { e: 'a' }], [493, K(dead, { py: .475, lean: 45 }), { e: 'o' }], [504, dead], [530, dead]], { hold: 1, once: 1 }), go = m.pose;
  const ramp = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, S = (() => { const c = Math.cos(set.sF * I.D), n = Math.sin(set.sF * I.D); return [(set.px + set.hF[0]) * H - c * set.choke, set.hF[1] * H - n * set.choke, set.sF]; })();
  m.pose = t => { const q = go(t); q.last = 1; if (t >= LET) q.stand = S; if (t >= 144) q.knife = [q.sF, ramp(146, 172, t), .19 * ramp(262, 290, t), 1 - 2 * ramp(270, 296, t)]; if (t >= 346) q.within = .27; if (one) { q.limp = 1; q.slack = [4 + .2 * q.lean, 18 + .2 * q.lean + 1.8 * Math.max(0, q.lean - 22), 1]; } return q; };
  m.fitted = 1; return m; };
Duel.last('brute', { pick: f => f.d.wound && /^arm/.test(f.d.wound) ? 'seppukuArm' : 'seppuku', extra(I, def) { def.moves.seppuku = act(I, def, 0); def.moves.seppukuArm = act(I, def, 1); },
  moves: { seppuku: { ticks: 530, in: 353, dies: 484, belly: .4 }, seppukuArm: { ticks: 530, in: 353, dies: 484, belly: .4 } } });
})();
