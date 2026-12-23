/* How near the camera stands. In the original pictures the picture is about 2.7 m high, so that Musashi fills more than half of it, and the men are cut off only by a tatter of cloth.
   TALL is that height, and LEAST the most it may grow to for a raised weapon: Musashi then still fills two fifths of it, as in the duel the designer showed as the right size. It is given up for two things only: both men must be in the picture, with a little ground behind each (less when they are far apart), and a weapon raised higher than that must be seen.
   For a high weapon it draws back as the move begins and comes in again slowly, so that blow after blow does not make it breathe. */
(function (G) {
'use strict';
const TALL = 2.7, LOW = 2.2, LEAST = 3.5, BEHIND = .8, NEAREST = 3.4, FEET = .935, lerp = (a, b, u) => a + (b - a) * u, S = G.Sim, tops = {};
for (const p of Object.values(G.Scene.PLACES)) if (!p.foot) p.foot = FEET;
/* how high the picture must reach for the move he is in: the head and the hammer in full, but the last bit of a long blade or spear may leave the picture, as in the original */
function top(f) { const m = S.move(f), key = f.d.def.id + ' ' + (f.d.wound || '') + ' ' + f.act; if (tops[key] !== undefined) return tops[key]; const g = Object.assign(S.clone(f), { br: null, x: 0 }); let y = 0; for (g.t = 0; g.t < m.total; g.t += 3) { const [h, b1, b0] = ['head', 'b1', 'b0'].map(n => S.at(g, S.ix[n])[1]); y = Math.max(y, h + .15, b0, m.blunt || HEAVY[f.d.def.id] ? b1 : b0 + (b1 - b0) * .8); } return tops[key] = y; }
const HEAVY = { brute: 1 };
G.Camera = { set(view) { view.tall = 0;
  view.fit = function (d) { const foot = this.scene.p.foot; return Math.min(this.W / Math.max(NEAREST, d + 2 * (this.down ? 1.3 : BEHIND - .15 * Math.min(1, Math.max(0, (d - 3.6) / 1.6)))), this.H / Math.min(LEAST, Math.max(TALL, LOW / foot, this.tall / foot))); };
  const move = view.move, reset = view.reset; view.reset = function () { this.tall = 0; this.down = false; reset.call(this); };
  view.move = function (n, k, focus) { const m = this.cam, z = m.z, high = Math.max(top(n.a), top(n.b)) + .06; this.tall = this.tall ? lerp(this.tall, high, 1 - Math.pow(high > this.tall ? .88 : .985, k)) : high; this.down = n.a.dead || n.b.dead;
    const want = this.fit(Math.abs(S.place(n.a) - S.place(n.b))); move.call(this, n, k, focus); m.z = lerp(z, want, 1 - Math.pow(want > z ? .93 : .91, k)); };
} };
})(window);
