/* What stands around the fighters: the original own paper with its torn edge, one place per opponent, the ground under the feet.
   The paper never moves. The backdrop keeps nearly the same size however far apart the fighters are, so the picture stays full; the ground is tied to the feet.
   new Scene(img): img = { place, paper, rim, marks, back, ground, terrain } from Scene.load(place). view.js calls under(c, view) before the fighters and over(c, view) after everything. */
(function (G) {
'use strict';
/* base: row of the backdrop that meets the ground, at HORIZON metres above the feet. x0: column that stands in the middle of the duel. slow: how much of the camera's walk it follows.
   ppm: pixels a metre in the ground sheet. feet: its row under the soles. foot: how far down the page they stand. */
const PLACES = {
  city: { base: 846, x0: 1300, slow: .28, ppm: 363, feet: 92 },
  foundry: { base: 846, x0: 1300, slow: .28, ppm: 363, feet: 92 },
  shrine: { base: 846, x0: 1300, slow: .28, ppm: 363, feet: 92 },
  windfarm: { base: 806, x0: 1300, slow: .22, ppm: 363, feet: 92 },
  highway: { base: 846, x0: 1300, slow: .15, ppm: 250, feet: 44, foot: .85 } };
const OF = { giant: 'city', brute: 'foundry', ninja: 'shrine', monk: 'windfarm', archer: 'highway' };
/* marks.webp: place of the blood stroke on the sheet */
const STROKE = [0, 190, 640, 220];
const pics = {}, pic = f => pics[f] = pics[f] || new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete pics[f]; no(new Error('A picture did not load.')); }; i.src = `stage/${f}.webp`; });
class Scene {
  constructor(img) { this.img = img; this.p = Object.assign({ foot: .91 }, PLACES[img.place]); }
  static async load(place) { const [paper, rim, marks, back, ground, terrain] = await Promise.all([pic('paper'), pic('rim'), pic('marks'), pic('back-' + place), pic('ground-' + place), pic('terrain')]); return { place, paper, rim, marks, back, ground, terrain }; }
  under(c, v) {
    const { img, p } = this, m = v.cam, { W, H } = v; c.imageSmoothingQuality = 'medium'; c.drawImage(img.paper, 0, 0, W, H); c.globalCompositeOperation = 'multiply';
    const line = m.sy((p.feet / p.ppm)), near = Math.min(1, Math.max(0, m.z / (W / 4.6))), s = Math.max(line / p.base, W / 1672 * (.78 + .22 * near)), half = W / 2 / s, room = Math.max(0, Math.min(p.x0, img.back.width - p.x0) - half), want = m.x * m.z * p.slow / s, at = room * Math.tanh(want / Math.max(1, room));
    c.drawImage(img.back, W / 2 - (p.x0 + at) * s + m.ox * .4, line - p.base * s + m.oy * .4, img.back.width * s, img.back.height * s);
    const k = m.z / p.ppm, gw = img.ground.width * k, y = m.sy(0) - p.feet * k; let x = (m.sx(0) - gw / 2) % gw; if (x > 0) x -= gw; for (; x < W; x += gw) c.drawImage(img.ground, x, y, gw + 1, img.ground.height * k); c.globalCompositeOperation = 'source-over'; }
  /* the red stroke of a killing cut, drawn as in the first picture: it runs out from x, y along dir */
  stroke(c, m, a) { const u = Math.min(1, a.t / 7), fade = Math.max(0, Math.min(1, 1 - (a.t - 45) / 40)); if (!fade || !u) return; const [x, y, w, h] = STROKE, k = a.len * 1.5 * m.z / w; c.save(); c.globalAlpha = fade; c.translate(m.sx(a.x), m.sy(a.y)); c.rotate(-a.dir); if (Math.cos(a.dir) < 0) c.scale(1, -1); c.scale(k, k); c.drawImage(this.img.marks, x, y, w * u, h, -w * .30, -h * .42, w * u, h); c.restore(); }
  over(c, v) { c.drawImage(this.img.rim, 0, 0, v.W, v.H); }
}
Scene.PLACES = PLACES; Scene.OF = OF; G.Scene = Scene;
})(window);
