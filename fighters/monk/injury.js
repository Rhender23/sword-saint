(function () {
'use strict';
/* The spear monk wounded. No armour at all, only cloth, beads and shin wrappings. After every change his hands are laid on the shaft again (K.hold). */
const hold = q => { const I = Saint; return I.monk.hold(q, I.fighters.monk.sheet.body.height / 1.75); }, lay = (q, add, more) => hold(Object.assign(Duel.lay(q, add), more));
/* the far arm hangs dead, the spear sinks; the near leg is towed behind him (engine/limp.js) */
const arm = (q, t, m) => { const c = Duel.calm(m, q); return Duel.slack(lay(q, { lean: 8 + 5 * c, head: 5 + 4 * c, py: -.015, hB: [0, -.05, 0], sB: -5 - 8 * c }, { limp: 1 }), t, m); };
const leg = (q, t, n, m) => { const c = Duel.calm(m, q); return lay(Duel.lameLeg(q, t, n, m, Saint.fighters.monk.sheet.body.height / 1.75, { lean: 13, lift: -.05 }), { hB: [-.09, -.04, 0], sB: -2 - 4 * c }); };
Duel.injury('monk', {
  weight: 1.2,
  armour: { head: 0, neck: .1, torso: .12, upperarm: .05, forearm: 0, thigh: .06, shin: .15 },
  postures: {
    arm: { slow: 1.25, drag: 1.1, adj: (q, t, n, m) => arm(q, t, m), moves: { idle: {}, longThrust: {}, lowThrust: {}, parryMid: {}, stepF: {}, stepB: {}, dashB: {}, hurt: {}, reel: {} } },
    armleg: { slow: 1.4, drag: 1.7, adj: (q, t, n, m) => arm(leg(q, t, n, m), t, m), moves: { idle: {}, longThrust: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    leg: { slow: 1.18, drag: 1.7, adj: leg, moves: { idle: {}, longThrust: {}, lowThrust: {}, parryHigh: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    body: { slow: 1.18, drag: 1.35, adj: q => lay(q, { py: -.04, lean: 31, head: 14, hB: [.03, -.1, 0], sB: -9 }), moves: { idle: {}, longThrust: {}, chop: {}, parryHigh: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
  } });
})();
