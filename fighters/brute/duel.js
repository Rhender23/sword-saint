/* The hammer brute in the duel. His name Tettsui means iron hammer. Slow, long and heavy: every wind-up can be read, and every miss leaves him open.
   Only the head of the hammer hurts (off: 1 = the second "blade" of the table, laid along the striking face); the handle is what he parries with. */
Duel.fighter('brute', { shaft: { snap: 12, weight: .1 }, carry: ['smash','rise','ram'], name: 'Tettsui', kanji: '鉄槌', base: 'guard', close: { of: 'parryMid', at: 10, within: 1.9 },
  points: { speed: 1, strength: 9, size: 7, reach: 4, armour: 3, skill: 10 }, temper: { aggression: .7, patience: .8 },
  moves: {
    idle:  { k: 'idle', src: 'idle', warp: [[0, 0], [120, 120]], brk: 18 },
    smash: { k: 'atk', line: 'high', warp: [[0, 10], [17, 60], [24, 84], [27, 90], [34, 110], [37, 117], [44, 140], [57, 190]], act: [29, 37], min: 2.4, cost: 16, heavy: 1, raised: 1, crush: 1, maim: 1, off: 1 },
    rise:  { k: 'atk', line: 'low', warp: [[0, 2], [14, 30], [18, 38], [26, 52], [30, 58], [37, 68], [53, 96]], act: [22, 29], min: 2.2, cost: 14, maim: 1, off: 1 },
    ram:   { k: 'atk', line: 'mid', warp: [[0, 2], [14, 24], [17, 28], [22, 36], [26, 40], [34, 54], [51, 80]], act: [19, 25], min: 2.2, cost: 15, maim: 1, off: 1, dull: 1 },
    /* the smash, held at the top and taken back */
    feint: { k: 'feint', src: 'smash', warp: [[0, 10], [17, 60], [21, 62], [38, 24], [42, 10]], looks: 'smash', shows: 19, cost: 6 },
    parryHigh: { k: 'parry', line: 'high', warp: [[0, 0], [6, 13], [20, 32], [36, 64]], act: [5, 19], cost: 4 },
    parryMid:  { k: 'parry', line: 'mid', warp: [[0, 0], [5, 10], [17, 26], [31, 46]], act: [5, 16], cost: 4 },
    parryLow:  { k: 'parry', line: 'low', warp: [[0, 0], [4, 10], [17, 26], [29, 48]], act: [4, 17], cost: 4 },
    stepF: { k: 'step', warp: [[0, 0], [16, 24]], cost: 0 }, stepB: { k: 'step', warp: [[0, 0], [16, 24]], cost: 0 },
    dashF: { k: 'dash', warp: [[0, 0], [26, 42]], cost: 8 }, dashB: { k: 'dash', warp: [[0, 0], [26, 42]], cost: 9 },
    hurt:   { k: 'stun', warp: [[0, 0], [6, 7], [8, 10], [24, 38]], join: 8 },
    reel:   { k: 'stun', warp: [[0, 0], [8, 10], [19, 24], [50, 66]], join: 8 },
    broken: { k: 'stun', warp: [[0, 0], [8, 9], [18, 26], [48, 62], [72, 92]], join: 8, helpless: 1 },
    kneel:  { k: 'stun', warp: [[0, 0], [22, 28], [44, 60], [62, 79]], join: 8, joinFrom: { kneel: 44 }, hold: 1, helpless: 1 },
    dying:  { k: 'dead', warp: [[0, 0], [8, 9], [32, 46], [50, 68], [66, 88], [78, 108]], join: 8, joinFrom: { kneel: 50 }, hold: 1 },
    bow: { k: 'show', warp: [[0, 0], [104, 126]] }, win: { k: 'show', warp: [[0, 0], [132, 148]], hold: 1 },
  },
  extra(I, def) {
    Duel.footwork(I, def, def.poses.guard, { f: .46, b: .42, T: 24, idle: { py: -.006, lean: 1, hF: .012 } });
    if (typeof window !== 'undefined') return; // the rest is for table.js alone: which lines of the hammer touch things. The drawing is not changed.
    const D = Math.PI / 180, S = def.sheet, rig = S.rig, FACE = { smash: -12, rise: 12 };
    S.weapon = { main: { toGuard: -.5, blade: 1.55 }, off: { toGuard: .96, blade: .42 } };
    for (const n in def.moves) { const was = def.moves[n].pose; def.moves[n].pose = t => Object.assign({}, was(t), { face: FACE[n] || 0 }); }
    S.rig = (q, J) => { rig(q, J); J.gL = J.gR = J.hm; const a = q.face * D, [x, y] = J.sF; J.sB = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 0]; }; } });
