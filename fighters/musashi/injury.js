(function () {
'use strict';
/* Musashi wounded. armour: 0 bare to 1 iron, for each place a blade can land. */
/* where the shoulder of the dead arm is, for its swing */
const shoulder = q => q.px + .435 * Math.sin(q.lean * Math.PI / 180) + .185 * Math.sin(q.cyaw * Math.PI / 180);
const ARM = { idle: {}, cutHigh: { line: 'high', off: 1 }, cutMid: { off: 1 }, cutLow: { off: 1 }, thrust: { off: 1 }, parryMid: { off: 1 }, parryHigh: { off: 1 }, parryLow: { off: 1 }, stepF: {}, stepB: {}, dashB: {}, hurt: {}, reel: {} };
/* a roll out of a wounded guard and back into it: the same roll, a little slower. Only a bad leg takes it from him. g: the guard at tick t, already moved along */
const io = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const rolled = (q, g, t, T) => { const k = 1 - io(0, 9, t) + io(T - 13, T, t), o = Object.assign({}, q); if (k <= 0) return o; for (const n in g) { if (n === 'spin' || n === 'tuck') continue; const a = q[n], b = g[n]; if (typeof a === 'number' && typeof b === 'number') o[n] = a + (b - a) * k; else if (Array.isArray(a) && Array.isArray(b)) o[n] = a.map((v, i) => v + (b[i] - v) * k); else if (a === undefined && k > .5) o[n] = b; } return o; };
const ROLL = { rollF: { slow: 1.15, cost: 18 }, rollB: { slow: 1.15, cost: 15 } };
/* cut in the body: folded over the wound */
const fold = q => { const u = Math.min(1, Math.max(0, (q.lean - 16) / 14)), k = 1 - .85 * u * u * (3 - 2 * u) /* a blow is still aimed where he means it */, o = Duel.lay(q, { py: -.035, lean: 30 * (.4 + .6 * k), head: 13, hF: [-.04, -.34 * k, 0], sF: -44 * k }); o.hB = [.1 + .0024 * o.lean, .8 + (o.py - .635), .3]; o.sB = -38; return o; };
const oneArm = (I, def) => {
      const K = (b, o) => Object.assign({}, b, o), G0 = K(def.poses.guard, { tF: 0, tB: 0 }), F = I.flow;
      const G = K(G0, Object.assign({ px: .08, py: .665, lean: 23, pyaw: 34, cyaw: 40, head: 6, look: 10, hF: [.3, .45, -.3], sF: -26, eF: [-.6, -.3, -.7], hB: [.37, .98, .2], sB: 40, zB: 0, eB: [.1, -1, .5], fF: [.36, 0, -.06], fB: [-.48, 0, .12] }));
      const shift = (q, d) => K(q, { px: q.px + d, fF: [q.fF[0] + d, 0, q.fF[2]], fB: [q.fB[0] + d, 0, q.fB[2]] });
      const cutIn = { arm: 'a', blade: 'A', foot: [0, .9] }, out = { arm: 'o', blade: 'o' }, home = { arm: 's', blade: 'o' };
      const W = K(G, { px: -.08, py: .68, lean: 6, cyaw: 30, hB: [.12, 1.42, .3], sB: 125, hF: [.06, .52, -.3] }), H = K(G, { px: .36, py: .58, lean: 28, cyaw: 0, pyaw: 30, hB: [.76, 1.0, .2], sB: 12, fF: [1.0, 0, -.06], rB: -18, hF: [.02, .46, -.32] }), L = K(H, { px: .37, lean: 32, hB: [.7, .66, .2], sB: -22 });
      const tW = K(G, { px: -.14, py: .62, lean: 10, cyaw: 30, hB: [.16, .86, .3], sB: 6 }), tH = K(G, { px: .42, py: .53, lean: 34, cyaw: -4, pyaw: 30, head: -8, hB: [.9, .9, .18], sB: 4, fF: [1.16, 0, -.06], rB: -24, hF: [.04, .42, -.32] });
      /* across the body, from the shoulder; and down at the legs, from the hip */
      const mW = K(G, { px: -.1, py: .665, lean: 8, cyaw: 34, hB: [.06, 1.16, .34], sB: 104 }), mH = K(H, { px: .38, py: .565, lean: 29, hB: [.84, .92, .2], sB: -2 }), mL = K(mH, { hB: [.74, .68, .2], sB: -26 });
      const lW = K(G, { px: -.12, py: .63, lean: 14, cyaw: 34, hB: [.04, .98, .34], sB: 78 }), lH = K(H, { px: .4, py: .5, lean: 40, head: -8, hB: [.86, .68, .2], sB: -24, hF: [.2, .43, -.32], fF: [1.08, 0, -.06], rB: -22 }), lL = K(lH, { hB: [.72, .52, .2], sB: -44 });
      const pl = K(G, { py: .61, lean: 19, hB: [.4, .74, .2], sB: -58 });
      const pm = K(G, { py: .65, lean: 11, hB: [.34, 1.04, .2], sB: 84 }), ph = K(G, { py: .62, lean: 8, hB: [.27, 1.4, .2], sB: 118 });
      const parry = (a, n) => F([[0, G], [n, a, { e: 's', arm: 'l', blade: 'l' }], [n + 5, K(a, { px: -.07, lean: a.lean - 4 }), { e: 'o' }], [n + 9, K(a, { px: -.07, lean: a.lean - 4 })], [n + 28, G], [n + 32, G]]);
      const h1 = K(G, { px: -.12, py: .63, lean: 2, cyaw: 20, head: 16, hB: [.36, .92, .22], sB: 62 }), r1 = K(G, { px: -.22, py: .66, lean: -6, cyaw: 26, head: 16, hB: [.3, 1.16, .2], sB: 92, fB: [-.86, 0, .16] }), r2 = K(r1, { px: -.34, py: .58, lean: 8, hB: [.34, .8, .22], sB: 40 });
      const T = 20, st = (d, f, b, m) => K(shift(G, 0), Object.assign({ px: G.px + d, fF: [G.fF[0] + f, 0, G.fF[2]], fB: [G.fB[0] + b, 0, G.fB[2]] }, m)), step = d => { const k = [[0, G, 's'], [T / 2, d > 0 ? st(d * .55, d, 0, { py: .645, lean: 25 }) : st(d * .55, 0, d, { py: .645, lean: 20 }), 's'], [T, st(d, d, d), 's']]; return { ticks: T, travel: d, pose: t => I.playKeys(k, Math.min(t, T)) }; };
      const dash = d => F([[0, G], [16, K(shift(G, d * .8), { py: .6, fF: d > 0 ? shift(G, d).fF : G.fF, fB: d < 0 ? shift(G, d).fB : G.fB, lean: d > 0 ? 28 : 12 }), { foot: [0, .9] }], [26, K(shift(G, d), { py: .63 }), { foot: [0, .85] }], [32, shift(G, d)]], { travel: d });
      const roll = n => { const m = def.moves[n]; return Object.assign({}, m, { pose: t => { t = Math.min(t, m.ticks); return rolled(m.pose(t), shift(G, t < m.ticks / 2 ? 0 : m.travel), t, m.ticks); } }); };
      return { rollF: roll('rollF'), rollB: roll('rollB'), idle: { ticks: 120, loop: 1, pose: t => { const s = (1 - Math.cos(t / 60 * Math.PI * 2)) / 2; return K(G, { py: G.py - .01 * s, lean: G.lean + 2 * s, hB: [G.hB[0], G.hB[1] - .015 * s, G.hB[2]] }); } },
        cutHigh: F([[0, G], [4, G], [26, W], [37, H, cutIn], [43, L, out], [52, L], [80, G, home], [88, G]], { hit: 37 }), thrust: F([[0, G], [4, G], [24, tW], [37, tH, { arm: 'a', foot: [0, .9] }], [50, tH], [78, G, home], [86, G]], { hit: 37 }),
        cutMid: F([[0, G], [4, G], [24, mW], [35, mH, cutIn], [41, mL, out], [50, mL], [78, G, home], [86, G]], { hit: 35 }), cutLow: F([[0, G], [4, G], [26, lW], [37, lH, cutIn], [43, lL, out], [52, lL], [82, G, home], [90, G]], { hit: 37 }),
        parryMid: parry(pm, 8), parryHigh: parry(ph, 13), parryLow: parry(pl, 8), stepF: step(.36), stepB: step(-.36), dashB: dash(-.6),
        hurt: F([[0, G], [7, h1, { e: 'o' }], [12, K(h1, { lean: 6 })], [36, G], [42, G]]), reel: F([[0, G], [13, r1, { e: 'o', foot: [.1, 1] }], [24, r2], [34, r2], [62, G, { foot: [.1, .8] }], [68, G]]) }; };
/* the far arm hangs dead and swings with him; for a roll he gathers it in */
const each = (M, f) => { const o = {}; for (const n in M) o[n] = Object.assign({}, M[n], { pose: t => f(M[n].pose(t), t, n, M[n]) }); return o; };
const slack = M => each(M, (q, t, n, m) => Duel.slack(q, t, m, /^roll/.test(n) ? 1 - io(0, 9, t) + io(m.ticks - 13, m.ticks, t) : 1, shoulder));
const lamed = M => each(M, (q, t, n, m) => Duel.lameLeg(q, t, n, m, 1, { px: .05, hold: .05, lean: 7, tip: -44, lift: -.05 }));
Duel.injury('musashi', {
  armour: { head: 0, neck: 0, torso: .06, upperarm: .05, forearm: 0, thigh: .06, shin: .12 },
  postures: {
    /* the sword arm hangs, the long sword trails; he turns his other shoulder forward and fights with the short sword */
    arm: { slow: 1.12, drag: 1.1, draw: (I, def) => slack(oneArm(I, def)), moves: Object.assign({}, ARM, ROLL) },
    /* arm and leg: the same, on one good leg */
    armleg: { slow: 1.35, drag: 1.8, draw: (I, def) => slack(lamed(oneArm(I, def))), moves: { idle: {}, cutHigh: { off: 1 }, cutMid: { off: 1 }, cutLow: { off: 1 }, thrust: { off: 1 }, parryMid: { off: 1 }, parryHigh: { off: 1 }, parryLow: { off: 1 }, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    /* the rear leg will not carry him: he bends over the good one and tows it, toes on the ground (engine/limp.js) */
    leg: { slow: 1.2, drag: 1.7, adj: (q, t, n, m) => { const c = Duel.calm(m, q); return Duel.lay(Duel.lameLeg(q, t, n, m, 1, { tip: -44, lift: -.05 }), { hF: [-.10, -.14 * c - .04, 0], sF: -14 * c, hB: [-.03, -.04, 0] }); }, moves: { idle: {}, cutHigh: {}, cutMid: {}, cutLow: {}, thrust: {}, parryHigh: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, dashB: {}, hurt: {}, reel: {} } },
    /* cut in the body: folded over the wound, short-sword hand pressed to his side, head down */
    body: { slow: 1.15, drag: 1.35, adj: (q, t, m) => { const T = m === 'rollF' ? 50 : m === 'rollB' ? 48 : 0; if (T) { t = Math.min(t, T); const k = 1 - io(0, 9, t) + io(T - 13, T, t); if (k <= 0) return q; return rolled(q, fold(q), t, T); } return fold(q); }, moves: Object.assign({ idle: {}, cutHigh: {}, cutMid: {}, cutLow: {}, thrust: {}, parryHigh: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, dashB: {}, hurt: {}, reel: {} }, ROLL) },
  } });
})();
