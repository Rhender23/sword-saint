(function () {
'use strict';
/* The archer wounded. armour: laced plates on trunk and shoulder, nothing on the face. weight: the dagger is light, 1 being a long sword.
   A bow needs two arms and a straight back: hurt in the arm or trunk she loses it where she stands (yields) and goes for the dagger (`lost`). With a bad leg she still shoots, but cannot spring away. */
const lay = Duel.lay, ease = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const mix = (a, b, k) => { const o = Object.assign({}, b); for (const n in b) if (typeof b[n] === 'number') o[n] = (a[n] || 0) + (b[n] - (a[n] || 0)) * k; else if (Array.isArray(b[n]) && Array.isArray(a[n])) o[n] = b[n].map((v, i) => a[n][i] + (v - a[n][i]) * k); return o; };
const some = (add, k) => { const o = {}; for (const n in add) o[n] = Array.isArray(add[n]) ? add[n].map(v => v * k) : add[n] * k; return o; };
/* the arrow on its way from the quiver has a place of its own, so it goes along */
const put = (q, add) => { const o = lay(q, add), h = Saint.fighters.archer.sheet.body.height / 1.75; if (q.carry) { const n = q.carry.n; o.carry = Object.assign({}, q.carry, { n: [n[0] + (add.px || 0) * h, n[1] + (add.py || 0) * h, n[2]] }); } return o; };
/* the near leg is towed behind her, with the bow in hand more upright (engine/limp.js); the far arm hangs dead */
const lame = (q, t, n, m, o) => { const w = Duel.lameLeg(q, t, n, m, Saint.fighters.archer.sheet.body.height / 1.75, o); return q.carry ? Object.assign(w, { carry: put(q, { px: w.px - q.px, py: w.py - q.py }).carry }) : w; };
const LEG = (q, t, n, m) => lay(lame(q, t, n, m, { lean: 11, lift: -.05, hold: .08 }), { hB: [-.08, -.03, 0] }), BOW = (q, t, n, m) => lame(q, t, n, m, { lean: 4, head: 3, px: .06, lift: -.05 });
const ARM = { lean: 11, head: 8, py: -.02 }, FOLD = { py: -.05, lean: 24, head: 12, hB: [0, -.10, 0], hF: [-.24, -.02, 0] };
/* struck, the bow slips from her hand and she gropes for the dagger */
const lost = (add, limp, lamed) => (I, def) => { const p = def.moves.draw, own = { ticks: 80, pose: t => p.pose(t) }; return { lost: { ticks: 80, pose: t => { const k = ease(4, 46, t), r = Math.sin(Math.PI * Math.min(1, t / 34)); let q = lay(p.pose(t), some(add, k)); q = lay(q, { px: -.07 * r, lean: -13 * r, head: -16 * r }); if (lamed) { const w = LEG(q, t, 'lost', own); q = mix(q, w, k); } return limp ? Duel.slack(q, t, own, k) : q; } } }; };
const drop = { k: 'stun', src: 'lost', drops: 'bowDown', turn: 12, warp: [[0, 0], [10, 9], [22, 24], [28, 30], [38, 42], [48, 54], [56, 74]], join: 8 };
const near = { idle: {}, thrust: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} };
Duel.injury('archer', {
  weight: 1.55,
  armour: { head: 0, neck: .1, torso: 0.63, upperarm: 0.61, forearm: 0.52, thigh: 0.55, shin: 0.52 },
  yields: { arm: 'dagger_arm', body: 'dagger_body', armleg: 'dagger_armleg' },
  postures: {
    leg: { slow: 1, drag: 1.25, adj: BOW, moves: { idle: {}, shot: {}, stepF: {}, stepB: {}, draw: {}, hurt: {}, reel: {} } },
    empty_leg: { slow: 1, drag: 1.25, adj: BOW, moves: { idle: {}, nock: {}, stepF: {}, stepB: {}, draw: {}, hurt: {}, reel: {} } },
    dagger_leg: { slow: 1.15, drag: 1.6, adj: LEG, moves: Object.assign({ stab: {}, parryHigh: {} }, near) },
    dagger_arm: { slow: 1.15, drag: 1.1, draw: lost(ARM, 1), adj: (q, t, n, m) => Duel.slack(lay(q, ARM), t, m), moves: Object.assign({ rush: {}, dashB: {}, lost: drop }, near) },
    dagger_body: { slow: 1.18, drag: 1.35, draw: lost(FOLD), adj: q => lay(q, FOLD), moves: Object.assign({ lost: drop }, near) },
    dagger_armleg: { slow: 1.3, drag: 1.6, draw: lost(ARM, 1, 1), adj: (q, t, n, m) => Duel.slack(LEG(lay(q, ARM), t, n, m), t, m), moves: Object.assign({ lost: drop }, near) },
  } });
})();
