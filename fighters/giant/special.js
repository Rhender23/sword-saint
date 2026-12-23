/* The giant's two rarer moves.
   ram: he drops his weight as for a step and comes on behind his iron shoulder. No guard stops it. Spring back or roll, and he runs out of balance; or put a point in his way.
   boot: against a man who has got inside the long sword, he plants a foot in the belly and shoves him back to where the great cut reaches. Slow to put the foot down again: be further out, or cut the leg. */
Duel.special('giant', {
  moves: {
    ram:  { cover: .65, k: 'atk', line: 'mid', warp: [[0, 0], [9, 9], [30, 34], [36, 44], [63, 80]], act: [12, 31], cost: 20, off: 1, blunt: 1, crush: 1, follows: 1, weight: 1.3, shove: 1.4, shoveN: 16, shake: 80, rest: 600, rec: .5, when: (d, me, g) => d > 1.6 && d < 3.1 ? 16 + 8 * Duel.ripe(g) : -20 },
    boot: { soon: 300, k: 'atk', line: 'mid', warp: [[0, 0], [10, 16], [15, 25], [21, 34], [46, 72]], act: [12, 17], cost: 13, off: 1, blunt: 1, crush: 1, follows: 1, weight: .5, shove: 1.05, shake: 54, rest: 480, rec: .8, when: (d, me, g) => d < 2.4 ? 46 + 8 * Duel.ripe(g) : -20 },
  },
  extra(I, def) {
    const D = Math.PI / 180, K = (b, o) => Object.assign({}, b, o), mv = def.moves, G = def.poses.guard, dir = a => [Math.cos(a * D), Math.sin(a * D), 0], pl = a => ({ dF: dir(a), bF: dir(a + 90) }), ang = (L, t) => { let i = 0; while (i < L.length - 2 && t >= L[i + 1][0]) i++; const [a, u] = L[i], [b, v] = L[i + 1], r = Math.min(1, Math.max(0, (t - a) / (b - a))); return u + (v - u) * r * r * (3 - 2 * r); }, mk = (keys, blade, more) => Object.assign({ ticks: keys[keys.length - 1][0], pose: t => K(I.playKeys(keys, t), pl(ang(blade, t))) }, more), f = (q, x) => [q[0] + x, 0, q[2]];
    const T = 2.1, load = K(G, { px: -.08, py: .655, lean: 22, hF: [.30, .88, .06] }), run = (x, a, b, o) => K(G, Object.assign({ px: x, py: .665, lean: 40, cyaw: 14, head: 4, hF: [.30, .80, .06], fF: f(G.fF, a), fB: f(G.fB, b) }, o)), E = run(T, T, T, { py: G.py, lean: G.lean, cyaw: G.cyaw, head: G.head, hF: G.hF });
    mv.ram = mk([[0, G, 's'], [9, load, 'a'], [18, run(T * .42, T * .55, 0), 'l'], [27, run(T * .80, T * .55, T * .85), 'l'], [35, run(T, T, T * .9, { lean: 45, py: .64 }), 'o'], [46, run(T + .06, T, T, { lean: 47, py: .635, head: 12 }), 's'], [76, E, 's'], [82, E, 's']], [[0, 50], [10, 74], [40, 78], [76, 50], [82, 50]], { hit: 28, travel: T });
    Duel.edges(def, 'ram', J => { const s = J.shL, e = J.elL; return { c0: [s[0] + .06, s[1] + .08, 0], c1: [e[0] + .16, e[1] - .05, 0] }; });
    const B = 1.15, up = K(G, { px: .55, py: .74, lean: 2, hF: [.30, .98, .06], fF: [1.12, .42, -.04], fB: [-.62 + B, 0, .16], rF: 10 }), pass = K(G, { px: .24, py: .72, lean: 8, fB: [-.10, .09, .16] }), plant = K(G, { px: .46, py: .72, lean: 8, fB: [-.62 + B, 0, .16] }), Z = K(G, { px: B, fF: f(G.fF, B), fB: f(G.fB, B) }), out = K(up, { px: B - .06, py: .75, lean: -8, head: -4, hF: [.26, .98, .06], fF: [B + .80, .64, -.04], rF: 62 });
    mv.boot = mk([[0, G, 's'], [5, pass, 'l'], [10, plant, 'l'], /* the back foot comes up beside the front one and is planted; only then does the other leave the ground */ [15, up, 's'], [18, K(up, { px: .72, fF: [1.3, .48, -.04], rF: 24 }), 'a'], [25, out, 'o'], [33, K(out, { px: B - .08 }), 's'], [50, K(Z, { py: .71, lean: 18, fF: [B + .64, .02, -.04] }), 's'], [70, Z, 's'], [76, Z, 's']], [[0, 50], [18, 70], [33, 76], [66, 50], [76, 50]], { hit: 24, travel: B });
    Duel.edges(def, 'boot', J => ({ c0: [J.ankL[0] - .10, J.ankL[1] - .12, 0], c1: [J.ankL[0] + .10, J.ankL[1] + .16, 0] }));
  },
});
