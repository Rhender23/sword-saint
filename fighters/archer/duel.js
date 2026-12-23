/* The white-haired archer in the duel. She fights in three forms: an arrow on the string, the bow without one, and the dagger once the bow is on the ground.
   Far away she is deadly, one arrow at a time out of ten, and each new arrow costs her a second. Close by she has to let the bow go for good and trust a short blade. */
(() => {
  const far = (d, near, v) => d > near ? v : -30;
  const bowHurt = { k: 'stun', src: 'hurt', warp: [[0, 0], [7, 8], [10, 12], [32, 57]], join: 8, then: 'empty' };
  const bowDead = { k: 'dead', src: 'dying', warp: [[0, 0], [8, 8], [28, 34], [48, 62], [64, 78], [90, 118]], join: 8, hold: 1 };
  const stun = (src, then) => ({ hurt: { k: 'stun', src, warp: [[0, 0], [7, 8], [10, 12], [32, 57]], join: 8, then }, reel: { k: 'stun', src, warp: [[0, 0], [8, 9], [24, 20], [44, 57]], join: 8, then }, broken: { k: 'stun', src, warp: [[0, 0], [8, 9], [40, 22], [64, 57]], join: 8, helpless: 1, then } });
  const draw = { k: 'switch', then: 'dagger', turn: 5, drops: 'bowDown', warp: [[0, 0], [4, 7], [13, 24], [16, 30], [22, 42], [29, 54], [38, 74]], cost: 4, say: 'Too close. Let the bow go.', when: (d, me) => /^empty/.test(me.d.form) && me.ammo < 1 ? 20 : d < 2.6 ? 18 : d < 3 ? 6 : -40 };
  Duel.fighter('archer', { tempo: { wind: .74, rec: .46, stun: .46, walk: 1.2 }, name: 'Shirasagi', kanji: '白鷺', base: 'guard', near: 1.35, gap: 6.8, arrows: 10, she: 1,
    points: { speed: 4, strength: 1, size: 3, reach: 5, armour: 2, skill: 18 }, temper: { aggression: .8, patience: .15 },
    keep: 4.6,
    moves: Object.assign({
      idle: { k: 'idle', src: 'idleReady', warp: [[0, 0], [120, 120]], brk: 11 },
      shot: { k: 'atk', shot: 1, line: 'mid', warp: [[0, 8], [14, 44], [17, 54], [28, 82], [38, 116], [48, 147], [51, 150], [57, 156], [68, 190], [82, 240]], act: [51, 52], range: 8, cost: 8, then: 'empty', turn: 52, when: d => d > 3 ? 17 : d > 2.5 ? 3 : -25, say: 'Breathe out. Loose.' },
      /* the same shot, lifted at the last moment to the head: seen late, guarded high */
      shotHigh: { k: 'atk', shot: 1, line: 'high', src: 'shotUp', looks: 'shot', shows: 43, warp: [[0, 8], [14, 44], [17, 54], [28, 82], [38, 116], [48, 147], [51, 150], [57, 156], [68, 190], [82, 240]], act: [51, 52], range: 8, cost: 8, then: 'empty', turn: 52, when: d => d > 3 ? 26 : d > 2.5 ? 3 : -25, say: 'Breathe out. Loose.' },
      stepF: { k: 'step', src: 'stepReadyF', warp: [[0, 0], [16, 22]], cost: 0 }, stepB: { k: 'step', src: 'stepReadyB', warp: [[0, 0], [16, 22]], cost: 0 },
      dashB: { k: 'dash', src: 'springReady', warp: [[0, 0], [19, 26]], cost: 9 }, draw, dying: bowDead,
    }, stun('hurt', 'empty')),
    forms: {
      empty: { keep: 4.6, moves: Object.assign({
        idle: { k: 'idle', src: 'idleBow', warp: [[0, 0], [120, 120]], brk: 11 },
        nock: { k: 'switch', then: '', needsArrow: 1, turn: 29, warp: [[0, 7], [6, 26], [8, 32], [14, 48], [19, 64], [24, 82], [29, 97]], cost: 2, say: 'Another arrow.', when: d => far(d, 2.9, 18) },
        stepF: { k: 'step', src: 'stepBowF', warp: [[0, 0], [16, 22]], cost: 0 }, stepB: { k: 'step', src: 'stepBowB', warp: [[0, 0], [16, 22]], cost: 0 },
        dashB: { k: 'dash', src: 'springBow', warp: [[0, 0], [19, 26]], cost: 9 }, draw, dying: bowDead }, stun('hurt', 'empty')) },
      dagger: { near: 1.05, moves: Object.assign({
        idle: { k: 'idle', src: 'guard', warp: [[0, 0], [120, 120]], brk: 11 },
        thrust: { k: 'atk', line: 'mid', warp: [[0, 3], [9, 16], [14, 24], [18, 29], [23, 38], [38, 62]], act: [13, 19], cost: 9, point: 1, when: d => d < 1.6 ? 0 : -16 },
        rush: { k: 'atk', line: 'mid', warp: [[0, 4], [7, 16], [12, 24], [17, 30], [23, 40], [37, 62]], act: [11, 17], cost: 12, point: 1, say: 'Inside his sword.' },
        stab: { k: 'atk', line: 'high', src: 'cutHigh', warp: [[0, 3], [11, 22], [18, 34], [22, 40], [27, 46], [42, 72]], act: [16, 22], cost: 10, when: d => d < 1.6 ? 0 : -16 },
        parryHigh: { k: 'parry', line: 'high', src: 'ward', warp: [[0, 0], [5, 9], [15, 16], [26, 34]], act: [2, 15], cost: 5 }, parryMid: { k: 'parry', line: 'mid', src: 'ward', warp: [[0, 0], [5, 9], [14, 16], [26, 34]], act: [2, 14], cost: 5 },
        stepF: { k: 'step', src: 'stepDagF', warp: [[0, 0], [13, 22]], cost: 0 }, stepB: { k: 'step', src: 'stepDagB', warp: [[0, 0], [13, 22]], cost: 0 },
        dashF: { k: 'dash', src: 'springDagF', warp: [[0, 0], [18, 26]], cost: 7 }, dashB: { k: 'dash', src: 'springDag', warp: [[0, 0], [18, 26]], cost: 8 },
        dying: { k: 'dead', src: 'dyingDagger', warp: bowDead.warp, join: 8, hold: 1 } }, stun('hurtDagger', 'dagger')) },
    },
    props: ['bowDown'],
    extra(I, def) {
      const A = I.archer, mv = def.moves, V = I.V, K = (b, o) => Object.assign({}, b, o);
      /* the loosed arrow is the game's from the first tick */
      const shot = mv.shot.pose; mv.shot.pose = t => { const q = shot(t); delete q.fly; return q; };
      const lift = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }; mv.shotUp = Object.assign({}, mv.shot, { pose: t => { const q = mv.shot.pose(t), k = lift(124, 142, t) * (1 - lift(166, 200, t)); q.hF = [q.hF[0], q.hF[1] + .10 * k, q.hF[2]]; q.lean -= 4 * k; return q; } });
      const ready = mv.shot.pose(0), bare = mv.walkF.pose(0), dag = mv.guard.pose(0), breath = { py: -.007, lean: .8, hF: .010, hB: .010 };
      const foot = (g, tag, long, fwd) => { Duel.footwork(I, def, g, { f: .34, b: .36, T: 22, idle: tag === 'Dag' ? null : breath, names: { stepF: `step${tag}F`, stepB: `step${tag}B`, idle: `idle${tag}` } }); Duel.footwork(I, def, g, { f: fwd, b: long, T: 26, hop: .10, names: { stepF: `spring${tag}F`, stepB: `spring${tag}` } }); };
      foot(ready, 'Ready', 1.05, 0); foot(bare, 'Bow', 1.05, 0); foot(dag, 'Dag', .75, .75);
      /* the thrust with a long leap into it */
      const io = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, th = mv.thrust.pose, IN = .95; mv.rush = { ticks: 64, travel: IN, hit: 27, pose: t => { const q = th(t), x = IN * io(11, 28, t), h = .14 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 11) / 17))); q.px += x; q.py += h * .5; q.fF = [q.fF[0] + x, q.fF[1] + h, q.fF[2]]; q.fB = [q.fB[0] + x, q.fB[1] + h, q.fB[2]]; return q; } };
      /* the dagger held up before her */
      const up = K(dag, { hB: [.40, 1.16, .26], sB: dag.sB + 42, lean: dag.lean - 5 }), W = I.playKeys; mv.ward = { ticks: 36, pose: t => { const q = W([[0, dag, 's'], [9, up, 'o'], [16, up, 's'], [36, dag, 's']], Math.min(t, 36)); for (const k in dag) if (typeof dag[k] !== 'number' && !Array.isArray(dag[k])) q[k] = dag[k]; return q; } };
      /* the bow where it fell, on its own */
      const lie = A.bowDown(); mv.bowDown = { ticks: 1, hold: 1, pose: () => K(bare, { drop: lie, onlyBow: 1 }) };
      def.parts = def.parts.map(p => typeof p === 'string' || p === A.parts.bow ? p : Object.assign({}, p, { build(M, J, F) { if (!J.q.onlyBow) p.build(M, J, F); } }));
      def.blades = (J, q, t, move) => { if (/^shot/.test(move) && t >= 150 && t < 154) { q = mv[move].pose(149); J = I.skeleton(q, def.sheet); } /* the arrow leaves from where it lay at full draw */ const d = J.sB, g = J.gR, o = { b0: g, b1: V.mad(g, d, /^ward/.test(move) ? .42 : .30) }; if (/^ward/.test(move)) o.b0 = V.mad(g, d, -.12); /* the armoured forearm helps */ if (q.held > .5) { const B = A.bow(J); o.b0 = o.b1 = J.gL; o.c0 = B.N; o.c1 = V.mad(B.N, B.dir, A.ARROW); } else o.c0 = o.c1 = g; return o; };
    } });
})();
