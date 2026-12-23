/* Baking only: sliding steps and quiet breathing, made for any fighter from his guard pose. Feet stay planted: the front foot lands before the back one leaves. */
(function (G) {
'use strict';
G.Duel.footwork = (I, def, g, o) => {
  const K = (b, x) => Object.assign({}, b, x), T = o.T || 18, mv = def.moves;
  const at = (dx, f, b, more) => K(g, Object.assign({ px: g.px + dx, fF: [g.fF[0] + f, g.fF[1], g.fF[2]], fB: [g.fB[0] + b, g.fB[1], g.fB[2]] }, more));
  const N = Object.assign({ stepF: 'stepF', stepB: 'stepB', idle: 'idle' }, o.names), whole = q => { for (const k in g) if (typeof g[k] !== 'number' && !Array.isArray(g[k])) q[k] = g[k]; return q; }; /* words and notes in a pose cannot be mixed */
  const play = keys => t => { const q = whole(I.playKeys(keys.map(([a, q, e]) => [a, q, e || 's']), Math.min(t, T))); if (o.hop) { const h = Math.sin(Math.PI * Math.min(1, t / T)); q.py += o.hop * h; q.fF[1] += o.hop * h * .8; q.fB[1] += o.hop * h * .8; } return q; };
  if (o.f && !mv[N.stepF]) mv[N.stepF] = { ticks: T, travel: o.f, pose: play([[0, g], [T * .5, at(o.f * .55, o.f, 0, { py: g.py - .012, lean: g.lean + 2 })], [T, at(o.f, o.f, o.f)]]) };
  if (o.b && !mv[N.stepB]) mv[N.stepB] = { ticks: T, travel: -o.b, pose: play([[0, g], [T * .5, at(-o.b * .55, 0, -o.b, { py: g.py - .012, lean: g.lean - 2 })], [T, at(-o.b, -o.b, -o.b)]]) };
  /* one breath every two seconds */
  if (o.idle && !mv[N.idle]) mv[N.idle] = { ticks: 120, loop: 1, pose: t => { const s = (1 - Math.cos(t / 120 * 2 * Math.PI)) / 2, q = K(g); for (const k in o.idle) { if (q[k] === undefined) continue; q[k] = Array.isArray(q[k]) ? [q[k][0], q[k][1] - o.idle[k] * s, q[k][2]] : q[k] + o.idle[k] * s; } return q; } };
};
})(typeof window !== 'undefined' ? window : globalThis);
