/* The spear monk in the duel. He strikes with the spear head (off: 1, measured from his near hand) and parries with the whole shaft.
   His spear outreaches a sword, but it needs room: closer than `min` he cannot bring the point to bear and has to give ground first. The name Kaigen means sea and wind. */
Duel.fighter('monk', { shaft: { snap: 12, weight: .1 }, tempo: { wind: .8, rec: .62, stun: .62 }, carry: ['longThrust','highThrust','lowThrust','chop'], name: 'Kaigen', kanji: '海玄', base: 'guard', close: { of: 'chop', at: 22, within: 2.3, or: [{ of: 'parryHigh', at: 11 }, { of: 'parryMid', at: 11 }] },
  points: { speed: 6, strength: 5, size: 4, reach: 9, armour: 0, skill: 6 }, temper: { aggression: .4, patience: .8 },
  moves: {
    idle:       { k: 'idle', src: 'idle', warp: [[0, 0], [120, 120]], brk: 13 },
    longThrust: { k: 'atk', line: 'mid', warp: [[0, 5], [16, 27], [20, 30], [25, 37], [29, 41], [38, 54], [62, 86]], act: [23, 28], min: 2.5, cost: 12, point: 1, off: 1 },
    highThrust: { k: 'atk', line: 'high', warp: [[0, 3], [16, 24], [21, 30], [26, 38], [30, 42], [38, 53], [62, 84]], act: [24, 29], min: 2.5, cost: 12, point: 1, off: 1 },
    lowThrust:  { k: 'atk', line: 'low', warp: [[0, 3], [16, 24], [22, 31], [27, 39], [31, 43], [39, 54], [63, 86]], act: [25, 30], min: 2.5, cost: 12, point: 1, off: 1 },
    chop:       { k: 'atk', line: 'high', warp: [[0, 3], [18, 26], [26, 38], [34, 51], [37, 55], [47, 68], [72, 98]], act: [31, 37], min: 2.4, cost: 14, heavy: 1, raised: 1, off: 1 },
    /* the thrust shown and held back */
    feint:      { k: 'feint', src: 'longThrust', warp: [[0, 5], [16, 27], [20, 30], [24, 30], [38, 8], [41, 5]], looks: 'longThrust', shows: 21, min: 2.35, cost: 5 },
    parryHigh: { k: 'parry', line: 'high', warp: [[0, 0], [5, 9], [17, 24], [30, 46]], act: [4, 17], cost: 4 },
    parryMid:  { k: 'parry', line: 'mid', warp: [[0, 0], [4, 8], [15, 23], [27, 42]], act: [3, 15], cost: 4 },
    parryLow:  { k: 'parry', line: 'low', warp: [[0, 0], [4, 8], [15, 23], [27, 42]], act: [3, 15], cost: 4 },
    stepF: { k: 'step', warp: [[0, 0], [15, 20]], cost: 0 }, /* backwards he walks slower than a man comes forwards */ stepB: { k: 'step', warp: [[0, 0], [21, 20]], cost: 0 },
    dashF: { k: 'dash', warp: [[0, 0], [21, 34]], cost: 7 }, dashB: { k: 'dash', warp: [[0, 0], [20, 34]], cost: 7 },
    hurt:   { k: 'stun', warp: [[0, 0], [6, 6], [8, 9], [25, 34]], join: 8 },
    reel:   { k: 'stun', warp: [[0, 0], [8, 10], [18, 22], [43, 60]], join: 8 },
    broken: { k: 'stun', warp: [[0, 0], [8, 9], [17, 24], [44, 56], [64, 86]], join: 8, helpless: 1 },
    kneel:  { k: 'stun', warp: [[0, 0], [22, 28], [44, 58], [60, 75]], join: 8, joinFrom: { kneel: 44 }, hold: 1, helpless: 1 },
    dying:  { k: 'dead', warp: [[0, 0], [8, 8], [31, 42], [50, 62], [66, 90], [76, 102]], join: 8, joinFrom: { kneel: 48 }, hold: 1 },
    bow: { k: 'show', warp: [[0, 0], [104, 124]] }, win: { k: 'show', warp: [[0, 0], [130, 138]], hold: 1 },
  },
  extra(I, def) { Duel.footwork(I, def, def.poses.guard, { f: .46, b: .48, T: 20, idle: { py: -.007, lean: 1, hF: .008, hB: .008, hang: .10 } }); } });
