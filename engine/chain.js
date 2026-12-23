/* A real chain with an iron weight, worked out while the duel runs. No drawing in here and no dice, so the same duel always gives the same chain; it also runs in Node.
   A fighter has one when his duel.js says `chain` (see the ninja). It hangs from the butt of his weapon, runs through his left hand and ends in the weight.
   Three pieces: the strand between weapon and hand, spare coils in the hand, and the free end, points GAP apart from the weight (0) up to the hand, which pays out as the weight pulls and is hauled back in.
   Chain.step(s) once a tick, after both men have moved. Chain.take(s, A) gives the rules what the weight has met. Chain.frame(s) is the copy a picture needs (chain-view.js draws it).
   Minds never see it: in their imagined duels a throw is still the straight line c0 (hand) to c1 (weight) of the drawn move. */
(function (G) {
'use strict';
const GAP = .05, SUB = 8, H = 1 / 60 / SUB, g = 9.8, TOP = 24 * H, IRON = .05, LINK = .012, NA = 17, TAU = 2 * Math.PI, { atan2, hypot, cos, sin, min, max, sign, abs, PI, round, ceil } = Math;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, u) => a + (b - a) * u;
/* what the chain can lie against: the hit areas of the other man, as drawn. Arms are left out: a weight thrown at the chest passes them */
const joint = (S, f, k) => S.at(f, S.ix[k]);
/* the lower end of the handle, from where the table has the weapon */
const anchors = (S, f) => { const h = joint(S, f, 'c0'), a = joint(S, f, 'b0'), b = joint(S, f, 'b1'); return { h: [h[0], h[1] - .02], b: f.d.def.chain.butt(a, b, f.face, S.move(f).src) }; };
const make = (S, f) => { const C = f.d.def.chain, N = ceil(C.long / GAP) + 10, A = anchors(S, f), c = { N, x: new Float64Array(N), y: new Float64Array(N), px: new Float64Array(N), py: new Float64Array(N), z: new Float64Array(N), ax: new Float64Array(NA + 1), ay: new Float64Array(NA + 1), bx: new Float64Array(NA + 1), by: new Float64Array(NA + 1), out: C.short, h: A.h, b: A.b, act: 'rest', age: 0, solid: 0, hit: null, wrap: null, cross: null, spin: null, drop: null, reel: 0, ang: -PI / 2, turn: 0, speed: 0, trail: [], thud: 0 };
  for (let i = 0; i < N; i++) { c.x[i] = c.px[i] = A.h[0]; c.y[i] = c.py[i] = A.h[1] - max(0, C.short - i * GAP); } for (let i = 0; i <= NA; i++) { const u = i / NA; c.ax[i] = c.bx[i] = lerp(A.h[0], A.b[0], u); c.ay[i] = c.by[i] = lerp(A.h[1], A.b[1], u) - .9 * u * (1 - u); } return c; };
const enter = (c, act) => { if (c.act !== act) { c.act = act; c.age = 0; } };

/* he lets the weight go, at the man as he stands now. Nothing steers it afterwards */
function release(S, c, f, o, T) { const P = k => joint(S, o, k), a = P('neck'), p = P('pelvis'), h = P('head'), l = P('ankL'), r = P('ankR'), aim = T.aim === 'low' ? [(l[0] + r[0]) / 2, min(l[1], r[1]) + .13] : T.aim === 'high' ? [h[0], lerp(h[1], a[1], .4)] : [lerp(a[0], p[0], .4), lerp(a[1], p[1], .4)];
  const v = T.speed || 15, dx = max(.8, (aim[0] - c.x[0]) * f.face), t = dx / v, up = atan2((aim[1] - c.y[0]) / t + .5 * g * t, v), an = clamp(up, -.75, .6), vx = cos(an) * v * f.face, vy = sin(an) * v;
  c.v0 = [vx, vy]; const m = ceil(c.out / GAP); for (let i = 0; i < c.N; i++) { const k = i < m ? 1 - .3 * i / m : .7; c.px[i] = c.x[i] - vx * H * k; c.py[i] = c.y[i] - vy * H * k; } c.solid = 1; c.hit = null; c.spin = null; enter(c, 'fly'); }

const wide = (h, u) => h.ra + (h.rb - h.ra) * u;   // how thick a limb is there
/* nearest point of a segment */
const near = (x, y, s) => { const dx = s[1][0] - s[0][0], dy = s[1][1] - s[0][1], l = dx * dx + dy * dy || 1e-9, u = clamp(((x - s[0][0]) * dx + (y - s[0][1]) * dy) / l, 0, 1), qx = s[0][0] + dx * u, qy = s[0][1] + dy * u; return [qx, qy, hypot(x - qx, y - qy), u]; };
const cross = (ax, ay, bx, by, s) => { const [p, q] = s, d1 = (q[0] - p[0]) * (ay - p[1]) - (q[1] - p[1]) * (ax - p[0]), d2 = (q[0] - p[0]) * (by - p[1]) - (q[1] - p[1]) * (bx - p[0]), d3 = (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax), d4 = (bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax); return d1 * d2 < 0 && d3 * d4 < 0; };

/* the place the chain has caught: a blade, or both ankles. Returns the point and the way the caught thing points */
const hold = (S, o, w) => { if (w.on === 'blade') { const s = S.blade(o, 0), dx = s[1][0] - s[0][0], dy = s[1][1] - s[0][1], l = hypot(dx, dy) || 1; return { p: [s[0][0] + dx * w.u, s[0][1] + dy * w.u], d: [dx / l, dy / l] }; }
  const l = joint(S, o, 'ankL'), r = joint(S, o, 'ankR'), k = joint(S, o, 'kneeL'), q = joint(S, o, 'kneeR'), a = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], b = [(k[0] + q[0]) / 2, (k[1] + q[1]) / 2], n = hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]; return { p: [a[0] + d[0] * .06, a[1] + d[1] * .06], d }; };

function solve(c, h, m, last, wrap) { const mass = c.act === 'fly' && c.hit === null ? .004 : .06; /* in flight the iron leads and the links follow; */ /* one link after the other, from the hand down and back up; then no point may be further from the hand than the chain between them allows */
  const x = c.x, y = c.y, k0 = wrap ? wrap.i : 0, pull = i => { const end = i === m - 1, bx = end ? h[0] : x[i + 1], by = end ? h[1] : y[i + 1], L = end ? last : GAP, dx = bx - x[i], dy = by - y[i], l = hypot(dx, dy) || 1e-9; if (end && l < L) return; const wa = i === k0 ? (wrap ? 0 : mass) : 1, wb = end ? 0 : 1; if (wa + wb === 0) return; const f = (l - L) / l / (wa + wb) * (l < L ? l < L * .55 ? .05 : 0 : 1); x[i] += dx * f * wa; y[i] += dy * f * wa; if (!end) { x[i + 1] -= dx * f * wb; y[i + 1] -= dy * f * wb; } };
  for (let r = 0; r < 7; r++) { for (let i = m - 1; i >= k0; i--) pull(i); for (let i = k0; i < m; i++) pull(i); }
  if (!wrap) for (let i = m - 1; i >= 0; i--) { const L = last + (m - 1 - i) * GAP, dx = x[i] - h[0], dy = y[i] - h[1], l = hypot(dx, dy); if (l > L) { x[i] = h[0] + dx * L / l; y[i] = h[1] + dy * L / l; } } }

function one(S, s, c, f, o) {
  const C = f.d.def.chain, m0 = S.move(f), T = !f.dead && !f.br && C.throws[m0.src.replace(/_(arm|leg|armleg|body)$/, '')], tick = S.src(f), A = anchors(S, f), h0 = c.h, b0 = c.b, face = f.face; c.age++; c.said = null;
  if (f.dead) { if (c.act !== 'drop') { enter(c, 'drop'); c.drop = { x: c.h[0], y: c.h[1], px: c.h[0] - (A.h[0] - c.h[0]) / SUB, py: c.h[1] - (A.h[1] - c.h[1]) / SUB }; c.wrap = c.cross = null; c.solid = 0; } }
  else if (T) { if (tick >= T.wind && tick < T.send && c.act !== 'whirl') { if (c.out < C.short + .1) { enter(c, 'whirl'); const a = atan2(c.y[0] - A.h[1], (c.x[0] - A.h[0]) * face), to = T.from, turn = T.turn; let d = (to - a) * turn; d = ((d % TAU) + TAU) % TAU; while (d < T.least) d += TAU; c.spin = { a, d: d * turn, t0: tick }; } }
    if (tick >= T.send && c.act === 'whirl') release(S, c, f, o, T); if (tick >= T.haul && c.act === 'fly') enter(c, 'haul'); }
  else if (c.act === 'whirl') enter(c, 'rest'); else if (c.act === 'fly' && !f.stuck) enter(c, 'haul');
  if (f.stuck && c.act === 'fly' && c.hit === 0 && c.age > 24) enter(c, 'haul');
  /* a caught thing is let go when he is done pulling, or when the other man has torn loose */
  if (c.wrap) { const w = c.wrap; w.age++; if (hypot(w.x - c.h[0], w.y - c.h[1]) + w.i * GAP > C.long || w.age > (w.on === 'blade' ? 26 : 44) || o.act === 'dying' && w.age > 12) { c.wrap = null; for (let i = 0; i <= w.i; i++) { c.px[i] = c.x[i] + face * .4 * H * i / w.i; c.py[i] = c.y[i]; } enter(c, 'haul'); c.solid = 0; } }
  if (c.act === 'haul' && c.age > 4) c.solid = 0;
  const caps = c.solid ? S.hull(o).filter(h => h.z !== 'arms').map(h => ({ h, z: h.z, s: [h.a, h.b] })) : [], v = S.move(o), guard = c.act === 'fly' && !c.cross && !c.wrap && v.k === 'parry' && !o.br && o.t >= v.act[0] && o.t < v.act[1] && T && v.line === m0.line ? S.blade(o, 0) : null, grab = c.wrap ? hold(S, o, c.wrap) : null, g0 = c.grab || grab; c.grab = grab;
  for (let q = 1; q <= SUB; q++) { const u = q / SUB; let h = [lerp(h0[0], A.h[0], u), lerp(h0[1], A.h[1], u)]; const b = [lerp(b0[0], A.b[0], u), lerp(b0[1], A.b[1], u)];
    if (c.drop) { const d = c.drop, low = d.y < .03, nx = d.x + clamp((d.x - d.px) * (low ? .9 : .998), -.02, .02), ny = d.y + clamp((d.y - d.py) * .998, -.02, .02) - g * H * H; d.px = d.x; d.py = d.y; d.x = nx; d.y = max(LINK, ny); const dx = d.x - b[0], dy = d.y - b[1], l = hypot(dx, dy); if (l > C.strand) { d.x = b[0] + dx * C.strand / l; d.y = b[1] + dy * C.strand / l; } h = [d.x, d.y]; }
    const x = c.x, y = c.y, px = c.px, py = c.py;
    /* how much chain is out */
    const far = hypot(x[0] - h[0], y[0] - h[1]); 
    const runs = c.act === 'fly' && !c.wrap && c.hit === null; if (runs) ; /* below */ else if (c.wrap) { const w = c.wrap, d = hypot(w.x - h[0], w.y - h[1]) + w.i * GAP; c.out = min(C.long + .3, max(d * .999, c.out - 13 * H)); }
    else if (c.act === 'fly' || c.act === 'drop') ; /* it has struck: he holds on and the slack falls */ else if (c.out > C.short) { c.reel = min(c.reel + (c.act === 'haul' ? 34 : 20) * H, far < c.out - .12 ? 9 : 7.5); c.out = max(C.short, c.out - c.reel * H); } else { c.reel = 0; if (c.act === 'haul') enter(c, 'rest'); }
    let m = max(2, ceil(c.out / GAP - 1e-6));
    for (let i = m; i < c.N; i++) { x[i] = px[i] = h[0]; y[i] = py[i] = h[1]; }
    /* free flight, drag on the ground, and calm at rest */
    const ox = x[0], oy = y[0], still = c.wrap ? .985 : c.act === 'rest' ? .9955 : c.act === 'haul' ? .9985 : .9998;
    for (let i = c.wrap ? c.wrap.i + 1 : 0; i < m; i++) { const low = y[i] < (i ? LINK : IRON) + .004, k = low ? (i ? .97 : .955) : i ? still - .0008 : still; let dx = (x[i] - px[i]) * k, dy = (y[i] - py[i]) * (low ? .98 : k); const l = hypot(dx, dy); const cap = c.act === 'drop' ? TOP * .13 : i ? TOP : c.act === 'haul' ? TOP * .36 : c.act === 'rest' && c.age < 40 ? TOP * .11 : TOP; /* he catches it; it does not fly round his head */ if (l > cap) { dx *= cap / l; dy *= cap / l; } px[i] = x[i]; py[i] = y[i]; x[i] += dx; y[i] += dy - g * H * H; }
    if (runs || c.cross) { /* it runs freely through his hand: as much as the weight and the links already flying take with them */
      const k = m - 1; c.out = min(C.long, max(c.out, k * GAP + hypot(x[k] - h[0], y[k] - h[1]), hypot(x[0] - h[0], y[0] - h[1]) * 1.01)); const n = max(2, ceil(c.out / GAP - 1e-6)); for (let i = m; i < n; i++) { const e = (i - k) / (n - k); x[i] = lerp(x[k], h[0], e); y[i] = lerp(y[k], h[1], e); px[i] = x[i] - c.v0[0] * H * .9; py[i] = y[i] - (c.v0[1] + 1.2) * H * .9; } m = n; }
    const last = c.out - (m - 1) * GAP;
    if (c.act === 'whirl') { const S0 = c.spin, w = clamp((tick - 1 + u - S0.t0) / max(1, T.send - S0.t0), 0, 1), a = S0.a + S0.d * Math.pow(w, 1.55), r = C.short, k = .12 + .5 * w; x[0] += (h[0] + face * cos(a) * r - x[0]) * k; y[0] += (h[1] + sin(a) * r - y[0]) * k; if (y[0] < IRON) y[0] = IRON; }
    /* wound round something: the tail circles it on an ever shorter end, faster and faster */
    if (c.wrap) { const w = c.wrap, P = [lerp(g0.p[0], grab.p[0], u), lerp(g0.p[1], grab.p[1], u)], d = grab.d, n = [d[1], -d[0]], sg = sign(n[0] * w.dir) || 1, L = w.i * GAP, r = max(.09, L - w.girth * w.phi); if (r > .09) w.phi += w.v / max(.12, r) * H; else w.done = min(1, (w.done || 0) + H * 7); w.x = P[0]; w.y = P[1]; const up = w.on === 'blade' ? .017 * min(w.phi / TAU, 4) : .03 * min(w.phi / TAU, 3);
      for (let i = 0; i <= w.i; i++) { const e = 1 - i / w.i, a = w.phi - .55 * (1 - e) * min(1, w.phi), R = r * e, k = w.done || 0, bx = P[0] + d[0] * up * e + n[0] * sg * cos(a) * R, by = P[1] + d[1] * up * e + n[1] * sg * cos(a) * R; px[i] = x[i]; py[i] = y[i]; x[i] = lerp(bx, P[0] + d[0] * up * e + w.dir * .03 * e, k); y[i] = max(LINK, lerp(by, P[1] + d[1] * up * e - R, k)); c.z[i] = sin(a) * R * (1 - k); } }
    solve(c, h, m, last, c.wrap);
    /* the weight meets a guard, or a body */
    if (guard && !c.cross) { const e = near(x[0], y[0], guard); let hitB = e[2] < .07 || cross(ox, oy, x[0], y[0], guard); if (!hitB) for (const k of caps) { const e = near(x[0], y[0], k.s); if (e[2] < wide(k.h, e[3]) + .04) hitB = true; }; if (hitB) { const uu = clamp(e[3], .3, .92), P = [lerp(guard[0][0], guard[1][0], uu), lerp(guard[0][1], guard[1][1], uu)]; c.cross = { on: 'blade', u: uu, dir: face, tail: 7, t: 0 }; c.hit = { blade: 1, p: P }; c.solid = 0; caps.length = 0; } }
    if (!c.cross && !c.wrap && caps.length) { for (const k of caps) { const e = near(x[0], y[0], k.s), r = wide(k.h, e[3]), R = r + .04; if (e[2] < R) { const sp = hypot(x[0] - px[0], y[0] - py[0]) / H; let nx = (x[0] - e[0]) / (e[2] || 1), ny = (y[0] - e[1]) / (e[2] || 1); if (nx * face > .2 && c.act === 'fly' && c.hit !== 0) { nx = -face; ny = 0; }
            if (c.act === 'fly' && c.hit === null && sp > 5) { c.hit = { z: k.z, spot: k.h.spot, P: k.h.P, u: e[3], r, k: r * .5, p: [e[0] + nx * r * .8, e[1] + ny * r * .8], speed: sp }; if (T && T.wraps && (k.z === 'legs' || k.z === 'feet')) { c.cross = { on: 'legs', dir: face, tail: 12, t: 0 }; c.solid = 0; caps.length = 0; break; } }
            const vx = x[0] - px[0], vy = y[0] - py[0], vn = vx * nx + vy * ny, tx = vx - vn * nx, ty = vy - vn * ny; x[0] = e[0] + nx * R; y[0] = e[1] + ny * R; px[0] = x[0] - tx * .5 + min(0, vn) * nx * .14; py[0] = y[0] - ty * .5 + min(0, vn) * ny * .14; } }
      for (let i = 1; i < m; i++) for (const k of caps) { const e = near(x[i], y[i], k.s), R = wide(k.h, e[3]) + LINK; if (e[2] < R) { const nx = (x[i] - e[0]) / (e[2] || 1), ny = (y[i] - e[1]) / (e[2] || 1); x[i] = e[0] + nx * R; y[i] = e[1] + ny * R; px[i] = lerp(px[i], x[i], .3); py[i] = lerp(py[i], y[i], .3); } } }
    /* the weight has gone by; now the chain bites and the tail swings round */
    if (c.cross && !c.wrap) { const w = c.cross, P = hold(S, o, w); w.t++; const past = (x[0] - P.p[0]) * face; if (past > w.tail * GAP * .75 || w.t > 40) { const i = min(w.tail, m - 2); c.wrap = { on: w.on, u: w.u, dir: face, i, phi: 0, v: 13, girth: w.on === 'blade' ? .030 : .085, age: 0, x: P.p[0], y: P.p[1] }; c.cross = null; c.grab = P; return finish(S, s, c, f, A, b0, h0); } }
    for (let i = 0; i < m; i++) { const fl = i ? LINK : IRON; if (y[i] < fl) { if (!i) { const v = (py[0] - y[0]) / H; if (v > 1.6 && !c.thud) { c.thud = 14; c.said = { e: 'iron', p: [x[0], 0], v }; } if (v > .6) py[0] = fl - (py[0] - y[0]) * .22; } y[i] = fl; } }
    if (q % 2 === 0) { c.trail.push([x[0], y[0]]); if (c.trail.length > 14) c.trail.shift(); }
    strand(c, h, b, C); }
  finish(S, s, c, f, A); }
/* between the hand and the handle */
function strand(c, h, b, C) { const x = c.ax, y = c.ay, px = c.bx, py = c.by, L = max(C.strand, hypot(b[0] - h[0], b[1] - h[1]) * 1.05) / NA; for (let i = 1; i < NA; i++) { const dx = clamp((x[i] - px[i]) * .993, -TOP, TOP), dy = clamp((y[i] - py[i]) * .993, -TOP, TOP); px[i] = x[i]; py[i] = y[i]; x[i] += dx; y[i] += dy - g * H * H; } for (let r = 0; r < 6; r++) { x[0] = h[0]; y[0] = h[1]; x[NA] = b[0]; y[NA] = b[1]; for (let k = 0; k < NA; k++) { const i = r & 1 ? NA - 1 - k : k, dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], l = hypot(dx, dy) || 1e-9, wa = i ? 1 : 0, wb = i + 1 < NA ? 1 : 0, f = (l - L) / l / (wa + wb) * (l < L ? l < L * .55 ? .05 : 0 : 1); x[i] += dx * f * wa; y[i] += dy * f * wa; x[i + 1] -= dx * f * wb; y[i + 1] -= dy * f * wb; } } for (let i = 1; i < NA; i++) if (y[i] < LINK) y[i] = LINK; }
function finish(S, s, c, f, A) { c.h = c.drop ? [c.drop.x, c.drop.y] : A.h; c.b = A.b; if (c.thud) c.thud--; c.speed = hypot(c.x[0] - c.px[0], c.y[0] - c.py[0]) / H; const i = min(3, ceil(c.out / GAP) - 1); let a = atan2(c.y[0] - c.y[i], c.x[0] - c.x[i]); if (c.y[0] < .09) { const lim = -.25 - max(0, c.y[0] - IRON) * 20; if (sin(a) < sin(max(-PI / 2, lim))) a = cos(a) < 0 ? PI - lim : lim; } let d = a - c.ang; d -= round(d / TAU) * TAU; c.ang += d * (c.speed > 4 ? .8 : .4);
  if (c.hit && c.hit !== 0 && (c.hit.age = (c.hit.age || 0) + 1) > 4) c.hit = 0; }

G.Chain = { GAP,
  step(s, live) { if (!live) return; const S = G.Sim; for (const w of ['a', 'b']) { const f = s[w]; if (!f.d.def.chain) continue; s.ropes = s.ropes || {}; const c = s.ropes[w] = s.ropes[w] || make(S, f); one(S, s, c, f, w === 'a' ? s.b : s.a); if (c.said) s.ev.push(Object.assign({ who: w }, c.said)); } },
  /* undefined: no live chain here, use the drawn line. null: nothing met yet. Otherwise what the weight met: { blade, p } or the area it met (see scan in sim.js), p and speed */
  take(s, A, live) { const c = live && A.d.def.chain && s.ropes && s.ropes[A.face > 0 ? 'a' : 'b']; if (!c) return undefined; const h = c.hit; if (!h) return null; c.hit = 0; return h; },
  frame(s) { if (!s.ropes) return null; const o = {}; for (const w in s.ropes) { const c = s.ropes[w], C = s[w].d.def.chain, m = max(2, ceil(c.out / GAP - 1e-6)), p = new Float32Array((m + 1) * 3), a = new Float32Array((NA + 1) * 2); for (let i = 0; i < m; i++) { p[i * 3] = c.x[i]; p[i * 3 + 1] = c.y[i]; p[i * 3 + 2] = c.wrap && i <= c.wrap.i ? c.z[i] : 0; } p[m * 3] = c.h[0]; p[m * 3 + 1] = c.h[1]; for (let i = 0; i <= NA; i++) { a[i * 2] = c.ax[i]; a[i * 2 + 1] = c.ay[i]; }
      o[w] = { act: c.act, p, a, ang: c.ang, speed: c.speed, spare: max(0, C.long - c.out), h: c.h, free: !!c.drop, trail: c.speed > 7 ? c.trail.map(q => q.slice()) : null, wrap: c.wrap ? { on: c.wrap.on, x: c.wrap.x, y: c.wrap.y, d: c.grab.d, turns: c.wrap.phi / TAU, i: c.wrap.i } : null }; } return o; } };
})(typeof window !== 'undefined' ? window : globalThis);
