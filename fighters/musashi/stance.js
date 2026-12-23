/* Musashi's three ways of fighting, for a person's thumbs. Each has a guard of its own and two attacks (the player's pair() names them):
     high    the long sword over his head. chop: down from there through head and trunk, with a long stride. fell: the same weight carried on down to the legs. Far, heavy, slow to recover, dear in breath
     middle  his common guard. flick: a short quick cut out of the wrist, soon over and cheap. thrust: as on his common sheet
     low     sunk deep, both blades out. rise: the edge turned up and drawn from the ground to over his head. sweep: a wide level cut round at the legs
   hand: 1 keeps a move from the minds: they fight with his common sheet alone. Every edge is live within 13 ticks of the press; weight lies in what comes after it. */
(() => {
const own = (src, line, act, total, o) => ({ k: 'atk', src, line, act, warp: [[0, 0], [total, total * 2]], own: 1, hand: 1, ...o }), into = (n, m) => ({ [n]: m, [n + 'In']: { ...m, src: m.src + 'In', carries: m.src, cost: m.cost + 2 } });
Duel.stance('musashi', {
  common: into('flick', own('flick', 'mid', [6, 10], 27, { cost: 5 })),
  stances: {
    high: { moves: { idle: { src: 'idleHigh' }, stepF: { src: 'stepFHigh' }, stepB: { src: 'stepBHigh' }, close: { k: 'idle', src: 'closeHigh', warp: [[0, 0], [120, 120]], cost: 0, brk: 8, within: 1.7 },
      ...into('chop', own('chop', 'high', [9, 15], 50, { cost: 13, heavy: 1 })), ...into('fell', own('fell', 'low', [10, 15], 54, { cost: 13, heavy: 1 })) } },
    low: { moves: { idle: { src: 'idleLow' }, stepF: { src: 'stepFLow' }, stepB: { src: 'stepBLow' }, close: { k: 'idle', src: 'closeLow', warp: [[0, 0], [120, 120]], cost: 0, brk: 8, within: 1.7 },
      ...into('rise', own('rise', 'mid', [7, 14], 40, { cost: 9, rises: 1 })), ...into('sweep', own('sweep', 'low', [10, 13], 44, { cost: 10 })) } } },
  extra(I, def) { const M = def.moves, K = (b, o) => Object.assign({}, b, o), G = K(def.poses.guard, { tF: 0, tB: 0 }), P = def.poses;
    P.stanceHigh = K(G, { py: .68, lean: 3, cyaw: 64, head: 0, hF: [.3, 1.5, -.22], sF: 130, hB: [-.36, .8, .36], sB: -20, fF: [.5, 0, -.06], fB: [-.5, 0, .12] });
    P.stanceLow = K(G, { py: .5, lean: 34, cyaw: 66, head: -10, hF: [.86, .6, -.18], sF: -22, hB: [-.62, 1.0, .4], sB: 172, fF: [.66, 0, -.06], fB: [-.7, 0, .12] });
    const near = { High: K(P.stanceHigh, { lean: 0, hF: [.24, 1.5, -.24], sF: 130 }), Low: K(P.stanceLow, { py: .54, lean: 20, hF: [.34, .72, -.26], sF: -48 }) };
    const still = (g, a) => ({ ticks: 120, loop: 1, pose: t => { const s = (1 - Math.cos(t / 60 * Math.PI)) / 2; return K(g, { py: g.py - .008 * s, lean: g.lean + s, hF: [g.hF[0], g.hF[1] - .01 * s, g.hF[2]], hB: [g.hB[0], g.hB[1] - .008 * s, g.hB[2]], sF: g.sF + a * s }); } });
    for (const n of ['High', 'Low']) { const g = P['stance' + n]; M['idle' + n] = still(g, 1.5); M['close' + n] = still(near[n], 1); for (const w of ['stepF', 'stepB']) M[w + n] = { ticks: M[w].ticks, travel: M[w].travel, pose: () => g }; }
    /* two drawn ticks for each tick of the duel */
    const H = P.stanceHigh, L = P.stanceLow, cut = { arm: 'a', blade: 'A', foot: [0, .9] }, out = { arm: 'o', blade: 'o' }, home = { arm: 's', blade: 's' }, wind = { arm: 'o', blade: 'o' }, flow = (hit, ...keys) => I.polishMove(I.flow(keys, { hit }), def.sheet, { sharp: 0, span: 2 });
    /* on the way back the long sword is drawn in first and raised or lowered after that, so it does not pass through a man in front of him */
    /* high: drawn up to his full height, then all of it comes down */
    const cW = K(H, { px: -.08, py: .7, lean: -3, cyaw: 68, hF: [.06, 1.64, -.22], sF: 158 }), cH = K(H, { px: .42, py: .55, lean: 30, cyaw: 58, head: -4, hF: [1.06, 1.0, -.18], sF: 18, hB: [-.42, .63, .36], sB: -32, fF: [1.2, 0, -.06], rB: -22 }), cL = K(cH, { px: .44, py: .52, lean: 38, hF: [.9, .54, -.18], sF: -26 });
    M.chop = flow(24, [0, H], [12, cW, wind], [24, cH, cut], [31, cL, out], [50, cL], [70, K(H, { px: .2, py: .6, lean: 16, hF: [.5, 1.0, -.2], sF: 58, fF: [.86, 0, -.06] }), home], [92, H, home], [100, H]);
    const fW = K(H, { px: -.04, py: .62, lean: 2, cyaw: 60, hF: [.1, 1.58, -.24], sF: 156 }), fH = K(H, { px: .32, py: .45, lean: 42, cyaw: 60, head: -14, hF: [.96, .72, -.16], sF: 8, hB: [-.3, .72, .4], sB: -14, fF: [1.08, 0, -.06], fB: [-.56, 0, .12], rB: -22 }), fL = K(fH, { py: .41, lean: 50, head: -18, hF: [.86, .34, -.12], sF: -17 });
    M.fell = flow(25, [0, H], [12, fW, wind], [25, fH, cut], [31, fL, out], [54, fL], [76, K(H, { px: .14, py: .55, lean: 20, hF: [.5, .92, -.2], sF: 56, fF: [.8, 0, -.06], fB: [-.54, 0, .12] }), home], [100, H, home], [108, H]);
    /* middle: hand and point hardly leave the line */
    const kW = K(G, { px: .0, py: .66, lean: 9, hF: [.5, 1.24, -.2], sF: 88 }), kH = K(G, { px: .22, py: .59, lean: 21, cyaw: 60, hF: [.94, 1.08, -.17], sF: 14, fF: [.82, 0, -.06], rB: -8 }), kL = K(kH, { hF: [.9, .98, -.14], sF: -8 });
    M.flick = flow(16, [0, G], [8, kW, wind], [16, kH, cut], [20, kL, out], [25, kL], [38, K(G, { px: .1, py: .63, lean: 17, hF: [.58, 1.0, -.2], sF: 34, fF: [.66, 0, -.06] }), home], [50, G, home], [54, G]);
    /* low: the edge turns up, and body and blade rise together */
    const rW = K(L, { px: -.08, py: .46, lean: 36, cyaw: 58, hF: [.32, .53, -.26], sF: 27, tF: 180, hB: [-.5, .8, .4], sB: 190, fF: [.66, 0, -.06] }), rM = K(L, { px: .1, py: .5, lean: 32, cyaw: 58, hF: [.56, .74, -.22], sF: 8, tF: 180, hB: [-.46, .72, .38], sB: 195, fF: [.92, 0, -.06], fB: [-.6, 0, .12] }), rH = K(L, { px: .4, py: .55, lean: 29, cyaw: 60, head: -6, hF: [1.04, .98, -.18], sF: -16, tF: 180, hB: [-.42, .66, .36], sB: 200, fF: [1.14, 0, -.06], fB: [-.54, 0, .12], rB: -16 }), rL = K(rH, { px: .42, py: .63, lean: 8, head: 4, hF: [.78, 1.5, -.22], sF: -84, tF: 180, hB: [-.4, .72, .36], sB: 206 });
    M.rise = flow(21, [0, L], [10, rW, wind], [16, rM, { e: 'a' }], [21, rH, { e: 'l' }], [30, rL, out], [42, rL], [58, K(L, { px: .1, py: .56, lean: 20, hF: [.4, 1.0, -.24], sF: -62, tF: 180, hB: [-.5, .85, .4], sB: 190, fF: [.84, 0, -.06], fB: [-.62, 0, .12] }), home], [74, L, home], [80, L]);
    /* both blades trail behind him, then the long one goes round on the far side, close over the ground */
    const sM = K(L, { px: -.04, py: .5, lean: 30, cyaw: 48, hF: [.5, .6, -.42], sF: 45, tF: -110 }), sW = K(L, { px: -.12, py: .5, lean: 24, cyaw: 30, pyaw: 50, hF: [.27, .5, -.46], sF: 172, tF: -108, hB: [-.4, .98, .4], sB: 158 }), sH = K(L, { px: .38, py: .46, lean: 48, cyaw: 60, head: -18, hF: [1.0, .46, -.2], sF: 22, tF: -110, hB: [-.5, .84, .42], sB: 164, fF: [1.12, 0, -.06], fB: [-.54, 0, .12], rB: -24 }), sL = K(sH, { cyaw: 74, hF: [.9, .44, .02], sF: 4, tF: -140 });
    M.sweep = flow(25, [0, L], [6, sM, { arm: 'a', blade: 'a' }], [13, sW, out], [25, sH, { arm: 's', blade: 'A', foot: [0, .9] }], [32, sL, out], [48, sL], [80, L, home], [88, L]); } });
})();
