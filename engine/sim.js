/* The Sword Saint: duel rules for the drawn fighters. No drawing in here, so it also runs in Node for automatic testing.
   A blow counts when the drawn blade crosses the drawn body. Fighters stand still on their feet: only drawn steps, dashes and rolls move them.
   A fighter's place f.x is where his guard stands. Every move starts and ends in guard; a move broken off early runs through a few in-between drawings (f.br) into the next one. */
(function (G) {
'use strict';
const D = G.Duel, J = G.Injury, N = D.PTS.length, ix = {}; D.PTS.forEach((k, i) => ix[k] = i);
const ARENA = 6, NEAR = 2.1;

function table(id) { const T = D.tables[id]; if (T.ready) return T; for (const n in T.moves) { const m = T.moves[n], s = atob(m.j), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); m.p = new Int16Array(u.buffer); } T.ready = 1; return T; }

/* a fighter's sheet, one for each of his forms; d.forms leads from one to the others */
function derive(def) { const forms = {}; for (const [k, F] of [['', def], ...Object.entries(def.forms || {})]) { const d = forms[k] = sheet(def, F, k); d.forms = forms; if (F.stance) { d.stance = 1; d.body = forms[''].body; /* a stance neither pushes nor lets in */ } } return forms['']; }
/* how far a weapon reaches to each side of its line */
const thickOf = (T, src) => { const K = T.hull.thick, n = src.replace(D.lamed, ''); return K.moves && K.moves[n] !== undefined ? K.moves[n] : K.off || 0; };
/* the ticks in which the weapon is seen to fly: the stroke of the blow (act), and before and after it as long as the point still moves fast and forwards. In all of them it cuts what it crosses, and only in them its stroke is drawn */
const FLY = 4 / 60, flight = (m, T) => { const P = g => { const o = Math.round(m.map[Math.max(0, Math.min(m.total, g))]) * N * 2 + (m.off ? ix.c1 : ix.b1) * 2; return [T.moves[m.src].p[o] / 1000 + (m.travel || 0) * g / m.total, T.moves[m.src].p[o + 1] / 1000]; }, v = g => { const a = P(g - 1), b = P(g); return [b[0] - a[0], b[1] - a[1]]; };
  let a = m.act[0], b = m.act[1]; for (; a > 1 && m.act[0] - a < 4; a--) { const q = v(a - 1); if (Math.hypot(q[0], q[1]) < FLY || q[0] < 0) break; } for (; b < m.total - 1 && b - m.act[1] < 10; b++) { const q = v(b + 1); if (Math.hypot(q[0], q[1]) < FLY) break; } return [a, b]; };
function sheet(def, F, form) {
  const T = table(def.id), p = def.points, mv = {}, d = { def, id: def.id, T, mv, form, wound: F.wound, base: F.base || '', near: F.near || def.near || NEAR, keep: F.keep };
  for (const n in F.moves) { const s = F.moves[n], src = s.src || n, t = T.moves[src]; if (!t) continue;
    const m = mv[n] = Object.assign({ cost: 0 }, s, { name: n, key: D.keyOf(form, n), src, t, map: D.warpMap(s.warp), total: s.warp[s.warp.length - 1][0], travel: t.travel });
    if (m.shot) { m.reach = m.range || 8; m.wind = m.act[0]; m.near = m.min || 0; } else if (m.k === 'atk') { let far = 0, near = 9; for (let g = m.act[0]; g <= m.act[1]; g++) { const o = Math.round(m.map[g]) * N * 2, a = m.off ? ix.c1 : ix.b1, b = m.off ? ix.c0 : ix.b0; far = Math.max(far, t.p[o + a * 2] / 1000 + (m.off ? thickOf(T, src) : 0)); near = Math.min(near, t.p[o + b * 2] / 1000); } m.live = flight(m, T); m.reach = far; m.wind = m.act[0]; m.near = m.min || Math.max(NEAR, near + .5); }
  }
  /* close to his man he holds his weapon as in one of his other drawings, so it does not stand out through him: def.close = { of: move, at: drawn tick, within: distance, or: the same for when a wound has cost him that move } */
  const C = def.close && [def.close].concat(def.close.or || []).find(c => mv[c.of]), own = C && mv[C.of]; if (own && !mv.close) { const warp = [[0, C.at], [60, C.at + 1.5], [120, C.at]]; mv.close = { k: 'idle', name: 'close', key: D.keyOf(form, 'close'), src: own.src, t: own.t, warp, map: D.warpMap(warp), total: 120, travel: 0, cost: 0, brk: 8, within: def.close.within }; }
  d.attacks = Object.keys(mv).filter(n => mv[n].k === 'atk' && !mv[n].chain && !mv[n].hand);
  d.switches = Object.keys(mv).filter(n => mv[n].k === 'switch'); d.weight = D.injuries[def.id] && D.injuries[def.id].weight || .5 + .09 * p.strength + .02 * p.skill; d.off = def.offWeight; d.strength = p.strength; d.armour = p.armour; d.react = Math.round(13 - .4 * p.skill); d.noise = 9 - .45 * p.skill; d.slip = 3.2 - .2 * p.skill; d.temper = def.temper;
  d.far = Math.max(0, ...d.attacks.filter(n => !mv[n].shot).map(n => mv[n].reach)); d.want = d.keep || d.far + .25; /* the distance he likes */ d.r = { torso: .13 * T.h * T.bulk ** .5, head: .11 * T.h, arm: .05 * T.h * T.bulk ** .5, leg: .075 * T.h * T.bulk ** .5 };
  /* how much room his body takes up in front of him: up to the bent knee, less what two men can stand into each other. Weapons take up none */
  d.body = Math.max(.52, .8 * Math.max(...areas(mk(d, 0, 1)).filter(h => h.z === 'legs' || h.z === 'torso').map(h => Math.max(h.a[0] + h.ra, h.b[0] + h.rb))));
  return d;
}
/* how near two men can come: until their bodies touch */
const apart = (f, o) => f.d.body + o.d.body;

const mk = (d, x, face) => ({ d, x, face, act: 'idle', t: 0, br: null, n: 0, done: 0, hitT: 0, zone: 0, turned: 0, legs: 0, arms: 0, body: 0, dead: 0, nicks: 0, skull: 0, trunk: 0, breath: 100, poise: 100, stuck: 0, bound: 0, prop: null, ammo: d.def.arrows || 0, plan: null, how: null, when: 0, rest: 150, tow: 0, towN: 0 });
const clone = f => ({ d: f.d, x: f.x, face: f.face, act: f.act, t: f.t, br: f.br, n: f.n, done: f.done, hitT: f.hitT, zone: f.zone, turned: f.turned, legs: f.legs, arms: f.arms, body: f.body, dead: f.dead, nicks: f.nicks, skull: f.skull, trunk: f.trunk, breath: f.breath, poise: f.poise, stuck: f.stuck, bound: f.bound, prop: f.prop, ammo: f.ammo, plan: f.plan, how: f.how, when: f.when, rest: f.rest, tow: f.tow, towN: f.towN });
/* seed: the dice for blows (injury.js). The same seed, the same duel */
const newDuel = (da, db, gap, seed) => ({ t: 0, seed: seed === undefined ? Math.random() * 1e6 | 0 : seed, dice: 0, a: mk(da, -(gap || 5) / 2, 1), b: mk(db, (gap || 5) / 2, -1), ev: [], shots: [], over: 0, last: 0 });
const move = f => f.d.mv[f.act];
/* f.t is a whole number except in the picture of a hit, which may show the blade between two ticks, just where it touched */
const src = f => { const m = move(f), t = Math.min(f.t, m.total), n = Math.floor(t); return t === n ? m.map[n] : m.map[n] + (m.map[n + 1] - m.map[n]) * (t - n); };

/* ---------- where the body and the blades are, in the world ---------- */
/* between two drawn ticks as the drawing is; while one move goes over into another, towards the drawing it joins */
const raw = (t, s, i) => { s = Math.max(0, Math.min(t.ticks, s)); const n = Math.floor(s), u = s - n, o = (n * N + i) * 2, a = t.p[o] / 1000, b = t.p[o + 1] / 1000; if (!u) return [a, b]; const q = o + N * 2; return [a + (t.p[q] / 1000 - a) * u, b + (t.p[q + 1] / 1000 - b) * u]; };
function own(f, i) { const m = move(f), B = f.br; let p; if (B) { const q = raw(B.t, B.s, i), u = B.n / B.len; p = raw(m.t, m.map[Math.min(m.total, D.join(m, B.m.name, B.m))], i); p = [q[0] - B.off + (p[0] - q[0] + B.off) * u, q[1] + (p[1] - q[1]) * u]; } else p = raw(m.t, src(f), i); return p; }
const at = (f, i) => { const p = own(f, i); p[0] = f.x + f.face * p[0]; return p; };
/* the same places are asked for thousands of times while a mind thinks ahead, so each tick of a move keeps them, seen from where the fighter stands */
const kept = (f, name, make) => { if (f.br) return make(f); const m = move(f), K = m[name] || (m[name] = []), t = Math.min(f.t, m.total); return t === (t | 0) ? K[t] || (K[t] = make(f)) : make(f); };
const seg = (f, a, b) => [at(f, ix[a]), at(f, ix[b])];
/* a weapon: hand end, middle and tip of its edge as drawn, for blades are curved. blade() is the straight line between the ends */
const EDGE = [['b0', 'bm', 'b1'], ['c0', 'cm', 'c1']].map((K, off) => ({ name: 'edge' + off, make: f => K.map(k => own(f, ix[k])) }));
const edge = (f, off) => { const K = EDGE[off ? 1 : 0]; return kept(f, K.name, K.make).map(p => [f.x + f.face * p[0], p[1]]); };
const blade = (f, off) => seg(f, off ? 'c0' : 'b0', off ? 'c1' : 'b1');
const thick = (f, off) => off ? thickOf(f.d.T, move(f).src) : f.d.T.hull.thick.main || 0;
const pd = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, u = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0; return Math.hypot(p[0] - a[0] - x * u, p[1] - a[1] - y * u); };
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const gap = (S, T) => side(S[0], S[1], T[0]) * side(S[0], S[1], T[1]) < 0 && side(T[0], T[1], S[0]) * side(T[0], T[1], S[1]) < 0 ? 0 : Math.min(pd(S[0], T[0], T[1]), pd(S[1], T[0], T[1]), pd(T[0], S[0], S[1]), pd(T[1], S[0], S[1]));
/* the hit areas of this body right now, laid on the drawing (tools/contact.js shows them): head, torso, arms, legs, feet, each a line with a thickness at either end */
const areas = f => { const P = {}, on = k => P[k] || (P[k] = own(f, ix[k])), H = f.d.T.hull.parts.map(([z, spot, a, b, ra, rb], i) => ({ z, spot, P: LIMB(f.d.T, i, a, b), a: on(a), b: on(b), ra, rb })), box = [9, -9, 9, -9]; for (const h of H) for (const [p, r] of [[h.a, h.ra], [h.b, h.rb]]) { box[0] = Math.min(box[0], p[0] - r); box[1] = Math.max(box[1], p[0] + r); box[2] = Math.min(box[2], p[1] - r); box[3] = Math.max(box[3], p[1] + r); } H.box = box; return H; };
const LIMB = (T, i, a, b) => (T.limbs || (T.limbs = []))[i] || (T.limbs[i] = [a, b]);   // always the same pair for the same limb
const hull = f => { const w = p => [f.x + f.face * p[0], p[1]]; return kept(f, 'areas', areas).map(h => ({ z: h.z, spot: h.spot, P: h.P, a: w(h.a), b: w(h.b), ra: h.ra, rb: h.rb })); };
/* two lines: how near they come, and how far along each that is */
const along = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y; return l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0; };
const lie = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
function close(a, b, c, d) {
  const bx = b[0] - a[0], by = b[1] - a[1], dx = d[0] - c[0], dy = d[1] - c[1], s1 = bx * (c[1] - a[1]) - by * (c[0] - a[0]), s2 = bx * (d[1] - a[1]) - by * (d[0] - a[0]), s3 = dx * (a[1] - c[1]) - dy * (a[0] - c[0]), s4 = dx * (b[1] - c[1]) - dy * (b[0] - c[0]);
  if (s1 * s2 < 0 && s3 * s4 < 0) return [0, s3 / (s3 - s4), s1 / (s1 - s2)];
  let e = 1e9, u = 0, v = 0; for (let i = 0; i < 4; i++) { const U = i === 0 ? 0 : i === 1 ? 1 : along(i === 2 ? c : d, a, b), V = i === 0 ? along(a, c, d) : i === 1 ? along(b, c, d) : i - 2, X = a[0] + bx * U - c[0] - dx * V, Y = a[1] + by * U - c[1] - dy * V, q = X * X + Y * Y; if (q < e) { e = q; u = U; v = V; } } return [Math.sqrt(e), u, v]; }
/* two weapons: how near they come and where they meet */
function cross(S, T) { let g = 9, p = null; for (let i = 1; i < S.length; i++) for (let j = 1; j < T.length; j++) { const [e, , v] = close(S[i - 1], S[i], T[j - 1], T[j]); if (e < g) { g = e; p = lie(T[j - 1], T[j], v); } } return { gap: g, p }; }
/* every area this edge is in. k: how deep, p: the place on the weapon, u: how far along the limb */
function scan(E, H, th) { const out = [], B = H.box; if (B && (Math.max(E[0][0], E[1][0], E[2][0]) + th < B[0] || Math.min(E[0][0], E[1][0], E[2][0]) - th > B[1] || Math.min(E[0][1], E[1][1], E[2][1]) - th > B[3] || Math.max(E[0][1], E[1][1], E[2][1]) + th < B[2])) return out; const x0 = Math.min(E[0][0], E[1][0], E[2][0]) - th, x1 = Math.max(E[0][0], E[1][0], E[2][0]) + th; for (const h of H) { const r = Math.max(h.ra, h.rb); if (Math.min(h.a[0], h.b[0]) - r > x1 || Math.max(h.a[0], h.b[0]) + r < x0) continue; let b = null; for (let i = 1; i < E.length; i++) { const [e, u, v] = close(E[i - 1], E[i], h.a, h.b), r = h.ra + (h.rb - h.ra) * v, k = r + th - e; if (!b || k > b.k) { const p = lie(E[i - 1], E[i], u); b = { z: h.z, spot: h.spot, P: h.P, k, r, u: v, p: th && e ? lie(p, lie(h.a, h.b, v), Math.min(1, th / e)) : p }; } } if (b.k > 0) out.push(b); } return out; }
/* the same, for a weapon in the world and a man standing somewhere: it is worked out from where he stands */
const meets = (E, V, th) => { const H = kept(V, 'areas', areas), l = p => [(p[0] - V.x) * V.face, p[1]], L = scan(E.map(l), H, th); for (const q of L) q.p = [V.x + V.face * q.p[0], q.p[1]]; return L; };
/* a blade lies over several parts at once; it was meant for one line */
const RANK = { feet: 0, legs: 1, arms: 2, torso: 3, head: 4 }, LOW = { feet: 3, legs: 4, arms: 1, torso: 2, head: 0 }, MID = { feet: 0, legs: 1, arms: 2, torso: 4, head: 3 };
const rank = (q, line) => (line === 'low' ? LOW : line === 'mid' ? MID : RANK)[q.z];
const choose = (L, line) => { let b = null; for (const q of L) { const w = q.k > Math.min(.03, q.r * .4), v = b && b.k > Math.min(.03, b.r * .4); if (!b || w && !v || w === v && (w && rank(q, line) !== rank(b, line) ? rank(q, line) > rank(b, line) : q.k > b.k)) b = q; } return b; };
/* everything this weapon went through since the last tick, along the way it is drawn, each area with the moment (at) it was deepest in: a tip flies further in a tick than a head is wide */
function touched(A, off, V, th, fine) { const best = [], B = clone(A), E0 = (B.t = A.t - 1, edge(B, off)), E1 = edge(A, off), n = Math.max(1, Math.min(12, Math.ceil(Math.max(...E0.map((p, i) => Math.hypot(p[0] - E1[i][0], p[1] - E1[i][1]))) / (fine ? .06 : .16))));
  for (let i = 1; i <= n; i++) { B.t = i === n ? A.t : A.t - 1 + i / n; for (const q of meets(i === n ? E1 : fine ? edge(B, off) : E0.map((p, k) => lie(p, E1[k], i / n)), V, th)) { q.at = B.t; const j = best.findIndex(o => o.P === q.P); if (j < 0) best.push(q); else if (q.k > best[j].k) best[j] = q; } } return best; }
/* how deep a blade is in the middle of the other man: head, trunk and thighs. 0 when it only passes him by or grazes him */
function inside(f, o, off) { return Math.max(0, ...meets(edge(f, off), o, 0).filter(q => q.z === 'head' || q.z === 'torso' || q.spot === 'thigh').map(q => q.k)); }

/* ---------- states ---------- */
const idle = f => move(f).k === 'idle';
const settling = f => !!f.br && !f.br.soft;   // soft: he is only lifting his weapon out of the way, or lowering it, and may do anything meanwhile
/* both feet off the ground, in a move that jumps */
const aloft = f => !!move(f).jump && !f.br && Math.min(at(f, ix.ankL)[1], at(f, ix.ankR)[1]) > .3;
const free = f => !f.dead && !f.bound && !settling(f) && (idle(f) || (!!f.turned && move(f).k === 'parry'));     // a blow turned aside frees the hands at once
const canStep = f => { const m = move(f); return !f.dead && !f.bound && !f.br && m.k === 'step' && f.t > 1; };   // a sliding step may be broken off to parry or get away
const canChain = f => { const m = move(f); return !f.dead && m.k === 'atk' && !m.chain && m.line !== 'mid' && f.done !== 2 && !f.stuck && f.t > m.act[1] && f.t < m.act[1] + 8; };
const inWind = f => { const m = move(f); return m.k === 'atk' && f.t < m.act[0]; };
const left = f => { const m = move(f); return m.hold ? 99 : f.bound ? f.bound + 20 : f.stuck ? f.stuck + f.d.mv.idle.brk : m.k === 'idle' ? (settling(f) ? f.br.len - f.br.n : 0) : m.total - f.t; };   // how long he stays open
const isHelpless = f => !!move(f).helpless;
const isOpen = f => { const m = move(f); return m.k === 'stun' || !!f.stuck || !!f.bound || m.k === 'idle' && settling(f) || (m.k === 'atk' && f.t > m.act[1]) || (m.k === 'parry' && f.t >= m.act[1] && !f.turned); };

function enter(f, name, brk, form) { // form: he takes up another sheet at the same moment, such as a wounded one
  // brk: from the middle of another move. Broken off while still in the in-between drawings (early), it goes on from the nearer end of them
  const old = move(f), at0 = src(f); if (brk && old.drops && old.lame && !f.prop) f.prop = { src: old.drops, x: f.x, face: f.face };   // struck again before the bow has landed
  if (brk && old.then !== undefined && f.t >= (old.turn || 0) && !f.br) f.d = f.d.forms[old.then];   // the bow has already left the hand
  if (form !== undefined) f.d = f.d.forms[form]; const m = f.d.mv[name], B = f.br, early = brk && B && B.n < B.len / 2, was = early ? B.m : old, mid = early ? B.at : at0, t0 = early ? B.t0 : f.t; f.br = null; f.stuck = 0; f.bound = 0; f.t = 0; f.n++;
  if (brk && (early || f.act !== 'idle' || name === 'close' || brk === 2)) { const s = D.exitOf(was, mid, t0), off = early ? B.off : was.travel ? was.travel * Math.max(0, Math.min(1, s / was.t.ticks)) : 0; if (!early) f.x += f.face * off; f.br = { n: 0, from: was.key, m: was, t: was.t, s: Math.min(s, was.t.ticks), at: mid, t0, off, to: m.key, len: D.brk(m, was) }; f.t = Math.max(0, D.join(m, was.name, was) - f.br.len); }
  f.act = name; f.done = 0; f.hitT = 0; f.zone = null; f.turned = 0;
}
/* where he will stand when the move under way is over */
const goal = f => f.x + f.face * move(f).travel;
const room = (f, o, m) => { if (!m.travel || m.follows && m.travel > 0) return true; /* a charge runs into him, not up to him */ const x0 = move(f).k === 'step' ? place(f) : f.x, nx = x0 + f.face * m.travel, d = Math.abs(goal(o) - x0) - (m.stand || apart(f, o)); return (Math.abs(nx) <= ARENA || Math.abs(nx) < Math.abs(x0)) && !(m.travel > 0 && (m.k === 'step' || m.k === 'atk' ? d < (m.k === 'step' ? .08 : -.3) : d < m.travel)); /* only the other body stops him; the last stride is as long as there is room (bodies) */ };
function can(f, o, name) {
  const m = f.d.mv[name]; if (!m || !room(f, o, m) || m.needsArrow && f.ammo < 1 || m.arrows && f.ammo < m.arrows || m.rest && f.rest > (m.soon || 0)) return false; if (m.min && !move(o).hold && Math.abs(place(o) - f.x) < m.min) return false;   // a long sword needs room: inside it he must step away first
 
  if (m.chain) return canChain(f);
  if (free(f)) return !(f.turned && (m.k === 'step' || m.k === 'idle'));
  return canStep(f) && m.k !== 'step' && m.k !== 'idle';   // out of a stride he may do anything at once
}
function begin(f, o, name) { if (!can(f, o, name)) return false; const m = f.d.mv[name], brk = !idle(f) || f.act === 'close' || !!f.br ? 1 : f.d.stance && !m.own ? 2 : 0; enter(f, name, brk); if (m.rest) f.rest = m.rest; f.breath = Math.max(0, f.breath - m.cost); return true; }
const say = (s, live, e) => { if (live) s.ev.push(e); };
const who = (s, f) => f.face > 0 ? 'a' : 'b';

/* Losing the exchange costs balance. With none left, the fighter is wide open. */
function shake(s, f, amount, kind, live) { f.poise -= amount; if (f.poise <= 0) { f.poise = 70; kind = 'broken'; say(s, live, { e: 'break', who: who(s, f) }); } else if (Math.abs(f.x + f.face * f.d.mv[kind].travel) > ARENA) kind = 'hurt'; enter(f, kind, 1); }
function die(s, V, A, z, p, live, bled, j) { V.dead = 1; s.over = 1; enter(V, 'dying', 1); say(s, live, { e: 'kill', who: who(s, V), by: who(s, A), m: A.act, zone: z, at: s.mark, p, bled, why: j && j.why }); }
function wound(s, V, A, where, p, live, zone, j) {
  const deep = j && j.res === 'maim' ? 2 : 1; V[where] += move(A) && move(A).maim ? 2 : deep; V.breath = Math.max(0, V.breath - 12); V.poise = Math.max(10, V.poise - 22); s.last = s.t; A.done = 2;
  say(s, live, { e: 'wound', who: who(s, V), by: who(s, A), where, zone: zone || where, at: s.mark, deep: V[where] > 1, m: A.act, p, why: j && j.why });
  if (V.legs + V.arms + V.body >= 4) return die(s, V, A, where, p, live, 1);
  const form = J.posture(V); if (V.legs >= 2 && V.d.mv.kneel) { say(s, live, { e: 'kneel', who: who(s, V) }); return enter(V, 'kneel', 1, form); }
  const lost = form !== undefined && V.d.forms[form].base !== (V.d.wound ? V.d.base : V.d.form) && V.d.forms[form].mv.lost; enter(V, lost ? 'lost' : 'hurt', 1, form);
}
/* it bled, and shook him, and no more */
function graze(s, V, A, zone, p, live, j, firm) { V.nicks++; V.breath = Math.max(0, V.breath - 6); A.done = 2; s.last = s.t; say(s, live, { e: 'graze', who: who(s, V), by: who(s, A), zone, at: s.mark, m: A.act, p, why: j.why }); const v = move(V); if (!firm && !V.stuck && !v.hold && !aloft(V) && v.k !== 'roll' && v.k !== 'stun' && !v.cover && !(v.k === 'atk' && !V.br && V.t >= v.act[0] - 3 && V.t <= v.act[1])) { /* whoever is cut flinches, whatever he was at, unless his own blow is already on its way */ V.poise -= 14; enter(V, 'hurt', 1); } else V.poise = Math.max(5, V.poise - 14); }
/* a blow has landed: measure it, ask injury.js, and do what it says */
function land(s, A, V, z, p, live, o) { s.mark = { P: z.P, u: z.u, dir: o.dir };   // the limb and the place on it: blood stays there
  const v = move(V), bare = isHelpless(V), hit = Object.assign({ zone: z.z, spot: z.spot, depth: Math.min(1, z.k / (z.r * 1.1)), bare, open: isOpen(V), cover: v.cover && V.t <= v.act[1] ? v.cover : 1, leaving: v.travel < 0 || aloft(V), end: !!v.hold }, o), j = J.judge(s, V, hit);
  if (v.hold || j.res === 'death') return die(s, V, A, z.z, p, live, 0, j);
  const part = z.z === 'head' || z.z === 'torso' ? 'body' : z.z === 'feet' ? 'legs' : z.z; if (j.res !== 'graze') return wound(s, V, A, part, p, live, z.z, j);
  if (o.blunt) { V.nicks++; A.done = 2; s.last = s.t; say(s, live, { e: 'thump', who: who(s, V), by: who(s, A), zone: z.z, at: s.mark, m: A.act, p, why: j.why }); return shake(s, V, o.shake || 40, o.knock || (V.d.mv.reel ? 'reel' : 'hurt'), live); }
  graze(s, V, A, z.z, p, live, j, o.firm);
}
/* speed of the blade at the point that touches, and how squarely it comes */
function swing(A, m, S, p) { const B = clone(A); B.t = Math.max(0, A.t - 1); const Q = blade(B, m.off), x = S[1][0] - S[0][0], y = S[1][1] - S[0][1], l = Math.hypot(x, y) || 1, u = Math.max(0, Math.min(1, ((p[0] - S[0][0]) * x + (p[1] - S[0][1]) * y) / (l * l))), at1 = [0, 1].map(i => S[0][i] + (S[1][i] - S[0][i]) * u), at0 = [0, 1].map(i => Q[0][i] + (Q[1][i] - Q[0][i]) * u), vx = (at1[0] - at0[0]) * 60, vy = (at1[1] - at0[1]) * 60, sp = Math.hypot(vx, vy), along = Math.abs(vx * x + vy * y) / (l * sp || 1); return { speed: sp, dir: [vx, vy], line: m.point ? along : Math.sqrt(Math.max(0, 1 - along * along)) }; }

/* crush: a blow too heavy to turn aside */
function strike(s, A, V, live, now) {
  const m = move(A); if (m.k !== 'atk' || m.shot || A.done || A.t < m.live[0] || A.br) return;
  if (m.off && G.Chain && A.t <= m.act[1] + 4) { const h = G.Chain.take(s, A, live); if (h !== undefined) return h && iron(s, A, V, m, h, live); }   // a real chain: what its weight has met, not the drawn line
  const late = A.t > m.live[1]; if (late && !A.zone || !A.zone && Math.abs(A.x - V.x) > m.reach + Math.abs(move(V).travel) + 1.6) return;
  const th = thick(A, m.off), v = move(V), S = edge(A, m.off), next = i => { const B = clone(A); B.t = A.t + i; return edge(B, m.off); }; const z0 = A.t > m.live[0] && Math.abs(A.x - V.x) < m.reach + 1 ? touched(A, m.off, V, th, live) : meets(S, V, th);   /* a mind that thinks ahead sees the same, only coarser */ let z = choose(z0, m.line);
  if (!A.hitT) {
    if (!m.crush && v.k === 'parry' && v.line === m.line && V.t >= v.act[0] && V.t < v.act[1]) { // his guard is up: the blades meet first, at the tick where they come nearest, or at the last moment before he is touched
      const T = edge(V, 0), q = cross(S, T), go = !z && A.t < m.act[1] - 1 && V.t + 1 < v.act[1];
      if (go && (q.gap >= .11 || q.gap > .02 && (n => cross(next(1), edge(n, 0)).gap < q.gap - .01)(Object.assign(clone(V), { t: V.t + 1 })))) { A.zone = null; return; }
      if (q.gap < .11 || z && q.gap < .3) { if (m.binds) return snare(s, A, V, q.p, live); const w = A.d.strength - V.d.strength; s.last = s.t; A.done = 2; s.spent += who(s, A); V.turned = 1; V.poise = Math.min(100, V.poise + 6 - Math.max(0, w)); say(s, live, { e: 'deflect', who: who(s, A), on: who(s, V), m: A.act, p: q.p, gap: q.gap }); shake(s, A, 26 + (m.heavy ? 8 : 0) - w, 'reel', live); return; } }
    if (v.k === 'atk' && !v.shot && !m.blunt && !v.blunt && !V.done && V.t >= v.act[0] - 1 && V.t <= v.act[1] && !V.br) { const q = cross(S, edge(V, v.off)); if (q.gap < .04) { const w = A.d.strength - V.d.strength; s.last = s.t; s.spent = 'ab'; say(s, live, { e: 'clash', who: who(s, A), on: who(s, V), p: q.p }); shake(s, A, 14 - w, w > 2 ? 'hurt' : 'reel', live); shake(s, V, 14 + w, w < -2 ? 'hurt' : 'reel', live); return; } }
    if (!z) return; A.hitT = A.t;
  }
  const was = A.zone; let back = 0; if (z && z.at === undefined) z.at = A.t; if (was && (!z || rank(was, m.line) > rank(z, m.line))) { z = was; back = A.t === A.hitT + 1; }   // it has gone by already: the blow is shown where it touched
  A.zone = z; if (!late && !m.blunt && A.t < A.hitT + 1) { const W = clone(V); advance(W); const n = choose(meets(next(1), W, th), m.line); if (n && rank(n, m.line) >= rank(z, m.line)) return; }   // the edge bites for a tick before the blow is judged, unless it is only passing
  if (!late && !now && !m.blunt && !back && A.t < A.hitT + 3 && A.t < m.live[1]) { if ((m.rises ? [1, 2] : [1]).some(i => { const n = choose(meets(next(i), V, th), m.line); return n && rank(n, m.line) > rank(z, m.line); })) return; }   // it is still on its way to what it was meant for. rises: a cut from below goes past the bent knee first
  const E2 = [1, 2].map(next); A.t = Math.max(m.live[0], z.at); let k = z.k; for (let i = 1; i <= 2 && A.t + i <= m.live[1]; i++) for (const q of meets(E2[i - 1], V, th)) if (q.P === z.P) k = Math.max(k, q.k);   // how deep the cut was going
  A.done = 1; const p = z.p, w = swing(A, m, blade(A, m.off), p); if (!m.blunt) { if (cross(edge(A, m.off), [p, p]).gap < .08) lodge(A, at(A, m.off ? ix.c1 : ix.b1), p); /* else it went clean through between two drawings, and flies on */ } else if (!m.jump && !m.follows) { A.stuck = 18; A.t = Math.max(m.live[0], Math.floor(A.t - .01)); }   // an iron weight stops on the body and drops; it does not fly on through
  land(s, A, V, Object.assign({}, z, { k }), p, live, { speed: w.speed, dir: w.dir, line: m.blunt ? 1 : w.line, shake: m.shake, knock: m.knock, weight: m.weight || A.d.weight * (m.heavy ? 1.15 : 1) * (m.off && A.d.off ? A.d.off : 1), point: !!m.point, dull: m.dull, blunt: !!(m.blunt || m.crush && !m.sharp) });
  if (m.shove && !V.dead && !move(V).hold) { V.tow = A.face * m.shove / (m.shoveN || 14); V.towN = m.shoveN || 14; }   // he is pushed away, or dragged in by a chain (below 0)
}
/* the iron weight of a real chain (chain.js) has met a blade, or a body */
function iron(s, A, V, m, h, live) { if (h.blade) return snare(s, A, V, h.p, live); A.done = 1; A.hitT = A.t; if (!m.jump && !m.follows) A.stuck = 18;
  land(s, A, V, h, h.p, live, { speed: h.speed, line: 1, shake: m.shake || 22, knock: m.knock, weight: m.weight || A.d.weight * (A.d.off || 1), point: false, blunt: true });
  if (m.shove && !V.dead && !move(V).hold) { V.tow = A.face * m.shove / (m.shoveN || 14); V.towN = m.shoveN || 14; } }
/* A chain cannot be turned aside: it wraps the blade that meets it. Both are held for a moment, then the sword is dragged down and its owner stands wide open. */
function snare(s, A, V, p, live) { const air = move(A).jump; s.last = s.t; A.done = 2; if (!air) A.stuck = 14; V.bound = air ? 8 : 14; say(s, live, { e: 'snare', who: who(s, V), by: who(s, A), m: A.act, p, n: V.bound }); }

/* The hammer strikes the ground. Whoever stands near loses his footing, unless he is rolling, springing or in the air */
function quake(s, f, o, m, live) { const p = [at(f, ix.c1)[0], 0], v = move(o); say(s, live, { e: 'quake', who: who(s, f), p }); if (f.done || o.dead || v.hold || v.k === 'roll' || v.k === 'dash' || aloft(o) || Math.abs(place(o) - place(f)) > m.quake.r) return; f.done = 2; s.last = s.t; o.towN = 0; shake(s, o, m.shake || 30, 'reel', live); }

/* ---------- arrows: a guard meets one only in its first SNAP ticks. They live on the duel (s.shots), fly on their own, and are met by a blade or a body ---------- */
/* shaft: { snap, weight } in a fighter's sheet: he cannot roll under an arrow as Musashi can, so his guard meets it for longer and whatever it was raised for, it bites him less, and a light one does not stop him */
const SPEED = .8, SNAP = 3, DROP = 9.8 / 3600;
function loose(s, f, o, live) { const m = move(f), line = m.lines ? m.lines[m.looses.indexOf(f.t)] : m.line, n = at(f, ix.c0), t = at(f, ix.c1), L = Math.hypot(t[0] - n[0], t[1] - n[1]), wob = ((s.t * 7919) % 17 - 8) / 8, c = [at(o, ix.neck), at(o, ix.pelvis)], d = Math.abs(c[0][0] - t[0]), k = d / SPEED, y = (line === 'high' ? at(o, ix.head)[1] : c[0][1] * .62 + c[1][1] * .38) + wob * .16;   // she aims at the trunk or the head, and no two arrows fly quite alike
  f.done = 2; f.ammo--; const vy = Math.max(-.12, Math.min(.05, (y - t[1]) / Math.max(1, k) + DROP * k / 2)); s.shots = s.shots.concat({ x: t[0], y: t[1], vx: f.face * SPEED, vy, L, by: who(s, f), line, id: s.t, new: 1 }); say(s, live, { e: 'loose', who: who(s, f), p: t }); }
function fly(s, live) { if (!s.shots.length) return; const keep = []; for (const q of s.shots) { const F = who(s, s.a) === q.by ? s.a : s.b, V = F === s.a ? s.b : s.a, /* by the way he faces: a mind imagines the duel with itself as a */ S = [[q.x - (q.new ? Math.sign(q.vx) * q.L * .8 : 0), q.y], [q.x + q.vx, q.y + q.vy]], /* point blank he may already stand along the shaft */ n = Object.assign({}, q, { new: 0, x: S[1][0], y: S[1][1], vy: q.vy - DROP }), v = move(V);
    if (!s.over) { if (v.k === 'parry' && (v.line === q.line || V.d.def.shaft) && V.t >= v.act[0] && V.t < v.act[0] + (V.d.def.shaft ? V.d.def.shaft.snap : SNAP) && !V.br && Math.abs(S[1][0] - V.x) < (V.d.def.shaft ? 1.3 : .8)) { V.turned = 1; s.last = s.t; V.poise = Math.min(100, V.poise + 4); say(s, live, { e: 'arrowcut', who: who(s, V), p: cross(S, edge(V, 0)).p, face: Math.sign(q.vx) }); continue; }
      const z = choose(meets([S[0], lie(S[0], S[1], .5), S[1]], V, 0), q.line === 'high' ? 'high' : 'mid'); if (z) { const p = z.p, A = Object.assign(clone(F), { act: 'shot' }); say(s, live, { e: 'arrowhit', who: who(s, V), zone: z.z, at: { P: z.P, u: z.u }, p, v: [q.vx, q.vy] });
        land(s, A, V, z, p, live, { speed: Math.hypot(q.vx, q.vy) * 60, line: 1, weight: V.d.def.shaft ? V.d.def.shaft.weight : 1, point: true, blunt: false, firm: V.d.def.shaft }); continue; } }
    if (n.y < .02) { say(s, live, { e: 'arrowdown', p: [n.x, 0], v: [q.vx, q.vy] }); continue; } if (Math.abs(n.x) < 14) keep.push(n); } s.shots = keep; }

/* The edge has bitten. A blade that only reached him with its tip slices on through; one buried deeper stops there and is drawn back out into guard. */
function lodge(A, tip, p) { if (Math.hypot(tip[0] - p[0], tip[1] - p[1]) > .16 * A.d.T.h) A.stuck = 5; }
function advance(f) {
  if (f.rest) f.rest--; if (f.towN) { f.towN--; f.x = Math.max(-ARENA, Math.min(ARENA, f.x + f.tow)); }
  if (f.bound) { if (--f.bound === 0) { f.poise = 60; enter(f, f.d.mv.broken ? 'broken' : 'hurt', 1); } return; }
  if (f.stuck) { if (--f.stuck === 0) enter(f, 'idle', 1); f.poise = Math.min(100, f.poise + .07); return; }
  const m = move(f), rate = 1; if (f.br) f.br = f.br.n + 1 >= f.br.len ? null : Object.assign({}, f.br, { n: f.br.n + 1 });
  f.t = Math.floor(f.t) + rate;
  if (f.d.wound && !m.lame && m.name === 'broken' && !f.br && f.t >= m.warp[m.warp.length - 2][0]) { enter(f, 'idle', 1); return; }   // he comes up into his wounded guard, not the healthy one these drawings end in
  if (f.t >= m.total) { if (m.hold) f.t = m.total; else if (idle(f)) f.t = 0; else if (f.d.stance && !m.own) { enter(f, 'idle', 1); f.br.soft = 1; } else { f.x += f.face * m.travel; if (m.then !== undefined) f.d = f.d.forms[m.then]; f.act = 'idle'; f.t = 0; f.br = null; f.done = 0; f.turned = 0; f.zone = null; } }
  f.poise = Math.min(100, f.poise + .07); if (m.k !== 'atk') f.breath = Math.min(100, f.breath + .3 - .04 * f.body);
}
/* where he is on the ground, counting a step that is under way */
const place = f => { const m = move(f); return f.x + (m.travel ? f.face * m.travel * f.t / m.total : 0); };

/* two bodies cannot stand in one place: whoever is moving in is held where they touch. A weapon that is only held out holds nobody off */
function bodies(s) { const { a, b } = s; if (a.dead || b.dead || aloft(a) || aloft(b)) return; const d = Math.abs(place(a) - place(b)), over = apart(a, b) - d; if (over <= .001) return; const into = f => move(f).travel > 0 && !f.br || f.towN && f.tow * f.face > 0, A = into(a), B = into(b); if (!A && !B) return; const k = Math.min(over, .09) / (A && B ? 2 : 1); for (const [f, go] of [[a, A], [b, B]]) if (go) f.x -= f.face * k; }
/* another stance, at once (stance.js). Standing or walking he goes over into it, free to act all the while; in any other move the sheet alone changes, and it is the same move in both. name '': the common guard */
function take(f, name) { const d = f.d.forms[name]; if (!d || f.d === d || f.d.wound || f.dead) return false; const k = move(f).k; if (k === 'idle' || k === 'step' && left(f) < 7) { /* a stride about to end runs into the new guard */ const c = f.act; enter(f, c === 'close' && d.mv.close ? c : 'idle', 2, name); f.br.soft = 1; } else if (k === 'step') { const t = f.t, at = place(f); enter(f, f.act, 1, name); f.t = t; f.x += at - place(f); } else { const m = move(f), n = d.mv[f.act]; if (!n || n.src !== m.src) return false; f.d = d; } return true; }
/* near his man he lifts his weapon out of the way, and takes up his guard again when there is room */
function posture(f, o) { const c = f.d.mv.close; if (!c || !idle(f) || f.br || f.dead || f.bound || f.stuck) return; const d = Math.abs(place(o) - place(f)), in1 = !o.dead && !move(o).hold && d < c.within + (f.act === 'close' ? .2 : 0); if (in1 === (f.act === 'close')) return; enter(f, in1 ? 'close' : 'idle', 1); f.br.soft = 1; }

function step(s, live) {
  if (live) s.ev.length = 0; s.t++; s.spent = ''; advance(s.a); advance(s.b); bodies(s); for (const f of [s.a, s.b]) { const m = move(f); if (m.drops && f.t === m.turn && !f.br) f.prop = { src: m.drops, x: f.x, face: f.face }; }
  if (G.Chain) G.Chain.step(s, live); if (G.Last) G.Last.step(s, live);
  if (s.shots.length) fly(s, live); if (s.over) return; for (const [f, o] of [[s.a, s.b], [s.b, s.a]]) { const m = move(f); if (m.looses ? !f.br && m.looses.includes(f.t) : m.shot && !f.br && !f.done && f.t === m.act[0]) loose(s, f, o, live); if (m.quake && !f.br && f.t === m.quake.at) quake(s, f, o, m, live); }
  posture(s.a, s.b); posture(s.b, s.a);
  /* both on their knees and neither able to rise: after three seconds the one who is hurt less finds the strength to stand, or the duel would hang */
  s.down = move(s.a).hold && move(s.b).hold && !move(s.a).last && !move(s.b).last ? (s.down || 0) + 1 : 0; if (s.down > 180) { const w = f => f.legs + f.arms + f.body, f = w(s.b) < w(s.a) ? s.b : s.a; s.down = 0; f.legs = 1; enter(f, 'idle', 1, J.posture(f)); }
  const [p, q] = s.t & 1 ? [s.a, s.b] : [s.b, s.a]; const q0 = clone(q), n0 = p.n; let p0 = clone(p); strike(s, p, q, live); if (p.n === n0) p0 = clone(p); if (!s.over) strike(s, q, p, live);
  /* a man struck while his own edge is already in the other, or gets there in this very tick, still lands his blow; one that was turned aside or met another blade (spent) is over */
  if (!s.over) for (const [f, was, foe] of [[q, q0, p], [p, p0, q]]) if (!was.done && f.n !== was.n && !s.over && !s.spent.includes(who(s, f))) { if (!was.hitT) strike(s, was, foe, live); if (!was.hitT || was.done || s.over) continue; was.t = Math.max(was.t, was.hitT + 1); strike(s, was, foe, live, 1); }
}
/* what one picture needs of the duel itself, besides the two fighters: arrows in the air. Copy it into the frame (view.js draws n.shots) */
const frame = s => ({ shots: s.shots, ropes: G.Chain && G.Chain.frame(s) });
G.Sim = { take, apart, hull, edge, thick, cross, frame, aloft, SPEED, derive, newDuel, step, advance, begin, can, free, canStep, move, src, canChain, inWind, isOpen, isHelpless, clone, enter, place, left, at, blade, inside, seg, ix, ARENA, NEAR };
})(typeof window !== 'undefined' ? window : globalThis);
