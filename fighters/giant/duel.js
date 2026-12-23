/* The armoured giant in the duel. His name Tetsuoni means iron ogre. A move whose drawing does not exist yet is left out of the fight by itself. */
Duel.fighter('giant', { shaft: { snap: 12, weight: .1 }, name: 'Tetsuoni', kanji: '鉄鬼', base: 'guard', tempo: { wind: 1, rec: .86 }, carry: ['greatCut', 'lunge', 'sweep'],
  points: { speed: 3, strength: 7, size: 7, reach: 5, armour: 3, skill: 3 }, temper: { aggression: .7, patience: .4 },
  moves: {
    idle:     { k: 'idle', src: 'idle', warp: [[0, 0], [120, 120]], brk: 16 },
    greatCut: { k: 'atk', line: 'high', warp: [[0, 6], [18, 46], [23, 56], [31, 65], [35, 72], [47, 94], [68, 138]], act: [26, 35], min: 2.3, cost: 14, heavy: 1, raised: 1 },
    lunge:    { k: 'atk', line: 'mid', warp: [[0, 3], [15, 30], [19, 42], [24, 50], [27, 54], [36, 70], [54, 98]], act: [21, 28], min: 2.3, cost: 13, point: 1 },
    sweep:    { k: 'atk', line: 'low', warp: [[0, 3], [14, 28], [18, 38], [24, 47], [28, 54], [36, 68], [56, 96]], act: [21, 28], min: 2.3, cost: 12 },
    /* the great cut, stopped at the top and taken back */
    feint:    { k: 'feint', src: 'greatCut', warp: [[0, 6], [18, 46], [22, 48], [38, 10], [40, 6]], looks: 'greatCut', shows: 21, cost: 6 },
    parryHigh: { k: 'parry', line: 'high', warp: [[0, 0], [6, 14], [20, 34], [36, 66]], act: [5, 19], cost: 4 },
    parryMid:  { k: 'parry', line: 'mid', warp: [[0, 0], [4, 8], [16, 24], [28, 42]], act: [4, 15], cost: 4 },
    stepF: { k: 'step', warp: [[0, 0], [17, 24]], cost: 0 }, stepB: { k: 'step', warp: [[0, 0], [17, 24]], cost: 0 },
    dashF: { k: 'dash', warp: [[0, 0], [23, 38]], cost: 7 }, dashB: { k: 'dash', warp: [[0, 0], [23, 38]], cost: 8 },
    hurt:   { k: 'stun', warp: [[0, 0], [6, 6], [8, 9], [26, 34]], join: 8 },
    reel:   { k: 'stun', warp: [[0, 0], [8, 10], [19, 22], [47, 60]], join: 8 },
    broken: { k: 'stun', warp: [[0, 0], [8, 9], [17, 24], [45, 56], [67, 86]], join: 8, helpless: 1 },
    kneel:  { k: 'stun', warp: [[0, 0], [22, 28], [44, 58], [60, 75]], join: 8, joinFrom: { kneel: 44 }, hold: 1, helpless: 1 },
    dying:  { k: 'dead', warp: [[0, 0], [8, 8], [32, 44], [52, 66], [68, 92], [78, 104]], join: 8, joinFrom: { kneel: 50 }, hold: 1 },
    bow: { k: 'show', warp: [[0, 0], [104, 124]] }, win: { k: 'show', warp: [[0, 0], [130, 138]], hold: 1 },
  },
  extra(I, def) {
    /* on his knees his sword sinks until the point rests on the ground, so nobody has to stand in it to end the fight */
    const D = Math.PI / 180, ease = (a, b, t) => { const r = Math.min(1, Math.max(0, (t - a) / (b - a))); return r * r * (3 - 2 * r); }, H = 2.4 / 1.75;
    const sink = (mv, a, b, c, d) => { if (!mv) return; const was = mv.pose; mv.pose = t => { const q = was(t), u = ease(a, b, t) * (1 - ease(c, d, t)); if (!u) return q; const now = Math.atan2(q.dF[1], q.dF[0]), low = -Math.asin(Math.min(.9, Math.max(0, (q.hF[1] * H + .27) / 1.6))), g = now + (low - now) * u; return Object.assign({}, q, { dF: [Math.cos(g), Math.sin(g), 0], bF: [Math.cos(g + 90 * D), Math.sin(g + 90 * D), 0] }); }; };
    sink(def.moves.kneel, 16, 44, 1e4, 1e5);
    Duel.footwork(I, def, def.poses.guard, { f: .5, b: .46, T: 24, idle: { py: -.006, lean: .8, hF: .012 } }); } });
