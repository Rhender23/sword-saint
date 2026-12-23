(function () {
'use strict';
/* The hammer brute wounded. armour: a mask, straps and leg braces over bare skin. weight: what he strikes with, 1 being a long sword.
   With a dead arm he drags the hammer in one fist (slack: ink-base/fighters/brute/g-wounds.js): no overhead smash any more. On a bad leg he cannot ram or dash. */
/* the far arm hangs dead and the hammer sinks to the ground; the near leg is towed behind him (engine/limp.js) */
const lay = Duel.lay, FOOT = { len: .87, lift: .16, back: .30, unit: 2.3 / 1.75 }, arm = (q, t, m) => { const c = Duel.calm(m, q); return Duel.slack(lay(q, { lean: 7 + 4 * c, head: 6 + 4 * c, py: -.02, hF: [.02, -.06, 0], sF: -14 - 16 * c }), t, m); };
const leg = (q, t, n, m) => lay(Duel.lameLeg(q, t, n, m, 1, { px: .10, lean: 9, tip: -36, lift: .05, foot: FOOT }), { hF: [-.06, -.04, 0] }), fold = { py: -.05, lean: 20, head: 13, hF: [-.02, -.16, 0], sF: -14 };
Duel.injury('brute', {
  weight: 1.75,
  armour: { head: .4, neck: .15, torso: .42, upperarm: .15, forearm: .25, thigh: .3, shin: .5 },
  postures: {
    arm: { slow: 1.25, drag: 1.15, adj: (q, t, n, m) => arm(q, t, m), moves: { idle: {}, rise: {}, ram: {}, parryLow: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    armleg: { slow: 1.4, drag: 1.7, adj: (q, t, n, m) => arm(leg(q, t, n, m), t, m), moves: { idle: {}, rise: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    leg: { slow: 1.18, drag: 1.7, adj: leg, moves: { idle: {}, smash: {}, rise: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    body: { slow: 1.2, drag: 1.35, adj: q => lay(q, fold), moves: { idle: {}, rise: {}, ram: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
  } });
})();
