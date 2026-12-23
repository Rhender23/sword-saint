/* The ninja's two rarer moves.
   snag: it starts like his throw at the body, but the weight goes out low and the chain wraps the ankles. He hauls, and the man comes stumbling into reach of the sickle. A low guard only gives the chain a sword to catch. Go over it with a roll, step out of its length, or be close already.
   drop: he springs high and comes down behind the sickle with his whole weight. A high guard turns it, a step back leaves him crouched on the ground, and a cut that meets him in the air wounds him. */
Duel.special('ninja', {
  moves: {
    snag: { k: 'atk', line: 'low', warp: [[0, 5], [16, 27], [24, 38], [29, 46], [50, 84]], act: [19, 26], off: 1, blunt: 1, binds: 1, follows: 1, min: 2, cost: 16, shove: -1.05, shoveN: 16, shake: 40, knock: 'reel', rest: 1000, when: d => d > 2.3 && d < 3.4 ? 8 : -6 },
    drop: { soon: 250, cover: .5, k: 'atk', line: 'high', warp: [[0, 2], [9, 14], [34, 49], [39, 57], [45, 65], [68, 96]], act: [28, 39], jump: 1, stand: 1, heavy: 1, cost: 20, rest: 520, rec: .5, when: (d, me, g) => d > 1.8 && d < 2.85 ? 42 + 8 * Duel.ripe(g) : -20 },
  },
  extra(I, def) {
    const N = I.ninja, { V, clamp } = I, { mix } = V, mv = def.moves, { G, up, cut } = N.keys, K = (b, o) => Object.assign({}, b, o), io = (a, b, t) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    /* the chain at the ankles */
    const wind = K(G, { a_upL: G.a_upL + .5, a_foreL: G.a_foreL + 1.0, a_handL: G.a_handL + 1.0, a_trunk: G.a_trunk + .10, px: G.px - .05, hold: 1 }), send = K(G, { a_upL: G.a_upL + .35, a_foreL: G.a_foreL - .25, a_handL: G.a_handL - .3, a_trunk: G.a_trunk - .20, px: G.px + .07, py: G.py - .05 }), haul = K(G, { a_upL: G.a_upL - .35, a_foreL: G.a_foreL + .25, a_handL: G.a_handL + .2, a_trunk: G.a_trunk + .20, px: G.px - .12, py: G.py - .03 });
    const T0 = 28, HIT = 40, FAR = 2.45, LOW = .24, PULL = 1.05; mv.snag = N.flow([[0, G], [20, wind], [27, K(wind, { a_foreL: wind.a_foreL + .15 })], [35, send, { e: 'o' }], [42, send], [58, haul], [66, haul], [84, G], [88, G]], { hit: HIT });
    const m = N.duelMoves[N.duelMoves.length - 1], hand = t => { const P = N.joints(m.state(t)); return [P.gL[0], P.gL[1] - .02, 0]; }, X = hand(HIT)[0] + FAR;
    const iron = t => { const h = hand(t); if (t < T0) { const a = -Math.PI / 2 - io(4, 12, t) * .4 - 2 * Math.PI * Math.pow(clamp((t - 6) / (T0 - 6), 0, 1), 1.25) - .2 * io(18, T0, t), r = .40; return [h[0] + Math.cos(a) * r, Math.max(.06, h[1] + Math.sin(a) * r), 0]; } const s = iron(T0 - .001), u = clamp((t - T0) / (HIT - T0), 0, 1); if (t <= HIT) return [s[0] + (X - s[0]) * u, s[1] + (LOW - s[1]) * u, 0]; const p = PULL * clamp((t - HIT - 1) / 25, 0, 1), b = io(66, 82, t); return [(X - p) * (1 - b) + (h[0] + .02) * b, Math.max(.06, LOW * (1 - io(60, 66, t)) + (h[1] - .40) * io(68, 84, t)), 0]; };
    m.rope = (P, t) => { const w = io(3, 9, t) * (1 - io(78, 87, t)); if (!w) return P; const h = hand(t), W = iron(t), L = Math.hypot(W[0] - h[0], W[1] - h[1]), sag = t < T0 ? .01 : t < 60 ? .03 * L : .09 * L * (1 - io(72, 84, t)); return P.map((p, i) => { if (i > 8) return p; const u = i / 8, q = mix(W, h, u); q[1] = Math.max(.012, q[1] - 4 * sag * u * (1 - u)); return i === 8 ? p : mix(p, q, w); }); };
    /* the leap: knees drawn up, sickle over his head, down into a deep crouch */
    const L = 1.2, A = 14, B = 50, land = K(cut, { py: cut.py - .10, a_trunk: cut.a_trunk - .18 }), at = (q, x) => K(q, { px: q.px + x, fxL: q.fxL + x, fxR: q.fxR + x });
    const body = N.flow([[0, G], [13, K(G, { py: G.py - .12, a_trunk: G.a_trunk - .15 }), { sw: .5 }], [24, K(up, { sB: up.sB + .1 }), { sw: .5 }], [42, K(up, { sB: up.sB + .18 })], [52, land, { e: 'cut', sw: .5, lag: .05 }], [66, K(land, { py: land.py - .02, sB: cut.sB - .28 }), { e: 'o' }], [94, G, { sw: .45 }], [100, G]], {}), bs = N.duelMoves[N.duelMoves.length - 1].state;
    mv.drop = N.make({ ticks: 100, travel: L, hit: 48, state: t => { const q = bs(t), p = clamp((t - A) / (B - A), 0, 1), h = 4 * p * (1 - p), x = L * p; return K(q, { px: q.px + x, py: q.py + .66 * h, fxL: q.fxL + x - .05 * h, fxR: q.fxR + x + .10 * h, fyL: (q.fyL || 0) + .74 * h, fyR: (q.fyR || 0) + .80 * h, a_footL: q.a_footL - .5 * h, a_footR: q.a_footR - .5 * h }); } });
  },
});
