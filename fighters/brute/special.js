/* The brute's two rarer moves.
   pound: he starts as if to swing upwards, heaves the hammer over and drives it into the ground before his own feet. Nobody can guard against it, and whoever stands near loses his footing. A roll or a quick spring at the moment it lands keeps a man on his feet, and the brute stays bent over his hammer.
   bear: he runs in behind the handle, held across him like a bar. It cannot be turned aside and throws a man back into the hammer's reach. Get out of the way, or cut him as he comes: he cannot swing while he runs. */
Duel.special('brute', {
  moves: {
    pound: { k: 'atk', line: 'high', warp: [[0, 2], [12, 26], [20, 44], [27, 56], [31, 63], [44, 84], [70, 116]], act: [25, 31], cost: 20, off: 1, heavy: 1, crush: 1, maim: 1, rest: 600, rec: .42, quake: { at: 31, r: 3.2 }, shake: 70, when: (d, me, g) => d < 2.95 ? 18 + 8 * Duel.ripe(g) : -30 },
    bear:  { cover: .35, k: 'atk', line: 'mid', warp: [[0, 0], [9, 10], [31, 38], [37, 46], [61, 78]], act: [11, 31], cost: 18, off: 1, blunt: 1, crush: 1, follows: 1, weight: 1.6, shove: 1.4, shoveN: 16, shake: 80, rest: 600, rec: .4, when: (d, me, g) => d > 1.6 && d < 3.1 ? 16 + 8 * Duel.ripe(g) : -20 },
  },
  extra(I, def) {
    const K = (b, o) => Object.assign({}, b, o), S = 2.3 / 1.75, mv = def.moves, Q = I.brute.poses, G = def.poses.guard, mk = (keys, more) => Object.assign({ ticks: keys[keys.length - 1][0], pose: t => K(I.playKeys(keys, t), { face: 0 }) }, more), go = (q, x, y) => K(q, { px: q.px + x, fF: [q.fF[0] + (y === undefined ? x : y), 0, 0], fB: [q.fB[0] + x, 0, 0] });
    const heave = K(Q.windup, { px: -.10, py: .80, lean: 2, head: -6, fF: [G.fF[0] - .10, 0, 0], sF: 100 }), over = K(Q.apex, { px: .0, fF: [G.fF[0], 0, 0] }), down = K(Q.hit, { px: .10, py: .63, lean: 56, fF: [G.fF[0], 0, 0], hF: [.42, .525, 0] }), sunk = K(down, { py: .61, lean: 59, hF: [.42, .498, 0] });
    mv.pound = mk([[0, G, 's'], [13, Q.low && K(G, { px: -.10, py: .77, lean: 22, hF: [.34, .96, 0], sF: 22, choke: .1, slide: .3 }), 's'], [21, K(Q.picture, { px: -.06, py: .78, lean: 14, fF: [G.fF[0], 0, 0], hF: [.38, 1.14, 0], sF: 60 }), 's'], [30, K(Q.picture, { py: .79, fF: [G.fF[0], 0, 0] }), 's'], [44, heave, 's'], [50, K(heave, { sF: 104 }), 'a'], [57, over, 'l'], [63, down, 's'], [68, sunk, 's'], [86, sunk, 's'], [114, G, 's'], [120, G, 's']], { hit: 62 });
    const T = 1.62, bar = K(Q.wall, { px: -.04, py: .74, lean: 20, hF: [.50, .74, 0], sF: 52 }), E = go(G, T);
    mv.bear = mk([[0, G, 's'], [10, K(bar, { py: .72, lean: 24 }), 's'], [19, K(go(bar, T * .42, T * .60), { py: .73, lean: 31 }), 'l'], [28, K(go(bar, T * .74, T * .62), { py: .73, lean: 33, fB: [bar.fB[0] + T * .75, 0, 0] }), 'l'], [38, K(go(bar, T), { py: .70, lean: 36, hF: [.52, .76, 0], sF: 50 }), 'o'], [48, K(go(bar, T), { py: .69, lean: 36 }), 's'], [62, K(E, { py: .74, lean: 22, hF: [.44, .70, 0], sF: 28, px: E.px + .02 }), 's'], [76, E, 's'], [82, E, 's']], { hit: 30, travel: T * S });
    Duel.edges(def, 'bear', J => { const g = J.hm || J.gR, d = J.sF; return { c0: [g[0] - d[0] * .35, g[1] - d[1] * .35, 0], c1: [g[0] + d[0] * .55, g[1] + d[1] * .55, 0] }; });
  },
});
