/* The ground answers the fight: bursts of ink where a foot, a body or a weapon strikes it, their broken dark reflection, small stones under the heaviest blows.
   Everything is cut from the pictures (tools/terrain.py makes stage/terrain.webp and terrain-art.js) and at its height a burst stands as it stands there.
   It only reads the frames and never changes the duel. ink.js holds one Terrain; view.js calls see(frame) and under(c, view); ink.splash() ends in splash(). */
(function (G) {
'use strict';
const S = G.Sim, A = G.TerrainArt, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), out = u => 1 - (1 - u) * (1 - u) * (1 - u);
const FEET = [['heL', 'toeL'], ['heR', 'toeR']], BODY = ['pelvis', 'head'], LOW = .42 /* a body this near the ground is on it */, FALL = .67 /* pixels of the picture a tick, each tick */;
/* from small to large, so that how hard it was picks the burst */
const size = b => Math.max(...b.map(p => Math.hypot(p[1] + A.at[p[0]][2], p[2]))), BY = {}; for (const k in A.burst) BY[k] = A.burst[k].slice().sort((a, b) => size(a) - size(b));
class Terrain {
  constructor(R) { this.R = R; this.clear(); }
  clear() { this.bursts = []; this.marks = []; this.flecks = []; this.stones = []; this.men = {}; this.was = null; }
  rnd(a, b) { return a + (b - a) * this.R(); }

  /* ---- what strikes the ground ---- */
  /* p: how hard, 0 to 1. side: 1 flies to the right. y: height of the ground there */
  burst(x, y, p, side) { if (p < .04) return; p = Math.min(1, p); const near = this.bursts.find(b => b.side === side && b.t < 9 && Math.abs(b.x - x) < .4); if (near) { if (near.p >= p) return; this.bursts.splice(this.bursts.indexOf(near), 1); } this.bursts.push({ x, y, p, side, t: 0, r: this.R(), s: .6 + .4 * p }); if (this.bursts.length > 12) this.bursts.shift(); }
  both(x, y, p, side, wide) { this.burst(x + side * wide, y, p, side); this.burst(x - side * wide, y, p * .6, -side); }
  /* called for things that are no foot: an arrow, an iron weight, a hammer, a knee. n: 4 to 26 */
  splash(x, n) { const p = clamp((n - 1) / 25, 0, 1), side = this.R() < .5 ? 1 : -1; const wide = n >= 16 ? .3 : 0; /* a hammer is broad */ this.burst(x + side * wide, .02, p, side); this.burst(x - side * wide, .02, p * .8, -side); if (n >= 16) this.throw(x, 2 + (p * 3 | 0), p); }
  throw(x, n, p) { for (let i = 0; i < n; i++) this.stones.push({ x: x + (this.R() < .5 ? -1 : 1) * this.rnd(.2, .4), y: .02, vx: this.rnd(-.03, .03), vy: this.rnd(.025, .055) * (.6 + p * .4), a: this.rnd(0, 6), w: this.rnd(-.15, .15), k: this.rnd(.16, .34), i: this.R(), t: 0, down: 0, g: -this.rnd(.0, .09) }); if (this.stones.length > 14) this.stones.splice(0, this.stones.length - 14); }

  /* ---- reading the frame: every foot that was quick and now stands has struck the ground ---- */
  see(n) { const o = this.was; if (n === o) return; this.was = n; const dt = o ? n.t - o.t : 0; if (dt < 0 || dt > 12) this.men = {}; for (const w of ['a', 'b']) this.man(w, n[w], n, dt); }
  man(w, f, n, dt) {
    const m = S.move(f), h = f.d.T.h, mass = Math.pow(h, 1.3), M = this.men[w]; const feet = FEET.map(q => { const a = S.at(f, S.ix[q[0]]), b = S.at(f, S.ix[q[1]]); return [(a[0] + b[0]) / 2, Math.min(a[1], b[1]), a[0], b[0]]; }), body = BODY.map(j => S.at(f, S.ix[j]).slice(0, 2));
    if (!M || dt <= 0) { if (!M || !dt && M.act !== f.act) this.men[w] = { act: f.act, body, feet: feet.map(p => ({ p, floor: p[1], top: 0, from: p[0], up: 0, pushed: 0 })) }; if (!M) for (const p of feet) this.stand(w, p, h); return; }
    M.act = f.act; feet.forEach((p, i) => { const q = M.feet[i], v = Math.hypot(p[0] - q.p[0], p[1] - q.p[1]) / dt; if (m.k === 'idle' && v < .01) q.floor = p[1]; const low = p[1] < q.floor + .07;
      if (v > .035) { if (!q.up) { q.up = 1; q.from = q.p[0]; q.base = q.p[1]; q.top = 0; q.pushed = 0; q.walk = m.k === 'step'; this.leave(w, i); } q.top = Math.max(q.top, v);
        /* a leap or a lunge kicks the ground away behind it */
        if (!q.pushed && v > .13 && !q.walk && !f.dead) { q.pushed = 1; this.burst(q.from, q.base, (v * mass - .05) / .3, p[0] > q.p[0] ? -1 : 1); } }
      else if (q.up && low && v < .02) { const go = Math.sign(p[0] - q.from) || f.face, k = clamp((q.top * mass - .04) / .24, 0, 1) * (q.walk ? .4 : m.k === 'idle' ? .6 : 1); q.up = 0; /* it is thrown up behind the foot, a little of it ahead */ this.burst(go > 0 ? Math.min(p[2], p[3]) : Math.max(p[2], p[3]), p[1], k, -go); this.burst(go > 0 ? Math.max(p[2], p[3]) : Math.min(p[2], p[3]), p[1], k * .55, go); if (k > .9 && h > 1.2) this.throw(p[0], 2, .5); }
      /* a lame foot that is towed along scrapes up a little every hand's breadth */
      if (i && f.legs && !f.dead && low && !q.up && v > .004) { q.tow = (q.tow || 0) + v * dt; if (q.tow > .13) { q.tow = 0; this.burst(p[0], p[1], .17, p[0] > q.p[0] ? -1 : 1); } }
      if (!q.up && low) this.stand(w, p, h, i); q.p = p; });
    body.forEach((p, i) => { const q = M.body[i], v = Math.hypot(p[0] - q[0], p[1] - q[1]) / dt; if (p[1] < LOW * Math.max(1, h * .92) && q[1] >= LOW * Math.max(1, h * .92)) { const k = clamp(v * mass / .26, .1, 1) * (f.dead ? 1.5 : .7), go = Math.sign(p[0] - q[0]) || 1; this.both(p[0], .03, k, -go, (f.dead ? .5 : .28) * h); if (f.dead) { if (h > 1.2 && i) this.throw(p[0], 3, .6); this.marks.push({ w, i: 9, x: p[0], y: .02, a: 0, on: 1, k: 1.25 * h }); } } }); M.body = body; }
  /* the dark under a foot that stands */
  stand(w, p, h, i) { const x = (p[2] + p[3]) / 2, o = this.marks.find(q => q.w === w && q.i === i && q.on); if (o) { o.x = x; o.y = p[1]; return; } this.marks.push({ w, i, x, y: p[1], a: 0, on: 1, k: .85 * h }); if (this.marks.length > 14) this.marks.shift(); }
  leave(w, i) { for (const q of this.marks) if (q.w === w && (q.i === i || q.i === undefined)) q.on = 0; }

  /* ---- one tick ---- */
  tick(k) { for (const b of this.bursts) b.t += k; this.bursts = this.bursts.filter(b => b.t < 52); for (const q of this.marks) q.a = clamp(q.a + (q.on ? .16 : -.03) * k, 0, 1); this.marks = this.marks.filter(q => q.on || q.a > 0); for (const q of this.flecks) q.t += k; this.flecks = this.flecks.filter(q => q.t < 70);
    for (const s of this.stones) { s.t += k; if (s.down) continue; s.x += s.vx * k; s.y += s.vy * k; s.vy -= .0024 * k; s.a += s.w * k; if (s.y < s.g && s.vy < 0) { if (s.vy < -.03) { s.vy *= -.25; s.vx *= .5; s.w *= .4; } else { s.down = s.t; s.a = Math.round(s.a / Math.PI) * Math.PI; } s.y = s.g; } } this.stones = this.stones.filter(s => !s.down || s.t - s.down < 200); }

  /* ---- drawing, behind the fighters ---- */
  under(c, v) { const { scene, cam: m } = v, img = scene.img.terrain, place = scene.img.place, L = BY[place]; if (!img || !L) return; const z = m.z / scene.p.ppm, wet = A.wet[place]; c.imageSmoothingQuality = 'medium';
    const put = (i, x, y, sx, sy) => { const q = A.at[i]; c.drawImage(img, q[0], q[1], q[2], q[3], x, y, q[2] * sx, q[3] * sy); };
    if (wet) for (const q of this.marks) { const [i, dx, up] = wet[(q.i || 0) % wet.length], s = z * q.k * (.8 + .2 * q.a); c.globalAlpha = q.a * .95; put(i, m.sx(q.x) + dx * s, m.sy(q.y) - up * s, s, s); }
    for (const q of this.flecks) { const s = z * q.s; c.globalAlpha = .8 * Math.min(1, (70 - q.t) / 40); c.save(); c.translate(m.sx(q.x), m.sy(q.y)); c.scale(q.side * s, s * .45); put(q.i, 0, 0, 1, 1); c.restore(); }
    for (const b of this.bursts) this.fly(c, m, L[b.i === undefined ? b.i = clamp(Math.round(b.p * (L.length - 1) + (b.r - .5) * 1.6), 0, b.p < .7 ? L.length - 2 : L.length - 1) : b.i], b, z, put, scene.p.ppm);
    const st = A.stone[place]; if (st) for (const s of this.stones) { c.globalAlpha = s.down ? Math.min(1, (200 - s.t + s.down) / 50) : 1; const i = st[s.i * st.length | 0], q = A.at[i]; c.save(); c.translate(m.sx(s.x), m.sy(s.y)); c.rotate(s.a); put(i, -q[2] * s.k * z, -q[3] * s.k * z, s.k * z * 2, s.k * z * 2); c.restore(); }
    c.globalAlpha = 1; }
  fly(c, m, art, b, z, put, ppm) { const up = 5 + 4 * b.p, stay = 3 + 5 * b.p, down = 11 + 9 * b.p, u = out(Math.min(1, b.t / up)), after = Math.max(0, b.t - up), fall = Math.max(0, after - stay * .6), s = z * b.s * (1 + .7 * b.p * b.p * (size(art) < 220)) /* the heaviest blows, where the picture has only small bursts */, sink = clamp((after - stay) / down, 0, 1);
    c.save(); c.translate(m.sx(b.x), m.sy(b.y)); c.scale(b.side * s, s);
    if (sink < 1) { const [i, dx, h] = art[0], sx = (.55 + .45 * u) * (1 + .05 * sink), sy = u * (1 - sink * sink); c.globalAlpha = Math.min(1, (1 - sink) * 3); put(i, dx * sx, -h * sy, sx, sy); }
    /* the drops: along their own line to where the picture has them, then down */
    const n = Math.round((art.length - 1) * (.25 + .75 * b.p)), gone = b.gone = b.gone || []; c.globalAlpha = 1;
    for (let j = 1; j <= n; j++) { if (gone[j]) continue; const [i, dx, h] = art[j], q = A.at[i], x = dx * u + dx * .010 * after, y = h * u + h * .018 * after - FALL * fall * fall / 2 / b.s * .8; if (after && y < q[3] * .5) { gone[j] = 1; if (this.flecks.length < 60) this.flecks.push({ i, x: b.x + b.side * x * b.s / ppm, y: b.y - ((i * 37) % 11) / 90, s: b.s, side: b.side, t: 0 }); continue; } put(i, x, -y, 1, 1); }
    c.restore(); }
}
G.Terrain = Terrain;
})(window);
