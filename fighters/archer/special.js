/* The archer's two rarer moves, both with an arrow on the string.
   twin: she keeps a second arrow in her fingers. The first flies like any other, the second follows a third of a second later at the head. Two guards, or one roll under both. It costs her two arrows of her ten.
   spurn: when a man reaches her she kicks him off his line with the front foot, far enough to draw on him. She stands on one leg for it: stay out of it, or cut first. */
Duel.special('archer', {
  moves: {
    twin:  { k: 'atk', shot: 1, line: 'mid', looks: 'shot', shows: 55, warp: [[0, 8], [14, 44], [17, 54], [28, 82], [38, 116], [48, 147], [51, 150], [57, 157], [73, 190], [79, 197], [90, 230], [104, 280]], act: [51, 74], looses: [51, 74], lines: ['mid', 'high'], arrows: 2, range: 8, cost: 14, then: 'empty', turn: 75, rest: 420, when: d => d > 3.4 ? 34 : -30 },
    spurn: { soon: 300, k: 'atk', line: 'mid', warp: [[0, 0], [9, 14], [14, 22], [20, 32], [42, 64]], act: [11, 16], cost: 10, off: 1, blunt: 1, crush: 1, follows: 1, weight: .3, shove: 1.8, shake: 60, rest: 420, rec: .8, when: (d, me, g) => d < 2.5 ? 70 + 10 * Duel.ripe(g) : -30 },
  },
  forms: { empty: { spurn: { src: 'spurnBow' } } },
  extra(I, def) {
    const mv = def.moves, K = (b, o) => Object.assign({}, b, o), G = mv.shot.pose(0), sm = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, shot = mv.shot.pose;
    /* 0 to 156 the first shot; 156 to 172 the hand comes forward with the second arrow; 172 to 190 a shorter draw; then the end of the high shot */
    const DRAW = 84, back = K(shot(DRAW)), was = shot(156);
    mv.twin = { ticks: 290, travel: mv.shot.travel || 0, hit: 150, pose: t => { if (t <= 156) return shot(t); if (t > 190) return mv.shotUp.pose(Math.min(240, t - 40)); if (t > 172) { const s = 172 + (t - 172) * 18 / 18; return mv.shotUp.pose(DRAW + (s - 172) / 18 * (150 - DRAW)); } const u = sm(156, 172, t), q = K(back); for (const k in back) if (typeof back[k] === 'number' && typeof was[k] === 'number' && !/held|arrow|loose|turn|open/.test(k)) q[k] = was[k] + (back[k] - was[k]) * u; else if (Array.isArray(back[k]) && Array.isArray(was[k]) && back[k].length === was[k].length && back[k].every(Number.isFinite)) q[k] = back[k].map((v, i) => was[k][i] + (v - was[k][i]) * u); if (t < 168) for (const k of ['held', 'arrow', 'loose', 'turn', 'open']) q[k] = was[k]; return q; } };
    Duel.edges(def, 'twin', (J, q, t) => { const at = t >= 150 && t < 157 ? 149 : t >= 189 ? 189 : 0; return at ? def.blades(I.skeleton(mv.twin.pose(at), def.sheet), mv.twin.pose(at), 1, 'shot') : {}; });
    const S = 1.0857, B = 1.2 / S; for (const [name, G] of [['spurn', mv.shot.pose(0)], ['spurnBow', mv.walkF.pose(0)]]) { const up = K(G, { px: G.px + .42, fB: [G.fB[0] + B, 0, G.fB[2]], py: G.py - .01, lean: G.lean - 5, fF: [G.fF[0] + .5, .30, G.fF[2]], rF: 6 }), Z = K(G, { px: G.px + B, fF: [G.fF[0] + B, 0, G.fF[2]], fB: [G.fB[0] + B, 0, G.fB[2]] }), out = K(up, { px: G.px + B - .04, py: G.py - .005, lean: G.lean - 13, fF: [G.fF[0] + B + .27, .43, G.fF[2]], rF: 34 }), keys = [[0, G, 's'], [4, K(G, { px: G.px + .20, fB: [G.fB[0] + B * .5, .08, G.fB[2]] }), 'l'], [8, K(G, { px: G.px + .38, lean: G.lean - 2, fB: [G.fB[0] + B, 0, G.fB[2]] }), 'l'], [13, up, 's'], [16, up, 'a'], [22, out, 'o'], [30, K(out, { px: G.px + B - .02 }), 's'], [46, K(Z, { fF: [Z.fF[0] + .02, .02, G.fF[2]] }), 's'], [62, Z, 's'], [68, Z, 's']];
    mv[name] = { ticks: 68, hit: 21, travel: B, pose: t => { const q = I.playKeys(keys, t); for (const k in G) if (typeof G[k] !== 'number' && !Array.isArray(G[k]) || /held|arrow|dagger|loose|turn|open/.test(k)) q[k] = G[k]; return q; } };
      Duel.edges(def, name, J => ({ c0: [J.ankL[0] - .08, J.ankL[1] - .08, 0], c1: [J.ankL[0] + .08, J.ankL[1] + .12, 0] })); }
  },
});
