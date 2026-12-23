/* Draws a fighter live, from his own picture pixels, at the size of the screen: one new drawing a tick, nothing prepared ahead.
   new Live(id) after live/<id>.js is loaded; await ready(); step(f) once a tick with the fighter as the duel has him; render(f, cam) gives the drawing for the screen.
   It stands where a Pack used to stand (scale, pick, want), so the view and the director need not know. */
(function (G) {
'use strict';
const D = G.Duel, S = () => G.Sim, num = v => typeof v === 'number';
class Live {
  constructor(id) { this.id = id; this.scale = 400; const I = this.I = G.LiveArt[id](); I.measure = false; const def = this.def = I.fighters[id]; this.mix = I.V.mix; const T = I.poses, self = this, duel = D.fighters[id];
    /* the duel's own moves may also change how he is drawn, so they are made here as in the workshop; their poses then come ready from the file */
    duel.extra(I, def); D.strides(def, duel); D.limp(I, def, id); const made = def.moves; def.moves = {}; for (const n in T) { const m = T[n], row = t => { const o = Object.assign({}, m.all); for (const k in m.by) if (m.by[k][t] !== null) o[k] = m.by[k][t]; return o; }; def.moves[n] = made[n] = Object.assign({}, made[n], { ticks: m.ticks, travel: m.travel, loop: m.loop, hold: m.hold, fitted: 1, raw: 1, pose: t => { t = Math.max(0, Math.min(m.ticks, t)); const i = Math.floor(t), u = t - i, a = row(i); return u ? self.blend(a, row(i + 1), u) : a; } }); }
    if (I.fitBody) I.fitBody(def); this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 64; this.F = null; this.J = null; this.props = {}; this.ms = 0; this.last = null; }
  async ready() { if (this.I.sheetsReady) await this.I.sheetsReady(); this.ink(); return this; }
  ink() { this.pen = new this.I.Pen(this.cv, { ink: this.def.ink, ss: 2, sheet: this.I.sheets && this.I.sheets[this.id] && this.I.sheets[this.id].img }); }
  /* a device may take the WebGL picture away, most of all a phone while the page is out of sight. He then gets a new one; if that fails, it is tried again half a second later */
  alive() { const g = this.pen.g; if (!g.isContextLost()) return; const t = performance.now(); if (t < (this.again || 0)) return; this.again = t + 500; const cv = this.cv, pen = this.pen; this.cv = document.createElement('canvas'); this.cv.width = cv.width; this.cv.height = cv.height; try { this.ink(); } catch (e) { this.cv = cv; this.pen = pen; return; } this.dirty = 1; }
  blend(a, b, u) { const o = Object.assign({}, a); for (const k in a) if (b[k] !== undefined && b[k] !== null) { if (num(a[k]) && num(b[k])) o[k] = a[k] + (b[k] - a[k]) * u; else if (Array.isArray(a[k]) && Array.isArray(b[k])) o[k] = this.mix(a[k], b[k], u); } return o; }
  /* the pose for this tick, and how far his drawing stands from f.x */
  pose(f) { const mv = this.def.moves, m = S().move(f), B = f.br; if (!B) return [mv[m.src].pose(S().src(f)), 0]; const a = mv[B.m.src]; if (B.n === 0) return [a.pose(B.at), -B.off]; /* the instant of the blow itself is held first */
    if (this.brk !== f.n) { this.brk = f.n; this.to = [a.pose(Math.min(B.s, a.ticks)), mv[m.src].pose(m.map[Math.min(m.total, D.join(m, B.m.name, B.m))])]; } return [this.def.between(this.to[0], this.to[1], B.n / B.len, B.off), 0]; }
  joints(q) { return this.I.skeleton(q, this.def.sheet); }
  /* everything that hangs and swings is carried along when his starting point moves (dx) or he turns round (sg -1) */
  carry(dx, sg) { const F = this.F, at = p => { p[0] = p[0] * sg + dx; }, vel = p => { p[0] *= sg; }, seen = new Set(), list = L => { if (!Array.isArray(L) || seen.has(L)) return; if (num(L[0])) { seen.add(L); at(L); } else L.forEach(list); };
    for (const c of Object.values(F.cl).concat(F.hair)) { list(c.P); list(c.O); } for (const o of Object.values(F.panels || {}).concat(F.beads || [])) { list(o.P); if (sg < 0) o.W.forEach(vel); } if (F.trail) { list(F.trail.head); list(F.trail.hip); } F.arm = null;
    for (const s of Object.values(F.trace || {})) { for (const L of new Set([s.P, s.A])) for (let i = 0; i < L.length; i += 2) L[i] = L[i] * sg + dx; if (sg < 0) for (let i = 0; i < s.W.length; i += 2) s.W[i] *= -1; s.hip = s.hip.slice(); at(s.hip); } }
  /* on a slow computer the opponent is drawn anew only every second tick, but always when he begins a move; the man on the left (the player) is never skipped. The duel itself is never slowed */
  step(f) { this.n = (this.n || 0) + 1; if (this.n > 90) { const c = Object.values(G.packs).reduce((a, p) => a + p.ms + (p.ms2 || 0), 0); Live.turns = c > (Live.turns ? 9 : 13); if (Live.turns && G.packs.a !== this && f.face === this.last.face && f.n === this.began && this.n % 2) return; } this.began = f.n;
    const h = performance.now(), [q, off] = this.pose(f), N = this.joints(q), x = f.x + f.face * off; if (this.last && (f.face !== this.last.face)) this.F = null;
    if (!this.F || Math.abs(x - this.last.x) > 6) { this.F = new this.I.Fighter(this.def); let P = N; for (let i = 0; i < 40; i++) this.F.step(P, N); this.J = N; }
    else { const dx = (this.last.x - x) * f.face; if (dx) { this.carry(dx, 1); const J = Object.assign({}, this.J); for (const k in J) if (Array.isArray(J[k]) && !DIR.has(k)) J[k] = [J[k][0] + dx, J[k][1], J[k][2]]; this.J = J; } for (const k in N) if (!this.J[k]) this.J[k] = N[k]; /* a joint only some drawings have, such as the giant's one-handed grip */ this.F.step(this.J, N); this.J = N; }
    this.last = { x, face: f.face }; this.off = off; this.M = null; this.dirty = 1; this.ms += (performance.now() - h - this.ms) * .05; }
  /* one canvas dot is one dot of the screen, so nothing is blurred by moving the drawing afterwards */
  print(cv, pen, M, z, fx) { if (!M.box) { const V = M.V; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < V.length; i += 10) { const x = V[i], y = V[i + 1]; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } M.box = [a, b, c, d]; }
    const B = M.box, pad = 6, x0 = Math.floor(B[0] * z - pad) - fx, y0 = Math.floor(B[1] * z - pad), w = Math.ceil(B[2] * z + pad) - Math.floor(B[0] * z - pad) + 1, h = Math.ceil(B[3] * z + pad) - y0 + 1, up = v => Math.ceil(v / 64) * 64; if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, up(w)); cv.height = Math.max(cv.height, up(h)); }
    pen.draw(M, { x: (x0 + cv.width / 2) / z, y: (y0 + cv.height / 2) / z, scale: z }, 0, this.def.palette); return { bmp: cv, w: cv.width, h: cv.height, x: x0, y: -(y0 + cv.height) }; }
  render(f, cam) { this.alive(); if (!this.F) this.step(f); const z = cam.z, X = cam.sx(this.last.x) * f.face, fx = X - Math.floor(X), key = z.toFixed(3) + '/' + fx.toFixed(2); if (!this.dirty && key === this.key) return this.pic; const h = performance.now(); this.M = this.M || this.F.build(this.J); this.scale = z; this.pic = this.print(this.cv, this.pen, this.M, z, fx); this.dirty = 0; this.key = key; this.draws = (this.draws || 0) + 1; this.ms2 = (this.ms2 || 0) + (performance.now() - h - (this.ms2 || 0)) * .05; return this.pic; }
  pick() { return [null, 0, 0]; }
  /* things that lie about (the bow she let go): one drawing, made once, kept in a canvas of its own */
  want([src]) { if (!src || !this.def.moves[src]) return null; const l = this.props; if (l[src]) return l[src]; const F = new this.I.Fighter(this.def), J = this.joints(this.def.moves[src].pose(0)); for (let i = 0; i < 40; i++) F.step(J, J); const p = this.print(this.cv, this.pen, F.build(J), 420, 0), c = document.createElement('canvas'); c.width = p.w; c.height = p.h; c.getContext('2d').drawImage(this.cv, 0, 0); this.dirty = 1; return l[src] = Object.assign(p, { bmp: c, scale: 420 }); }
}
/* joints are places; these are directions and notes, which do not move with him */
const DIR = new Set(['spine', 'pf', 'pl', 'cf', 'cl', 'headUp', 'headF', 'sF', 'sB', 'bF', 'bB', 'dir', 'toeL', 'toeR', 'hfL', 'hfR', 'fL', 'fR', 'sp', 'wtD', 'rope', 'duelRope']);
Live.turns = false; G.Live = Live;
})(window);
