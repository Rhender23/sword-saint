/* The light version, for televisions and any device that cannot keep up even at half sharpness. The rules, minds and controls are the same ones; only the picture is cheaper:
   the men are ready-drawn pictures (light/<id>.js, made by tools/light.js from their live drawings), the backdrop is painted once and stands still, the picture is at most 1280 x 720 (960 x 540 on the slowest), and it is drawn 30 times a second.
   Light.on: the light version is in use; tv.js knows whether this is a television or slow. For tests: #tv, #full, ?light and ?full in the address. */
(function (G) {
'use strict';
const D = G.Duel, S = G.Sim, ROOM = 36e6 /* bytes of unpacked pictures a fighter may hold */, AHEAD = 16 /* ticks unpacked beforehand */, DAY = 864e5, HURT = /_(armleg|arm|leg|body)$/;
const able = () => { try { const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return !!g; } catch (e) { return false; } };
const Light = G.Light = { on: false, scale: 1, art: {}, wide: TV.ms > 60 ? 960 : 1280, high: TV.ms > 60 ? 540 : 720,
  start() { this.on = TV.on || TV.slow || !able() || !TV.full && Date.now() - (G.Save.get('light') || 0) < DAY; this.set(); },
  set() { document.body.classList.toggle('light', this.on); G.Brain.lean = this.on ? TV.ms > 60 ? .85 : .6 : 0; /* the minds weigh their moves in small helpings */ },
  /* the device fell behind for good: from the next duel on it is light, and stays so for a day */
  give() { if (this.on || this.next) return; this.next = true; G.Save.set({ light: Date.now() }); },
  turn() { if (!this.next) return false; this.next = false; this.on = true; this.set(); return true; },
  /* a fighter without ready-drawn pictures is drawn live here too */
  has: id => Light.on && !!(G.LIGHT || {})[id],
  /* how he stands (all the title needs), all he does, and the same wounded */
  files: id => [`light/${id}-first.js`, `light/${id}.js`, `light/${id}-hurt.js`],
  /* light/<id>.js hands its pictures over here when it has to be loaded as a script (no worker) */
  add(id, art) { const m = {}; for (const n in art.moves) { const [s, l] = art.moves[n]; m[n] = l; letters[id + ' ' + n] = s; } this.take(id, art.scale, m); },
  take(id, scale, moves) { const o = Light.art[id] || (Light.art[id] = { id, scale, moves: {}, held: 0, clock: 0, more: 0, open: new Set() }); for (const n in moves) { let at = 0; o.moves[n] = moves[n].map(([t, x, y, w, h, size]) => { const p = { n, at, size, t, x, y, w, h, bmp: null, used: 0, busy: 0 }; at += size; return p; }); } o.more++; },
  /* one file of pictures. A second thread fetches and unpacks it, so that no duel ever waits for that; without one, it comes as a script */
  load(id, src, url, script) { if (!helper) return script(src); return new Promise((ok, no) => { asks.set(++asked, [ok, no]); helper.postMessage({ q: asked, id, url: new URL(url, document.baseURI).href }); }).catch(() => script(src)); },
  drop(id) { delete Light.art[id]; for (const k in letters) if (k.startsWith(id + ' ')) delete letters[k]; },
};

/* ---- the second thread: it fetches a file and turns its letters into packed pictures; the browser unpacks single ones on its own threads ---- */
const letters = {}, asks = new Map(); let asked = 0, helper = null;
const unpack = s => { const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return new Blob([a]); };
const work = () => { self.onmessage = async e => { const { q, id, url } = e.data; try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); const s = await r.text(), art = JSON.parse(s.slice(s.indexOf(',') + 1, s.lastIndexOf(')'))), packs = {}, moves = {}; for (const m in art.moves) { packs[m] = unpack(art.moves[m][0]); moves[m] = art.moves[m][1]; art.moves[m] = 0; } self.postMessage({ q, id, scale: art.scale, moves, packs }); } catch (x) { self.postMessage({ q, bad: String(x) }); } }; };
if (G.LIGHT && G.Worker) try { helper = new Worker(URL.createObjectURL(new Blob([`const unpack = ${unpack};(${work})()`], { type: 'text/javascript' })));
  helper.onmessage = e => { const d = e.data, a = asks.get(d.q); asks.delete(d.q); if (!a) return; if (d.bad) return a[1](new Error(d.bad)); for (const n in d.packs) letters[d.id + ' ' + n] = d.packs[n]; Light.take(d.id, d.scale, d.moves); a[0](); };
  helper.onerror = () => { helper = null; for (const a of asks.values()) a[1](new Error('no second thread')); asks.clear(); };
} catch (e) { helper = null; }
const picture = (o, p) => { const k = o.id + ' ' + p.n, s = letters[k]; return s === undefined ? Promise.reject(new Error('gone')) : createImageBitmap((typeof s === 'string' ? letters[k] = unpack(s) : s).slice(p.at, p.at + p.size, 'image/webp')); };

/* ---- one picture: unpacked away from the main thread, thrown away when room is needed ---- */
function open(o, p) { p.used = o.clock; if (p.bmp || p.busy) return; p.busy = 1; picture(o, p).then(b => { p.busy = 0; if (o.gone) { b.close(); return; } p.bmp = b; o.open.add(p); o.held += p.w * p.h * 4; if (o.held > ROOM) sweep(o); }, () => { p.busy = 0; }); }
function sweep(o) { for (const p of [...o.open].filter(p => !p.pin && p.used < o.clock - 6).sort((a, b) => a.used - b.used)) { if (o.held < ROOM * .8) return; shut(o, p); } }
function shut(o, p) { p.bmp.close(); p.bmp = null; o.open.delete(p); o.held -= p.w * p.h * 4; }

/* ---- a fighter: step(f) once a tick picks his drawing and leaves it on the frame, where the view looks for it ---- */
class Drawn {
  constructor(id) { this.id = id; this.o = Light.art[id]; this.scale = this.o.scale; }
  async ready() { return this; }
  /* until the pictures of a wounded man have come, the healthy ones stand in */
  row(n) { const M = this.o.moves; return M[n] || M[n.replace(HURT, '')] || M[Object.keys(M)[0]]; }
  at(n, t) { const R = this.row(n); let i = 0; while (i + 1 < R.length && R[i + 1].t <= t + .5) i++; return R[i]; }
  step(f) { const o = this.o, m = S.move(f), B = f.br; o.clock++; if (this.form !== f.d || this.more !== o.more) this.take(f.d); let p, off = 0;
    if (B) { if (this.brk !== f.n) { this.brk = f.n; this.way = this.path(f, m, B); } if (B.n < 1) { p = this.at(B.m.src, B.at); off = -B.off; } else { const w = this.way[Math.min(this.way.length - 1, B.n >> 1)]; p = w[0]; off = w[1]; } }
    else { this.brk = 0; p = this.at(m.src, S.src(f)); for (let g = Math.floor(f.t) + 2; g <= f.t + AHEAD; g += 2) open(o, this.at(m.src, m.map[Math.min(m.total, g)])); }
    open(o, p); f.pic = p; f.art = [0, 0, off]; }
  /* the first pictures of all he can do now stay unpacked, so that a press is answered at once */
  take(d) { const o = this.o; if (this.pins) for (const p of this.pins) p.pin--; this.pins = new Set(); for (const n in d.mv) { const m = d.mv[n]; if (!/^(atk|parry|step|dash|roll|hurt|stun)$/.test(m.k)) continue; const p = this.at(m.src, m.map[2]); this.pins.add(p); } for (const p of this.pins) { p.pin = (p.pin || 0) + 1; open(o, p); } this.form = d; this.more = o.more; }
  /* one move goes over into another: of all his pictures, those that come nearest to the postures in between. Returns [picture, how far beside f.x] for every second tick */
  path(f, m, B) { const T = f.d.T.moves, N = D.PTS.length, hip = S.ix.pelvis * 2, out = [], end = m.map[Math.min(m.total, D.join(m, B.m.name, B.m))], L = [], seen = new Set();
    for (const v of [B.m, m, ...Object.values(f.d.mv)]) if (!seen.has(v.src) && T[v.src] && this.o.moves[v.src]) { seen.add(v.src); for (const p of this.o.moves[v.src]) L.push([p, T[v.src].p, Math.min(p.t, T[v.src].ticks) * N * 2]); }
    const A = B.t.p, a = Math.round(Math.min(B.t.ticks, B.s)) * N * 2, Z = m.t.p, z = Math.round(Math.min(m.t.ticks, end)) * N * 2, q = new Float32Array(N * 2);
    for (let n = 0; n <= B.len + 1; n += 2) { const u = Math.min(1, Math.max(1, n) / B.len); for (let i = 0; i < N * 2; i++) { const x = A[a + i] - (i & 1 ? 0 : B.off * 1000); q[i] = x + (Z[z + i] - x) * u; }
      let best = null, low = 1e12, by = 0; for (const [p, P, k] of L) { const dx = q[hip] - P[k + hip]; let s = dx * dx * .3; for (let i = 0; i < N * 2 && s < low; i += 2) { const x = P[k + i] + dx - q[i], y = P[k + i + 1] - q[i + 1]; s += x * x + y * y; } if (n < 3 && !p.bmp) s *= 1.3; /* the first must be at hand */ if (s < low) { low = s; best = p; by = dx / 1000; } }
      if (!best) { best = this.at(u < .5 ? B.m.src : m.src, u < .5 ? B.at : end); by = 0; } open(this.o, best); out.push([best, by]); }
    return out; }
  /* things that lie about */
  want([src]) { const R = src && this.o.moves[src]; if (!R) return null; open(this.o, R[0]); return R[0]; }
  close() { const o = this.o; o.gone = true; for (const p of [...o.open]) { p.pin = 0; shut(o, p); } }
}
Light.Drawn = Drawn;

/* ---- the stage ---- */
const under = G.Scene.prototype.under;
/* the ground as clear ink instead of a sheet laid over the paper: the same colours, but laying a sheet over costs a slow device far more than drawing */
function earth(g, paper) { const c = document.createElement('canvas'), x = c.getContext('2d'), w = c.width = g.width, h = c.height = g.height; x.drawImage(paper, 0, paper.height * .7, paper.width, paper.height * .2, 0, 0, 1, 1); const P = x.getImageData(0, 0, 1, 1).data; x.drawImage(g, 0, 0); const I = x.getImageData(0, 0, w, h), d = I.data;
  for (let i = 0; i < d.length; i += 4) { const a = 1 - Math.min(d[i], d[i + 1], d[i + 2]) / 255; if (a < .01) { d[i + 3] = 0; continue; } for (let j = 0; j < 3; j++) d[i + j] = P[j] * (d[i + j] / 255 - 1 + a) / a; d[i + 3] = a * 255; } x.putImageData(I, 0, 0); return c; }
class Still extends G.Scene {
  /* paper and backdrop once, as they stand when both men are at their usual distance */
  paint(v) { const { W, H } = v, c = this.pic = document.createElement('canvas'), none = document.createElement('canvas'), z = Math.min(W / 5, H / 3), foot = this.p.foot, cam = { x: 0, z, ox: 0, oy: 0, sx: x => W / 2 + x * z, sy: y => H * foot - y * z }; c.width = W; c.height = H; none.width = 4000; none.height = 1; this.foot = foot; under.call({ img: Object.assign({}, this.img, { ground: none }), p: this.p }, c.getContext('2d', { alpha: false }), { cam, W, H }); }
  under(c, v) { const { img, p } = this, m = v.cam; if (!this.pic || this.pic.width !== v.W || this.pic.height !== v.H || this.foot !== p.foot) this.paint(v); c.drawImage(this.pic, 0, 0);
    const k = m.z / p.ppm, w = img.ground.width * k, y = m.sy(0) - p.feet * k; let x = (m.sx(0) - w / 2) % w; if (x > 0) x -= w; const g = this.earth || (this.earth = earth(img.ground, img.paper)); for (; x < v.W; x += w) c.drawImage(g, x, y, w + 1, img.ground.height * k); }
  /* the torn edge lies only along the sides: four strips, cut to size once */
  over(c, v) { const { W, H } = v, R = this.img.rim; if (!this.rim || this.rim.W !== W || this.rim.H !== H) { const a = Math.ceil(W * .04), b = Math.ceil(H * .04); this.rim = { W, H, l: [[0, 0, W, b], [0, H - b, W, b], [0, b, a, H - 2 * b], [W - a, b, a, H - 2 * b]].map(([x, y, w, h]) => { const e = document.createElement('canvas'); e.width = w; e.height = h; e.getContext('2d').drawImage(R, -x, -y, W, H); return [e, x, y]; }) }; } for (const [e, x, y] of this.rim.l) c.drawImage(e, x, y); }
}
Light.Scene = Still;
/* called once, when the view is made */
Light.view = v => { Object.defineProperty(v.c, 'imageSmoothingQuality', { get: () => 'low', set() {} }); const ink = v.ink, tick = ink.tick; ink.tick = function (k) { if (this.drops.length > 140) this.drops.splice(0, this.drops.length - 140); if (this.pools.length > 90) this.pools.splice(0, this.pools.length - 90); tick.call(this, k); }; };
Light.start();
})(window);
