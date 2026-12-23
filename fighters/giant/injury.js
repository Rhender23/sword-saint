(function () {
'use strict';
/* The armoured giant wounded. armour: 0 bare to 1 iron, for each place a blade can land; the drawing shows plate on helmet, trunk, shoulders, forearms and shins, and cloth or cord at the face, throat, elbows and behind the skirt. */
/* laid over every move: the near arm hangs dead from the shoulder and the sword droops in the far fist; or the near leg is towed behind him (engine/limp.js) */
const H = 2.4 / 1.75, arm = (q, t, m) => { const c = Duel.calm(m, q); return Duel.slack(Duel.lay(q, { lean: 8 + 5 * c, head: 5 + 4 * c, hF: [-.02, -.13 - .05 * c, 0], sF: -14 - 14 * c, py: -.015 }), t, m); };
const leg = (q, t, n, m) => { const c = Duel.calm(m, q); return Duel.lay(Duel.lameLeg(q, t, n, m, H, { px: .10, lean: 13, tip: -44 }), { hF: [-.09, -.05 - .06 * c, 0], sF: -6 - 10 * c }); }, fold = { py: -.04, lean: 22, head: 10, hF: [-.04, -.24, 0], sF: -30 };
Duel.injury('giant', {
  dead: 'R', /* the arm that hangs */
  armour: { head: .62, neck: .3, torso: .58, upperarm: .5, forearm: .4, thigh: .38, shin: .52 },
  postures: {
    arm: { slow: 1.25, drag: 1.1, adj: (q, t, n, m) => arm(q, t, m), moves: { idle: {}, greatCut: { heavy: 0 }, sweep: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    armleg: { slow: 1.45, drag: 1.7, adj: (q, t, n, m) => arm(leg(q, t, n, m), t, m), moves: { idle: {}, greatCut: { heavy: 0 }, sweep: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    leg: { slow: 1.18, drag: 1.7, adj: leg, moves: { idle: {}, greatCut: {}, lunge: {}, parryHigh: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    body: { slow: 1.2, drag: 1.35, adj: q => Duel.lay(q, fold), moves: { idle: {}, greatCut: {}, sweep: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
  } });
})();
