/* The ninja's last act, quicker than the others'. He drops into a crouch over his knees, lets the chain fall in a heap, holds the sickle up before the mask, turns it over so that its hook faces him, and pulls.
   seppukuArm: the same with his chain arm hanging. lower, salute: what he does while the other one kneels. */
(function () {
'use strict';
const SHOW = { last: 0, helpless: 0, brk: 24, join: 24 };
Duel.last('ninja', { pick: f => /^arm/.test(f.d.wound || '') ? 'seppukuArm' : 'seppuku',
  extra(I, def) { const N = I.ninja, D = I.D, M = def.moves, K = (b, o) => Object.assign({}, b, o), G = N.keys.G, was = M.dying, at = t => N.stateOf(was.pose(t));
    /* his knees and shins on the ground, not in it */ const UP = .19, lift = s => K(s, { py: s.py + UP, fyL: s.fyL + UP, fyR: s.fyR + UP });
    const act = one => { const L = one ? { a_upL: -94 * D, a_foreL: -70 * D, a_handL: -66 * D } : {}, P = (b, o) => K(b, Object.assign({}, o, L)), k0 = lift(at(42)), arm = (u, f, h, s) => ({ a_upR: u * D, a_foreR: f * D, a_handR: (h === undefined ? f : h) * D, sB: s * D }), left = (u, f) => ({ a_upL: u * D, a_foreL: f * D, a_handL: f * D });
      const down = P(k0, Object.assign({ a_trunk: 66 * D, a_head: 40 * D, py: UP + .40 }, arm(-80, -40, -40, 0), left(-70, -40))), sit = P(k0, Object.assign({ a_trunk: 80 * D, a_head: 74 * D, py: UP + .385 }, arm(-75, -10, -10, 40), left(-85, -50)));
      const show = P(sit, Object.assign({ a_trunk: 82 * D, a_head: 80 * D }, arm(-60, 42, 42, 92), left(-80, -15))), bow = P(show, { a_trunk: 72 * D, a_head: 52 * D }), over = P(sit, Object.assign({ a_trunk: 82 * D, a_head: 72 * D }, arm(-22, 22, 22, -30), left(-45, 0))), aim = P(over, Object.assign({ a_head: 64 * D }, arm(-20, 2, 2, -78), left(-45, -8)));
      const into = P(aim, Object.assign({ a_trunk: 70 * D, a_head: 46 * D }, arm(-62, -14, -14, -84), left(-75, -20))), deep = P(into, { a_trunk: 58 * D, a_head: 32 * D, py: UP + .375 }), bent = P(deep, Object.assign({ a_trunk: 40 * D, a_head: 8 * D, py: UP + .36 }, arm(-75, -35, -35, -60), left(-85, -50))), dead = at(104);
      const m = N.flow([[0, G], [22, down, { sw: .55 }], [44, sit], [58, sit], [84, show], [106, bow], [132, bow], [156, over], [172, aim], [200, aim], [209, into, { e: 'cut' }], [222, deep, { e: 'o' }], [252, K(deep, { a_trunk: 54 * D })], [292, bent], [310, dead, { e: 'i', sw: .55 }], [315, K(dead, { a_head: dead.a_head + .03 }), { e: 'o' }], [320, dead], [362, dead]], { once: 1, hold: 1 }); m.fitted = 1; return m; };
    M.seppuku = act(0); M.seppukuArm = act(1);
    /* upright, feet closer, the sickle low; then a short bow */
    const A = K(G, { py: G.py + .05, a_trunk: 87 * D, a_head: 84 * D, a_upR: -82 * D, a_foreR: -50 * D, a_handR: -50 * D, sB: -30 * D, a_upL: -84 * D, a_foreL: -55 * D, a_handL: -55 * D }), B = K(A, { a_trunk: 62 * D, a_head: 48 * D });
    M.lower = N.flow([[0, G], [40, A], [50, A]], { once: 1, hold: 1 }); M.salute = N.flow([[0, A], [36, B], [52, B], [92, A], [100, A]], { once: 1, hold: 1 }); },
  moves: { seppuku: { ticks: 362, in: 206, dies: 304, belly: .2 }, seppukuArm: { ticks: 362, in: 206, dies: 304, belly: .2 }, lower: Object.assign({ ticks: 50 }, SHOW), salute: Object.assign({ ticks: 100 }, SHOW) } });
})();
