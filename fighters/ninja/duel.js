/* The fox-masked ninja in the duel: light and quick, no armour, one hand on the sickle and one on the chain.
   The iron weight staggers and the chain catches any blade that guards against it; the sickle kills, but only from close by. In the air he cannot change his mind, but a cut that finds him there wounds instead of killing. */
Duel.fighter('ninja', { shaft: { snap: 12, weight: .1 }, ownStride: 1, tempo: { wind: .76, rec: .58, stun: .52, walk: 1.15 }, name: 'Kagegitsune', kanji: '影狐', base: 'guard', near: 1.3, gap: 5,
  points: { speed: 5, strength: 2, size: 1, reach: 6, armour: 0, skill: 13 }, temper: { aggression: .7, patience: .35 },
  moves: {
    idle:    { k: 'idle', src: 'stand', warp: [[0, 0], [120, 120]], brk: 11 },
    cutHigh: { k: 'atk', line: 'high', warp: [[0, 5], [10, 20], [15, 27], [20, 33], [26, 44], [38, 71]], act: [13, 19], cost: 9 },
    pounce:  { k: 'atk', line: 'high', warp: [[0, 6], [9, 20], [13, 27], [19, 36], [25, 46], [38, 77]], act: [13, 19], cost: 13, say: 'Now, in one bound.' },
    hook:    { k: 'atk', line: 'low', warp: [[0, 3], [10, 18], [16, 27], [21, 33], [27, 42], [44, 68]], act: [13, 20], cost: 9 },
    cast:    { k: 'atk', line: 'mid', warp: [[0, 5], [16, 27], [24, 38], [29, 46], [46, 80]], act: [19, 26], off: 1, blunt: 1, binds: 1, min: 1.9, cost: 15, say: 'Feed him the iron.' },
    chainLeap: { k: 'atk', line: 'high', warp: [[0, 4], [16, 27], [38, 58], [44, 68], [57, 96], [72, 138]], act: [35, 43], off: 1, blunt: 1, binds: 1, jump: 1, cost: 20, say: 'Over him.' },
    parryHigh: { k: 'parry', line: 'high', src: 'ward', warp: [[0, 0], [5, 9], [15, 16], [26, 34]], act: [2, 15], cost: 5 },
    parryMid:  { k: 'parry', line: 'mid', src: 'ward', warp: [[0, 0], [5, 9], [14, 16], [26, 34]], act: [2, 14], cost: 5 },
    stepF: { k: 'step', warp: [[0, 0], [14, 20]], cost: 0 }, stepB: { k: 'step', warp: [[0, 0], [18, 20]], cost: 0 },
    dashF: { k: 'dash', src: 'hopF', warp: [[0, 2], [19, 30]], jump: 1, cost: 9 }, dashB: { k: 'dash', src: 'hopB', warp: [[0, 2], [19, 30]], jump: 1, cost: 9 },
    hurt:   { k: 'stun', warp: [[0, 0], [7, 8], [10, 11], [28, 44]], join: 8 },
    reel:   { k: 'stun', src: 'hurt', warp: [[0, 0], [8, 9], [22, 17], [42, 45]], join: 8 },
    broken: { k: 'stun', src: 'hurt', warp: [[0, 0], [8, 9], [38, 18], [62, 45]], join: 8, helpless: 1 },
    dying:  { k: 'dead', warp: [[0, 0], [8, 8], [34, 42], [54, 66], [84, 108]], join: 8, hold: 1 },
  },
  /* the chain itself is worked out live by engine/chain.js. long: all of it; short: how much hangs free at rest; strand: between hand and handle.
     throws, in drawn ticks: wind (starts to whirl), send (lets go), haul (pulls back). from: where in the circle he lets go, turn: which way round, least: at least so much of a circle, speed in metres a second */
  chain: { long: 2.35, short: .46, strand: .80,
    throws: { cast: { wind: 6, send: 28, haul: 50, turn: 1, from: -1.35, least: 5, aim: 'mid', speed: 11.5 }, snag: { wind: 6, send: 28, haul: 48, turn: 1, from: -1.5, least: 5, aim: 'low', speed: 15, wraps: 1 }, chainLeap: { wind: 6, send: 48, haul: 76, turn: -1, from: 1.4, least: 8, aim: 'high', speed: 14 } },
    butt(a, b, face, src) { const x = (b[0] - a[0]) * face, y = b[1] - a[1], w = /^ward/.test(src), t = Math.atan2(y, x) + (w ? 0 : .7667), c = Math.cos(t), s = Math.sin(t), k = (w ? .35 : 0) - .128; return [a[0] + face * c * k, a[1] + s * k]; } },
  extra(I, def) {
    const N = I.ninja, { V, clamp } = I, { mix } = V, mv = def.moves, { G, up, cut } = N.keys, K = (b, o) => Object.assign({}, b, o), io = (a, b, t) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    /* a step that really covers ground: front foot first going in, back foot first going out */
    const step = d => { const L = .38 * d, T = 20; return N.make({ ticks: T, travel: L, state: t => { const p = clamp(t / T, 0, 1), a = io(0, .55, p), b = io(.45, 1, p), l = (x, y) => .05 * Math.sin(Math.PI * clamp((p - x) / (y - x), 0, 1)), f = d > 0; return K(G, { px: G.px + L * p, fxL: G.fxL + L * (f ? a : b), fxR: G.fxR + L * (f ? b : a), fyL: f ? l(0, .55) : l(.45, 1), fyR: f ? l(.45, 1) : l(0, .55), py: G.py - .012 * Math.sin(Math.PI * p), a_trunk: G.a_trunk - .04 * d * Math.sin(Math.PI * p) }); } }); };
    mv.stepF = step(1); mv.stepB = step(-1);
    /* a hop: both feet leave the ground, knees drawn up */
    const run = (t, a, b, c, d) => { const v = 1 / ((b - a) / 2 + (c - b) + (d - c) / 2); return t <= a ? 0 : t < b ? v * (t - a) ** 2 / (2 * (b - a)) : t <= c ? v * ((b - a) / 2 + t - b) : t < d ? 1 - v * (d - t) ** 2 / (2 * (d - c)) : 1; }; /* gathers speed, flies, brakes */
    const hop = L => N.make({ ticks: 32, travel: L, state: t => { const p = clamp((t - 7) / 17, 0, 1), h = 4 * p * (1 - p), sq = Math.sin(Math.PI * io(0, 9, t)) * .06 + Math.sin(Math.PI * io(21, 32, t)) * .08, x = L * run(t, 0, 11, 19, 32), f = L * run(t, 5, 13, 19, 26); return K(G, { px: G.px + x, py: G.py + .17 * h - sq, fxL: G.fxL + f - .06 * h, fxR: G.fxR + f + .10 * h, fyL: .24 * h, fyR: .29 * h, a_footL: G.a_footL - .5 * h, a_footR: G.a_footR - .5 * h, a_trunk: G.a_trunk - .16 * h * Math.sign(L), sB: G.sB + .3 * h }); } });
    mv.hopF = hop(.95); mv.hopB = hop(-1.15);
    /* the sickle goes in low, from a deep knee, at the leg */
    const low = K(cut, { py: cut.py - .11, a_trunk: cut.a_trunk - .30, a_upR: cut.a_upR - .42, a_foreR: cut.a_foreR - .50, a_handR: cut.a_handR - .50, sB: cut.sB - .40 }), back = K(up, { py: up.py - .06 });
    const go = (s, x) => K(s, { px: s.px + x, fxL: s.fxL + x, fxR: s.fxR + x }), IN = .55, FAR_IN = 1.0;
    mv.hook = N.flow([[0, G], [15, back, { sw: .5, lift: [.05, 0] }], [20, K(back, { sB: back.sB + .1 })], [30, go(low, IN), { e: 'cut', sw: .45, lag: .1, lift: [.08, .05], foot: [0, .9] }], [40, K(go(low, IN), { sB: low.sB - .08 }), { e: 'o' }], [62, go(G, IN), { sw: .45, lift: [.06, 0], foot: [.15, .8] }], [70, go(G, IN)]], { hit: 29, travel: IN });
    /* one bound in behind the sickle */
    mv.pounce = N.flow([[0, G], [14, K(up, { py: up.py - .08 }), { sw: .5, lift: [.05, 0] }], [20, K(up, { py: up.py - .10, sB: up.sB + .12 })], [35, go(cut, FAR_IN), { e: 'cut', sw: .5, lag: .1, lift: [.30, .22], foot: [0, .92] }], [46, K(go(cut, FAR_IN), { py: cut.py - .02, sB: cut.sB - .28 }), { e: 'o' }], [72, go(G, FAR_IN), { sw: .45, lift: [.06, 0], foot: [.15, .8] }], [80, go(G, FAR_IN)]], { hit: 34, travel: FAR_IN });
    /* the sickle held upright before him */
    const ward = K(G, { px: G.px - .03, a_upR: G.a_upR + .35, a_foreR: G.a_foreR + .25, a_handR: G.a_handR + .25, sB: 98 * I.D, a_trunk: G.a_trunk + .06 });
    mv.ward = N.flow([[0, G], [9, ward, { e: 'o' }], [16, K(ward, { sB: 102 * I.D })], [34, G], [36, G]], {});
    /* the chain thrown from where he stands: the weight circles once, flies out level, drops and is hauled in */
    const wind = K(G, { a_upL: G.a_upL + .5, a_foreL: G.a_foreL + 1.0, a_handL: G.a_handL + 1.0, a_trunk: G.a_trunk + .10, px: G.px - .05, hold: 1 }), send = K(G, { a_upL: G.a_upL + .75, a_foreL: G.a_foreL + .15, a_handL: G.a_handL + .1, a_trunk: G.a_trunk - .12, px: G.px + .07 });
    const T0 = 28, HIT = 40, FAR = 2.3; mv.cast = N.flow([[0, G], [20, wind], [27, K(wind, { a_foreL: wind.a_foreL + .15 })], [35, send, { e: 'o' }], [50, send], [76, G], [82, G]], { hit: HIT });
    const m = N.duelMoves[N.duelMoves.length - 1], hand = t => { const P = N.joints(m.state(t)); return [P.gL[0], P.gL[1] - .02, 0]; };
    const iron = t => { const h = hand(t); if (t < T0) { const a = -Math.PI / 2 - io(4, 12, t) * .4 - 2 * Math.PI * Math.pow(clamp((t - 6) / (T0 - 6), 0, 1), 1.25) - .6 * io(18, T0, t), r = .40; return [h[0] + Math.cos(a) * r, Math.max(.06, h[1] + Math.sin(a) * r), 0]; } const s = iron(T0 - .001), u = clamp((t - T0) / (HIT - T0), 0, 1), e = [hand(HIT)[0] + FAR, 1.20, 0]; if (t <= HIT + 3) return [s[0] + (e[0] - s[0]) * u, s[1] + (e[1] - s[1]) * u + .10 * Math.sin(Math.PI * u), 0]; const d = clamp((t - HIT - 3) / 14, 0, 1), b = io(HIT + 8, 74, t); return [e[0] + (h[0] + .02 - e[0]) * b, Math.max(.06, e[1] - 1.1 * d * d + (h[1] - .40) * io(62, 76, t)), 0]; };
    m.rope = (P, t) => { const w = io(3, 9, t) * (1 - io(70, 80, t)); if (!w) return P; const h = hand(t), W = iron(t), D = Math.hypot(W[0] - h[0], W[1] - h[1]), sag = t < T0 ? .01 : t < HIT + 3 ? .05 * D : .10 * D * (1 - io(66, 78, t)); return P.map((p, i) => { if (i > 8) return p; const u = i / 8, q = mix(W, h, u); q[1] = Math.max(.012, q[1] - 4 * sag * u * (1 - u)); return i === 8 ? p : mix(p, q, w); }); };
    /* what cuts: the hooked blade, from the grip to its point; and the chain as one line, from his left hand to the weight */
    const chain = q => q.duel ? null : N.rope(q.tk);
    def.blades = (J, q, t, move) => { const g = J.gK && Math.hypot(...J.gK) > .01 ? J.gK : J.gR, a = Math.atan2(J.sB[1], J.sB[0]), c = Math.cos(a), s = Math.sin(a), R = (J.duelRope || chain(q)).pts, i = Math.min(R.length - 1, 3), u = V.norm(V.sub(R[0], R[i])); const w = /^ward/.test(move); /* on guard the taut chain below the handle turns a blade as well */ return { b0: w ? [g[0] - c * .35, g[1] - s * .35, 0] : g, b1: w ? [g[0] + c * .42, g[1] + s * .42, 0] : [g[0] + c * .27 + s * .26, g[1] + s * .27 - c * .26, 0], c0: q.duel ? J.gL : N.drawn(J, N.shell_F).gL, c1: V.mad(R[0], u, .09) }; };
    /* breaking one move off into another: his joints turn by angle, so the core cannot mix them, and the chain goes from one shape to the other */
    const ropeOf = q => { const J = I.skeleton(q, def.sheet), R = (J.duelRope || chain(q)).pts, f = N.curve(R); return Array.from({ length: 23 }, (_, i) => f(i / 22)); };
    def.between = (A, B, u, off) => { const a = N.stateOf(A), b = K(N.stateOf(B)); if (u >= 1) return B; const a1 = K(a); for (const k of ['px', 'fxL', 'fxR']) a1[k] -= off; N.unwind([a1, b]); const s = {}; for (const k in b) s[k] = typeof a1[k] === 'number' && typeof b[k] === 'number' ? a1[k] + (b[k] - a1[k]) * u : b[k]; s.v = u < .5 ? a1.v : b.v; for (const k of ['L', 'R']) { const n = z => z['kn' + k] !== undefined ? z['kn' + k] : Math.sin(z['a_thigh' + k] - z['a_shin' + k]) >= 0 ? 1 : -1; s['kn' + k] = n(a1) + (n(b) - n(a1)) * u; } const RA = ropeOf(A), RB = ropeOf(B); return N.pose(s, { mv: 0, tk: 0, rope: RA.map((p, i) => mix([p[0] - off, p[1], 0], RB[i], u)) }); };
  } });
