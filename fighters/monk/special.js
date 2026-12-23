/* The monk's rarer moves. Reap and surge begin like his ordinary thrusts; only the body tells them apart.
   reap: the spear swung round level with the ground at the shins. Too much shaft to turn aside: get out of its circle, or step inside the head. He is left with the spear behind the blow.
   surge: from far out he slides in behind the point. An ordinary middle guard turns it; if it misses he has carried himself inside his own reach.
   shove: his answer to a man inside the point. The shaft, already held upright, is driven into him to win back the distance. It hurts little; a middle guard turns it, and then he is still inside. */
Duel.special('monk', {
  moves: {
    reap:  { soon: 400, k: 'atk', line: 'low', warp: [[0, 3], [15, 22], [20, 28], [29, 40], [36, 50], [62, 84]], act: [22, 32], min: 2.4, cost: 18, off: 1, crush: 1, sharp: 1, rest: 560, rec: .48, when: d => d < 3.1 ? 34 : 0 },
    surge: { k: 'atk', line: 'mid', warp: [[0, 3], [14, 24], [18, 29], [28, 43], [33, 50], [62, 90]], act: [19, 30], min: 3.4, cost: 18, point: 1, off: 1, heavy: 1, rest: 900, rec: .45, when: d => d > 3.7 ? 6 : 0 },
    shove: { soon: 90, k: 'atk', line: 'mid', warp: [[0, 3], [9, 12], [13, 17], [18, 24], [42, 54]], act: [14, 19], cost: 9, off: 1, blunt: 1, follows: 1, weight: .35, shove: 1.3, shoveN: 16, shake: 30, rest: 230, rec: .85, when: d => d < 2 ? 14 : -60 },
  },
  extra(I, def) {
    const K = I.monk, h = 1.9 / 1.75, P = (b, o) => Object.assign({}, b, o), G = def.poses.guard, mv = def.moves, X = K.poses, A = q => K.hold(q, h), mk = (keys, more) => Object.assign({ ticks: keys[keys.length - 1][0], pose: t => A(I.playKeys(keys, Math.min(t, keys[keys.length - 1][0]))) }, more), go = (q, d) => P(q, { px: q.px + d, fF: [q.fF[0] + d, q.fF[1], q.fF[2]], fB: [q.fB[0] + d, q.fB[1], q.fB[2]] }), far = X.thrust, x0 = G.px + .34;
    /* reap: the point comes towards the viewer and round to the front, near the ground */
    const back = P(G, { px: G.px - .10, py: .60, lean: 8, hB: [-.50, .92, .34], sB: -9, zB: 1.7, grip: 1.0 }), low = P(G, { px: G.px + .24, py: .51, lean: 25, head: 6, hB: [-.40, .72, .34], sB: -13, zB: .7, grip: 1.1, fF: [G.fF[0] + .55, 0, G.fF[2]], hang: 0 }), end = P(low, { px: G.px + .38, lean: 28, hB: [-.32, .71, .34], sB: -13, zB: -.40, grip: 1.16 });
    mv.reap = mk([[0, G, 's'], [22, back, 's'], [28, P(back, { py: .585, zB: 1.85 }), 'a'], [35, low, 'l'], [41, end, 'o'], [52, P(end, { zB: -.46 }), 's'], [84, G, 's'], [90, G, 's']], { hit: 37 });
    /* shove: up as for the chop, then body and shaft go forward together */
    const up = P(G, { px: G.px - .03, py: .665, lean: 1, cyaw: 60, head: 2, hB: [-.04, .84, .34], grip: .70, sB: 64, zB: -.18, hang: .15 }), T1 = .5, E1 = go(G, T1), drive = P(up, { px: G.px + T1 + .06, py: .575, lean: 20, cyaw: 66, hB: [.27, .84, .34], sB: 79, grip: .62, fF: [G.fF[0] + T1 + .02, 0, G.fF[2]], hang: 0 });
    mv.shove = mk([[0, G, 's'], [12, up, 's'], [17, P(up, { px: G.px - .07, lean: -3 }), 'a'], [20, P(drive, { px: G.px + .28, lean: 12, hB: [.12, .84, .34], fF: [G.fF[0] + .32, .06, G.fF[2]] }), 'l'], [24, drive, 'o'], [31, P(drive, { lean: 22, fB: [G.fB[0] + T1 * .5, .05, G.fB[2]] }), 's'], [36, P(drive, { lean: 16, fB: E1.fB }), 's'], [54, E1, 's'], [58, E1, 's']], { hit: 23, travel: T1 });
    Duel.edges(def, 'shove', J => { const at = u => [J.gR[0] + J.sB[0] * u, J.gR[1] + J.sB[1] * u, 0]; return { c0: at(-.2), c1: at(.95) }; });
    /* surge: he draws back as for the long thrust, then the back foot drives him along the ground */
    const T = 1.25, wind = P(G, { px: G.px - .12, py: .60, lean: 7, hB: [-.60, .87, .34], grip: 1.24, sB: 1.8 }), out = P(G, { px: G.px + .34, py: .505, lean: 23, cyaw: 72, head: 4, look: 4, hB: far.hB.slice(), grip: 1.33, sB: 1.7, zB: -.22, fF: [G.fF[0] + .46, 0, G.fF[2]], hang: 0 }), E = go(G, T);
    mv.surge = mk([[0, G, 's'], [24, wind, 's'], [29, P(wind, { px: G.px - .08 }), 'a'], [33, P(go(out, .30), { fB: G.fB }), 'l'], [43, go(out, T - .25), 'o'], [50, P(go(out, T), { py: .495, lean: 25 }), 'o'], [62, go(out, T), 's'], [88, E, 's'], [94, E, 's']], { hit: 40, travel: T });
  },
});
