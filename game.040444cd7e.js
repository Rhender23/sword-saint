/* engine/base.js */
/* The Sword Saint: what every duel file shares. A fighter is one module in fighters/<id>/duel.js plus its baked pack in packs/<id>/.
   Units: metres and game ticks (60 a second). A move's warp says which tick of the drawn move (src) is shown at each game tick. */
(function (G) {
'use strict';
const D = G.Duel = G.Duel || { fighters: {}, tables: {}, packs: {} };
/* forms: a fighter may fight in more than one way (bow in hand, dagger in hand). Each form has its own moves; a move with `then` ends in another form */
D.fighter = (id, def) => { def.id = id; for (const F of [def, ...Object.values(def.forms || {})]) for (const n in F.moves) F.moves[n].src = F.moves[n].src || n; D.fighters[id] = def; };
/* special moves, from fighters/<id>/special.js (loaded after duel.js, before injury.js): moves and drawings laid over the healthy sheet, so a wounded man has none */
D.special = (id, x) => { const def = D.fighters[id], was = def.extra; for (const n in x.moves) { x.moves[n].src = x.moves[n].src || n; x.moves[n].special = 1; } Object.assign(def.moves, x.moves); for (const k in x.forms) for (const n in x.forms[k]) def.forms[k].moves[n] = Object.assign({}, x.moves[n], x.forms[k][n]); /* the same move from another stance */ def.extra = (I, d) => { was(I, d); x.extra(I, d); }; };
/* is this the moment for one? Above 0 while the other man is spent, off balance or busy with his guard; below 0 while his own blow is coming or he is on his way out. g: the other man as he is seen */
D.ripe = g => { const m = g.d.mv[g.act], w = m.warp, left = w[w.length - 1][0] - g.t; return m.k === 'atk' ? (g.done || g.t > m.act[1] ? (left > 10 ? 1 : .3) : g.t > m.act[0] - 22 ? -2 : -1) : m.k === 'stun' ? (left > 16 ? 1 : 0) : m.k === 'parry' ? .7 : m.travel < 0 ? -.7 : 0; };
/* a special move's own edges, beside those the fighter already has */
D.edges = (def, name, f) => { const was = def.blades; def.blades = (J, q, t, n) => n === name ? Object.assign({}, was && was(J, q, t, n), f(J, q, t)) : was && was(J, q, t, n); };
/* how far apart two fighters begin */
D.gap = (a, b) => Math.max(a.gap || 4.2, b.gap || 4.2);
/* every move of every form under a name of its own: dagger_hurt is the hurt of the form called dagger */
D.keyOf = (form, n) => form ? form + '_' + n : n;
D.flat = def => { const o = {}; for (const [k, F] of [['', def], ...Object.entries(def.forms || {})]) for (const n in F.moves) o[D.keyOf(k, n)] = F.moves[n]; return o; };
/* wounded sheets, from fighters/<id>/injury.js (loaded after duel.js): each posture becomes a form with its own drawings (<move>_<posture>) and its own, slower timing */
D.lamed = /_(arm|leg|armleg|body)$/; /* drawings of a wounded man, which may arrive later than the others */
D.injuries = D.injuries || {}; /* a fighter with several forms has wounded sheets for each: the posture 'dagger_leg' lies over the form 'dagger', and moves that lead to another form lead to its wounded sheet */
D.base = (def, p) => { const m = p.match(/^(?:(\w+)_)?(arm|leg|armleg|body)$/); return { p: m[2], base: m[1] || '', F: m[1] ? def.forms[m[1]] : def }; };
D.injury = (id, x) => { const def = D.fighters[id]; D.injuries[id] = x; def.forms = def.forms || {}; for (const name in x.postures) { const P = x.postures[name], moves = {}, { p, base, F } = D.base(def, name); for (const n in P.moves) { const o = P.moves[n], m = F.moves[n]; if (!m && !o.warp) continue; const k = o.slow || m && (m.k === 'atk' ? P.slow : m.k === 'step' || m.k === 'dash' ? P.drag : 0) || 1, c = moves[n] = Object.assign({}, m, o, { src: (o.src || m.src || n) + '_' + p, lame: 1 }); if (!o.warp) c.warp = m.warp.map(([g, d]) => [Math.round(g * k), d]); if (c.act && !o.act) c.act = c.act.map(g => Math.round(g * k)); if (c.turn && !o.turn) c.turn = Math.round(c.turn * k); if (c.shows && !o.shows) c.shows = Math.round(c.shows * k); if (c.joinFrom) c.joinFrom = Object.assign({}, c.joinFrom); if (c.then !== undefined && !o.then) c.then = (c.then ? c.then + '_' : '') + p; }
  for (const n of ['broken', 'kneel', 'dying']) if (F.moves[n] && !moves[n]) moves[n] = Object.assign({}, F.moves[n], { src: F.moves[n].src || n }); def.forms[name] = { moves, near: F.near || def.near, keep: F.keep, wound: p, base }; } };
D.PTS = ['head', 'neck', 'pelvis', 'shL', 'elL', 'wrL', 'shR', 'elR', 'wrR', 'kneeL', 'ankL', 'kneeR', 'ankR', 'b0', 'b1', 'c0', 'c1',
  /* only for hits: middle of the chest, jaw and crown, hands, heels and toes, and the middle of each weapon's edge, because blades are curved */ 'chest', 'jaw', 'crown', 'haL', 'haR', 'heL', 'toeL', 'heR', 'toeR', 'bm', 'cm'];
/* where a blow can land, from fighters/<id>/hit.js; read by tools/table.js alone, which writes the finished areas into the table.
   parts: [zone, spot, from, to, radius at from, radius at to], in metres on the drawing. thick: how far the weapon reaches to each side of its line (hammer, shoulder, boot).
   head: { jaw: [ahead, up], crown: [ahead, up] } from the head joint; foot: { L: [heel, toes, height], R } from the ankle, as drawn.
   points(I, def): returns (J, pose, tick, move) => places that differ from the skeleton's, so that they lie on the drawing */
D.hulls = {}; D.hull = (id, x) => { D.hulls[id] = x; };
/* the drawn tick for every game tick of a move. Two warp entries on the same game tick make a cut from one drawn tick to another. */
D.warpMap = w => { const n = w[w.length - 1][0], out = []; for (let g = 0; g <= n; g++) { let i = 0; while (i < w.length - 2 && g >= w[i + 1][0]) i++; const a = w[i], b = w[i + 1]; out.push(a[1] + (b[1] - a[1]) * Math.min(1, (g - a[0]) / Math.max(1, b[0] - a[0]))); } return out; };
/* where one move is broken off into another: from the very drawing he is in. Drawn live there is no need for the few prepared places a bake had, up to 8 drawn ticks away, which made the body hop */
D.exitOf = (m, src) => Math.round(src);
/* struck in the air: he drops first */
const falls = (m, was) => was && (was.jump || was.k === 'roll') && (m.k === 'stun' || m.k === 'dead');
/* how many ticks the in-between drawings last: longer into a stagger or a fall, short into a parry or an answering cut */
D.brk = (m, was) => falls(m, was) ? 14 : m.brk || (m.k === 'stun' || m.k === 'dead' ? 8 : 5);
/* the game tick at which a broken-off move joins the next one; from his knees a man falls from his knees */
D.join = (m, from, was) => falls(m, was) ? 14 : m.joinFrom && m.joinFrom[from] || (m.join === undefined ? 5 : m.join);
D.rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
})(typeof window !== 'undefined' ? window : globalThis);

/* engine/flow.js */
/* The Sword Saint: what makes a duel flow, as in the original first version. Loaded after base.js, before the fighters. FLOW.md explains it.
   1. tempo: how quickly a fighter plays the drawings he has. { wind, rec, stun, walk } multiply the ticks before a blow lands, after it, off balance after the first shock, and of one stride.
   2. carry: blows that take him forward. For each move named there he also gets <move>In: the same cut, but the back foot is gathered first and he recovers up to his front foot, instead of sliding back to where he began.
   3. strides (baking only): the walk. The hips never stop; the feet take turns and stand still while they carry him, so one stride runs into the next. */
(function (G) {
'use strict';
const D = G.Duel, add = D.fighter, TEMPO = { wind: .88, rec: .74, stun: .72, walk: 1.4 };
/* stretch the ticks from `from` on by k */
const from = (m, a, k) => { const f = g => g <= a ? g : Math.round(a + (g - a) * k); m.warp = m.warp.map(([g, d]) => [f(g), d]); if (m.act) m.act = m.act.map(f); };
/* the ticks before the blow: the edge stays live for as long as before */
const wind = (m, k) => { const a = m.act[0], by = a - Math.round(a * k); m.warp = m.warp.map(([g, d]) => [g <= a ? Math.round(g * k) : g - by, d]); m.act = m.act.map(g => g - by); };
const pace = (m, T) => { m.warp = m.warp.map(w => w.slice());
  if (m.k === 'atk' && !m.shot) { if (T.wind !== 1) wind(m, T.wind); from(m, m.act[1] + 2, T.rec); }
  else if (m.k === 'step') from(m, 0, T.walk);
  else if (m.k === 'stun' && !m.hold) from(m, 8, T.stun); };
D.fighter = (id, def) => { const T = Object.assign({}, TEMPO, def.tempo);
  for (const n in def.moves) if (def.moves[n].k !== 'show') def.moves[n] = Object.assign({}, def.moves[n], { src: def.moves[n].src || n });
  for (const F of Object.values(def.forms || {})) for (const n in F.moves) F.moves[n] = Object.assign({}, F.moves[n], { src: F.moves[n].src || n });
  for (const F of [def, ...Object.values(def.forms || {})]) for (const n in F.moves) pace(F.moves[n], T);
  for (const n of def.carry || []) { const m = def.moves[n]; def.moves[n + 'In'] = Object.assign({}, m, { src: m.src + 'In', carries: m.src, cost: m.cost + 2, brk: m.brk }); }
  add(id, def); };
/* special moves keep their own wind-up; what follows the blow has the fighter's own pace. A move may set its own rec */
const special = D.special; D.special = (id, x) => { const T = Object.assign({}, TEMPO, D.fighters[id].tempo, { wind: 1 }); for (const n in x.moves) { const m = x.moves[n]; pace(m, Object.assign({}, T, m.rec && { rec: m.rec })); } special(id, x); };

const ease = (a, b, t) => { const r = Math.min(1, Math.max(0, (t - a) / (b - a))); return r * r * (3 - 2 * r); };
/* the same cut, carried forward by the length of its own lunge */
D.carried = (mv, act, unit = 1) => { const T = mv.ticks, x = t => mv.pose(t).fF[0], x0 = x(0); let h = 0; for (let t = 1; t <= act[1]; t++) if (x(t) > x(h) + .002) h = t;
  const top = mv.pose(h), c = top.fF[0] - x0; if (c < .15) return null; const need = Math.max(c, .3), more = need - c, x0px = mv.pose(0).px, k = Math.max(.35, Math.min(.7, 1 - (top.px - x0px) / need)), g0 = h * .08, g1 = h * .66;
  return { ticks: T, travel: need * unit, hit: mv.hit, pose: t => { const q = Object.assign({}, mv.pose(t)), u = ease(g0, g1, t), y = u > 0 && u < 1 ? Math.sqrt(Math.sin(Math.PI * u)) * .05 : 0, s = need * (k * ease(g0, h, t) + (1 - k) * ease(h + 2, T * .9, t));
      q.px = t <= h ? q.px + s : (top.px + need * k) + (x0px + need - top.px - need * k) * ease(h, T * .85, t); q.fB = [q.fB[0] + need * u, q.fB[1] + y, q.fB[2]]; q.fF = t < h ? [q.fF[0] + more * ease(h * .5, h, t), q.fF[1], q.fF[2]] : [x0 + need, top.fF[1], q.fF[2]]; return q; } }; };
/* a cut drives him back: the rear foot catches him first, then the front one follows */
D.driven = (mv, far, unit = 1) => { const T = mv.ticks, d = far / unit; return Object.assign({}, mv, { travel: -far, pose: t => { const q = Object.assign({}, mv.pose(t)), hop = u => u > 0 && u < 1 ? Math.sqrt(Math.sin(Math.PI * u)) * .045 : 0, b = ease(2, T * .4, t), f = ease(T * .34, T * .86, t); q.px -= d * ease(1, T * .7, t); q.fB = [q.fB[0] - d * b, q.fB[1] + hop(b), q.fB[2]]; q.fF = [q.fF[0] - d * f, q.fF[1] + hop(f), q.fF[2]]; return q; } }); };
D.stride = (mv, unit = 1) => { const T = mv.ticks, g = mv.pose(0), d = mv.travel / unit, one = d > 0 ? 'fF' : 'fB', two = d > 0 ? 'fB' : 'fF';
  const foot = (k, u) => { const p = g[k], e = ease(0, 1, u); return [p[0] + d * e, p[1] + (u > 0 && u < 1 ? Math.sqrt(Math.sin(Math.PI * u)) * .035 : 0), p[2]]; };
  return { ticks: T, travel: mv.travel, walk: 1, pose: t => { const u = Math.min(1, Math.max(0, t / T)), w = Math.sin(2 * Math.PI * u), b = (1 - Math.cos(4 * Math.PI * u)) / 2, q = Object.assign({}, g); q.px += d * u; q.py -= .012 * b; q.lean += 1.2 * Math.sign(d) * (1 - Math.cos(2 * Math.PI * u)) / 2; if (typeof q.cyaw === 'number') q.cyaw += 2.5 * w; q[one] = foot(one, Math.min(1, u / .54)); q[two] = foot(two, Math.max(0, (u - .46) / .54)); return q; } }; };
/* called when baking, after extra() and before the wounded twins are made */
D.strides = (def, duel) => { const all = D.flat(duel); for (const n in all) { const m = all[n], mv = def.moves[m.src]; if (m.lame) continue;
  if (m.carries) { const b = def.moves[m.carries], w = D.warpMap(m.warp), c = b && !b.travel && D.carried(b, [0, Math.round(w[m.act[1]])], def.unit); if (c) def.moves[m.src] = c; }
  else if (n === 'hurt' && mv && !mv.travel && !duel.ownStride) def.moves[m.src] = D.driven(mv, .5, def.unit);
  else if (m.k === 'step' && mv && !mv.walk && !duel.ownStride) def.moves[m.src] = D.stride(mv, def.unit); } };
})(typeof window !== 'undefined' ? window : globalThis);

/* engine/stance.js */
/* Stances: one man, one set of moves, several guards. Loaded after base.js and flow.js. A stance is a form (d.forms) that keeps every move of his sheet and changes some:
   how he stands, walks and holds his weapon close to his man, and any blow that differs. A wounded man falls back on his wounded sheet.
   Duel.stance(id, { stances: { name: { moves: { idle, close, ... } } }, extra(I, def) }), from fighters/<id>/stance.js, loaded after his other files. A mind that never asks for a stance never sees one.
   common: new moves for his common sheet, which also every stance has. hand: 1: a move the minds do not know of (sim.js).
   like: a new move, played as that one of his. own: the drawing begins and ends in this stance. All others begin and end in the common guard, so sim.js leads into and out of them.
   Sim.take(f, name): he takes up a stance now, whatever he is doing. Nothing is broken off: a blow under way goes on, and he comes back into the new guard. */
(function (G) {
'use strict';
const D = G.Duel;
D.stance = (id, x) => { const def = D.fighters[id], was = def.extra; def.forms = def.forms || {}; Object.assign(def.moves, x.common); def.stances = Object.keys(x.stances);
  for (const k in x.stances) { const S = x.stances[k], moves = {}; for (const n in def.moves) { moves[n] = Object.assign({}, def.moves[n]); delete moves[n].own; /* it begins and ends in the common guard */ } for (const n in S.moves) { const m = Object.assign({}, moves[S.moves[n].like || n], S.moves[n]); m.src = S.moves[n].src || n; if (m.carries) m.carries = S.moves[n].carries || m.carries; if (m.k === 'idle' || m.k === 'step') m.own = 1; moves[n] = m; } def.forms[k] = { moves, near: def.near, keep: def.keep, stance: 1 }; }
  def.extra = (I, d) => { was(I, d); x.extra(I, d); }; };
})(typeof window !== 'undefined' ? window : globalThis);

/* engine/last.js */
/* The last act: a man who gives up kneels and ends it himself, and the other lowers his weapon and bows when it is over. Each fighter has his own in fighters/<id>/seppuku.js, loaded after his other files:
   Duel.last(id, { moves: { seppuku: { ticks, in: the tick at which the point goes in, dies: the tick at which he is dead }, ... }, pick(f): which of them a man so wounded can still do, extra(I, def): the drawings }).
   All ticks are ticks of the duel. Every sheet of his (wounded, stance, dagger) gets the same moves.
   Last.giveUp(s, f): he does it now, whatever he is doing. Last.step runs in every tick of the duel (sim.js). s.mine: 'a' or 'b' is held by a person, who alone decides; any other man may choose it himself when he is crippled, and mostly does not.
   He can still be struck down on his knees. A mind (brain.js) never does that. */
(function (G) {
'use strict';
const D = G.Duel, IN = 26, WAIT = 70, KNEELS = .4, ARMS = .35, S = () => G.Sim;
D.last = (id, x) => { const def = D.fighters[id], was = def.extra; def.last = x.pick || (() => 'seppuku'); for (const n in x.moves) { const m = Object.assign({ k: 'show', src: n, last: 1, warp: [[0, 0], [x.moves[n].ticks, x.moves[n].ticks / 2]], hold: 1, helpless: 1, brk: IN, join: IN }, x.moves[n]); for (const F of [def, ...Object.values(def.forms || {})]) F.moves[n] = m; }
  def.extra = (I, d) => { was(I, d); x.extra(I, d); /* slow moves: every second drawing is kept, and the page draws the ones between */ for (const n in x.moves) { const m = d.moves[n], p = m.pose; if (!m.slow) d.moves[n] = Object.assign({}, m, { slow: 1, ticks: x.moves[n].ticks / 2, pose: t => p(t * 2) }); } }; };
/* the bow each man makes before a duel, played backwards and stopped: out of his guard to stand upright with his weapon down; later the bow itself */
const made = (d, n, warp) => { if (d.mv[n]) return d.mv[n]; /* his own */ const b = d.mv.bow; if (!b || d.wound) return null; return (d.mv[n] = Object.assign({}, b, { name: n, key: D.keyOf(d.form, n), warp, map: D.warpMap(warp), total: warp[warp.length - 1][0], hold: 1, brk: 12, join: 12 })); };
/* the monk stands with his spear levelled, so he keeps its point down */
const lower = d => made(d, 'lower', d.id === 'monk' ? [[0, 124], [30, 94], [60, 62], [62, 60]] : [[0, 124], [44, 94], [46, 92]]), salute = d => made(d, 'salute', d.id === 'monk' ? [[0, 60], [40, 92], [80, 60], [82, 58]] : [[0, 92], [46, 62], [74, 46], [124, 12]]);
/* what he throws for himself, apart from the dice of the blows */
const dice = (s, f) => D.rng(((s.seed || 1) * 31 + f.n * 7919 + (f.face > 0 ? 1 : 2)) | 0)();
const who = f => f.face > 0 ? 'a' : 'b';
G.Last = {
  on: f => !!S().move(f).last,
  giveUp(s, f) { const n = f.d.def.last && f.d.def.last(f), o = f === s.a ? s.b : s.a; if (s.over || f.dead || o.dead || !f.d.mv[n] || this.on(f) || this.on(o)) return false; f.towN = 0; const m = S().move(o); /* a blow not yet on its way is held back */ if (s.mine !== who(o) && m.k === 'atk' && o.t < m.act[0] - 2) S().enter(o, 'idle', 1); S().enter(f, n, 1); s.last = s.t; return true; },
  /* crippled: down on his knees for a while, or both arms gone (or both legs, if he is one who does not go down on his knees). He is asked once each time it comes to that */
  tired(s, f) { const m = S().move(f); return f.act === 'kneel' && f.legs >= 2 ? (s.knelt = s.kneels === f.n ? s.knelt + 1 : 0, s.kneels = f.n, s.knelt === WAIT) && dice(s, f) < KNEELS : m.k === 'idle' && (f.arms >= 2 || f.legs >= 2 && !f.d.mv.kneel) && !f.br && s.asked !== who(f) ? (s.asked = who(f), dice(s, f) < ARMS) : false; },
  step(s, live) { for (const [f, o] of [[s.a, s.b], [s.b, s.a]]) { const m = S().move(f);
    if (m.last) { s.last = s.t; if (!o.dead && S().move(o).k === 'idle' && !o.br && f.t > 20 && lower(o.d) && !(s.mine === who(o) && !f.dead)) S().enter(o, 'lower', 1);
      if (!live || f.br) continue; const at = [f.x + f.face * (m.belly || .15), .3]; if (f.t === m.in) s.ev.push({ e: 'pierce', who: who(f), p: at });
      if (f.t === m.dies && !s.over) { f.dead = 1; s.over = 1; s.ev.push({ e: 'gone', who: who(f), p: at }); s.gone = 0; } if (f.dead) { s.gone++; if (s.gone % 9 === 0 && s.gone < 130) s.ev.push({ e: 'seep', who: who(f), p: at, n: s.gone / 9 }); if (s.gone === 70 && o.act === 'lower') { salute(o.d); S().enter(o, 'salute', 1); } } }
    else if (live && !s.over && s.mine !== who(f) && f.d.def.last && this.tired(s, f)) this.giveUp(s, f); } },
};
})(typeof window !== 'undefined' ? window : globalThis);

/* fighters/musashi/duel.js */
/* Musashi in the duel: his sheet, and how each drawn move is played. extra() adds drawn moves that only the duel needs; it runs only when baking. */
Duel.fighter('musashi', { name: 'Musashi', kanji: '武蔵', base: 'guard', close: { of: 'parryMid', at: 10, within: 1.7 }, tempo: { wind: .85, rec: .6, stun: .66 }, carry: ['cutHigh', 'cutMid', 'cutLow', 'thrust'],
  points: { speed: 9, strength: 3, size: 3, reach: 4, armour: 0, skill: 11 }, temper: { aggression: .55, patience: .6 },
  moves: {
    idle:    { k: 'idle', src: 'idle', warp: [[0, 0], [120, 120]], brk: 11 },
    cutHigh: { k: 'atk', line: 'high', warp: [[0, 3], [10, 27], [16, 38], [20, 44], [26, 54], [44, 80]], act: [13, 20], cost: 9 },
    cutMid:  { k: 'atk', line: 'mid',  warp: [[0, 3], [9, 24], [15, 35], [19, 41], [24, 50], [41, 76]], act: [12, 19], cost: 8 },
    cutLow:  { k: 'atk', line: 'low',  warp: [[0, 3], [11, 26], [17, 37], [21, 43], [27, 52], [46, 80]], act: [14, 21], cost: 9 },
    thrust:  { k: 'atk', line: 'mid',  warp: [[0, 3], [10, 22], [13, 28], [19, 37], [23, 43], [28, 50], [48, 78]], act: [16, 23], cost: 12, point: 1 },
    cross:   { k: 'atk', line: 'high', warp: [[0, 2], [10, 26], [16, 38], [20, 44], [26, 51], [44, 77]], act: [13, 20], cost: 10, chain: 1, off: 1 },
    parryHigh: { k: 'parry', line: 'high', warp: [[0, 0], [5, 13], [16, 21], [27, 43]], act: [4, 16], cost: 4 },
    parryMid:  { k: 'parry', line: 'mid',  warp: [[0, 0], [4, 8], [15, 16], [25, 34]], act: [3, 15], cost: 4 },
    parryLow:  { k: 'parry', line: 'low',  warp: [[0, 0], [4, 8], [15, 16], [25, 34]], act: [3, 15], cost: 4 },
    stepF: { k: 'step', warp: [[0, 0], [13, 18]], cost: 0 }, stepB: { k: 'step', warp: [[0, 0], [13, 18]], cost: 0 },
    dashF: { k: 'dash', warp: [[0, 0], [17, 30]], cost: 6 }, dashB: { k: 'dash', warp: [[0, 0], [17, 32]], cost: 7 },
    rollF: { k: 'roll', warp: [[0, 0], [36, 50]], cost: 14 }, rollB: { k: 'roll', warp: [[0, 0], [36, 48]], cost: 11 },
    hurt:   { k: 'stun', warp: [[0, 0], [6, 7], [8, 10], [24, 40]], join: 8 },
    reel:   { k: 'stun', warp: [[0, 0], [8, 13], [16, 24], [38, 64]], join: 8 },
    broken: { k: 'stun', warp: [[0, 0], [8, 9], [16, 24], [42, 58], [60, 84]], join: 8, helpless: 1 },
    kneel:  { k: 'stun', warp: [[0, 0], [18, 22], [40, 50], [54, 65]], join: 8, joinFrom: { kneel: 44 }, hold: 1, helpless: 1 },
    dying:  { k: 'dead', warp: [[0, 0], [8, 8], [32, 40], [64, 70], [86, 94], [122, 130]], join: 8, joinFrom: { kneel: 34 }, hold: 1 },
    bow: { k: 'show', warp: [[0, 0], [104, 126]] }, win: { k: 'show', warp: [[0, 0], [126, 132]], hold: 1 },
  },
  extra(I, def) { const G = Object.assign({}, def.poses.guard, { tF: 0, tB: 0 }); Duel.footwork(I, def, G, { f: .42, b: .4, idle: { py: -.008, lean: 1, hF: .012, hB: .01, sF: 1.6, sB: 1.2 } }); } });

/* fighters/musashi/injury.js */
(function () {
'use strict';
/* Musashi wounded. armour: 0 bare to 1 iron, for each place a blade can land. */
/* where the shoulder of the dead arm is, for its swing */
const shoulder = q => q.px + .435 * Math.sin(q.lean * Math.PI / 180) + .185 * Math.sin(q.cyaw * Math.PI / 180);
const ARM = { idle: {}, cutHigh: { line: 'high', off: 1 }, cutMid: { off: 1 }, cutLow: { off: 1 }, thrust: { off: 1 }, parryMid: { off: 1 }, parryHigh: { off: 1 }, parryLow: { off: 1 }, stepF: {}, stepB: {}, dashB: {}, hurt: {}, reel: {} };
/* a roll out of a wounded guard and back into it: the same roll, a little slower. Only a bad leg takes it from him. g: the guard at tick t, already moved along */
const io = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const rolled = (q, g, t, T) => { const k = 1 - io(0, 9, t) + io(T - 13, T, t), o = Object.assign({}, q); if (k <= 0) return o; for (const n in g) { if (n === 'spin' || n === 'tuck') continue; const a = q[n], b = g[n]; if (typeof a === 'number' && typeof b === 'number') o[n] = a + (b - a) * k; else if (Array.isArray(a) && Array.isArray(b)) o[n] = a.map((v, i) => v + (b[i] - v) * k); else if (a === undefined && k > .5) o[n] = b; } return o; };
const ROLL = { rollF: { slow: 1.15, cost: 18 }, rollB: { slow: 1.15, cost: 15 } };
/* cut in the body: folded over the wound */
const fold = q => { const u = Math.min(1, Math.max(0, (q.lean - 16) / 14)), k = 1 - .85 * u * u * (3 - 2 * u) /* a blow is still aimed where he means it */, o = Duel.lay(q, { py: -.035, lean: 30 * (.4 + .6 * k), head: 13, hF: [-.04, -.34 * k, 0], sF: -44 * k }); o.hB = [.1 + .0024 * o.lean, .8 + (o.py - .635), .3]; o.sB = -38; return o; };
const oneArm = (I, def) => {
      const K = (b, o) => Object.assign({}, b, o), G0 = K(def.poses.guard, { tF: 0, tB: 0 }), F = I.flow;
      const G = K(G0, Object.assign({ px: .08, py: .665, lean: 23, pyaw: 34, cyaw: 40, head: 6, look: 10, hF: [.3, .45, -.3], sF: -26, eF: [-.6, -.3, -.7], hB: [.37, .98, .2], sB: 40, zB: 0, eB: [.1, -1, .5], fF: [.36, 0, -.06], fB: [-.48, 0, .12] }));
      const shift = (q, d) => K(q, { px: q.px + d, fF: [q.fF[0] + d, 0, q.fF[2]], fB: [q.fB[0] + d, 0, q.fB[2]] });
      const cutIn = { arm: 'a', blade: 'A', foot: [0, .9] }, out = { arm: 'o', blade: 'o' }, home = { arm: 's', blade: 'o' };
      const W = K(G, { px: -.08, py: .68, lean: 6, cyaw: 30, hB: [.12, 1.42, .3], sB: 125, hF: [.06, .52, -.3] }), H = K(G, { px: .36, py: .58, lean: 28, cyaw: 0, pyaw: 30, hB: [.76, 1.0, .2], sB: 12, fF: [1.0, 0, -.06], rB: -18, hF: [.02, .46, -.32] }), L = K(H, { px: .37, lean: 32, hB: [.7, .66, .2], sB: -22 });
      const tW = K(G, { px: -.14, py: .62, lean: 10, cyaw: 30, hB: [.16, .86, .3], sB: 6 }), tH = K(G, { px: .42, py: .53, lean: 34, cyaw: -4, pyaw: 30, head: -8, hB: [.9, .9, .18], sB: 4, fF: [1.16, 0, -.06], rB: -24, hF: [.04, .42, -.32] });
      /* across the body, from the shoulder; and down at the legs, from the hip */
      const mW = K(G, { px: -.1, py: .665, lean: 8, cyaw: 34, hB: [.06, 1.16, .34], sB: 104 }), mH = K(H, { px: .38, py: .565, lean: 29, hB: [.84, .92, .2], sB: -2 }), mL = K(mH, { hB: [.74, .68, .2], sB: -26 });
      const lW = K(G, { px: -.12, py: .63, lean: 14, cyaw: 34, hB: [.04, .98, .34], sB: 78 }), lH = K(H, { px: .4, py: .5, lean: 40, head: -8, hB: [.86, .68, .2], sB: -24, hF: [.2, .43, -.32], fF: [1.08, 0, -.06], rB: -22 }), lL = K(lH, { hB: [.72, .52, .2], sB: -44 });
      const pl = K(G, { py: .61, lean: 19, hB: [.4, .74, .2], sB: -58 });
      const pm = K(G, { py: .65, lean: 11, hB: [.34, 1.04, .2], sB: 84 }), ph = K(G, { py: .62, lean: 8, hB: [.27, 1.4, .2], sB: 118 });
      const parry = (a, n) => F([[0, G], [n, a, { e: 's', arm: 'l', blade: 'l' }], [n + 5, K(a, { px: -.07, lean: a.lean - 4 }), { e: 'o' }], [n + 9, K(a, { px: -.07, lean: a.lean - 4 })], [n + 28, G], [n + 32, G]]);
      const h1 = K(G, { px: -.12, py: .63, lean: 2, cyaw: 20, head: 16, hB: [.36, .92, .22], sB: 62 }), r1 = K(G, { px: -.22, py: .66, lean: -6, cyaw: 26, head: 16, hB: [.3, 1.16, .2], sB: 92, fB: [-.86, 0, .16] }), r2 = K(r1, { px: -.34, py: .58, lean: 8, hB: [.34, .8, .22], sB: 40 });
      const T = 20, st = (d, f, b, m) => K(shift(G, 0), Object.assign({ px: G.px + d, fF: [G.fF[0] + f, 0, G.fF[2]], fB: [G.fB[0] + b, 0, G.fB[2]] }, m)), step = d => { const k = [[0, G, 's'], [T / 2, d > 0 ? st(d * .55, d, 0, { py: .645, lean: 25 }) : st(d * .55, 0, d, { py: .645, lean: 20 }), 's'], [T, st(d, d, d), 's']]; return { ticks: T, travel: d, pose: t => I.playKeys(k, Math.min(t, T)) }; };
      const dash = d => F([[0, G], [16, K(shift(G, d * .8), { py: .6, fF: d > 0 ? shift(G, d).fF : G.fF, fB: d < 0 ? shift(G, d).fB : G.fB, lean: d > 0 ? 28 : 12 }), { foot: [0, .9] }], [26, K(shift(G, d), { py: .63 }), { foot: [0, .85] }], [32, shift(G, d)]], { travel: d });
      const roll = n => { const m = def.moves[n]; return Object.assign({}, m, { pose: t => { t = Math.min(t, m.ticks); return rolled(m.pose(t), shift(G, t < m.ticks / 2 ? 0 : m.travel), t, m.ticks); } }); };
      return { rollF: roll('rollF'), rollB: roll('rollB'), idle: { ticks: 120, loop: 1, pose: t => { const s = (1 - Math.cos(t / 60 * Math.PI * 2)) / 2; return K(G, { py: G.py - .01 * s, lean: G.lean + 2 * s, hB: [G.hB[0], G.hB[1] - .015 * s, G.hB[2]] }); } },
        cutHigh: F([[0, G], [4, G], [26, W], [37, H, cutIn], [43, L, out], [52, L], [80, G, home], [88, G]], { hit: 37 }), thrust: F([[0, G], [4, G], [24, tW], [37, tH, { arm: 'a', foot: [0, .9] }], [50, tH], [78, G, home], [86, G]], { hit: 37 }),
        cutMid: F([[0, G], [4, G], [24, mW], [35, mH, cutIn], [41, mL, out], [50, mL], [78, G, home], [86, G]], { hit: 35 }), cutLow: F([[0, G], [4, G], [26, lW], [37, lH, cutIn], [43, lL, out], [52, lL], [82, G, home], [90, G]], { hit: 37 }),
        parryMid: parry(pm, 8), parryHigh: parry(ph, 13), parryLow: parry(pl, 8), stepF: step(.36), stepB: step(-.36), dashB: dash(-.6),
        hurt: F([[0, G], [7, h1, { e: 'o' }], [12, K(h1, { lean: 6 })], [36, G], [42, G]]), reel: F([[0, G], [13, r1, { e: 'o', foot: [.1, 1] }], [24, r2], [34, r2], [62, G, { foot: [.1, .8] }], [68, G]]) }; };
/* the far arm hangs dead and swings with him; for a roll he gathers it in */
const each = (M, f) => { const o = {}; for (const n in M) o[n] = Object.assign({}, M[n], { pose: t => f(M[n].pose(t), t, n, M[n]) }); return o; };
const slack = M => each(M, (q, t, n, m) => Duel.slack(q, t, m, /^roll/.test(n) ? 1 - io(0, 9, t) + io(m.ticks - 13, m.ticks, t) : 1, shoulder));
const lamed = M => each(M, (q, t, n, m) => Duel.lameLeg(q, t, n, m, 1, { px: .05, hold: .05, lean: 7, tip: -44, lift: -.05 }));
Duel.injury('musashi', {
  armour: { head: 0, neck: 0, torso: .06, upperarm: .05, forearm: 0, thigh: .06, shin: .12 },
  postures: {
    /* the sword arm hangs, the long sword trails; he turns his other shoulder forward and fights with the short sword */
    arm: { slow: 1.12, drag: 1.1, draw: (I, def) => slack(oneArm(I, def)), moves: Object.assign({}, ARM, ROLL) },
    /* arm and leg: the same, on one good leg */
    armleg: { slow: 1.35, drag: 1.8, draw: (I, def) => slack(lamed(oneArm(I, def))), moves: { idle: {}, cutHigh: { off: 1 }, cutMid: { off: 1 }, cutLow: { off: 1 }, thrust: { off: 1 }, parryMid: { off: 1 }, parryHigh: { off: 1 }, parryLow: { off: 1 }, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    /* the rear leg will not carry him: he bends over the good one and tows it, toes on the ground (engine/limp.js) */
    leg: { slow: 1.2, drag: 1.7, adj: (q, t, n, m) => { const c = Duel.calm(m, q); return Duel.lay(Duel.lameLeg(q, t, n, m, 1, { tip: -44, lift: -.05 }), { hF: [-.10, -.14 * c - .04, 0], sF: -14 * c, hB: [-.03, -.04, 0] }); }, moves: { idle: {}, cutHigh: {}, cutMid: {}, cutLow: {}, thrust: {}, parryHigh: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, dashB: {}, hurt: {}, reel: {} } },
    /* cut in the body: folded over the wound, short-sword hand pressed to his side, head down */
    body: { slow: 1.15, drag: 1.35, adj: (q, t, m) => { const T = m === 'rollF' ? 50 : m === 'rollB' ? 48 : 0; if (T) { t = Math.min(t, T); const k = 1 - io(0, 9, t) + io(T - 13, T, t); if (k <= 0) return q; return rolled(q, fold(q), t, T); } return fold(q); }, moves: Object.assign({ idle: {}, cutHigh: {}, cutMid: {}, cutLow: {}, thrust: {}, parryHigh: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, dashB: {}, hurt: {}, reel: {} }, ROLL) },
  } });
})();

/* fighters/musashi/stance.js */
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

/* fighters/musashi/seppuku.js */
/* Musashi's last act. He sinks to his knees, lays the long sword down before him, takes the short one in both hands, turns the point to himself and falls forward over it.
   seppukuArm: the same with his left arm gone: the long sword slips from his hand where he kneels, and the right hand does the rest. */
(function () {
'use strict';
const act = (I, def, one) => {
  const K = (b, o) => Object.assign({}, b, o), G = K(def.poses.guard, { tF: 0, tB: 0 }), D = Math.PI / 180, B0 = a => [-Math.sin(a * D), Math.cos(a * D), 0];
  /* on both knees, then back on his heels */
  const legs = (px, py) => ({ px, py, fF: [px - .47, 0, -.1], fB: [px - .52, 0, .14], rF: -72, rB: -72 });
  const drop = K(G, { px: -.03, py: .515, lean: 9, cyaw: 66, pyaw: 56, head: 10, look: 22, hF: [.5, .6, -.25], sF: -6, hB: [-.2, .56, .4], sB: -34, rB: -56 });
  const knees = K(G, Object.assign(legs(.08, .47), { lean: 6, cyaw: 60, pyaw: 50, head: 12, look: 22, hF: [.48, .5, -.26], sF: -14, hB: [-.06, .46, .4], sB: -28 }));
  const heels = K(knees, Object.assign(legs(.02, .29), { lean: 6, head: 14, hF: [.5, .32, -.28], sF: -8, hB: [.02, .34, .4], sB: -14 }));
  const lay = K(heels, { px: .06, py: .31, lean: 42, head: 10, hF: [.56, .075, -.3], sF: 0, hB: [.16, .2, .4], sB: -8 });
  const calm = K(heels, { lean: 3, head: 4, look: 18, cyaw: 56, hF: [.3, .3, -.2], sF: 60, hB: [.3, .36, .3], sB: 20 });
  /* g: how far up the blade the right hand is; the left one follows .11 behind it */
  const both = (q, x, y, a, g) => { const c = Math.cos(a * D), n = Math.sin(a * D), b = Math.max(-.085, g - .11) - g; return K(q, { hB: [x, y, .2], sB: a, zB: 0, hF: one ? [.24, .24, -.24] : [x + c * b, y + n * b, .17], sF: a, zF: 0, up: g }); };
  const up = both(K(calm, { lean: 2, head: 14 }), .34, .46, 88, 0), slid = both(K(calm, { lean: 4, head: 16 }), .35, .6, 90, .43), turn = both(K(calm, { lean: 7, head: 14 }), .4, .46, 132, .43), out = both(K(calm, { lean: 8, head: 14 }), .43, .35, 176, .43), breath = both(K(calm, { lean: 3, head: -2 }), .43, .36, 176, .43);
  const into = both(K(calm, { lean: 15, head: 20 }), .34, .35, 177, .43), deep = both(K(calm, { lean: 24, head: 8 }), .31, .35, 178, .43), bent = both(K(calm, { px: .06, py: .3, lean: 55, head: 26 }), .34, .27, 180, .43), down = both(K(calm, { px: .1, py: .3, lean: 90, head: 34 }), .34, .11, 182, .43);
  for (const q of [drop, knees, heels, lay, calm, up, slid, turn, out, breath, into, deep, bent, down]) Object.assign(q, { eF: [-.15, -1, -.25], eB: [-.45, -1, .35] }); G.eF = [.1, -1, -.5]; G.eB = [-.8, -.2, .6];
  for (const q of [G, drop, knees, heels, lay, calm]) q.up = 0;
  const m = I.flow([[0, G], [26, drop], [48, knees], [84, heels], [118, lay], [132, lay], [172, calm], [200, up], [230, up], [256, slid], [274, turn], [292, out], [308, breath], [346, breath], [358, into, { e: 'a' }], [372, deep, { e: 'o' }], [412, K(deep, { lean: 28, head: 18 })], [460, bent], [484, down, { e: 'a' }], [490, K(down, { py: .305 }), { e: 'o' }], [498, down], [530, down]], { hold: 1, once: 1 });
  const go = m.pose, LET = 126, ramp = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }; let at = null;
  m.pose = t => { const q = go(t); q.last = 1; if (t >= LET) { at = at || go(LET); q.laid = [at.px + at.hF[0], at.hF[1] - .012 * ramp(LET, LET + 10, t), at.hF[2], at.sF, ramp(LET, LET + 12, t)]; q.empty = 1; }
    if (t < 188) delete q.up; if (t >= 346) q.inside = 1; q.furl = ramp(204, 262, t); const u = q.turned = ramp(258, 284, t), a = q.sB; if (u > 0) { q.dB = [Math.cos(a * D), Math.sin(a * D), 0]; q.bB = [B0(a)[0] * (1 - 2 * u), B0(a)[1] * (1 - 2 * u), Math.sin(Math.PI * u) + .001]; } return q; };
  m.fitted = 1; return m; };   // elbows are given above
Duel.last('musashi', { pick: f => f.d.wound && /^arm/.test(f.d.wound) ? 'seppukuArm' : 'seppuku', extra(I, def) { def.moves.seppuku = act(I, def, 0); def.moves.seppukuArm = act(I, def, 1); },
  moves: { seppuku: { ticks: 530, in: 354, dies: 480 }, seppukuArm: { ticks: 530, in: 354, dies: 480 } } });
})();

/* fighters/monk/duel.js */
/* The spear monk in the duel. He strikes with the spear head (off: 1, measured from his near hand) and parries with the whole shaft.
   His spear outreaches a sword, but it needs room: closer than `min` he cannot bring the point to bear and has to give ground first. The name Kaigen means sea and wind. */
Duel.fighter('monk', { shaft: { snap: 12, weight: .1 }, tempo: { wind: .8, rec: .62, stun: .62 }, carry: ['longThrust','highThrust','lowThrust','chop'], name: 'Kaigen', kanji: '海玄', base: 'guard', close: { of: 'chop', at: 22, within: 2.3, or: [{ of: 'parryHigh', at: 11 }, { of: 'parryMid', at: 11 }] },
  points: { speed: 6, strength: 5, size: 4, reach: 9, armour: 0, skill: 6 }, temper: { aggression: .4, patience: .8 },
  moves: {
    idle:       { k: 'idle', src: 'idle', warp: [[0, 0], [120, 120]], brk: 13 },
    longThrust: { k: 'atk', line: 'mid', warp: [[0, 5], [16, 27], [20, 30], [25, 37], [29, 41], [38, 54], [62, 86]], act: [23, 28], min: 2.5, cost: 12, point: 1, off: 1 },
    highThrust: { k: 'atk', line: 'high', warp: [[0, 3], [16, 24], [21, 30], [26, 38], [30, 42], [38, 53], [62, 84]], act: [24, 29], min: 2.5, cost: 12, point: 1, off: 1 },
    lowThrust:  { k: 'atk', line: 'low', warp: [[0, 3], [16, 24], [22, 31], [27, 39], [31, 43], [39, 54], [63, 86]], act: [25, 30], min: 2.5, cost: 12, point: 1, off: 1 },
    chop:       { k: 'atk', line: 'high', warp: [[0, 3], [18, 26], [26, 38], [34, 51], [37, 55], [47, 68], [72, 98]], act: [31, 37], min: 2.4, cost: 14, heavy: 1, raised: 1, off: 1 },
    /* the thrust shown and held back */
    feint:      { k: 'feint', src: 'longThrust', warp: [[0, 5], [16, 27], [20, 30], [24, 30], [38, 8], [41, 5]], looks: 'longThrust', shows: 21, min: 2.35, cost: 5 },
    parryHigh: { k: 'parry', line: 'high', warp: [[0, 0], [5, 9], [17, 24], [30, 46]], act: [4, 17], cost: 4 },
    parryMid:  { k: 'parry', line: 'mid', warp: [[0, 0], [4, 8], [15, 23], [27, 42]], act: [3, 15], cost: 4 },
    parryLow:  { k: 'parry', line: 'low', warp: [[0, 0], [4, 8], [15, 23], [27, 42]], act: [3, 15], cost: 4 },
    stepF: { k: 'step', warp: [[0, 0], [15, 20]], cost: 0 }, /* backwards he walks slower than a man comes forwards */ stepB: { k: 'step', warp: [[0, 0], [21, 20]], cost: 0 },
    dashF: { k: 'dash', warp: [[0, 0], [21, 34]], cost: 7 }, dashB: { k: 'dash', warp: [[0, 0], [20, 34]], cost: 7 },
    hurt:   { k: 'stun', warp: [[0, 0], [6, 6], [8, 9], [25, 34]], join: 8 },
    reel:   { k: 'stun', warp: [[0, 0], [8, 10], [18, 22], [43, 60]], join: 8 },
    broken: { k: 'stun', warp: [[0, 0], [8, 9], [17, 24], [44, 56], [64, 86]], join: 8, helpless: 1 },
    kneel:  { k: 'stun', warp: [[0, 0], [22, 28], [44, 58], [60, 75]], join: 8, joinFrom: { kneel: 44 }, hold: 1, helpless: 1 },
    dying:  { k: 'dead', warp: [[0, 0], [8, 8], [31, 42], [50, 62], [66, 90], [76, 102]], join: 8, joinFrom: { kneel: 48 }, hold: 1 },
    bow: { k: 'show', warp: [[0, 0], [104, 124]] }, win: { k: 'show', warp: [[0, 0], [130, 138]], hold: 1 },
  },
  extra(I, def) { Duel.footwork(I, def, def.poses.guard, { f: .46, b: .48, T: 20, idle: { py: -.007, lean: 1, hF: .008, hB: .008, hang: .10 } }); } });

/* fighters/monk/special.js */
/* The monk's rarer moves. Reap and surge begin like his ordinary thrusts; only the body tells them apart.
   reap: the spear swung round level with the ground at the shins. Too much shaft to turn aside: get out of its circle, or step inside the head. He is left with the spear behind the blow.
   surge: from far out he slides in behind the point. An ordinary middle guard turns it; if it misses he has carried himself inside his own reach.
   shove: his answer to a man inside the point. The shaft, already held upright, is driven into him to win back the distance. It hurts little; a middle guard turns it, and then he is still inside. */
Duel.special('monk', {
  moves: {
    reap:  { soon: 400, k: 'atk', line: 'low', warp: [[0, 3], [15, 22], [20, 28], [29, 40], [36, 50], [62, 84]], act: [22, 32], min: 2.4, cost: 18, off: 1, crush: 1, sharp: 1, rest: 560, rec: .48, when: d => d < 3.1 ? 34 : 0 },
    surge: { k: 'atk', line: 'mid', warp: [[0, 3], [14, 24], [18, 29], [28, 43], [33, 50], [62, 90]], act: [19, 30], min: 3.4, cost: 18, point: 1, off: 1, heavy: 1, rest: 900, rec: .45, when: d => d > 3.7 ? 6 : 0 },
    shove: { soon: 90, k: 'atk', line: 'mid', warp: [[0, 3], [9, 12], [13, 17], [18, 24], [42, 54]], act: [14, 19], cost: 9, off: 1, blunt: 1, follows: 1, weight: .35, shove: 1.3, shoveN: 16, shake: 30, rest: 230, rec: .85, when: d => d < 2 ? 14 : -60 },
  },
  extra(I, def) {
    const K = I.monk, h = 1.9 / 1.75, P = (b, o) => Object.assign({}, b, o), G = def.poses.guard, mv = def.moves, X = K.poses, A = q => K.hold(q, h), mk = (keys, more) => Object.assign({ ticks: keys[keys.length - 1][0], pose: t => A(I.playKeys(keys, Math.min(t, keys[keys.length - 1][0]))) }, more), go = (q, d) => P(q, { px: q.px + d, fF: [q.fF[0] + d, q.fF[1], q.fF[2]], fB: [q.fB[0] + d, q.fB[1], q.fB[2]] }), far = X.thrust, x0 = G.px + .34;
    /* reap: the point comes towards the viewer and round to the front, near the ground */
    const back = P(G, { px: G.px - .10, py: .60, lean: 8, hB: [-.50, .92, .34], sB: -9, zB: 1.7, grip: 1.0 }), low = P(G, { px: G.px + .24, py: .51, lean: 25, head: 6, hB: [-.40, .72, .34], sB: -13, zB: .7, grip: 1.1, fF: [G.fF[0] + .55, 0, G.fF[2]], hang: 0 }), end = P(low, { px: G.px + .38, lean: 28, hB: [-.32, .71, .34], sB: -13, zB: -.40, grip: 1.16 });
    mv.reap = mk([[0, G, 's'], [22, back, 's'], [28, P(back, { py: .585, zB: 1.85 }), 'a'], [35, low, 'l'], [41, end, 'o'], [52, P(end, { zB: -.46 }), 's'], [84, G, 's'], [90, G, 's']], { hit: 37 });
    /* shove: up as for the chop, then body and shaft go forward together */
    const up = P(G, { px: G.px - .03, py: .665, lean: 1, cyaw: 60, head: 2, hB: [-.04, .84, .34], grip: .70, sB: 64, zB: -.18, hang: .15 }), T1 = .5, E1 = go(G, T1), drive = P(up, { px: G.px + T1 + .06, py: .575, lean: 20, cyaw: 66, hB: [.27, .84, .34], sB: 79, grip: .62, fF: [G.fF[0] + T1 + .02, 0, G.fF[2]], hang: 0 });
    mv.shove = mk([[0, G, 's'], [12, up, 's'], [17, P(up, { px: G.px - .07, lean: -3 }), 'a'], [20, P(drive, { px: G.px + .28, lean: 12, hB: [.12, .84, .34], fF: [G.fF[0] + .32, .06, G.fF[2]] }), 'l'], [24, drive, 'o'], [31, P(drive, { lean: 22, fB: [G.fB[0] + T1 * .5, .05, G.fB[2]] }), 's'], [36, P(drive, { lean: 16, fB: E1.fB }), 's'], [54, E1, 's'], [58, E1, 's']], { hit: 23, travel: T1 });
    Duel.edges(def, 'shove', J => { const at = u => [J.gR[0] + J.sB[0] * u, J.gR[1] + J.sB[1] * u, 0]; return { c0: at(-.2), c1: at(.95) }; });
    /* surge: he draws back as for the long thrust, then the back foot drives him along the ground */
    const T = 1.25, wind = P(G, { px: G.px - .12, py: .60, lean: 7, hB: [-.60, .87, .34], grip: 1.24, sB: 1.8 }), out = P(G, { px: G.px + .34, py: .505, lean: 23, cyaw: 72, head: 4, look: 4, hB: far.hB.slice(), grip: 1.33, sB: 1.7, zB: -.22, fF: [G.fF[0] + .46, 0, G.fF[2]], hang: 0 }), E = go(G, T);
    mv.surge = mk([[0, G, 's'], [24, wind, 's'], [29, P(wind, { px: G.px - .08 }), 'a'], [33, P(go(out, .30), { fB: G.fB }), 'l'], [43, go(out, T - .25), 'o'], [50, P(go(out, T), { py: .495, lean: 25 }), 'o'], [62, go(out, T), 's'], [88, E, 's'], [94, E, 's']], { hit: 40, travel: T });
  },
});

/* fighters/monk/injury.js */
(function () {
'use strict';
/* The spear monk wounded. No armour at all, only cloth, beads and shin wrappings. After every change his hands are laid on the shaft again (K.hold). */
const hold = q => { const I = Saint; return I.monk.hold(q, I.fighters.monk.sheet.body.height / 1.75); }, lay = (q, add, more) => hold(Object.assign(Duel.lay(q, add), more));
/* the far arm hangs dead, the spear sinks; the near leg is towed behind him (engine/limp.js) */
const arm = (q, t, m) => { const c = Duel.calm(m, q); return Duel.slack(lay(q, { lean: 8 + 5 * c, head: 5 + 4 * c, py: -.015, hB: [0, -.05, 0], sB: -5 - 8 * c }, { limp: 1 }), t, m); };
const leg = (q, t, n, m) => { const c = Duel.calm(m, q); return lay(Duel.lameLeg(q, t, n, m, Saint.fighters.monk.sheet.body.height / 1.75, { lean: 13, lift: -.05 }), { hB: [-.09, -.04, 0], sB: -2 - 4 * c }); };
Duel.injury('monk', {
  weight: 1.2,
  armour: { head: 0, neck: .1, torso: .12, upperarm: .05, forearm: 0, thigh: .06, shin: .15 },
  postures: {
    arm: { slow: 1.25, drag: 1.1, adj: (q, t, n, m) => arm(q, t, m), moves: { idle: {}, longThrust: {}, lowThrust: {}, parryMid: {}, stepF: {}, stepB: {}, dashB: {}, hurt: {}, reel: {} } },
    armleg: { slow: 1.4, drag: 1.7, adj: (q, t, n, m) => arm(leg(q, t, n, m), t, m), moves: { idle: {}, longThrust: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    leg: { slow: 1.18, drag: 1.7, adj: leg, moves: { idle: {}, longThrust: {}, lowThrust: {}, parryHigh: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    body: { slow: 1.18, drag: 1.35, adj: q => lay(q, { py: -.04, lean: 31, head: 14, hB: [.03, -.1, 0], sB: -9 }), moves: { idle: {}, longThrust: {}, chop: {}, parryHigh: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
  } });
})();

/* fighters/monk/seppuku.js */
/* The monk's last act. On his knees he stands the spear before him and bows his head to it; then its foot runs out ahead of him while his hands climb to the spear head, and he leans into the point. The shaft holds him up when he is dead.
   seppukuArm: the same with his far arm gone, hanging. */
(function () {
'use strict';
const act = (I, def, one) => {
  const K = (b, o) => Object.assign({}, b, o), H = 1.9 / 1.75, R = 180 / Math.PI, G = K(def.poses.guard, { slide: 0, shaft: def.poses.guard.sB, far: 1.2 }), X = .02;
  /* on both knees; far: metres from the near hand to the far one along the shaft; hands stand level round it */
  const knees = (px, py, o) => K(G, Object.assign({ px, py, cyaw: 60, pyaw: 50, fF: [px - .14, 0, -.06], fB: [px - .66, 0, .32], rF: -50, rB: -55, hang: .7, press: 1, zB: 0, zF: 0, eB: [-.6, -1, .5], eF: [-.2, -1, -.3] }, o));
  const half = K(G, { px: X, py: .56, lean: 18, head: 8, sB: -6, shaft: -6, far: 1.1, hang: .5 });
  const down = knees(X, .445, { lean: 14, head: 14, hB: [-.10, .68, .34], sB: -13, shaft: -13, far: 1 });
  const lift = knees(X, .44, { lean: 6, head: 4, hB: [.20, .66, .30], sB: 0, shaft: 42, slide: .28, far: .5 });
  const stood = knees(X, .43, { lean: 4, head: 4, hB: [.42, .72, .26], sB: 0, shaft: 90, slide: .55, far: .26 });
  const pray = K(stood, { lean: 11, head: 26, py: .425 });
  const climb = K(stood, { lean: 5, head: 8, hB: [.44, .66, .26], shaft: 150, slide: 1.35, far: .2 }), set = K(stood, { lean: 5, head: 16, hB: [.58, .53, .26], shaft: 167, slide: 2.29, far: -.17 });
  const breath = K(set, { lean: 1, head: -4 }), into = K(set, { px: X + .15, lean: 13, head: 14 }), deep = K(set, { px: X + .23, lean: 22, head: 8 }), sink = K(set, { px: X + .25, py: .40, lean: 38, head: 30 }), dead = K(sink, { py: .385, lean: 47, head: 40 });
  /* his hands stay on the shaft, which stays where it stands, while his body moves over it */
  const hold = q => { q.hB = [q.hB[0] - (q.px - X) / H, q.hB[1], q.hB[2]]; return q; }; for (const q of [into, deep, sink, dead]) hold(q);
  const m = I.flow([[0, G], [26, half], [50, down], [92, lift], [120, stood], [150, pray], [196, pray], [216, K(stood, { head: 6 })], [250, climb], [286, set], [306, breath], [340, breath], [354, into, { e: 'a' }], [368, deep, { e: 'o' }], [410, K(deep, { lean: 26, head: 20 })], [462, sink], [486, dead, { e: 'a' }], [494, K(dead, { py: .39, lean: 45 }), { e: 'o' }], [506, dead], [530, dead]], { hold: 1, once: 1 }), go = m.pose;
  m.pose = t => { const q = go(t); /* the foot of the shaft stands on the ground */ if (t >= 120) q.shaft = 180 - R * Math.asin(Math.min(1, (q.hB[1] * H - .012) / (q.slide + .265))); if (t >= 120 && t < 216) q.shaft = 90;
    const a = q.shaft / R, f = q.far / H; q.hF = [q.hB[0] + Math.cos(a) * f, q.hB[1] + Math.sin(a) * f, q.hB[2]]; q.sF = q.sB; if (one) { q.limp = 1; q.slack = [4 + .2 * q.lean, 18 + .2 * q.lean + .8 * Math.max(0, q.lean - 22), 1]; } if (t >= 340) q.within = .17; q.last = 1; delete q.far; return q; };
  m.fitted = 1; return m; };
Duel.last('monk', { pick: f => f.d.wound && /^arm/.test(f.d.wound) ? 'seppukuArm' : 'seppuku', extra(I, def) { def.moves.seppuku = act(I, def, 0); def.moves.seppukuArm = act(I, def, 1); },
  moves: { seppuku: { ticks: 530, in: 350, dies: 484, belly: .5 }, seppukuArm: { ticks: 530, in: 350, dies: 484, belly: .5 } } });
})();

/* fighters/brute/duel.js */
/* The hammer brute in the duel. His name Tettsui means iron hammer. Slow, long and heavy: every wind-up can be read, and every miss leaves him open.
   Only the head of the hammer hurts (off: 1 = the second "blade" of the table, laid along the striking face); the handle is what he parries with. */
Duel.fighter('brute', { shaft: { snap: 12, weight: .1 }, carry: ['smash','rise','ram'], name: 'Tettsui', kanji: '鉄槌', base: 'guard', close: { of: 'parryMid', at: 10, within: 1.9 },
  points: { speed: 1, strength: 9, size: 7, reach: 4, armour: 3, skill: 10 }, temper: { aggression: .7, patience: .8 },
  moves: {
    idle:  { k: 'idle', src: 'idle', warp: [[0, 0], [120, 120]], brk: 18 },
    smash: { k: 'atk', line: 'high', warp: [[0, 10], [17, 60], [24, 84], [27, 90], [34, 110], [37, 117], [44, 140], [57, 190]], act: [29, 37], min: 2.4, cost: 16, heavy: 1, raised: 1, crush: 1, maim: 1, off: 1 },
    rise:  { k: 'atk', line: 'low', warp: [[0, 2], [14, 30], [18, 38], [26, 52], [30, 58], [37, 68], [53, 96]], act: [22, 29], min: 2.2, cost: 14, maim: 1, off: 1 },
    ram:   { k: 'atk', line: 'mid', warp: [[0, 2], [14, 24], [17, 28], [22, 36], [26, 40], [34, 54], [51, 80]], act: [19, 25], min: 2.2, cost: 15, maim: 1, off: 1, dull: 1 },
    /* the smash, held at the top and taken back */
    feint: { k: 'feint', src: 'smash', warp: [[0, 10], [17, 60], [21, 62], [38, 24], [42, 10]], looks: 'smash', shows: 19, cost: 6 },
    parryHigh: { k: 'parry', line: 'high', warp: [[0, 0], [6, 13], [20, 32], [36, 64]], act: [5, 19], cost: 4 },
    parryMid:  { k: 'parry', line: 'mid', warp: [[0, 0], [5, 10], [17, 26], [31, 46]], act: [5, 16], cost: 4 },
    parryLow:  { k: 'parry', line: 'low', warp: [[0, 0], [4, 10], [17, 26], [29, 48]], act: [4, 17], cost: 4 },
    stepF: { k: 'step', warp: [[0, 0], [16, 24]], cost: 0 }, stepB: { k: 'step', warp: [[0, 0], [16, 24]], cost: 0 },
    dashF: { k: 'dash', warp: [[0, 0], [26, 42]], cost: 8 }, dashB: { k: 'dash', warp: [[0, 0], [26, 42]], cost: 9 },
    hurt:   { k: 'stun', warp: [[0, 0], [6, 7], [8, 10], [24, 38]], join: 8 },
    reel:   { k: 'stun', warp: [[0, 0], [8, 10], [19, 24], [50, 66]], join: 8 },
    broken: { k: 'stun', warp: [[0, 0], [8, 9], [18, 26], [48, 62], [72, 92]], join: 8, helpless: 1 },
    kneel:  { k: 'stun', warp: [[0, 0], [22, 28], [44, 60], [62, 79]], join: 8, joinFrom: { kneel: 44 }, hold: 1, helpless: 1 },
    dying:  { k: 'dead', warp: [[0, 0], [8, 9], [32, 46], [50, 68], [66, 88], [78, 108]], join: 8, joinFrom: { kneel: 50 }, hold: 1 },
    bow: { k: 'show', warp: [[0, 0], [104, 126]] }, win: { k: 'show', warp: [[0, 0], [132, 148]], hold: 1 },
  },
  extra(I, def) {
    Duel.footwork(I, def, def.poses.guard, { f: .46, b: .42, T: 24, idle: { py: -.006, lean: 1, hF: .012 } });
    if (typeof window !== 'undefined') return; // the rest is for table.js alone: which lines of the hammer touch things. The drawing is not changed.
    const D = Math.PI / 180, S = def.sheet, rig = S.rig, FACE = { smash: -12, rise: 12 };
    S.weapon = { main: { toGuard: -.5, blade: 1.55 }, off: { toGuard: .96, blade: .42 } };
    for (const n in def.moves) { const was = def.moves[n].pose; def.moves[n].pose = t => Object.assign({}, was(t), { face: FACE[n] || 0 }); }
    S.rig = (q, J) => { rig(q, J); J.gL = J.gR = J.hm; const a = q.face * D, [x, y] = J.sF; J.sB = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 0]; }; } });

/* fighters/brute/special.js */
/* The brute's two rarer moves.
   pound: he starts as if to swing upwards, heaves the hammer over and drives it into the ground before his own feet. Nobody can guard against it, and whoever stands near loses his footing. A roll or a quick spring at the moment it lands keeps a man on his feet, and the brute stays bent over his hammer.
   bear: he runs in behind the handle, held across him like a bar. It cannot be turned aside and throws a man back into the hammer's reach. Get out of the way, or cut him as he comes: he cannot swing while he runs. */
Duel.special('brute', {
  moves: {
    pound: { k: 'atk', line: 'high', warp: [[0, 2], [12, 26], [20, 44], [27, 56], [31, 63], [44, 84], [70, 116]], act: [25, 31], cost: 20, off: 1, heavy: 1, crush: 1, maim: 1, rest: 600, rec: .42, quake: { at: 31, r: 3.2 }, shake: 70, when: (d, me, g) => d < 2.95 ? 18 + 8 * Duel.ripe(g) : -30 },
    bear:  { cover: .35, k: 'atk', line: 'mid', warp: [[0, 0], [9, 10], [31, 38], [37, 46], [61, 78]], act: [11, 31], cost: 18, off: 1, blunt: 1, crush: 1, follows: 1, weight: 1.6, shove: 1.4, shoveN: 16, shake: 80, rest: 600, rec: .4, when: (d, me, g) => d > 1.6 && d < 3.1 ? 16 + 8 * Duel.ripe(g) : -20 },
  },
  extra(I, def) {
    const K = (b, o) => Object.assign({}, b, o), S = 2.3 / 1.75, mv = def.moves, Q = I.brute.poses, G = def.poses.guard, mk = (keys, more) => Object.assign({ ticks: keys[keys.length - 1][0], pose: t => K(I.playKeys(keys, t), { face: 0 }) }, more), go = (q, x, y) => K(q, { px: q.px + x, fF: [q.fF[0] + (y === undefined ? x : y), 0, 0], fB: [q.fB[0] + x, 0, 0] });
    const heave = K(Q.windup, { px: -.10, py: .80, lean: 2, head: -6, fF: [G.fF[0] - .10, 0, 0], sF: 100 }), over = K(Q.apex, { px: .0, fF: [G.fF[0], 0, 0] }), down = K(Q.hit, { px: .10, py: .63, lean: 56, fF: [G.fF[0], 0, 0], hF: [.42, .525, 0] }), sunk = K(down, { py: .61, lean: 59, hF: [.42, .498, 0] });
    mv.pound = mk([[0, G, 's'], [13, Q.low && K(G, { px: -.10, py: .77, lean: 22, hF: [.34, .96, 0], sF: 22, choke: .1, slide: .3 }), 's'], [21, K(Q.picture, { px: -.06, py: .78, lean: 14, fF: [G.fF[0], 0, 0], hF: [.38, 1.14, 0], sF: 60 }), 's'], [30, K(Q.picture, { py: .79, fF: [G.fF[0], 0, 0] }), 's'], [44, heave, 's'], [50, K(heave, { sF: 104 }), 'a'], [57, over, 'l'], [63, down, 's'], [68, sunk, 's'], [86, sunk, 's'], [114, G, 's'], [120, G, 's']], { hit: 62 });
    const T = 1.62, bar = K(Q.wall, { px: -.04, py: .74, lean: 20, hF: [.50, .74, 0], sF: 52 }), E = go(G, T);
    mv.bear = mk([[0, G, 's'], [10, K(bar, { py: .72, lean: 24 }), 's'], [19, K(go(bar, T * .42, T * .60), { py: .73, lean: 31 }), 'l'], [28, K(go(bar, T * .74, T * .62), { py: .73, lean: 33, fB: [bar.fB[0] + T * .75, 0, 0] }), 'l'], [38, K(go(bar, T), { py: .70, lean: 36, hF: [.52, .76, 0], sF: 50 }), 'o'], [48, K(go(bar, T), { py: .69, lean: 36 }), 's'], [62, K(E, { py: .74, lean: 22, hF: [.44, .70, 0], sF: 28, px: E.px + .02 }), 's'], [76, E, 's'], [82, E, 's']], { hit: 30, travel: T * S });
    Duel.edges(def, 'bear', J => { const g = J.hm || J.gR, d = J.sF; return { c0: [g[0] - d[0] * .35, g[1] - d[1] * .35, 0], c1: [g[0] + d[0] * .55, g[1] + d[1] * .55, 0] }; });
  },
});

/* fighters/brute/injury.js */
(function () {
'use strict';
/* The hammer brute wounded. armour: a mask, straps and leg braces over bare skin. weight: what he strikes with, 1 being a long sword.
   With a dead arm he drags the hammer in one fist (slack: ink-base/fighters/brute/g-wounds.js): no overhead smash any more. On a bad leg he cannot ram or dash. */
/* the far arm hangs dead and the hammer sinks to the ground; the near leg is towed behind him (engine/limp.js) */
const lay = Duel.lay, FOOT = { len: .87, lift: .16, back: .30, unit: 2.3 / 1.75 }, arm = (q, t, m) => { const c = Duel.calm(m, q); return Duel.slack(lay(q, { lean: 7 + 4 * c, head: 6 + 4 * c, py: -.02, hF: [.02, -.06, 0], sF: -14 - 16 * c }), t, m); };
const leg = (q, t, n, m) => lay(Duel.lameLeg(q, t, n, m, 1, { px: .10, lean: 9, tip: -36, lift: .05, foot: FOOT }), { hF: [-.06, -.04, 0] }), fold = { py: -.05, lean: 20, head: 13, hF: [-.02, -.16, 0], sF: -14 };
Duel.injury('brute', {
  weight: 1.75,
  armour: { head: .4, neck: .15, torso: .42, upperarm: .15, forearm: .25, thigh: .3, shin: .5 },
  postures: {
    arm: { slow: 1.25, drag: 1.15, adj: (q, t, n, m) => arm(q, t, m), moves: { idle: {}, rise: {}, ram: {}, parryLow: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    armleg: { slow: 1.4, drag: 1.7, adj: (q, t, n, m) => arm(leg(q, t, n, m), t, m), moves: { idle: {}, rise: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    leg: { slow: 1.18, drag: 1.7, adj: leg, moves: { idle: {}, smash: {}, rise: {}, parryMid: {}, parryLow: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    body: { slow: 1.2, drag: 1.35, adj: q => lay(q, fold), moves: { idle: {}, rise: {}, ram: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
  } });
})();

/* fighters/brute/seppuku.js */
/* The brute's last act. He goes down behind his hammer, stands it on its head before him and lets go of it, takes a short blade from his belt in both fists, and sinks against the handle. The hammer stays standing.
   seppukuArm: the same with his far arm hanging. */
(function () {
'use strict';
const act = (I, def, one) => {
  const K = (b, o) => Object.assign({}, b, o), H = 2.3 / 1.75, G = def.poses.guard, A = def.poses.knee, LET = 104;
  const knee = K(A, { py: .55 }), low = K(A, { py: .53, lean: 27, head: 24 }), set = K(A, { py: .54, lean: 20, head: 14, sF: -88, hF: [.62, .985, 0] });
  const sit = K(set, { py: .53, lean: 12, choke: 0 }), at = (q, x, y, a, o) => K(q, Object.assign({ hF: [x, y, 0], sF: a, slide: .13, bR: -1, bL: 1 }, o));
  const belt = at(sit, .16, .60, 20, { lean: 15, head: 18 }), out = at(sit, .34, .70, 60, { head: 10 }), show = at(sit, .36, .74, 84, { lean: 10, head: 8 }), bow = at(sit, .35, .70, 88, { lean: 15, head: 26 });
  const turn = at(sit, .44, .66, 135, { lean: 14, head: 12, slide: -.13 }), aim = at(sit, .47, .56, 178, { lean: 12, head: 14, slide: -.13 }), breath = K(aim, { lean: 6, head: -6 });
  const into = K(aim, { hF: [.36, .55, 0], lean: 19, head: 16 }), deep = K(into, { hF: [.33, .54, 0], lean: 27, head: 10 }), sink = K(deep, { py: .50, lean: 36, head: 26, hF: [.35, .48, 0] }), dead = K(sink, { py: .47, lean: 47, head: 38, hF: [.36, .43, 0] });
  const m = I.flow([[0, G], [30, knee], [54, low], [92, set], [LET, set], [140, belt], [150, belt], [176, out], [200, show], [226, bow], [262, bow], [282, turn], [302, aim], [318, breath], [344, breath], [357, into, { e: 'a' }], [372, deep, { e: 'o' }], [414, K(deep, { lean: 30, head: 20 })], [462, sink], [486, dead, { e: 'a' }], [493, K(dead, { py: .475, lean: 45 }), { e: 'o' }], [504, dead], [530, dead]], { hold: 1, once: 1 }), go = m.pose;
  const ramp = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, S = (() => { const c = Math.cos(set.sF * I.D), n = Math.sin(set.sF * I.D); return [(set.px + set.hF[0]) * H - c * set.choke, set.hF[1] * H - n * set.choke, set.sF]; })();
  m.pose = t => { const q = go(t); q.last = 1; if (t >= LET) q.stand = S; if (t >= 144) q.knife = [q.sF, ramp(146, 172, t), .19 * ramp(262, 290, t), 1 - 2 * ramp(270, 296, t)]; if (t >= 346) q.within = .27; if (one) { q.limp = 1; q.slack = [4 + .2 * q.lean, 18 + .2 * q.lean + 1.8 * Math.max(0, q.lean - 22), 1]; } return q; };
  m.fitted = 1; return m; };
Duel.last('brute', { pick: f => f.d.wound && /^arm/.test(f.d.wound) ? 'seppukuArm' : 'seppuku', extra(I, def) { def.moves.seppuku = act(I, def, 0); def.moves.seppukuArm = act(I, def, 1); },
  moves: { seppuku: { ticks: 530, in: 353, dies: 484, belly: .4 }, seppukuArm: { ticks: 530, in: 353, dies: 484, belly: .4 } } });
})();

/* fighters/ninja/duel.js */
/* The fox-masked ninja in the duel: light and quick, no armour, one hand on the sickle and one on the chain.
   The iron weight staggers and the chain catches any blade that guards against it; the sickle kills, but only from close by. In the air he cannot change his mind, but a cut that finds him there wounds instead of killing. */
Duel.fighter('ninja', { shaft: { snap: 12, weight: .1 }, ownStride: 1, tempo: { wind: .76, rec: .58, stun: .52, walk: 1.15 }, name: 'Kagegitsune', kanji: '影狐', base: 'guard', near: 1.3, gap: 5,
  points: { speed: 5, strength: 2, size: 1, reach: 6, armour: 0, skill: 13 }, temper: { aggression: .7, patience: .35 },
  moves: {
    idle:    { k: 'idle', src: 'stand', warp: [[0, 0], [120, 120]], brk: 11 },
    cutHigh: { k: 'atk', line: 'high', warp: [[0, 5], [10, 20], [15, 27], [20, 33], [26, 44], [38, 71]], act: [13, 19], cost: 9 },
    pounce:  { k: 'atk', line: 'high', warp: [[0, 6], [9, 20], [13, 27], [19, 36], [25, 46], [38, 77]], act: [13, 19], cost: 13, say: 'Now, in one bound.' },
    hook:    { k: 'atk', line: 'low', warp: [[0, 3], [10, 18], [16, 27], [21, 33], [27, 42], [44, 68]], act: [13, 20], cost: 9 },
    cast:    { k: 'atk', line: 'mid', warp: [[0, 5], [16, 27], [24, 38], [29, 46], [46, 80]], act: [19, 26], off: 1, blunt: 1, binds: 1, min: 1.9, cost: 15, say: 'Feed him the iron.' },
    chainLeap: { k: 'atk', line: 'high', warp: [[0, 4], [16, 27], [38, 58], [44, 68], [57, 96], [72, 138]], act: [35, 43], off: 1, blunt: 1, binds: 1, jump: 1, cost: 20, say: 'Over him.' },
    parryHigh: { k: 'parry', line: 'high', src: 'ward', warp: [[0, 0], [5, 9], [15, 16], [26, 34]], act: [2, 15], cost: 5 },
    parryMid:  { k: 'parry', line: 'mid', src: 'ward', warp: [[0, 0], [5, 9], [14, 16], [26, 34]], act: [2, 14], cost: 5 },
    stepF: { k: 'step', warp: [[0, 0], [14, 20]], cost: 0 }, stepB: { k: 'step', warp: [[0, 0], [18, 20]], cost: 0 },
    dashF: { k: 'dash', src: 'hopF', warp: [[0, 2], [19, 30]], jump: 1, cost: 9 }, dashB: { k: 'dash', src: 'hopB', warp: [[0, 2], [19, 30]], jump: 1, cost: 9 },
    hurt:   { k: 'stun', warp: [[0, 0], [7, 8], [10, 11], [28, 44]], join: 8 },
    reel:   { k: 'stun', src: 'hurt', warp: [[0, 0], [8, 9], [22, 17], [42, 45]], join: 8 },
    broken: { k: 'stun', src: 'hurt', warp: [[0, 0], [8, 9], [38, 18], [62, 45]], join: 8, helpless: 1 },
    dying:  { k: 'dead', warp: [[0, 0], [8, 8], [34, 42], [54, 66], [84, 108]], join: 8, hold: 1 },
  },
  /* the chain itself is worked out live by engine/chain.js. long: all of it; short: how much hangs free at rest; strand: between hand and handle.
     throws, in drawn ticks: wind (starts to whirl), send (lets go), haul (pulls back). from: where in the circle he lets go, turn: which way round, least: at least so much of a circle, speed in metres a second */
  chain: { long: 2.35, short: .46, strand: .80,
    throws: { cast: { wind: 6, send: 28, haul: 50, turn: 1, from: -1.35, least: 5, aim: 'mid', speed: 11.5 }, snag: { wind: 6, send: 28, haul: 48, turn: 1, from: -1.5, least: 5, aim: 'low', speed: 15, wraps: 1 }, chainLeap: { wind: 6, send: 48, haul: 76, turn: -1, from: 1.4, least: 8, aim: 'high', speed: 14 } },
    butt(a, b, face, src) { const x = (b[0] - a[0]) * face, y = b[1] - a[1], w = /^ward/.test(src), t = Math.atan2(y, x) + (w ? 0 : .7667), c = Math.cos(t), s = Math.sin(t), k = (w ? .35 : 0) - .128; return [a[0] + face * c * k, a[1] + s * k]; } },
  extra(I, def) {
    const N = I.ninja, { V, clamp } = I, { mix } = V, mv = def.moves, { G, up, cut } = N.keys, K = (b, o) => Object.assign({}, b, o), io = (a, b, t) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    /* a step that really covers ground: front foot first going in, back foot first going out */
    const step = d => { const L = .38 * d, T = 20; return N.make({ ticks: T, travel: L, state: t => { const p = clamp(t / T, 0, 1), a = io(0, .55, p), b = io(.45, 1, p), l = (x, y) => .05 * Math.sin(Math.PI * clamp((p - x) / (y - x), 0, 1)), f = d > 0; return K(G, { px: G.px + L * p, fxL: G.fxL + L * (f ? a : b), fxR: G.fxR + L * (f ? b : a), fyL: f ? l(0, .55) : l(.45, 1), fyR: f ? l(.45, 1) : l(0, .55), py: G.py - .012 * Math.sin(Math.PI * p), a_trunk: G.a_trunk - .04 * d * Math.sin(Math.PI * p) }); } }); };
    mv.stepF = step(1); mv.stepB = step(-1);
    /* a hop: both feet leave the ground, knees drawn up */
    const run = (t, a, b, c, d) => { const v = 1 / ((b - a) / 2 + (c - b) + (d - c) / 2); return t <= a ? 0 : t < b ? v * (t - a) ** 2 / (2 * (b - a)) : t <= c ? v * ((b - a) / 2 + t - b) : t < d ? 1 - v * (d - t) ** 2 / (2 * (d - c)) : 1; }; /* gathers speed, flies, brakes */
    const hop = L => N.make({ ticks: 32, travel: L, state: t => { const p = clamp((t - 7) / 17, 0, 1), h = 4 * p * (1 - p), sq = Math.sin(Math.PI * io(0, 9, t)) * .06 + Math.sin(Math.PI * io(21, 32, t)) * .08, x = L * run(t, 0, 11, 19, 32), f = L * run(t, 5, 13, 19, 26); return K(G, { px: G.px + x, py: G.py + .17 * h - sq, fxL: G.fxL + f - .06 * h, fxR: G.fxR + f + .10 * h, fyL: .24 * h, fyR: .29 * h, a_footL: G.a_footL - .5 * h, a_footR: G.a_footR - .5 * h, a_trunk: G.a_trunk - .16 * h * Math.sign(L), sB: G.sB + .3 * h }); } });
    mv.hopF = hop(.95); mv.hopB = hop(-1.15);
    /* the sickle goes in low, from a deep knee, at the leg */
    const low = K(cut, { py: cut.py - .11, a_trunk: cut.a_trunk - .30, a_upR: cut.a_upR - .42, a_foreR: cut.a_foreR - .50, a_handR: cut.a_handR - .50, sB: cut.sB - .40 }), back = K(up, { py: up.py - .06 });
    const go = (s, x) => K(s, { px: s.px + x, fxL: s.fxL + x, fxR: s.fxR + x }), IN = .55, FAR_IN = 1.0;
    mv.hook = N.flow([[0, G], [15, back, { sw: .5, lift: [.05, 0] }], [20, K(back, { sB: back.sB + .1 })], [30, go(low, IN), { e: 'cut', sw: .45, lag: .1, lift: [.08, .05], foot: [0, .9] }], [40, K(go(low, IN), { sB: low.sB - .08 }), { e: 'o' }], [62, go(G, IN), { sw: .45, lift: [.06, 0], foot: [.15, .8] }], [70, go(G, IN)]], { hit: 29, travel: IN });
    /* one bound in behind the sickle */
    mv.pounce = N.flow([[0, G], [14, K(up, { py: up.py - .08 }), { sw: .5, lift: [.05, 0] }], [20, K(up, { py: up.py - .10, sB: up.sB + .12 })], [35, go(cut, FAR_IN), { e: 'cut', sw: .5, lag: .1, lift: [.30, .22], foot: [0, .92] }], [46, K(go(cut, FAR_IN), { py: cut.py - .02, sB: cut.sB - .28 }), { e: 'o' }], [72, go(G, FAR_IN), { sw: .45, lift: [.06, 0], foot: [.15, .8] }], [80, go(G, FAR_IN)]], { hit: 34, travel: FAR_IN });
    /* the sickle held upright before him */
    const ward = K(G, { px: G.px - .03, a_upR: G.a_upR + .35, a_foreR: G.a_foreR + .25, a_handR: G.a_handR + .25, sB: 98 * I.D, a_trunk: G.a_trunk + .06 });
    mv.ward = N.flow([[0, G], [9, ward, { e: 'o' }], [16, K(ward, { sB: 102 * I.D })], [34, G], [36, G]], {});
    /* the chain thrown from where he stands: the weight circles once, flies out level, drops and is hauled in */
    const wind = K(G, { a_upL: G.a_upL + .5, a_foreL: G.a_foreL + 1.0, a_handL: G.a_handL + 1.0, a_trunk: G.a_trunk + .10, px: G.px - .05, hold: 1 }), send = K(G, { a_upL: G.a_upL + .75, a_foreL: G.a_foreL + .15, a_handL: G.a_handL + .1, a_trunk: G.a_trunk - .12, px: G.px + .07 });
    const T0 = 28, HIT = 40, FAR = 2.3; mv.cast = N.flow([[0, G], [20, wind], [27, K(wind, { a_foreL: wind.a_foreL + .15 })], [35, send, { e: 'o' }], [50, send], [76, G], [82, G]], { hit: HIT });
    const m = N.duelMoves[N.duelMoves.length - 1], hand = t => { const P = N.joints(m.state(t)); return [P.gL[0], P.gL[1] - .02, 0]; };
    const iron = t => { const h = hand(t); if (t < T0) { const a = -Math.PI / 2 - io(4, 12, t) * .4 - 2 * Math.PI * Math.pow(clamp((t - 6) / (T0 - 6), 0, 1), 1.25) - .6 * io(18, T0, t), r = .40; return [h[0] + Math.cos(a) * r, Math.max(.06, h[1] + Math.sin(a) * r), 0]; } const s = iron(T0 - .001), u = clamp((t - T0) / (HIT - T0), 0, 1), e = [hand(HIT)[0] + FAR, 1.20, 0]; if (t <= HIT + 3) return [s[0] + (e[0] - s[0]) * u, s[1] + (e[1] - s[1]) * u + .10 * Math.sin(Math.PI * u), 0]; const d = clamp((t - HIT - 3) / 14, 0, 1), b = io(HIT + 8, 74, t); return [e[0] + (h[0] + .02 - e[0]) * b, Math.max(.06, e[1] - 1.1 * d * d + (h[1] - .40) * io(62, 76, t)), 0]; };
    m.rope = (P, t) => { const w = io(3, 9, t) * (1 - io(70, 80, t)); if (!w) return P; const h = hand(t), W = iron(t), D = Math.hypot(W[0] - h[0], W[1] - h[1]), sag = t < T0 ? .01 : t < HIT + 3 ? .05 * D : .10 * D * (1 - io(66, 78, t)); return P.map((p, i) => { if (i > 8) return p; const u = i / 8, q = mix(W, h, u); q[1] = Math.max(.012, q[1] - 4 * sag * u * (1 - u)); return i === 8 ? p : mix(p, q, w); }); };
    /* what cuts: the hooked blade, from the grip to its point; and the chain as one line, from his left hand to the weight */
    const chain = q => q.duel ? null : N.rope(q.tk);
    def.blades = (J, q, t, move) => { const g = J.gK && Math.hypot(...J.gK) > .01 ? J.gK : J.gR, a = Math.atan2(J.sB[1], J.sB[0]), c = Math.cos(a), s = Math.sin(a), R = (J.duelRope || chain(q)).pts, i = Math.min(R.length - 1, 3), u = V.norm(V.sub(R[0], R[i])); const w = /^ward/.test(move); /* on guard the taut chain below the handle turns a blade as well */ return { b0: w ? [g[0] - c * .35, g[1] - s * .35, 0] : g, b1: w ? [g[0] + c * .42, g[1] + s * .42, 0] : [g[0] + c * .27 + s * .26, g[1] + s * .27 - c * .26, 0], c0: q.duel ? J.gL : N.drawn(J, N.shell_F).gL, c1: V.mad(R[0], u, .09) }; };
    /* breaking one move off into another: his joints turn by angle, so the core cannot mix them, and the chain goes from one shape to the other */
    const ropeOf = q => { const J = I.skeleton(q, def.sheet), R = (J.duelRope || chain(q)).pts, f = N.curve(R); return Array.from({ length: 23 }, (_, i) => f(i / 22)); };
    def.between = (A, B, u, off) => { const a = N.stateOf(A), b = K(N.stateOf(B)); if (u >= 1) return B; const a1 = K(a); for (const k of ['px', 'fxL', 'fxR']) a1[k] -= off; N.unwind([a1, b]); const s = {}; for (const k in b) s[k] = typeof a1[k] === 'number' && typeof b[k] === 'number' ? a1[k] + (b[k] - a1[k]) * u : b[k]; s.v = u < .5 ? a1.v : b.v; for (const k of ['L', 'R']) { const n = z => z['kn' + k] !== undefined ? z['kn' + k] : Math.sin(z['a_thigh' + k] - z['a_shin' + k]) >= 0 ? 1 : -1; s['kn' + k] = n(a1) + (n(b) - n(a1)) * u; } const RA = ropeOf(A), RB = ropeOf(B); return N.pose(s, { mv: 0, tk: 0, rope: RA.map((p, i) => mix([p[0] - off, p[1], 0], RB[i], u)) }); };
  } });

/* fighters/ninja/special.js */
/* The ninja's two rarer moves.
   snag: it starts like his throw at the body, but the weight goes out low and the chain wraps the ankles. He hauls, and the man comes stumbling into reach of the sickle. A low guard only gives the chain a sword to catch. Go over it with a roll, step out of its length, or be close already.
   drop: he springs high and comes down behind the sickle with his whole weight. A high guard turns it, a step back leaves him crouched on the ground, and a cut that meets him in the air wounds him. */
Duel.special('ninja', {
  moves: {
    snag: { k: 'atk', line: 'low', warp: [[0, 5], [16, 27], [24, 38], [29, 46], [50, 84]], act: [19, 26], off: 1, blunt: 1, binds: 1, follows: 1, min: 2, cost: 16, shove: -1.05, shoveN: 16, shake: 40, knock: 'reel', rest: 1000, when: d => d > 2.3 && d < 3.4 ? 8 : -6 },
    drop: { soon: 250, cover: .5, k: 'atk', line: 'high', warp: [[0, 2], [9, 14], [34, 49], [39, 57], [45, 65], [68, 96]], act: [28, 39], jump: 1, stand: 1, heavy: 1, cost: 20, rest: 520, rec: .5, when: (d, me, g) => d > 1.8 && d < 2.85 ? 42 + 8 * Duel.ripe(g) : -20 },
  },
  extra(I, def) {
    const N = I.ninja, { V, clamp } = I, { mix } = V, mv = def.moves, { G, up, cut } = N.keys, K = (b, o) => Object.assign({}, b, o), io = (a, b, t) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    /* the chain at the ankles */
    const wind = K(G, { a_upL: G.a_upL + .5, a_foreL: G.a_foreL + 1.0, a_handL: G.a_handL + 1.0, a_trunk: G.a_trunk + .10, px: G.px - .05, hold: 1 }), send = K(G, { a_upL: G.a_upL + .35, a_foreL: G.a_foreL - .25, a_handL: G.a_handL - .3, a_trunk: G.a_trunk - .20, px: G.px + .07, py: G.py - .05 }), haul = K(G, { a_upL: G.a_upL - .35, a_foreL: G.a_foreL + .25, a_handL: G.a_handL + .2, a_trunk: G.a_trunk + .20, px: G.px - .12, py: G.py - .03 });
    const T0 = 28, HIT = 40, FAR = 2.45, LOW = .24, PULL = 1.05; mv.snag = N.flow([[0, G], [20, wind], [27, K(wind, { a_foreL: wind.a_foreL + .15 })], [35, send, { e: 'o' }], [42, send], [58, haul], [66, haul], [84, G], [88, G]], { hit: HIT });
    const m = N.duelMoves[N.duelMoves.length - 1], hand = t => { const P = N.joints(m.state(t)); return [P.gL[0], P.gL[1] - .02, 0]; }, X = hand(HIT)[0] + FAR;
    const iron = t => { const h = hand(t); if (t < T0) { const a = -Math.PI / 2 - io(4, 12, t) * .4 - 2 * Math.PI * Math.pow(clamp((t - 6) / (T0 - 6), 0, 1), 1.25) - .2 * io(18, T0, t), r = .40; return [h[0] + Math.cos(a) * r, Math.max(.06, h[1] + Math.sin(a) * r), 0]; } const s = iron(T0 - .001), u = clamp((t - T0) / (HIT - T0), 0, 1); if (t <= HIT) return [s[0] + (X - s[0]) * u, s[1] + (LOW - s[1]) * u, 0]; const p = PULL * clamp((t - HIT - 1) / 25, 0, 1), b = io(66, 82, t); return [(X - p) * (1 - b) + (h[0] + .02) * b, Math.max(.06, LOW * (1 - io(60, 66, t)) + (h[1] - .40) * io(68, 84, t)), 0]; };
    m.rope = (P, t) => { const w = io(3, 9, t) * (1 - io(78, 87, t)); if (!w) return P; const h = hand(t), W = iron(t), L = Math.hypot(W[0] - h[0], W[1] - h[1]), sag = t < T0 ? .01 : t < 60 ? .03 * L : .09 * L * (1 - io(72, 84, t)); return P.map((p, i) => { if (i > 8) return p; const u = i / 8, q = mix(W, h, u); q[1] = Math.max(.012, q[1] - 4 * sag * u * (1 - u)); return i === 8 ? p : mix(p, q, w); }); };
    /* the leap: knees drawn up, sickle over his head, down into a deep crouch */
    const L = 1.2, A = 14, B = 50, land = K(cut, { py: cut.py - .10, a_trunk: cut.a_trunk - .18 }), at = (q, x) => K(q, { px: q.px + x, fxL: q.fxL + x, fxR: q.fxR + x });
    const body = N.flow([[0, G], [13, K(G, { py: G.py - .12, a_trunk: G.a_trunk - .15 }), { sw: .5 }], [24, K(up, { sB: up.sB + .1 }), { sw: .5 }], [42, K(up, { sB: up.sB + .18 })], [52, land, { e: 'cut', sw: .5, lag: .05 }], [66, K(land, { py: land.py - .02, sB: cut.sB - .28 }), { e: 'o' }], [94, G, { sw: .45 }], [100, G]], {}), bs = N.duelMoves[N.duelMoves.length - 1].state;
    mv.drop = N.make({ ticks: 100, travel: L, hit: 48, state: t => { const q = bs(t), p = clamp((t - A) / (B - A), 0, 1), h = 4 * p * (1 - p), x = L * p; return K(q, { px: q.px + x, py: q.py + .66 * h, fxL: q.fxL + x - .05 * h, fxR: q.fxR + x + .10 * h, fyL: (q.fyL || 0) + .74 * h, fyR: (q.fyR || 0) + .80 * h, a_footL: q.a_footL - .5 * h, a_footR: q.a_footR - .5 * h }); } });
  },
});

/* fighters/ninja/injury.js */
(function () {
'use strict';
/* The fox-masked ninja wounded: cloth and a wooden mask, almost no armour. weight: what he strikes with, 1 being a long sword; the sickle is light.
   His pose is a list of joint angles (N.stateOf), so wounds are laid over those; the chain follows his hands.
   A dead arm is the chain arm: no throw and no leap, the weight drags on the ground. On a bad leg he cannot hop, pounce or leap. */
const D = Math.PI / 180;
/* chain: from the weight up to the dead hand it hangs, what is too long lies behind him; from there it sags to the butt of the sickle */
const lay = (q, f, hang) => { const N = Saint.ninja, S = Saint.fighters.ninja.sheet, J0 = Saint.skeleton(q, S), R = (J0.duelRope || N.rope(q.tk)).pts, s = Object.assign({}, N.stateOf(q)); f(s); const P = N.joints(s);
  const dl = [P.gL[0] - J0.gL[0], P.gL[1] - J0.gL[1]], b0 = J0.butt || R[R.length - 1], db = [P.butt[0] - b0[0], P.butt[1] - b0[1]]; let iL = 0, v = 9; R.forEach((p, i) => { const e = Math.hypot(p[0] - J0.gL[0], p[1] - J0.gL[1]); if (e < v) { v = e; iL = i; } });
  const n = R.length - 1, rope = R.map((p, i) => { if (hang) { const g = P.gL, b = P.butt, w = 8; if (i <= w) { const s = .42 * (1 - i / w), y = g[1] - s; return [g[0] - Math.max(0, .012 - y), Math.max(.012, y), 0]; } const u = (i - w) / (n - w), L = Math.hypot(b[0] - g[0], b[1] - g[1]), sag = Math.max(.02, .22 * (.9 - L)); return [g[0] + (b[0] - g[0]) * u, Math.max(.012, g[1] + (b[1] - g[1]) * u - 4 * sag * u * (1 - u)), 0]; } const u = i <= iL ? 0 : (i - iL) / Math.max(1, n - iL), k = i < iL ? .25 + .75 * i / iL : 1; return [p[0] + (dl[0] * (1 - u) + db[0] * u), Math.max(.012, p[1] + (dl[1] * (1 - u) + db[1] * u) * k), 0]; });
  return N.pose(s, { mv: 0, tk: 0, rope }); };
const turn = (s, a) => { s.a_trunk -= a * D; s.a_head -= a * .6 * D; };
/* the chain arm hangs dead and swings; the near leg is towed behind him, toes on the ground (engine/limp.js) */
const st = q => Saint.ninja.stateOf(q), where = q => { const s = st(q); return s.px + s.l_trunk * Math.cos(s.a_trunk); }, at = (L, t) => L[Math.max(0, Math.min(L.length - 1, Math.round(t)))];
const arm = (s, t, m) => { const [a, b] = at(Duel.dangle(m, '', where), t); turn(s, 9); s.py -= .03; s.shyL -= .03; s.a_upL = (a - 92) * D; s.a_foreL = (b - 90) * D; s.a_handL = (b - 88) * D; };
/* the bad leg cannot drive him into a blow: he comes less far */
const on = (s, m) => { const g = st(m.pose(0)), off = k => Math.abs(Math.atan2(Math.sin(s[k] - g[k]), Math.cos(s[k] - g[k]))), u = Math.min(1, Math.max(0, (Math.max(off('a_upR'), off('a_upL')) - .3) / .9)); return .07 - .16 * u * u * (3 - 2 * u); };
const FOOT = { len: .87, lift: .17, back: .02 }, leg = (s, t, n, m) => { const k = Duel.sink(m, t, n), x = Duel.tow(m, '', .96, FOOT, (q, u) => { const z = st(q); return [z.px + on(z, m), z.py - .04 - .05 * Duel.sink(m, u, n)]; }); turn(s, 13 + 8 * k); s.px += on(s, m); s.py -= .04 + .05 * k; s.fxR = at(x, t); s.fyR = 0; s.a_footR += (38 + 5 * k) * D; };
const body = s => { turn(s, 33); s.py -= .07; s.a_upL -= 14 * D; s.a_foreL += 24 * D; };
Duel.injury('ninja', {
  weight: .97,
  armour: { head: .3, neck: 0, torso: .36, upperarm: .3, forearm: .28, thigh: .3, shin: .15 },
  postures: {
    arm: { slow: 1.2, drag: 1.1, adj: (q, t, n, m) => lay(q, s => arm(s, t, m), 1), moves: { idle: {}, cutHigh: {}, hook: {}, parryHigh: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    armleg: { slow: 1.35, drag: 1.6, adj: (q, t, n, m) => lay(q, s => { arm(s, t, m); leg(s, t, n, m); }, 1), moves: { idle: {}, cutHigh: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    leg: { slow: 1.15, drag: 1.6, adj: (q, t, n, m) => lay(q, s => leg(s, t, n, m)), moves: { idle: {}, cutHigh: {}, cast: {}, parryHigh: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    body: { slow: 1.18, drag: 1.3, adj: q => lay(q, body), moves: { idle: {}, cutHigh: {}, cast: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
  } });
})();

/* fighters/ninja/seppuku.js */
/* The ninja's last act, quicker than the others'. He drops into a crouch over his knees, lets the chain fall in a heap, holds the sickle up before the mask, turns it over so that its hook faces him, and pulls.
   seppukuArm: the same with his chain arm hanging. lower, salute: what he does while the other one kneels. */
(function () {
'use strict';
const SHOW = { last: 0, helpless: 0, brk: 24, join: 24 };
Duel.last('ninja', { pick: f => /^arm/.test(f.d.wound || '') ? 'seppukuArm' : 'seppuku',
  extra(I, def) { const N = I.ninja, D = I.D, M = def.moves, K = (b, o) => Object.assign({}, b, o), G = N.keys.G, was = M.dying, at = t => N.stateOf(was.pose(t));
    /* his knees and shins on the ground, not in it */ const UP = .19, lift = s => K(s, { py: s.py + UP, fyL: s.fyL + UP, fyR: s.fyR + UP });
    const act = one => { const L = one ? { a_upL: -94 * D, a_foreL: -70 * D, a_handL: -66 * D } : {}, P = (b, o) => K(b, Object.assign({}, o, L)), k0 = lift(at(42)), arm = (u, f, h, s) => ({ a_upR: u * D, a_foreR: f * D, a_handR: (h === undefined ? f : h) * D, sB: s * D }), left = (u, f) => ({ a_upL: u * D, a_foreL: f * D, a_handL: f * D });
      const down = P(k0, Object.assign({ a_trunk: 66 * D, a_head: 40 * D, py: UP + .40 }, arm(-80, -40, -40, 0), left(-70, -40))), sit = P(k0, Object.assign({ a_trunk: 80 * D, a_head: 74 * D, py: UP + .385 }, arm(-75, -10, -10, 40), left(-85, -50)));
      const show = P(sit, Object.assign({ a_trunk: 82 * D, a_head: 80 * D }, arm(-60, 42, 42, 92), left(-80, -15))), bow = P(show, { a_trunk: 72 * D, a_head: 52 * D }), over = P(sit, Object.assign({ a_trunk: 82 * D, a_head: 72 * D }, arm(-22, 22, 22, -30), left(-45, 0))), aim = P(over, Object.assign({ a_head: 64 * D }, arm(-20, 2, 2, -78), left(-45, -8)));
      const into = P(aim, Object.assign({ a_trunk: 70 * D, a_head: 46 * D }, arm(-62, -14, -14, -84), left(-75, -20))), deep = P(into, { a_trunk: 58 * D, a_head: 32 * D, py: UP + .375 }), bent = P(deep, Object.assign({ a_trunk: 40 * D, a_head: 8 * D, py: UP + .36 }, arm(-75, -35, -35, -60), left(-85, -50))), dead = at(104);
      const m = N.flow([[0, G], [22, down, { sw: .55 }], [44, sit], [58, sit], [84, show], [106, bow], [132, bow], [156, over], [172, aim], [200, aim], [209, into, { e: 'cut' }], [222, deep, { e: 'o' }], [252, K(deep, { a_trunk: 54 * D })], [292, bent], [310, dead, { e: 'i', sw: .55 }], [315, K(dead, { a_head: dead.a_head + .03 }), { e: 'o' }], [320, dead], [362, dead]], { once: 1, hold: 1 }); m.fitted = 1; return m; };
    M.seppuku = act(0); M.seppukuArm = act(1);
    /* upright, feet closer, the sickle low; then a short bow */
    const A = K(G, { py: G.py + .05, a_trunk: 87 * D, a_head: 84 * D, a_upR: -82 * D, a_foreR: -50 * D, a_handR: -50 * D, sB: -30 * D, a_upL: -84 * D, a_foreL: -55 * D, a_handL: -55 * D }), B = K(A, { a_trunk: 62 * D, a_head: 48 * D });
    M.lower = N.flow([[0, G], [40, A], [50, A]], { once: 1, hold: 1 }); M.salute = N.flow([[0, A], [36, B], [52, B], [92, A], [100, A]], { once: 1, hold: 1 }); },
  moves: { seppuku: { ticks: 362, in: 206, dies: 304, belly: .2 }, seppukuArm: { ticks: 362, in: 206, dies: 304, belly: .2 }, lower: Object.assign({ ticks: 50 }, SHOW), salute: Object.assign({ ticks: 100 }, SHOW) } });
})();

/* fighters/archer/duel.js */
/* The white-haired archer in the duel. She fights in three forms: an arrow on the string, the bow without one, and the dagger once the bow is on the ground.
   Far away she is deadly, one arrow at a time out of ten, and each new arrow costs her a second. Close by she has to let the bow go for good and trust a short blade. */
(() => {
  const far = (d, near, v) => d > near ? v : -30;
  const bowHurt = { k: 'stun', src: 'hurt', warp: [[0, 0], [7, 8], [10, 12], [32, 57]], join: 8, then: 'empty' };
  const bowDead = { k: 'dead', src: 'dying', warp: [[0, 0], [8, 8], [28, 34], [48, 62], [64, 78], [90, 118]], join: 8, hold: 1 };
  const stun = (src, then) => ({ hurt: { k: 'stun', src, warp: [[0, 0], [7, 8], [10, 12], [32, 57]], join: 8, then }, reel: { k: 'stun', src, warp: [[0, 0], [8, 9], [24, 20], [44, 57]], join: 8, then }, broken: { k: 'stun', src, warp: [[0, 0], [8, 9], [40, 22], [64, 57]], join: 8, helpless: 1, then } });
  const draw = { k: 'switch', then: 'dagger', turn: 5, drops: 'bowDown', warp: [[0, 0], [4, 7], [13, 24], [16, 30], [22, 42], [29, 54], [38, 74]], cost: 4, say: 'Too close. Let the bow go.', when: (d, me) => /^empty/.test(me.d.form) && me.ammo < 1 ? 20 : d < 2.6 ? 18 : d < 3 ? 6 : -40 };
  Duel.fighter('archer', { tempo: { wind: .74, rec: .46, stun: .46, walk: 1.2 }, name: 'Shirasagi', kanji: '白鷺', base: 'guard', near: 1.35, gap: 6.8, arrows: 10, she: 1,
    points: { speed: 4, strength: 1, size: 3, reach: 5, armour: 2, skill: 18 }, temper: { aggression: .8, patience: .15 },
    keep: 4.6,
    moves: Object.assign({
      idle: { k: 'idle', src: 'idleReady', warp: [[0, 0], [120, 120]], brk: 11 },
      shot: { k: 'atk', shot: 1, line: 'mid', warp: [[0, 8], [14, 44], [17, 54], [28, 82], [38, 116], [48, 147], [51, 150], [57, 156], [68, 190], [82, 240]], act: [51, 52], range: 8, cost: 8, then: 'empty', turn: 52, when: d => d > 3 ? 17 : d > 2.5 ? 3 : -25, say: 'Breathe out. Loose.' },
      /* the same shot, lifted at the last moment to the head: seen late, guarded high */
      shotHigh: { k: 'atk', shot: 1, line: 'high', src: 'shotUp', looks: 'shot', shows: 43, warp: [[0, 8], [14, 44], [17, 54], [28, 82], [38, 116], [48, 147], [51, 150], [57, 156], [68, 190], [82, 240]], act: [51, 52], range: 8, cost: 8, then: 'empty', turn: 52, when: d => d > 3 ? 26 : d > 2.5 ? 3 : -25, say: 'Breathe out. Loose.' },
      stepF: { k: 'step', src: 'stepReadyF', warp: [[0, 0], [16, 22]], cost: 0 }, stepB: { k: 'step', src: 'stepReadyB', warp: [[0, 0], [16, 22]], cost: 0 },
      dashB: { k: 'dash', src: 'springReady', warp: [[0, 0], [19, 26]], cost: 9 }, draw, dying: bowDead,
    }, stun('hurt', 'empty')),
    forms: {
      empty: { keep: 4.6, moves: Object.assign({
        idle: { k: 'idle', src: 'idleBow', warp: [[0, 0], [120, 120]], brk: 11 },
        nock: { k: 'switch', then: '', needsArrow: 1, turn: 29, warp: [[0, 7], [6, 26], [8, 32], [14, 48], [19, 64], [24, 82], [29, 97]], cost: 2, say: 'Another arrow.', when: d => far(d, 2.9, 18) },
        stepF: { k: 'step', src: 'stepBowF', warp: [[0, 0], [16, 22]], cost: 0 }, stepB: { k: 'step', src: 'stepBowB', warp: [[0, 0], [16, 22]], cost: 0 },
        dashB: { k: 'dash', src: 'springBow', warp: [[0, 0], [19, 26]], cost: 9 }, draw, dying: bowDead }, stun('hurt', 'empty')) },
      dagger: { near: 1.05, moves: Object.assign({
        idle: { k: 'idle', src: 'guard', warp: [[0, 0], [120, 120]], brk: 11 },
        thrust: { k: 'atk', line: 'mid', warp: [[0, 3], [9, 16], [14, 24], [18, 29], [23, 38], [38, 62]], act: [13, 19], cost: 9, point: 1, when: d => d < 1.6 ? 0 : -16 },
        rush: { k: 'atk', line: 'mid', warp: [[0, 4], [7, 16], [12, 24], [17, 30], [23, 40], [37, 62]], act: [11, 17], cost: 12, point: 1, say: 'Inside his sword.' },
        stab: { k: 'atk', line: 'high', src: 'cutHigh', warp: [[0, 3], [11, 22], [18, 34], [22, 40], [27, 46], [42, 72]], act: [16, 22], cost: 10, when: d => d < 1.6 ? 0 : -16 },
        parryHigh: { k: 'parry', line: 'high', src: 'ward', warp: [[0, 0], [5, 9], [15, 16], [26, 34]], act: [2, 15], cost: 5 }, parryMid: { k: 'parry', line: 'mid', src: 'ward', warp: [[0, 0], [5, 9], [14, 16], [26, 34]], act: [2, 14], cost: 5 },
        stepF: { k: 'step', src: 'stepDagF', warp: [[0, 0], [13, 22]], cost: 0 }, stepB: { k: 'step', src: 'stepDagB', warp: [[0, 0], [13, 22]], cost: 0 },
        dashF: { k: 'dash', src: 'springDagF', warp: [[0, 0], [18, 26]], cost: 7 }, dashB: { k: 'dash', src: 'springDag', warp: [[0, 0], [18, 26]], cost: 8 },
        dying: { k: 'dead', src: 'dyingDagger', warp: bowDead.warp, join: 8, hold: 1 } }, stun('hurtDagger', 'dagger')) },
    },
    props: ['bowDown'],
    extra(I, def) {
      const A = I.archer, mv = def.moves, V = I.V, K = (b, o) => Object.assign({}, b, o);
      /* the loosed arrow is the game's from the first tick */
      const shot = mv.shot.pose; mv.shot.pose = t => { const q = shot(t); delete q.fly; return q; };
      const lift = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }; mv.shotUp = Object.assign({}, mv.shot, { pose: t => { const q = mv.shot.pose(t), k = lift(124, 142, t) * (1 - lift(166, 200, t)); q.hF = [q.hF[0], q.hF[1] + .10 * k, q.hF[2]]; q.lean -= 4 * k; return q; } });
      const ready = mv.shot.pose(0), bare = mv.walkF.pose(0), dag = mv.guard.pose(0), breath = { py: -.007, lean: .8, hF: .010, hB: .010 };
      const foot = (g, tag, long, fwd) => { Duel.footwork(I, def, g, { f: .34, b: .36, T: 22, idle: tag === 'Dag' ? null : breath, names: { stepF: `step${tag}F`, stepB: `step${tag}B`, idle: `idle${tag}` } }); Duel.footwork(I, def, g, { f: fwd, b: long, T: 26, hop: .10, names: { stepF: `spring${tag}F`, stepB: `spring${tag}` } }); };
      foot(ready, 'Ready', 1.05, 0); foot(bare, 'Bow', 1.05, 0); foot(dag, 'Dag', .75, .75);
      /* the thrust with a long leap into it */
      const io = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, th = mv.thrust.pose, IN = .95; mv.rush = { ticks: 64, travel: IN, hit: 27, pose: t => { const q = th(t), x = IN * io(11, 28, t), h = .14 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 11) / 17))); q.px += x; q.py += h * .5; q.fF = [q.fF[0] + x, q.fF[1] + h, q.fF[2]]; q.fB = [q.fB[0] + x, q.fB[1] + h, q.fB[2]]; return q; } };
      /* the dagger held up before her */
      const up = K(dag, { hB: [.40, 1.16, .26], sB: dag.sB + 42, lean: dag.lean - 5 }), W = I.playKeys; mv.ward = { ticks: 36, pose: t => { const q = W([[0, dag, 's'], [9, up, 'o'], [16, up, 's'], [36, dag, 's']], Math.min(t, 36)); for (const k in dag) if (typeof dag[k] !== 'number' && !Array.isArray(dag[k])) q[k] = dag[k]; return q; } };
      /* the bow where it fell, on its own */
      const lie = A.bowDown(); mv.bowDown = { ticks: 1, hold: 1, pose: () => K(bare, { drop: lie, onlyBow: 1 }) };
      def.parts = def.parts.map(p => typeof p === 'string' || p === A.parts.bow ? p : Object.assign({}, p, { build(M, J, F) { if (!J.q.onlyBow) p.build(M, J, F); } }));
      def.blades = (J, q, t, move) => { if (/^shot/.test(move) && t >= 150 && t < 154) { q = mv[move].pose(149); J = I.skeleton(q, def.sheet); } /* the arrow leaves from where it lay at full draw */ const d = J.sB, g = J.gR, o = { b0: g, b1: V.mad(g, d, /^ward/.test(move) ? .42 : .30) }; if (/^ward/.test(move)) o.b0 = V.mad(g, d, -.12); /* the armoured forearm helps */ if (q.held > .5) { const B = A.bow(J); o.b0 = o.b1 = J.gL; o.c0 = B.N; o.c1 = V.mad(B.N, B.dir, A.ARROW); } else o.c0 = o.c1 = g; return o; };
    } });
})();

/* fighters/archer/special.js */
/* The archer's two rarer moves, both with an arrow on the string.
   twin: she keeps a second arrow in her fingers. The first flies like any other, the second follows a third of a second later at the head. Two guards, or one roll under both. It costs her two arrows of her ten.
   spurn: when a man reaches her she kicks him off his line with the front foot, far enough to draw on him. She stands on one leg for it: stay out of it, or cut first. */
Duel.special('archer', {
  moves: {
    twin:  { k: 'atk', shot: 1, line: 'mid', looks: 'shot', shows: 55, warp: [[0, 8], [14, 44], [17, 54], [28, 82], [38, 116], [48, 147], [51, 150], [57, 157], [73, 190], [79, 197], [90, 230], [104, 280]], act: [51, 74], looses: [51, 74], lines: ['mid', 'high'], arrows: 2, range: 8, cost: 14, then: 'empty', turn: 75, rest: 420, when: d => d > 3.4 ? 34 : -30 },
    spurn: { soon: 300, k: 'atk', line: 'mid', warp: [[0, 0], [9, 14], [14, 22], [20, 32], [42, 64]], act: [11, 16], cost: 10, off: 1, blunt: 1, crush: 1, follows: 1, weight: .3, shove: 1.8, shake: 60, rest: 420, rec: .8, when: (d, me, g) => d < 2.5 ? 70 + 10 * Duel.ripe(g) : -30 },
  },
  forms: { empty: { spurn: { src: 'spurnBow' } } },
  extra(I, def) {
    const mv = def.moves, K = (b, o) => Object.assign({}, b, o), G = mv.shot.pose(0), sm = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, shot = mv.shot.pose;
    /* 0 to 156 the first shot; 156 to 172 the hand comes forward with the second arrow; 172 to 190 a shorter draw; then the end of the high shot */
    const DRAW = 84, back = K(shot(DRAW)), was = shot(156);
    mv.twin = { ticks: 290, travel: mv.shot.travel || 0, hit: 150, pose: t => { if (t <= 156) return shot(t); if (t > 190) return mv.shotUp.pose(Math.min(240, t - 40)); if (t > 172) { const s = 172 + (t - 172) * 18 / 18; return mv.shotUp.pose(DRAW + (s - 172) / 18 * (150 - DRAW)); } const u = sm(156, 172, t), q = K(back); for (const k in back) if (typeof back[k] === 'number' && typeof was[k] === 'number' && !/held|arrow|loose|turn|open/.test(k)) q[k] = was[k] + (back[k] - was[k]) * u; else if (Array.isArray(back[k]) && Array.isArray(was[k]) && back[k].length === was[k].length && back[k].every(Number.isFinite)) q[k] = back[k].map((v, i) => was[k][i] + (v - was[k][i]) * u); if (t < 168) for (const k of ['held', 'arrow', 'loose', 'turn', 'open']) q[k] = was[k]; return q; } };
    Duel.edges(def, 'twin', (J, q, t) => { const at = t >= 150 && t < 157 ? 149 : t >= 189 ? 189 : 0; return at ? def.blades(I.skeleton(mv.twin.pose(at), def.sheet), mv.twin.pose(at), 1, 'shot') : {}; });
    const S = 1.0857, B = 1.2 / S; for (const [name, G] of [['spurn', mv.shot.pose(0)], ['spurnBow', mv.walkF.pose(0)]]) { const up = K(G, { px: G.px + .42, fB: [G.fB[0] + B, 0, G.fB[2]], py: G.py - .01, lean: G.lean - 5, fF: [G.fF[0] + .5, .30, G.fF[2]], rF: 6 }), Z = K(G, { px: G.px + B, fF: [G.fF[0] + B, 0, G.fF[2]], fB: [G.fB[0] + B, 0, G.fB[2]] }), out = K(up, { px: G.px + B - .04, py: G.py - .005, lean: G.lean - 13, fF: [G.fF[0] + B + .27, .43, G.fF[2]], rF: 34 }), keys = [[0, G, 's'], [4, K(G, { px: G.px + .20, fB: [G.fB[0] + B * .5, .08, G.fB[2]] }), 'l'], [8, K(G, { px: G.px + .38, lean: G.lean - 2, fB: [G.fB[0] + B, 0, G.fB[2]] }), 'l'], [13, up, 's'], [16, up, 'a'], [22, out, 'o'], [30, K(out, { px: G.px + B - .02 }), 's'], [46, K(Z, { fF: [Z.fF[0] + .02, .02, G.fF[2]] }), 's'], [62, Z, 's'], [68, Z, 's']];
    mv[name] = { ticks: 68, hit: 21, travel: B, pose: t => { const q = I.playKeys(keys, t); for (const k in G) if (typeof G[k] !== 'number' && !Array.isArray(G[k]) || /held|arrow|dagger|loose|turn|open/.test(k)) q[k] = G[k]; return q; } };
      Duel.edges(def, name, J => ({ c0: [J.ankL[0] - .08, J.ankL[1] - .08, 0], c1: [J.ankL[0] + .08, J.ankL[1] + .12, 0] })); }
  },
});

/* fighters/archer/injury.js */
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

/* fighters/archer/seppuku.js */
/* The archer's last act. She lets the bow go, draws her dagger, kneels very upright, turns the point to herself in both hands and falls forward.
   seppukuDagger: the bow has gone already. ...Arm: with her far arm hanging. lower, salute: what she does while the other one kneels (..Dag: with the dagger). */
(function () {
'use strict';
const K = (b, o) => Object.assign({}, b, o), ramp = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const act = (I, def, T0, one) => {
  const G = def.moves.guard.pose(0), draw = def.moves.draw, D = I.D, x = G.fF[0];
  const half = K(G, { px: 0, py: .52, lean: 8, head: 8, fF: [.24, 0, G.fF[2]], hB: [.26, .72, .30], sB: 402, hF: [.36, .60, .1] });
  const knees = K(half, { px: .0, py: .36, lean: 7, head: 8, fF: [.06, 0, G.fF[2]], fB: [-.44, 0, G.fB[2]], hB: [.28, .56, .30], sB: 396, hF: [.34, .46, .12] }), sit = K(knees, { py: .33, lean: 1, head: 2, cyaw: 56, hB: [.27, .50, .30], sB: 400, hF: [.30, .42, .14] });
  const at = (q, X, Y, a, o) => K(q, Object.assign({ hB: [X, Y, .30], sB: a, hF: [X + .02, Y - .05, .2], eB: [-.6, -1, .3], eF: [-.2, -1, -.2] }, o));
  const up = at(sit, .34, .66, 448, { head: 4 }), bow = at(sit, .33, .62, 450, { lean: 5, head: 20 }), turn = at(sit, .46, .64, 505, { eB: [-1, .1, .6], lean: 3, head: 10 }), aim = at(sit, .50, .56, 562, { eB: [-1, .5, .6], lean: 2, head: 10 }), breath = K(aim, { lean: -2, head: -6 });
  const into = at(sit, .36, .50, 560, { eB: [-1, .5, .6], lean: 9, head: 16 }), deep = at(sit, .34, .48, 560, { eB: [-1, .4, .6], lean: 17, head: 8 }), bent = at(sit, .36, .41, 556, { eB: [-1, .2, .6], px: .03, py: .33, lean: 34, head: 22 }), tip = at(sit, .40, .32, 542, { px: .05, py: .33, lean: 50, head: 18 });
  const F = 452, L = 472, m = I.flow([[0, G], [30, half], [56, knees], [90, sit], [116, sit], [146, up], [170, bow], [204, bow], [224, turn], [246, aim], [262, breath], [290, breath], [303, into, { e: 'a' }], [318, deep, { e: 'o' }], [362, K(deep, { lean: 21, head: 18 })], [424, bent], [F, tip, { e: 'a' }], [F + 80, tip]], { hold: 1, once: 1 }), go = m.pose, last = draw.pose(80).drop;
  return { ticks: T0 + F + 78, hold: 1, once: 1, fitted: 1, pose: t => { let q; if (t < T0) q = K(draw.pose(80 * Math.pow(t / T0, .9))); else { const s = t - T0; q = K(go(s), { dagger: 1, out: 1, empty: 1, near: 1, noBow: 1, held: 0, arrow: 0, open: 0, loose: 300, turn: 250, grip: 'Thrust', roll: 1 }); if (s < 8) q.grip = 'Guard';
    if (T0) { q.drop = last; delete q.noBow; } if (s >= 292) q.within = .15; if (s >= F) { const u = Math.min(1, (s - F) / (L - F)), v = u * u, b = s > L ? Math.sin(Math.min(1, (s - L) / 10) * Math.PI) : 0; q.dead = { x: .02, y: .17 * (1 - v), a: 42 * (1 - v) + 1.6 * b, air: Math.exp(-Math.max(0, s - L) / 9) }; } }
    if (one) q.slack = [4 + .2 * q.lean, 18 + .2 * q.lean, 1]; q.last = 1; return q; } }; };
const T0 = 110, WITH = { ticks: 638, in: T0 + 299, dies: T0 + 462, belly: .2 }, WITHOUT = { ticks: 528, in: 299, dies: 462, belly: .2 }, SHOW = { last: 0, helpless: 0, brk: 30, join: 30 };
Duel.last('archer', { pick: f => (/^dagger/.test(f.d.form) || f.d.wound && /arm|body/.test(f.d.wound) ? 'seppukuDagger' : 'seppuku') + (/arm/.test(f.d.wound || '') ? 'Arm' : ''),
  extra(I, def) { const M = def.moves; for (const n of ['seppuku', 'seppukuArm']) { M[n] = act(I, def, T0, /Arm/.test(n)); M[n.replace('ku', 'kuDagger').replace('kuDaggerDagger', 'kuDagger')] = act(I, def, 0, /Arm/.test(n)); }
    /* she stands up straight, the bow or the dagger low; then she bows and comes up again */
    const stand = (b, hands) => { const A = K(b, Object.assign({ py: .79, lean: 1, head: 2, fF: [b.fF[0] - .14, 0, b.fF[2]], fB: [b.fB[0] + .14, 0, b.fB[2]] }, hands)), B = K(A, { lean: 24, head: 14 }), f = (keys, n) => { const m = I.flow(keys); return { ticks: n, hold: 1, once: 1, fitted: 1, pose: t => { const q = m.pose(t); for (const k in b) if (q[k] === undefined || typeof b[k] === 'string') q[k] = b[k]; return q; } }; }; return [f([[0, b], [44, A], [60, A]], 60), f([[0, A], [46, B], [66, B], [120, A], [124, A]], 124)]; };
    [M.lower, M.salute] = stand(M.walkF.pose(0), {}); [M.lowerDag, M.saluteDag] = stand(M.guard.pose(0), { hB: [.10, .72, .30], sB: 312, hF: [.22, .70, .02] }); },
  moves: { seppuku: WITH, seppukuArm: WITH, seppukuDagger: WITHOUT, seppukuDaggerArm: WITHOUT, lower: K(SHOW, { ticks: 60 }), salute: K(SHOW, { ticks: 124 }), lowerDag: K(SHOW, { ticks: 60 }), saluteDag: K(SHOW, { ticks: 124 }) } });
for (const [n, F] of Object.entries(Duel.fighters.archer.forms)) if (/^dagger/.test(n)) { F.moves.lower = F.moves.lowerDag; F.moves.salute = F.moves.saluteDag; }
})();

/* fighters/giant/duel.js */
/* The armoured giant in the duel. His name Tetsuoni means iron ogre. A move whose drawing does not exist yet is left out of the fight by itself. */
Duel.fighter('giant', { shaft: { snap: 12, weight: .1 }, name: 'Tetsuoni', kanji: '鉄鬼', base: 'guard', tempo: { wind: 1, rec: .86 }, carry: ['greatCut', 'lunge', 'sweep'],
  points: { speed: 3, strength: 7, size: 7, reach: 5, armour: 3, skill: 3 }, temper: { aggression: .7, patience: .4 },
  moves: {
    idle:     { k: 'idle', src: 'idle', warp: [[0, 0], [120, 120]], brk: 16 },
    greatCut: { k: 'atk', line: 'high', warp: [[0, 6], [18, 46], [23, 56], [31, 65], [35, 72], [47, 94], [68, 138]], act: [26, 35], min: 2.3, cost: 14, heavy: 1, raised: 1 },
    lunge:    { k: 'atk', line: 'mid', warp: [[0, 3], [15, 30], [19, 42], [24, 50], [27, 54], [36, 70], [54, 98]], act: [21, 28], min: 2.3, cost: 13, point: 1 },
    sweep:    { k: 'atk', line: 'low', warp: [[0, 3], [14, 28], [18, 38], [24, 47], [28, 54], [36, 68], [56, 96]], act: [21, 28], min: 2.3, cost: 12 },
    /* the great cut, stopped at the top and taken back */
    feint:    { k: 'feint', src: 'greatCut', warp: [[0, 6], [18, 46], [22, 48], [38, 10], [40, 6]], looks: 'greatCut', shows: 21, cost: 6 },
    parryHigh: { k: 'parry', line: 'high', warp: [[0, 0], [6, 14], [20, 34], [36, 66]], act: [5, 19], cost: 4 },
    parryMid:  { k: 'parry', line: 'mid', warp: [[0, 0], [4, 8], [16, 24], [28, 42]], act: [4, 15], cost: 4 },
    stepF: { k: 'step', warp: [[0, 0], [17, 24]], cost: 0 }, stepB: { k: 'step', warp: [[0, 0], [17, 24]], cost: 0 },
    dashF: { k: 'dash', warp: [[0, 0], [23, 38]], cost: 7 }, dashB: { k: 'dash', warp: [[0, 0], [23, 38]], cost: 8 },
    hurt:   { k: 'stun', warp: [[0, 0], [6, 6], [8, 9], [26, 34]], join: 8 },
    reel:   { k: 'stun', warp: [[0, 0], [8, 10], [19, 22], [47, 60]], join: 8 },
    broken: { k: 'stun', warp: [[0, 0], [8, 9], [17, 24], [45, 56], [67, 86]], join: 8, helpless: 1 },
    kneel:  { k: 'stun', warp: [[0, 0], [22, 28], [44, 58], [60, 75]], join: 8, joinFrom: { kneel: 44 }, hold: 1, helpless: 1 },
    dying:  { k: 'dead', warp: [[0, 0], [8, 8], [32, 44], [52, 66], [68, 92], [78, 104]], join: 8, joinFrom: { kneel: 50 }, hold: 1 },
    bow: { k: 'show', warp: [[0, 0], [104, 124]] }, win: { k: 'show', warp: [[0, 0], [130, 138]], hold: 1 },
  },
  extra(I, def) {
    /* on his knees his sword sinks until the point rests on the ground, so nobody has to stand in it to end the fight */
    const D = Math.PI / 180, ease = (a, b, t) => { const r = Math.min(1, Math.max(0, (t - a) / (b - a))); return r * r * (3 - 2 * r); }, H = 2.4 / 1.75;
    const sink = (mv, a, b, c, d) => { if (!mv) return; const was = mv.pose; mv.pose = t => { const q = was(t), u = ease(a, b, t) * (1 - ease(c, d, t)); if (!u) return q; const now = Math.atan2(q.dF[1], q.dF[0]), low = -Math.asin(Math.min(.9, Math.max(0, (q.hF[1] * H + .27) / 1.6))), g = now + (low - now) * u; return Object.assign({}, q, { dF: [Math.cos(g), Math.sin(g), 0], bF: [Math.cos(g + 90 * D), Math.sin(g + 90 * D), 0] }); }; };
    sink(def.moves.kneel, 16, 44, 1e4, 1e5);
    Duel.footwork(I, def, def.poses.guard, { f: .5, b: .46, T: 24, idle: { py: -.006, lean: .8, hF: .012 } }); } });

/* fighters/giant/special.js */
/* The giant's two rarer moves.
   ram: he drops his weight as for a step and comes on behind his iron shoulder. No guard stops it. Spring back or roll, and he runs out of balance; or put a point in his way.
   boot: against a man who has got inside the long sword, he plants a foot in the belly and shoves him back to where the great cut reaches. Slow to put the foot down again: be further out, or cut the leg. */
Duel.special('giant', {
  moves: {
    ram:  { cover: .65, k: 'atk', line: 'mid', warp: [[0, 0], [9, 9], [30, 34], [36, 44], [63, 80]], act: [12, 31], cost: 20, off: 1, blunt: 1, crush: 1, follows: 1, weight: 1.3, shove: 1.4, shoveN: 16, shake: 80, rest: 600, rec: .5, when: (d, me, g) => d > 1.6 && d < 3.1 ? 16 + 8 * Duel.ripe(g) : -20 },
    boot: { soon: 300, k: 'atk', line: 'mid', warp: [[0, 0], [10, 16], [15, 25], [21, 34], [46, 72]], act: [12, 17], cost: 13, off: 1, blunt: 1, crush: 1, follows: 1, weight: .5, shove: 1.05, shake: 54, rest: 480, rec: .8, when: (d, me, g) => d < 2.4 ? 46 + 8 * Duel.ripe(g) : -20 },
  },
  extra(I, def) {
    const D = Math.PI / 180, K = (b, o) => Object.assign({}, b, o), mv = def.moves, G = def.poses.guard, dir = a => [Math.cos(a * D), Math.sin(a * D), 0], pl = a => ({ dF: dir(a), bF: dir(a + 90) }), ang = (L, t) => { let i = 0; while (i < L.length - 2 && t >= L[i + 1][0]) i++; const [a, u] = L[i], [b, v] = L[i + 1], r = Math.min(1, Math.max(0, (t - a) / (b - a))); return u + (v - u) * r * r * (3 - 2 * r); }, mk = (keys, blade, more) => Object.assign({ ticks: keys[keys.length - 1][0], pose: t => K(I.playKeys(keys, t), pl(ang(blade, t))) }, more), f = (q, x) => [q[0] + x, 0, q[2]];
    const T = 2.1, load = K(G, { px: -.08, py: .655, lean: 22, hF: [.30, .88, .06] }), run = (x, a, b, o) => K(G, Object.assign({ px: x, py: .665, lean: 40, cyaw: 14, head: 4, hF: [.30, .80, .06], fF: f(G.fF, a), fB: f(G.fB, b) }, o)), E = run(T, T, T, { py: G.py, lean: G.lean, cyaw: G.cyaw, head: G.head, hF: G.hF });
    mv.ram = mk([[0, G, 's'], [9, load, 'a'], [18, run(T * .42, T * .55, 0), 'l'], [27, run(T * .80, T * .55, T * .85), 'l'], [35, run(T, T, T * .9, { lean: 45, py: .64 }), 'o'], [46, run(T + .06, T, T, { lean: 47, py: .635, head: 12 }), 's'], [76, E, 's'], [82, E, 's']], [[0, 50], [10, 74], [40, 78], [76, 50], [82, 50]], { hit: 28, travel: T });
    Duel.edges(def, 'ram', J => { const s = J.shL, e = J.elL; return { c0: [s[0] + .06, s[1] + .08, 0], c1: [e[0] + .16, e[1] - .05, 0] }; });
    const B = 1.15, up = K(G, { px: .55, py: .74, lean: 2, hF: [.30, .98, .06], fF: [1.12, .42, -.04], fB: [-.62 + B, 0, .16], rF: 10 }), pass = K(G, { px: .24, py: .72, lean: 8, fB: [-.10, .09, .16] }), plant = K(G, { px: .46, py: .72, lean: 8, fB: [-.62 + B, 0, .16] }), Z = K(G, { px: B, fF: f(G.fF, B), fB: f(G.fB, B) }), out = K(up, { px: B - .06, py: .75, lean: -8, head: -4, hF: [.26, .98, .06], fF: [B + .80, .64, -.04], rF: 62 });
    mv.boot = mk([[0, G, 's'], [5, pass, 'l'], [10, plant, 'l'], /* the back foot comes up beside the front one and is planted; only then does the other leave the ground */ [15, up, 's'], [18, K(up, { px: .72, fF: [1.3, .48, -.04], rF: 24 }), 'a'], [25, out, 'o'], [33, K(out, { px: B - .08 }), 's'], [50, K(Z, { py: .71, lean: 18, fF: [B + .64, .02, -.04] }), 's'], [70, Z, 's'], [76, Z, 's']], [[0, 50], [18, 70], [33, 76], [66, 50], [76, 50]], { hit: 24, travel: B });
    Duel.edges(def, 'boot', J => ({ c0: [J.ankL[0] - .10, J.ankL[1] - .12, 0], c1: [J.ankL[0] + .10, J.ankL[1] + .16, 0] }));
  },
});

/* fighters/giant/injury.js */
(function () {
'use strict';
/* The armoured giant wounded. armour: 0 bare to 1 iron, for each place a blade can land; the drawing shows plate on helmet, trunk, shoulders, forearms and shins, and cloth or cord at the face, throat, elbows and behind the skirt. */
/* laid over every move: the near arm hangs dead from the shoulder and the sword droops in the far fist; or the near leg is towed behind him (engine/limp.js) */
const H = 2.4 / 1.75, arm = (q, t, m) => { const c = Duel.calm(m, q); return Duel.slack(Duel.lay(q, { lean: 8 + 5 * c, head: 5 + 4 * c, hF: [-.02, -.13 - .05 * c, 0], sF: -14 - 14 * c, py: -.015 }), t, m); };
const leg = (q, t, n, m) => { const c = Duel.calm(m, q); return Duel.lay(Duel.lameLeg(q, t, n, m, H, { px: .10, lean: 13, tip: -44 }), { hF: [-.09, -.05 - .06 * c, 0], sF: -6 - 10 * c }); }, fold = { py: -.04, lean: 22, head: 10, hF: [-.04, -.24, 0], sF: -30 };
Duel.injury('giant', {
  dead: 'R', /* the arm that hangs */
  armour: { head: .62, neck: .3, torso: .58, upperarm: .5, forearm: .4, thigh: .38, shin: .52 },
  postures: {
    arm: { slow: 1.25, drag: 1.1, adj: (q, t, n, m) => arm(q, t, m), moves: { idle: {}, greatCut: { heavy: 0 }, sweep: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    armleg: { slow: 1.45, drag: 1.7, adj: (q, t, n, m) => arm(leg(q, t, n, m), t, m), moves: { idle: {}, greatCut: { heavy: 0 }, sweep: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    leg: { slow: 1.18, drag: 1.7, adj: leg, moves: { idle: {}, greatCut: {}, lunge: {}, parryHigh: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    body: { slow: 1.2, drag: 1.35, adj: q => Duel.lay(q, fold), moves: { idle: {}, greatCut: {}, sweep: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
  } });
})();

/* fighters/giant/seppuku.js */
/* The giant's last act. He comes down on both knees like a wall, lays the great sword before him, takes a short blade in both fists, and does not fall: he sinks into his armour and stays there with his head down.
   seppukuArm: the same with his near arm hanging. */
(function () {
'use strict';
const act = (I, def, one) => {
  const K = (b, o) => Object.assign({}, b, o), D = I.D, H = 2.4 / 1.75, G = def.poses.guard, P = def.moves.kneel.pose(40), LET = 124, line = a => ({ dF: [Math.cos(a * D), Math.sin(a * D), 0], bF: [-Math.sin(a * D), Math.cos(a * D), 0] });
  const E = { eF: [-.3, -1, -.4], eB: [-.7, -1, .5] }, knees = K(P, Object.assign({ py: .49, lean: 18, head: 14, hF: [.44, .60, .06] }, E)), sit = K(knees, { py: .47, lean: 6, head: 8, hF: [.42, .50, .06] });
  const lay = K(sit, { py: .43, lean: 66, head: -6, hF: [.60, .07, .06] }), calm = K(sit, { lean: 3, head: 2, hF: [.30, .46, .06] }), take = K(sit, { lean: 8, head: 16, hF: [.22, .47, .06] }), show = K(sit, { lean: 4, head: 6, hF: [.42, .66, .06] }), bow = K(show, { lean: 9, head: 24, hF: [.40, .62, .06] });
  const turn = K(show, { lean: 7, head: 12, hF: [.52, .60, .06] }), aim = K(show, { lean: 5, head: 12, hF: [.55, .50, .06] }), breath = K(aim, { lean: 1, head: -6 }), into = K(aim, { lean: 11, head: 14, hF: [.37, .47, .06] }), deep = K(into, { lean: 20, head: 8, hF: [.34, .46, .06] }), sink = K(deep, { py: .455, lean: 30, head: 30, hF: [.36, .42, .06] }), dead = K(sink, { py: .43, lean: 42, head: 48, hF: [.38, .37, .06] });
  const m = I.flow([[0, G], [30, K(knees, { py: .47, lean: 24 })], [44, knees], [78, sit], [112, lay], [LET + 6, lay], [160, calm], [172, take], [180, take], [206, show], [230, bow], [264, bow], [284, turn], [304, aim], [320, breath], [346, breath], [360, into, { e: 'a' }], [376, deep, { e: 'o' }], [418, K(deep, { lean: 19, head: 18 })], [464, sink], [490, dead, { e: 'a' }], [498, K(dead, { py: .435, lean: 40 }), { e: 'o' }], [508, dead], [530, dead]], { hold: 1, once: 1 }), go = m.pose;
  const ramp = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (L, t) => { let i = 0; while (i < L.length - 2 && t >= L[i + 1][0]) i++; return L[i][1] + (L[i + 1][1] - L[i][1]) * ramp(L[i][0], L[i + 1][0], t); };
  const SW = [[0, 50], [30, 4], [78, -6], [112, 0], [530, 0]], KN = [[172, 20], [206, 84], [264, 87], [304, 179], [530, 180]];
  let at = null; m.pose = t => { const q = go(t); q.last = 1; Object.assign(q, line(mix(SW, t))); if (t >= LET) { at = at || I.skeleton(Object.assign(go(LET), line(0), one ? { slack: [0, 20, 1] } : {}), def.sheet); const g = one ? at.grip : at.gR, u = Math.min(1, (t - LET) / 12); q.laid = [g[0], g[1] + (.05 - g[1]) * u * u, 0, ramp(LET, LET + 14, t)]; const a = t < 172 ? 20 * ramp(LET, 160, t) : mix(KN, t); q.fists = [a, 1 - 2 * ramp(272, 298, t)]; Object.assign(q, line(a)); }
    if (t >= 174) q.knife = [q.fists[0], ramp(176, 202, t), .19 * ramp(264, 292, t), q.fists[1]]; if (t >= 348) q.within = .30; if (one) { q.limp = 1; q.slack = [4 + .2 * q.lean, 18 + .2 * q.lean, 1]; } return q; };
  m.fitted = 1; return m; };
Duel.last('giant', { pick: f => f.d.wound && /^arm/.test(f.d.wound) ? 'seppukuArm' : 'seppuku', extra(I, def) { def.moves.seppuku = act(I, def, 0); def.moves.seppukuArm = act(I, def, 1); },
  moves: { seppuku: { ticks: 530, in: 356, dies: 488, belly: .4 }, seppukuArm: { ticks: 530, in: 356, dies: 488, belly: .4 } } });
})();

/* engine/injury.js */
/* The Sword Saint: what a blow does to a body, and what the wound does to the man. Loaded before sim.js. No drawing in here.

   judge() is asked once for every blow that lands. Nothing bounces off: armour only lowers the chance that a blow kills or injures.
     force   weight behind the edge x speed of the blade at the very point that touches him (metres a second), against REF, a full cut by a grown man with a long sword
     line    how squarely the edge meets him (a cut), or how straight the point goes in (a thrust); a flat or sliding blade does little
     depth   how far into the limb or trunk the blade goes on the drawing, against its thickness
     armour  0 bare to 1 iron at that exact spot, from fighters/<id>/injury.js. A point finds the gaps, a weight does not care much, and a man standing open shows the gaps
   These give `hurt` (0 to about 3) and from it the chances. One roll of the duel's own dice (s.seed) decides, so the same seed always gives the same duel.
     graze   it cuts and bleeds and shakes him, but he fights on as before. Each graze makes the next injury likelier
     injury  arm, leg or trunk is hurt for the rest of the duel: he takes up a wounded sheet (d.forms) with other postures, fewer moves and slower ones
     maim    a very deep one: counts as two
     death   a clean blow to the head, neck or trunk: always when it is bare, often through armour, and nearly always the second time at the same place. Never arm or leg unless he can no longer defend himself
   Every answer carries `why`: all these numbers and a sentence. */
(function (G) {
'use strict';
const D = G.Duel, REF = 16, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NAME = { head: 'head', neck: 'neck', torso: 'trunk', upperarm: 'upper arm', forearm: 'forearm', hand: 'hand', thigh: 'thigh', shin: 'shin', foot: 'foot' };
/* the dice. Imagined duels (no seed) get dice of their own, so a mind never learns what the real ones will say */
const roll = s => { const n = s.dice = (s.dice || 0) + 1; return D.rng((s.seed === undefined ? 90001 + s.t * 131 : s.seed * 7 + 13) + n * 7919)(); };
const map = d => { const x = D.injuries[d.id]; if (x) return x.armour; const a = [0, .2, .45, .75][d.armour] || 0; return { head: a, neck: a * .5, torso: a, upperarm: a * .8, forearm: a * .7, thigh: a * .7, shin: a * .8 }; };

/* hit = { spot, zone, speed, weight, line, depth (0..1), point, blunt, bare (cannot defend himself), open, leaving, cover (below 1 while he charges behind something) } */
function judge(s, V, hit) {
  const small = hit.blunt && hit.weight < 1; const M = map(V.d), spot = M[hit.spot] === undefined ? { hand: 'forearm', foot: 'shin' }[hit.spot] : hit.spot, iron = M[spot] || 0, armour = iron * (hit.blunt ? .5 : hit.point ? .8 : 1) * (hit.bare ? .35 : hit.open ? .7 : 1);
  const force = hit.weight * hit.speed / REF, hurt = clamp(force * (.25 + .75 * hit.line) * (.35 + .9 * hit.depth) * (hit.leaving ? .6 : 1), 0, 3) * (1 + .15 * (V.nicks || 0));
  const through = hurt * (1 - armour), r = roll(s), vital = hit.zone === 'head' || hit.zone === 'torso';
  /* chance that it injures at all, that it is grave, and that it kills */
  let pInjury = hit.bare && iron < .1 ? 1 : clamp(1 - Math.exp(-2.6 * through), .04, .97), pGrave = hit.spot === 'hand' || hit.spot === 'foot' ? 0 : clamp((through - 1) * .2, 0, .2);
  /* what looks deadly is deadly: a clean blow to the head, neck or trunk kills. Clean: it goes in, and comes with the edge or the point. Only armour gives him a chance, once at each place, and what it stops still injures him */
  let pDeath = 0; const again = hit.zone === 'head' && V.skull && hit.depth >= .12, clean = vital && !small && (again || hit.depth >= (hit.spot === 'neck' ? .45 : .3) && (hit.depth >= .5 && !hit.blunt || force * (.25 + .75 * hit.line) >= (hit.point ? .2 : .4)));   // a blade seen deep in him needs no more speed
  if (clean) { const at = hit.zone === 'head' ? 'skull' : 'trunk'; pDeath = hit.bare ? 1 : (hit.blunt || hit.dull || hit.firm) && at === 'trunk' ? (V[at] ? .97 : .35) /* a crushed chest, or one arrow in a man built like these: the first may leave him standing */ : iron <= .2 ? 1 : V[at] ? .97 : clamp(.85 - .75 * armour, .2, .8); pInjury = 1; V[at] = (V[at] || 0) + 1; }
  else if (vital && hit.bare) pDeath = clamp(1.8 * (1 - Math.exp(-through)), 0, .97);   // he cannot defend himself any more
  if (small && !hit.bare) pInjury *= hit.open ? .55 : .3;   // a thrown iron weight, a kick or a shaft staggers more than it wounds; a hammer is another matter
  if (hit.cover && !hit.bare) { pDeath *= hit.cover; pInjury *= hit.cover; }   // he charges behind his shoulder or his weapon
  const res = hit.end || r < pDeath || hit.bare && !vital && r < pInjury ? 'death' : r < Math.max(pInjury, pDeath) ? (!vital && r < pInjury * pGrave ? 'maim' : 'injury') : 'graze';
  return { res, why: { spot: hit.spot, speed: +hit.speed.toFixed(1), force: +force.toFixed(2), line: +hit.line.toFixed(2), depth: +hit.depth.toFixed(2), armour: +iron.toFixed(2), chance: +pInjury.toFixed(2), death: +pDeath.toFixed(2), roll: +r.toFixed(2), say: s.seed === undefined ? '' : tell(res, hit, iron, force) } };
}
function tell(res, h, iron, force) { const where = NAME[h.spot], how = force > 1.3 ? 'A crushing blow' : force > .7 ? 'A full blow' : force > .4 ? 'A quick blow' : 'A light touch', q = h.line < .5 ? ', badly angled' : '', dp = h.depth > .7 ? (res === 'graze' ? '' : ', deep') : h.depth < .3 ? ', barely in' : '', a = iron > .6 ? ' through heavy armor' : iron > .25 ? ' through light armor' : ''; return `${how} to the ${where}${a}${q}${dp}: ${{ graze: h.depth > .7 ? 'it misses anything vital' : 'only a graze', injury: 'it injures', maim: 'it cripples', death: 'it kills' }[res]}.`; }

/* the wounded sheet he now fights with, or undefined when he has none */
function posture(f) { const F = f.d.forms, base = f.d.wound ? f.d.base : f.d.stance ? '' : f.d.form, key = f.legs && f.arms ? ['armleg', 'leg', 'arm'] : f.legs ? ['leg'] : f.arms ? ['arm'] : f.body ? ['body'] : []; for (const k of key) { const n = base ? base + '_' + k : k; if (F[n] && F[n].mv.idle) return n; const y = (D.injuries[f.d.id].yields || {})[k]; if (y && F[y]) return y; } return undefined; }
/* yields: { arm: 'dagger_arm' }: with this wound he cannot hold what he fights with, and takes up that sheet instead. The first moment of it is the move `lost` */

/* ---------- what it means to the mind ---------- */
/* how much worse off he is, in the points brain.js counts with */
const worth = f => 27 * (f.legs + f.arms + f.body) + 5 * Math.min(4, f.nicks || 0) + (f.legs > 1 ? 45 : 0) + (f.arms ? 6 : 0) + (f.legs === 1 ? 8 : 0);
/* a hurt man waits behind his guard for one good blow; a dying man has nothing left to save. Against a hurt man: press him, and quickly while he can still not get away */
function mood(me, opp) { const a = me.legs + me.arms + me.body, b = opp.legs + opp.arms + opp.body; const last = a >= 3; return { attack: (last ? 9 : -4 * a) + 5 * b, wait: last ? 0 : Math.max(0, 1 + .45 * a - .55 * b), room: a && !last && !b ? .25 : 0 }; }
/* he says so, once for each change */
function remark(me, opp, seen) { const k = [me.legs, me.arms, me.body, opp.legs, opp.arms, opp.body].map(n => n ? 1 : 0).join(''); if (seen.k === k) return ''; const was = seen.k || '000000'; seen.k = k; const n = i => k[i] === '1' && was[i] === '0'; return n(1) ? 'The arm is dead. The other one, then.' : n(0) ? 'The leg will not hold. Let him come to me.' : n(2) ? 'Deep. Breathe. One good cut left.' : n(3) ? 'He is lame. Press him.' : n(4) ? 'He has one arm. Now.' : n(5) ? 'He folds. Do not let him rest.' : ''; }
G.Injury = { judge, posture, worth, mood, remark, roll };
})(typeof window !== 'undefined' ? window : globalThis);

/* engine/chain.js */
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

/* engine/sim.js */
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

/* engine/brain.js */
/* The Sword Saint: the fighters' minds. The same brain drives every fighter; only the sheet differs.
   1. It sees its opponent late (reaction time), and a feint looks like the real cut.
   2. It keeps a running picture of the opponent's habits.
   3. For each thing it could do now, it plays the next second and a half forward several times against that picture, and takes what turns out best. */
(function (G) {
'use strict';
const S = G.Sim, J = G.Injury, PARRY = { high: 'parryHigh', mid: 'parryMid', low: 'parryLow' }, AWAY = 1.9; // AWAY: how far past the blade's reach a body is safe
/* a blow that kills is watched for: one to the head begins with raised arms and is seen soonest, one to the trunk sooner than one to the legs */
const sight = (d, m) => m.k === 'atk' && !m.shot && WARY[m.line] ? Math.round(d.react * WARY[m.line]) : d.react, WARY = { high: .3, mid: .6 };
const TOUCH = .25; // a blade reaches this much further than its tip, because bodies are thick

/* Quick instinct used inside the imagined futures, for both sides. h = habits of the fighter being moved. */
function instinct(f, o, h, r, w) {
  const mv = f.d.mv; if (S.canChain(f)) { if (mv.cross && r() < h.chain * .15) S.begin(f, o, 'cross'); return; }
  const fr = S.free(f); if (!fr && !S.canStep(f)) return;
  const dist = Math.abs(S.place(o) - S.place(f)), om = S.move(o);
  /* an arrow in the air, or about to be: strike it down or go under it */
  const sh = w && w.shots.length && w.shots.find(q => (q.vx > 0) === (f.x > q.x)); if (sh || om.shot && o.t < om.act[0] && o.t > f.d.react) { const left = sh ? (Math.abs(f.x - sh.x) - .3) / S.SPEED : om.act[0] - o.t + (dist - 1.2) / S.SPEED, line = sh ? sh.line : om.line;
    if (f.plan !== 'arrow') { f.plan = 'arrow'; const q = r(); f.how = mv[PARRY[line]] && q < h.parry[line] ? 'p' : q < h.parry[line] + h.evade ? 'e' : 'n'; f.when = 8 + (r() - .5) * 2 * f.d.slip; }
    if (left < 40) { if (f.how === 'p') { if (left <= f.when) S.begin(f, o, PARRY[line]); return; } if (f.how === 'e') { if (left <= 12 && fr) S.begin(f, o, 'rollF') || S.begin(f, o, 'rollB'); return; } } }
  else if (om.k === 'atk' && !om.shot && o.t < om.act[1] && !o.done) {
    if (o.t < sight(f.d, om) || dist > om.reach + TOUCH + .1) return;
    if (f.plan !== o.n) { f.plan = o.n; const q = r(); f.how = om.crush ? (q < .3 + h.evade ? 'e' : 'n') : mv[PARRY[om.line]] && q < h.parry[om.line] ? 'p' : q < h.parry[om.line] + h.evade ? 'e' : 'n'; f.when = 6 + (r() - .5) * 2 * f.d.slip; }
    const left = om.act[0] - o.t;
    if (f.how === 'p') { if (left <= f.when) S.begin(f, o, PARRY[om.line]); } else if (f.how === 'e') { if (left <= 12) S.begin(f, o, mv.rollB && r() < h.roll ? 'rollB' : 'dashB') || S.begin(f, o, 'stepB'); } else if (fr && r() < .08) S.begin(f, o, f.d.attacks[r() * f.d.attacks.length | 0]);
    return;
  }
  f.plan = null; for (const n of f.d.switches) if (mv[n].when(dist, f, o) > 0 && r() < .15) { S.begin(f, o, n); return; }
  if (S.isOpen(o)) { const left = S.left(o); let best = null, bv = 0;
    for (const n of f.d.attacks) { const m = mv[n]; if (dist < m.reach + TOUCH * .5 && m.wind <= left + 2) { const v = 3 - m.wind * .04 + r(); if (v > bv) { bv = v; best = n; } } }
    if (best) { S.begin(f, o, best); return; } if (!f.d.keep && dist > f.d.far) S.begin(f, o, dist > f.d.far + .5 && mv.dashF ? 'dashF' : 'stepF'); return; }
  if (r() < h.attack * .05) { const n = f.d.attacks[r() * f.d.attacks.length | 0]; if (n && dist < mv[n].reach + TOUCH) { S.begin(f, o, n); return; } }
  if (r() < .08) { if (!f.d.keep && dist > f.d.want + .1) S.begin(f, o, 'stepF'); else if (dist < f.d.want - .95) S.begin(f, o, 'stepB'); }
}

class Brain {
  constructor(d, seed, opt) {
    this.d = d; this.r = G.Duel.rng(seed); this.seen = []; this.next = 0; this.quiet = 0; this.sims = (opt && opt.sims) || 6;
    const k = d.def.points.skill * .03; // first guess about any stranger; learned from there
    this.h = { parry: { high: .4, mid: .4, low: .3 }, evade: .3, roll: .3, attack: .6, chain: .4 };
    this.me = { parry: { high: .5 + k, mid: .5 + k, low: .4 + k }, evade: .32, roll: .3, attack: .5 + d.temper.aggression * .5, chain: .5 };
    this.lines = { high: 1, mid: 1, low: 1 }; this.prev = null; this.thought = null; this.used = {};
    /* the mood of the day: in one duel he trusts his thrust, in the next his low cut */
    this.taste = {}; for (const k in d.forms) for (const n in d.forms[k].mv) if (d.forms[k].mv[n].k === 'atk') this.taste[n] = (this.r() - .5) * 20;
  }
  learn(o, me) { // watch what they actually do
    const m = S.move(o), mm = S.move(me), ema = (k, v, a) => k + (v - k) * a, H = this.h;
    if (o.act !== this.prev) {
      if (m.k === 'atk') { this.lines[m.line]++; H.attack = ema(H.attack, 1.2, .1); }
      if (mm.k === 'atk') { if (m.k === 'parry') { H.parry[m.line] = ema(H.parry[m.line], .9, .28); H.evade = ema(H.evade, .15, .15); } else if (m.travel < 0) { H.evade = ema(H.evade, .75, .25); H.parry[mm.line] = ema(H.parry[mm.line], .1, .2); H.roll = ema(H.roll, m.k === 'roll' ? .9 : .1, .3); } }
    }
    H.attack *= .9995; this.prev = o.act;
  }
  perceive(o) { // the opponent as he was `react` ticks ago
    this.seen.push(S.clone(o)); if (this.seen.length > this.d.react + 1) this.seen.shift();
    const L = this.seen.length - 1, early = sight(this.d, S.move(o)), i = early < this.d.react && !o.br && o.t >= early ? Math.max(0, L - early) : 0, g = S.clone(this.seen[i]), m = S.move(g); if (m.looks && g.t < m.shows && g.d.mv[m.looks]) g.act = m.looks; return [g, L - i];
  }
  value(me, o) {
    if (o.dead && !me.dead) return 100; if (me.dead) return -112; const dist = Math.abs(S.place(o) - S.place(me));
    let v = J.worth(o) - J.worth(me) * 1.05;
    const near = dist < me.d.far + .3, danger = dist < o.d.far + .3;
    if (S.isHelpless(o)) v += near ? 14 : 4; else if (S.isOpen(o)) v += near ? 6 : 1; if (S.isHelpless(me)) v -= danger ? 18 : 6; else if (S.isOpen(me)) v -= danger ? 7 : 2;
    v += (me.breath - o.breath) * .05 + (me.poise - o.poise) * .11 - (me.breath < 22 ? 7 : 0) - (me.d.keep ? Math.max(0, me.d.want - dist) : Math.abs(dist - me.d.want)) * 3 - (me.d.keep ? 0 : Math.max(0, dist - 4) * 6 + (o.d.keep ? Math.max(0, dist - 2.4) * 5 : 0) /* give a shooter no room */); if (Math.abs(me.x) > S.ARENA - 1) v -= 5; return v;
  }
  think(s, me, opp) { if (G.Last && (G.Last.on(me) || G.Last.on(opp))) return;
    this.learn(opp, me); const [g, lag] = this.perceive(opp); this.quiet++; const chain = S.canChain(me), fr = S.free(me), walking = S.canStep(me); if (fr && this.strode) this.next = s.t; this.strode = S.move(me).k === 'step';   // one stride runs into the next
    const up = S.move(g); if (up.k === 'atk' && WARY[up.line] && !up.shot && this.alarm !== g.n) { this.alarm = g.n; this.next = s.t; }   // and he answers it at once
    /* who cannot roll strikes arrows down: he watches her fingers, not the arrow, and is ready as it comes */
    const sm = S.move(opp); if (me.d.def.shaft && sm.shot && !opp.br && !me.dead) { const at = (sm.looses || [sm.act[0]]).findIndex(t => t >= opp.t), k = opp.n + ':' + at; if (at >= 0) { const line = sm.lines ? sm.lines[at] : sm.line, p = me.d.mv[PARRY[line]], left = (sm.looses ? sm.looses[at] : sm.act[0]) - opp.t + (Math.abs(S.place(opp) - S.place(me)) - 1) / S.SPEED; if (p && left <= p.act[0] + 5 && left >= p.act[0] && this.shaft !== k) { this.shaft = k; if (this.r() < .95 && S.begin(me, opp, PARRY[line])) return; } } }
    if (this.job && !me.dead && !opp.dead) { const j = this.job; if (j.n === me.n && j.g === g.n) { this.weigh(j, s, me, opp); return; } this.job = null; this.next = s.t; }   // still weighing, unless one of them has begun something new
    if (me.dead || opp.dead || !(fr || chain || S.canStep(me)) || s.t < this.next) return;
    const d = me.d, now = S.clone(g); for (let i = 0; i < lag; i++) S.advance(now); const om = S.move(now), air = s.shots.find(q => (q.vx > 0) === (me.x > q.x)), threat = !!air || om.k === 'atk' && now.t < om.act[1], line = air ? air.line : om.line;
    /* he is on his knees and will not rise: walk up and end it */
    if (fr && S.move(opp).hold && !opp.dead) { this.next = s.t + 8; const far = Math.abs(opp.x - me.x), l = d.attacks.filter(n => d.mv[n].line !== 'low' && far < d.mv[n].reach + .2 && !(this.missed || {})[n] && S.can(me, opp, n)); if (this.quiet < 24) return; if (!d.attacks.length) { for (const n of d.switches) if (d.mv[n].when(9, me, opp) > 0 && S.begin(me, opp, n)) return; return; } if (!l.length) { this.missed = {}; S.begin(me, opp, 'stepF') || S.begin(me, opp, d.attacks[0]); return; } const cuts = l.filter(n => !d.mv[n].point), n = cuts.length && this.r() < .85 ? cuts[this.r() * cuts.length | 0] : l[this.r() * l.length | 0]; if (S.begin(me, opp, n)) { this.quiet = 0; (this.missed = this.missed || {})[n] = 1; this.note(n, d.mv[n], now, s.t); } return; }
    if (!fr && !chain && !threat && !walking) return; this.next = s.t + (threat || S.isOpen(now) || chain ? 2 : 6);
    const dist = Math.abs(S.place(now) - S.place(me)), list = ['wait']; for (const n in d.mv) { const m = d.mv[n]; if (m.k === 'show' || m.k === 'stun' || m.k === 'dead' || m.k === 'idle' || !S.can(me, now, n)) continue; if (m.k === 'parry' && !(threat && line === m.line && !om.crush)) continue; if (m.k === 'atk' && !m.chain && dist > m.reach + TOUCH + .75) continue; if (m.k === 'feint' && (threat || dist > d.far + .8)) continue; list.push(n); }
    const mood = J.mood(me, now), H = 84, calm = S.isOpen(now) || chain ? 0 : mood.wait * 90 * d.temper.patience * Math.max(0, 1 - (s.t - s.last) / (150 + 260 * d.temper.patience)); let steps = 0;
    /* one future of a move, and what a move is worth when its futures average out at a number */
    const play = (n, k) => { const w = { t: k, a: S.clone(me), b: S.clone(now), ev: [], shots: s.shots, over: 0, last: 0 }, A = w.a, B = w.b; A.plan = B.plan = null; if (n !== 'wait') S.begin(A, B, n); let t = 0; const hold = n === 'wait' ? 6 : 0;
      for (; t < H && !w.over; t++) { if (t >= hold) instinct(A, B, this.me, this.r, w); instinct(B, A, this.h, this.r, w); S.step(w, false); }
      steps += t; const v = this.value(A, B); return Math.abs(v) >= 100 ? v * (1 - .25 * t / H) : v; };
    const worth = (n, mean) => { let v = mean + (this.r() - .5) * d.noise; const m = d.mv[n];
      if (m && calm && (m.k === 'atk' || m.k === 'feint' || m.travel > 0)) v -= calm * (m.k === 'step' ? .05 : 1);
      if (m && (m.k === 'atk' || m.k === 'feint')) v += mood.attack + (Math.min(16, this.quiet * .055) + Math.max(0, Math.min(40, (this.quiet - 900) * .06)) /* nor circles for ever */) * d.temper.aggression - (this.used[n] || 0) * 2.4 + (this.taste[n] || 0);
      if (m && mood.room && this.quiet < 300 && m.travel && dist < now.d.far + .3) v += m.travel < 0 ? 5 : -5;   // hurt, he keeps out of reach
      if (m && m.when) v += m.when(dist, me, now);
      if (m && m.travel > 0 && !d.keep && this.quiet > 420) v += Math.min(30, (this.quiet - 420) * .08);   // nobody waits for ever
      if (m && m.travel) v -= (m.k === 'step' ? -1.2 * this.r() * (calm ? 1 : .2) /* he keeps moving, feeling for the distance */ : 2.5) + (this.used[n] || 0) * (m.k === 'step' ? .15 : 2.4);
      return v; };
    if (Brain.lean) { this.job = { n: me.n, g: g.n, now, left: list.map(n => ({ n, sum: 0, k: 0 })), need: Math.ceil(this.sims / 2), i: 0, play: (n, k) => { const was = steps; const v = play(n, k); return [v, steps - was]; }, worth, room: (threat || chain || S.isOpen(now) ? 800 : 300) * Brain.lean }; this.weigh(this.job, s, me, opp); return; }
    let best = 'wait', bv = -1e9; for (const n of list) { let sum = 0; for (let k = 0; k < this.sims; k++) sum += play(n, k); const v = worth(n, sum / this.sims); if (v > bv) { bv = v; best = n; } }
    this.choose(best, now, s, me, opp);
  }
  /* for a weak processor (Brain.lean, from 0 to 1, is the size of a helping): the same weighing in small helpings, one a tick. After half of the futures only the better half of the moves is looked at further */
  weigh(j, s, me, opp) {
    for (let spent = 0; spent < j.room;) { const o = j.left[j.i]; if (o.k < j.need) { const [v, n] = j.play(o.n, o.k++); o.sum += v; spent += n || 1; } if (o.k < j.need) continue; if (o.v === undefined || j.last) o.v = j.worth(o.n, o.sum / o.k); if (++j.i < j.left.length) continue;
      j.left.sort((a, b) => b.v - a.v); if (j.last || j.need >= this.sims) { this.job = null; this.choose(j.left[0].n, j.now, s, me, opp); return; } j.left.length = Math.ceil(j.left.length / 2); j.need = this.sims; j.last = 1; j.i = 0; }
  }
  choose(best, now, s, me, opp) { const d = me.d;
    for (const k in this.used) this.used[k] *= .985;
    if (best !== 'wait' && S.begin(me, opp, best)) { this.used[best] = (this.used[best] || 0) + 1; const m = d.mv[best]; if (m.k === 'atk') this.quiet = 0; this.note(best, m, now, s.t); }
    const w = J.remark(me, opp, this.said = this.said || {}); if (w) this.thought = { w, t: s.t };
  }
  note(n, m, g, t) { // plain words for what just drove the choice
    const H = this.h, L = ['high', 'mid', 'low'], fav = L.slice().sort((a, b) => H.parry[b] - H.parry[a]), top = fav[0], om = S.move(g), sum = this.lines.high + this.lines.mid + this.lines.low, often = L.slice().sort((a, b) => this.lines[b] - this.lines[a])[0], word = { high: 'high', mid: 'middle', low: 'low' }; let w = '';
    if (m.k === 'atk') w = S.isHelpless(g) ? 'Finish it.' : m.chain ? 'Do not let him settle.' : S.isOpen(g) ? 'He is open. Now.' : om.raised && S.inWind(g) ? 'His arms are up. Go under.' : H.parry[top] > .55 && m.line !== top ? `He guards the ${word[top]} line. Go ${word[m.line]}.` : H.evade > .5 ? 'He gives ground. Reach further.' : this.quiet > 200 ? 'Enough waiting.' : m.point ? 'Straight through.' : { high: 'Test his high guard.', mid: 'Cut through the middle.', low: 'Take his legs.' }[m.line];
    else if (m.k === 'feint') w = 'Show him the great cut. Hold it.'; else if (m.k === 'parry') w = sum > 6 && this.lines[often] / sum > .45 && often === m.line ? `The ${word[m.line]} cut again. Turn it aside.` : `${word[m.line][0].toUpperCase() + word[m.line].slice(1)} line. Turn it aside.`; else if (m.k !== 'step' && m.travel < 0) w = 'Out of reach.'; else if (m.k === 'roll') w = 'Inside his blade.';
    if (m.say) w = m.say; if (g.d.def.she) w = w.replace(/\bHe\b/g, 'She').replace(/\bHis\b/g, 'Her').replace(/\bhis\b/g, 'her').replace(/\b(him)\b/g, 'her').replace(/\bhe\b/g, 'she');
    if (w) this.thought = { w, t };
  }
}
G.Brain = Brain;
})(typeof window !== 'undefined' ? window : globalThis);

/* engine/footwork.js */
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

/* engine/limp.js */
/* Baking only: draws a wounded man. Each posture of fighters/<id>/injury.js is laid over the moves he already has, so every drawn move gets a wounded twin called <move>_<posture>.
   posture.adj(q, t, move, m) returns the changed pose; posture.draw(I, def) may give whole new moves instead (a one-handed cut, a limping step).
   Every twin starts and ends in the same wounded guard, because the same change is laid over the guard itself. */
(function (G) {
'use strict';
const D = G.Duel;
const RAD = Math.PI / 180, rot = (v, a) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
/* ---- shared by all wounded sheets ---- */
const num = v => typeof v === 'number', wave = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const memo = new WeakMap(), once = (m, key, make) => { let c = memo.get(m); if (!c) memo.set(m, c = {}); return c[key] || (c[key] = make()); }, every = (m, f) => Array.from({ length: m.ticks + 1 }, (_, t) => f(m.pose(t), t));
/* The lame leg. It is the rear one, and he tows it: the toes stay where they are until the leg is stretched, then they are dragged after the hips; going back they are pushed along.
   m: the healthy move. foot: the length of the leg, how high the ankle is over the toes and how far the hip lies behind the ankle, and unit: metres to one of his pose numbers (D.footOf(rB) for bodies made of numbers). read(q): [place of the hips, height of the hips], as the wounded pose will have them. Returns how far from the start the toes are at every tick. h: his size, 1 for 1.75 m */
D.footOf = tip => { const a = -tip * Math.PI / 180, lift = .208 * Math.sin(a) + .085 * Math.cos(a), back = .234 - .208 * Math.cos(a) + .085 * Math.sin(a); return { len: .825, lift, back }; }; /* where the ankle is, over toes on the ground */
D.tow = (m, name, h, foot, read) => once(m, 'tow' + name, () => { const { len, lift, back } = foot; const P = every(m, read), T = m.ticks, far = y => Math.sqrt(Math.max(.05, len ** 2 - (Math.max(.3, y) - lift) ** 2)) * h + back * h, x = [P[0][0] - .94 * far(P[0][1])], d0 = P[0][0] - x[0], end = x[0] + (m.travel || 0) / (foot.unit || 1);
  for (let t = 1; t <= T; t++) { const [p, y] = P[t], most = far(y); x.push(Math.min(Math.max(x[t - 1], p - most), p - .72 * d0)); }
  const miss = m.loop ? 0 : end - x[T], from = T * .45; return x.map((v, t) => v + miss * wave(from, T, t)); });
/* The slack arm: a pendulum of two parts on a moving shoulder. shoulder(q): where the shoulder is, in metres. Returns [upper arm, forearm] in degrees from straight down for every tick; it starts and ends at rest */
const A0 = 7, B0 = 15;
D.dangle = (m, name, shoulder) => once(m, 'arm' + name, () => { const T = m.ticks; if (m.loop) return Array.from({ length: T + 1 }, (_, t) => { const s = Math.sin(t / T * 2 * Math.PI), c = Math.sin(t / T * 4 * Math.PI); return [A0 + 3 * s + 1.5 * c, B0 + 5 * Math.sin(t / T * 2 * Math.PI - .7) + 3.2 + 2 * c]; });
  const X = every(m, shoulder), R = 180 / Math.PI, at = t => X[Math.max(0, Math.min(T, t))], out = [[A0, B0 ]]; let a = A0, b = B0, va = 0, vb = 0;
  for (let t = 1; t <= T; t++) { const acc = Math.max(-26, Math.min(26, (at(t + 2) - 2 * at(t) + at(t - 2)) / 4 * 3600)); for (let i = 0; i < 4; i++) { const dt = 1 / 240; va += (-(a - A0) * 34 - acc * 1.9 * R * .35 - va * 4.2) * dt; a += va * dt; vb += (-(b - a - (B0 - A0)) * 55 - va * 1.5 - acc * .8 * R * .35 - vb * 5) * dt; b += vb * dt; if (a > 48) { a = 48; va = Math.min(0, va); } if (a < -30) { a = -30; va = Math.max(0, va); } if (b < a + 1) { b = a + 1; vb = Math.max(va, vb); } if (b > a + 55) { b = a + 55; vb = Math.min(va, vb); } } out.push([a, b]); }
  return out.map(([a, b], t) => { const k = 1 - wave(T * .7, T, t); return [A0 + (a - A0) * k, B0 + (b - B0) * k]; }); });
/* where a shoulder is, near enough for the swing */
D.shoulder = q => q.px + .435 * Math.sin((q.lean || 0) * Math.PI / 180);
/* the arm hangs: the pose with its field `slack`. k: how far it has dropped */
D.slack = (q, t, m, k = 1, where = D.shoulder) => Object.assign({}, q, { slack: [...D.dangle(m, '', where)[Math.max(0, Math.min(m.ticks, Math.round(t)))], k] });
/* 1 while he stands in his guard, 0 far out in a blow: he slumps when he rests, but a blow still goes where he means it */
D.calm = (m, q) => { const g = once(m, 'calm', () => m.pose(0)); let d = 0; for (const k of ['hF', 'hB']) if (q[k]) d = Math.max(d, Math.hypot(q[k][0] - g[k][0], q[k][1] - g[k][1])); return 1 - wave(.06, .34, Math.max(d, Math.abs(q.py - g.py) * 2)); };
/* how far into the sinking of a step he is: the bad leg gives way as soon as it has to carry him */
D.sink = (m, t, s) => /^step|^dash/.test(s) ? Math.sin(Math.PI * Math.min(1, t / m.ticks / .66)) ** 2 /* starts at once: a hurt man's step must answer the press as fast as a whole one's */ : 0;
/* lays the lame leg over a pose made of numbers (px, py, lean, fB). o: { px, py, lean, head, dip, tip, name } */
D.lameLeg = (q, t, s, m, h, o = {}) => { const px0 = o.px === undefined ? .09 : o.px, on = r => px0 - (o.hold === undefined ? .16 : o.hold) * (1 - D.calm(m, r)) /* the bad leg cannot drive him into a blow: he comes less far */, px = on(q), py = o.py === undefined ? -.03 : o.py, dip = o.dip || .055, tip = o.tip || -47, low = (r, u) => r.py + py - dip * D.sink(m, u, s), c = D.calm(m, q), k = D.sink(m, t, s), x = D.tow(m, o.name || '', h, o.foot || D.footOf(tip), (r, u) => [r.px + on(r), low(r, u)])[Math.max(0, Math.min(m.ticks, Math.round(t)))];
  const w = D.lay(q, { px, py: py - dip * k, lean: (o.lean === undefined ? 12 : o.lean) * (.45 + .55 * c) + (s === 'stepB' ? -10 : 9) * k /* going back he is pulled upright */, head: (o.head === undefined ? 6 : o.head) * (.3 + .7 * c) + 5 * k }); w.fB = [x, o.lift || 0, q.fB[2]]; w.rB = tip - 5 * k; w.drag = 1; return w; };
/* adds numbers to a pose: a list for places, a number for angles. `sF` also turns a weapon that is given as a direction. */
D.lay = (q, add) => { const o = Object.assign({}, q); for (const k in add) { const v = add[k]; if (k === 'sF' && q.dF) { o.dF = rot(q.dF, v); if (q.bF) o.bF = rot(q.bF, v); } else if (Array.isArray(v)) o[k] = q[k].map((n, i) => n + v[i]); else o[k] = (q[k] || 0) + v; } return o; };
D.limp = (I, def, id) => { const inj = D.injuries && D.injuries[id]; if (!inj) return;
  const duel = D.fighters[id]; for (const name in inj.postures) { const P = inj.postures[name], { p, F } = D.base(duel, name), own = P.draw ? P.draw(I, def) : {}; for (const n in P.moves) { const s = P.moves[n].src || F.moves[n] && F.moves[n].src || n, key = s + '_' + p; if (def.moves[key]) continue;
    if (own[s]) { def.moves[key] = own[s]; continue; } const base = def.moves[s]; if (!base) continue; def.moves[key] = Object.assign({}, base, { pose: t => P.adj(base.pose(t), t, s, base) }); } } };
})(typeof window !== 'undefined' ? window : globalThis);

/* engine/live.js */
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

/* engine/sound.js */
/* Every sound is made here, none is loaded. */
(function (G) {
'use strict';
const snd = G.Sound = { on: false, ctx: null,
  start() { if (!this.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const x = this.ctx = new A(); this.out = x.createGain(); this.out.gain.value = .8; const lim = x.createDynamicsCompressor(); this.out.connect(lim); lim.connect(x.destination);
      const b = this.nb = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const w = x.createBufferSource(); w.buffer = b; w.loop = true; const f = x.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = .6; const g = x.createGain(); g.gain.value = .035; const l = x.createOscillator(), lg = x.createGain(); l.frequency.value = .09; lg.gain.value = 170; l.connect(lg); lg.connect(f.frequency); l.start(); w.connect(f); f.connect(g); g.connect(this.out); w.start(); }
    this.ctx.resume(); this.on = true; },
  stop() { this.on = false; if (this.ctx) this.ctx.suspend(); },
  noise(f, q, v, d, to) { if (!this.on) return; const x = this.ctx, t = x.currentTime, s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.nb; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to || f, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + d * .22); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + d + .05); },
  tone(f, v, d, type, to) { if (!this.on) return; const x = this.ctx, t = x.currentTime, o = x.createOscillator(), g = x.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + .05); },
  ring(v, p) { for (const [r, a, d] of [[1, .5, 1.3], [2.76, .34, .9], [5.4, .22, .5], [8.93, .12, .3]]) this.tone(p * r, v * a, d, 'sine'); this.noise(5200, .8, v * .7, .07); },
  drum(v) { this.tone(92, v, .7, 'sine', 44); this.noise(180, .7, v * .5, .12); },
  flute(f, d) { if (!this.on) return; const x = this.ctx, t = x.currentTime, o = x.createOscillator(), g = x.createGain(), l = x.createOscillator(), lg = x.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f * .97, t); o.frequency.linearRampToValueAtTime(f, t + .25); l.frequency.value = 4.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .012, t + d * .6); l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.055, t + .3); g.gain.linearRampToValueAtTime(.03, t + d * .7); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(this.out); o.start(t); l.start(t); o.stop(t + d); l.stop(t + d); this.noise(f * 2, 3, .012, d); } };
})(window);

/* engine/terrain-art.js */
/* made by tools/terrain.py: where each piece lies in stage/terrain.webp, and where it flew in the picture (pixels from the foot, as if to the right) */
window.TerrainArt = {"burst":{"city":[[[0,11,34],[12,26,21],[13,36,21],[14,68,29],[3,94,23],[1,92,47],[15,105,18],[8,103,50],[11,123,22],[6,135,20],[5,152,32],[4,149,50],[16,173,27],[7,178,22],[9,179,31],[10,186,22],[2,235,30]],[[17,9,39],[33,20,26],[24,23,34],[27,50,43],[28,55,49],[19,59,47],[21,60,32],[29,85,45],[20,71,63],[30,101,10],[26,92,46],[23,96,40],[31,117,28],[22,91,72],[32,127,54],[18,143,42],[25,136,28]],[[34,12,35],[40,21,27],[36,72,36],[38,69,46],[41,82,46],[39,95,34],[37,88,61],[35,98,44],[43,109,46],[42,120,26]],[[44,21,157],[50,43,70],[56,61,83],[54,108,71],[48,68,113],[55,123,136],[53,202,97],[51,234,56],[52,218,142],[57,262,41],[49,257,89],[47,289,63],[59,273,145],[58,317,109],[60,297,168],[46,344,29],[45,368,185]],[[61,10,62],[76,20,27],[68,23,34],[69,31,42],[72,49,44],[73,61,33],[64,60,27],[70,75,27],[67,69,37],[74,76,39],[66,85,47],[63,99,40],[75,117,28],[62,90,74],[71,137,27],[65,144,39]]],"windfarm":[[[77,11,27],[80,12,22],[78,34,30],[81,48,29],[84,55,23],[83,70,13],[85,77,14],[79,85,27],[86,88,19],[87,100,16],[82,122,21]],[[88,9,38],[98,24,33],[94,31,44],[91,57,25],[103,53,48],[101,72,26],[89,56,47],[92,66,37],[102,78,37],[95,92,29],[93,82,45],[90,97,37],[104,112,27],[97,111,39],[99,121,13],[100,133,25],[96,149,39]],[[105,10,54],[114,13,31],[116,22,40],[107,22,44],[119,45,41],[111,44,54],[112,60,47],[120,70,41],[106,63,58],[109,88,28],[117,89,47],[115,80,68],[113,83,66],[118,107,30],[108,135,59],[110,152,63]],[[121,6,21],[128,25,29],[123,35,25],[130,54,21],[125,60,22],[124,50,37],[126,67,30],[127,72,20],[122,83,23],[129,93,11],[131,97,25]],[[132,8,58],[139,7,10],[138,5,14],[135,9,38],[137,30,37],[133,34,51],[134,26,71],[136,32,79]]],"shrine":[[[140,-18,69],[150,36,25],[148,16,44],[154,-9,55],[151,24,48],[146,-24,55],[156,18,55],[143,-6,81],[152,-12,83],[141,15,76],[144,23,85],[147,30,93],[145,9,101],[149,-18,106],[153,14,108],[155,-4,125],[142,17,132]],[[157,8,37],[163,24,30],[167,29,26],[168,35,25],[161,75,25],[169,83,23],[160,90,32],[170,112,30],[166,151,10],[159,152,37],[164,169,16],[165,176,18],[171,182,20],[158,183,42],[162,197,43]],[[172,7,39],[178,1,20],[181,25,24],[182,21,37],[174,32,39],[175,49,44],[177,62,37],[183,59,52],[179,65,56],[184,73,54],[176,86,26],[173,85,50],[180,104,38]],[[185,9,13]]],"foundry":[[[186,4,54],[192,11,55],[198,57,15],[189,18,59],[197,30,58],[191,69,19],[190,33,64],[193,55,49],[196,74,21],[187,49,59],[194,94,45],[195,104,27],[188,79,33]],[[199,6,19],[203,10,11],[205,17,13],[202,25,18],[201,8,31],[200,31,23],[206,58,20],[204,103,19]]],"highway":[[[207,10,50],[221,13,12],[222,6,31],[210,13,26],[208,2,55],[218,-7,58],[219,28,67],[215,37,52],[220,22,73],[216,80,20],[217,89,25],[209,89,34],[223,61,73],[211,11,100],[213,99,22],[212,75,82],[214,90,65]],[[224,13,17],[227,29,19],[229,48,30],[226,58,20],[230,64,22],[231,77,16],[225,76,30],[232,95,22],[228,108,32]],[[233,10,26],[235,12,26],[247,19,31],[244,30,24],[245,34,27],[246,52,16],[234,35,43],[238,57,12],[237,50,30],[236,61,28],[242,45,52],[243,76,21],[240,73,33],[239,56,59],[241,64,63]]]},"wet":{"city":[[248,-268,0],[249,-133,0]],"windfarm":[[250,-108,0],[251,-98,0],[252,-88,0]],"shrine":[[253,-76,0]],"foundry":[[254,-208,0]]},"stone":{"foundry":[255,256],"shrine":[257],"city":[258]},"at":[[667,260,355,36],[189,364,20,11],[292,339,18,20],[692,364,6,7],[783,364,7,6],[792,364,9,6],[248,380,7,3],[257,380,7,3],[40,339,31,22],[23,380,4,4],[266,380,5,3],[29,380,3,4],[900,364,3,5],[273,380,3,3],[503,380,3,2],[508,380,11,2],[539,364,4,8],[518,166,126,41],[12,364,13,13],[211,364,10,11],[545,364,11,8],[27,364,20,13],[403,364,10,9],[49,364,15,13],[905,364,4,5],[318,364,31,10],[521,380,5,2],[278,380,3,3],[528,380,2,2],[283,380,4,3],[532,380,3,2],[289,380,2,3],[293,380,2,3],[537,380,2,2],[2,301,115,36],[558,364,8,8],[415,364,5,9],[568,364,8,8],[700,364,5,7],[34,380,4,4],[803,364,4,6],[40,380,3,4],[297,380,3,3],[302,380,4,3],[2,2,444,162],[835,301,30,25],[578,364,50,8],[646,166,50,40],[221,301,51,30],[274,301,35,30],[119,301,34,36],[73,339,30,22],[305,166,62,45],[518,301,29,26],[978,301,16,24],[766,2,35,59],[311,301,40,30],[223,364,25,11],[369,166,32,43],[271,166,32,46],[312,339,54,20],[611,2,153,64],[250,364,12,11],[630,364,13,8],[645,364,12,8],[422,364,12,9],[809,364,13,6],[824,364,10,6],[911,364,4,5],[45,380,4,4],[541,380,5,2],[548,380,4,2],[51,380,3,4],[308,380,3,3],[313,380,3,3],[554,380,3,2],[318,380,2,3],[353,301,151,29],[436,364,11,9],[836,364,5,6],[917,364,6,5],[322,380,4,3],[559,380,4,2],[565,380,3,2],[570,380,2,2],[574,380,2,2],[578,380,3,2],[733,380,3,1],[261,218,154,39],[141,364,13,12],[659,364,11,8],[707,364,11,7],[720,364,11,7],[925,364,10,5],[733,364,6,7],[56,380,6,4],[937,364,4,5],[64,380,6,4],[943,364,3,5],[328,380,6,3],[449,364,19,9],[583,380,4,2],[589,380,4,2],[595,380,2,2],[599,380,2,2],[838,2,121,58],[470,364,15,9],[919,339,13,14],[843,364,12,6],[948,364,13,5],[72,380,11,4],[741,364,6,7],[85,380,5,4],[963,364,8,5],[857,364,5,6],[92,380,4,4],[336,380,3,3],[603,380,5,2],[610,380,5,2],[617,380,2,2],[621,380,3,2],[105,339,87,22],[672,364,11,8],[864,364,12,6],[749,364,9,7],[98,380,5,4],[341,380,5,3],[105,380,10,4],[117,380,5,4],[348,380,6,3],[356,380,3,3],[626,380,4,2],[803,2,33,59],[66,364,11,13],[351,364,7,10],[264,364,5,11],[487,364,7,9],[973,364,5,5],[124,380,3,4],[129,380,4,4],[448,2,62,74],[861,339,22,16],[79,364,28,13],[271,364,7,11],[496,364,7,9],[505,364,6,9],[280,364,4,11],[878,364,5,6],[760,364,5,7],[980,364,3,5],[361,380,4,3],[135,380,4,4],[367,380,3,3],[141,380,3,4],[146,380,4,4],[152,380,3,4],[632,380,2,2],[431,260,234,38],[767,364,11,7],[157,380,7,4],[166,380,4,4],[636,380,5,2],[172,380,6,4],[372,380,3,3],[643,380,6,2],[651,380,5,2],[658,380,6,2],[377,380,3,3],[666,380,3,2],[671,380,3,2],[382,380,3,3],[676,380,4,2],[403,166,113,42],[286,364,15,11],[109,364,16,13],[985,364,6,5],[993,364,7,5],[180,380,4,4],[780,364,1,7],[387,380,3,3],[682,380,3,2],[392,380,4,3],[687,380,2,2],[398,380,3,3],[691,380,2,2],[934,339,65,14],[512,2,97,66],[2,339,36,23],[156,364,31,12],[368,339,10,20],[303,364,13,11],[403,380,7,3],[1002,364,10,5],[186,380,7,4],[195,380,3,4],[412,380,5,3],[419,380,5,3],[200,380,4,4],[426,380,6,3],[867,301,109,25],[360,364,16,10],[378,364,11,10],[434,380,6,3],[206,380,5,4],[442,380,9,3],[695,380,5,2],[453,380,5,3],[2,166,106,50],[513,364,14,9],[885,364,4,6],[391,364,10,10],[469,339,11,17],[395,339,11,18],[127,364,12,13],[380,339,13,19],[1001,339,20,14],[460,380,2,3],[464,380,3,3],[213,380,5,4],[2,364,8,14],[469,380,3,3],[702,380,2,2],[706,380,2,2],[506,301,10,29],[408,339,59,18],[1014,364,8,5],[220,380,5,4],[227,380,5,4],[710,380,3,2],[474,380,2,3],[715,380,3,2],[720,380,2,2],[478,380,3,3],[549,301,63,26],[529,364,8,9],[685,364,5,8],[2,380,6,5],[891,364,7,6],[483,380,5,3],[234,380,6,4],[10,380,6,5],[490,380,3,3],[242,380,4,4],[18,380,3,5],[724,380,3,2],[495,380,2,3],[729,380,2,2],[499,380,2,3],[417,218,387,39],[2,260,427,39],[698,166,262,40],[2,218,257,40],[110,166,159,48],[614,301,219,26],[482,339,377,17],[194,339,58,22],[885,339,32,16],[155,301,64,31],[254,339,36,22]]};

/* engine/terrain.js */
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

/* engine/ink.js */
/* Loose ink on the stage: drops, puddles, sparks, sword strokes and the red kill stroke. Places are metres, y up. */
(function (G) {
'use strict';
const INK = '#1d1a1e', RED = '#a8141c', TEAL = '#7fb3b1', TAU = 6.2832, lerp = (a, b, u) => a + (b - a) * u, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
class Ink {
  constructor(R) { this.R = R; this.ground = new G.Terrain(R); /* how the ground answers: terrain.js */ this.clear(); }
  clear() { this.drops = []; this.pools = []; this.rings = []; this.ground.clear(); this.arcs = []; this.trail = { a: [], b: [] }; this.flecks = this.flecks || []; }
  rnd(a, b) { return a + (b - a) * this.R(); }
  spray(x, y, dir, n, pow, col, up) { const R = this.R; for (let i = 0; i < n; i++) { const a = dir + this.rnd(-.55, .55), v = pow * Math.pow(R(), .7) * this.rnd(.4, 1.15); this.drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + (up || 0) * R(), r: this.rnd(.004, col === RED ? .02 : .017) * (R() < .15 ? 1.7 : 1), col }); } if (this.drops.length > 420) this.drops.splice(0, this.drops.length - 420); }
  splash(x, n) { this.ground.splash(x, n); }
  ring(x, y, r) { this.rings.push({ x, y, r, t: 0, a: this.rnd(0, 3), n: 9 + (this.R() * 5 | 0) }); }
  arc(x, y, dir, len, hold) { this.arcs.push({ x, y, dir, len, hold: hold || 45, t: 0, s: Array.from({ length: 26 }, () => [this.R(), this.R() - .5, this.R(), this.R()]) }); }
  /* one blade position a tick; the stroke is filled in between along the turn of the blade */
  stroke(w, q) { const T = this.trail[w]; if (!q) { T.splice(0, 9); return; } const n = [q[0][0], q[0][1], q[1][0], q[1][1]], p = T[T.length - 1]; if (p) { const g0 = Math.atan2(p[3] - p[1], p[2] - p[0]), l0 = Math.hypot(p[3] - p[1], p[2] - p[0]), g1 = Math.atan2(n[3] - n[1], n[2] - n[0]), l1 = Math.hypot(n[3] - n[1], n[2] - n[0]); let dg = g1 - g0; dg -= TAU * Math.round(dg / TAU); for (let i = 1; i < 6; i++) { const u = i / 6, g = g0 + dg * u, l = lerp(l0, l1, u), x = lerp(p[0], n[0], u), y = lerp(p[1], n[1], u); T.push([x, y, x + Math.cos(g) * l, y + Math.sin(g) * l]); } } T.push(n); if (T.length > 48) T.splice(0, T.length - 48); }
  tick(k) { const R = this.R, d = this.drops; for (let i = d.length - 1; i >= 0; i--) { const q = d[i]; q.x += q.vx * k; q.y += q.vy * k; q.vy -= .00185 * k; q.vx *= 1 - .012 * k; if (q.y < 0 && q.vy < 0) { if (R() < (q.col === RED ? .8 : .3)) this.pools.push({ x: q.x, y: -this.rnd(.005, .087), r: q.r * this.rnd(1, 2.1), col: q.col, a: q.col === RED ? .85 : .5 }); d.splice(i, 1); } }
    if (this.pools.length > 340) this.pools.splice(0, this.pools.length - 340); this.rings = this.rings.filter(r => (r.t += k) < 13); for (const a of this.arcs) a.t += k; this.ground.tick(k); }
  dust(x) { const f = this.flecks; if (this.R() < .25) f.push({ x: x + this.rnd(-3.6, 3.6), y: this.rnd(.5, 3), vx: this.rnd(.004, .01), vy: -this.rnd(.0008, .003), r: this.rnd(.003, .009), t: 0, l: this.rnd(120, 260) }); for (let i = f.length - 1; i >= 0; i--) { const q = f[i]; q.x += q.vx; q.y += q.vy + Math.sin(q.t * .07) * .0018; if (++q.t > q.l) f.splice(i, 1); } }
  drawPools(c, m) { for (const p of this.pools) { c.globalAlpha = p.a; c.fillStyle = p.col; c.beginPath(); c.ellipse(m.sx(p.x), m.sy(p.y), p.r * m.z * 1.9, p.r * m.z * .42, 0, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  drawDust(c, m) { c.fillStyle = INK; for (const q of this.flecks) { c.globalAlpha = .5 * Math.min(1, q.t / 20, (q.l - q.t) / 30); c.beginPath(); c.ellipse(m.sx(q.x), m.sy(q.y), q.r * m.z * 1.6, q.r * m.z * .6, q.t * .08, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  drawDrops(c, m) { for (const d of this.drops) { const v = Math.hypot(d.vx, d.vy) * 390, a = -Math.atan2(d.vy, d.vx); c.fillStyle = d.col; c.beginPath(); c.ellipse(m.sx(d.x), m.sy(d.y), Math.max(1, d.r * m.z * (1 + v * .11)), Math.max(.7, d.r * m.z * .62), a, 0, TAU); c.fill(); } }
  drawRings(c, m) { for (const r of this.rings) { const u = r.t / 13, x = m.sx(r.x), y = m.sy(r.y); for (let pass = 0; pass < 2; pass++) { c.fillStyle = pass ? '#fdf6e6' : INK; for (let i = 0; i < r.n; i++) { const a = r.a + i / r.n * TAU + Math.sin(i * 7) * .2, l = r.r * (.5 + .5 * Math.abs(Math.sin(i * 3.7))) * m.z * (.5 + u * .8), w = (pass ? .012 : .025) * m.z * (1 - u), s = l * u * .8, ca = Math.cos(a), sa = Math.sin(a); c.beginPath(); c.moveTo(x + ca * s - sa * w, y + sa * s + ca * w); c.lineTo(x + ca * l, y + sa * l); c.lineTo(x + ca * s + sa * w, y + sa * s - ca * w); c.fill(); } } } }
  drawTrail(c, m, w) { const T = this.trail[w], n = T.length; if (n < 3) return;
    const strip = (a, b, al) => { c.globalAlpha = al; c.beginPath(); for (let i = 0; i < n; i++) { const q = T[i], u = lerp(1, a, i / (n - 1)); c[i ? 'lineTo' : 'moveTo'](m.sx(lerp(q[0], q[2], u)), m.sy(lerp(q[1], q[3], u))); } for (let i = n - 1; i >= 0; i--) { const q = T[i], u = lerp(1, b, i / (n - 1)); c.lineTo(m.sx(lerp(q[0], q[2], u)), m.sy(lerp(q[1], q[3], u))); } c.closePath(); c.fill(); };
    c.fillStyle = INK; strip(.55, 1, .13); strip(.9, 1, .7); strip(.8, .85, .4); strip(.7, .74, .28); strip(.6, .62, .2); c.fillStyle = '#fff8e8'; strip(.925, .95, .7); c.globalAlpha = 1; }
  drawArcs(c, m) { for (const a of this.arcs) { const u = clamp(a.t / 7, 0, 1), fade = clamp(1 - (a.t - a.hold) / (a.hold * .9), 0, 1); if (!fade) continue; c.save(); c.translate(m.sx(a.x), m.sy(a.y)); c.rotate(-a.dir); c.scale(m.z / 390, m.z / 390); c.globalAlpha = fade; c.fillStyle = RED; const N = a.len * 390, L = N * u; c.beginPath(); c.moveTo(-N * .32, 5); c.quadraticCurveTo(L * .25, -48, L, -5); c.quadraticCurveTo(L * .28, 16, -N * .32, 5); c.fill(); for (const s of a.s) { const x = lerp(-.2, 1.25, s[0]) * L, y = s[1] * 120 * (.3 + s[0]); c.beginPath(); c.ellipse(x, y - 8, 5 + s[2] * 24, 1.5 + s[3] * 5, s[1] * .5, 0, TAU); c.fill(); } c.restore(); } c.globalAlpha = 1; }
}
Object.assign(Ink, { INK, RED, TEAL }); G.Ink = Ink;
})(window);

/* engine/scene.js */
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

/* engine/view.js */
/* The picture: paper, the drowned city from the original drawings, the fighters' drawings, ink on top. */
(function (G) {
'use strict';
const S = G.Sim, { INK, RED } = G.Ink, lerp = (a, b, u) => a + (b - a) * u, TAU = 6.2832;
class View {
  constructor(cv, img, ink, still) { this.cv = cv; this.c = cv.getContext('2d', { alpha: false }); this.scene = new G.Scene(img); this.ink = ink; this.still = still; this.flash = 0; this.stains = { a: [], b: [] }; this.stuck = { a: [], b: [] }; this.fallen = []; this.body = { a: document.createElement('canvas'), b: document.createElement('canvas') }; this.last = {}; this.late = 0;
    const v = this; this.cam = { x: 0, z: 240, shake: 0, punch: 0, pz: 1, ox: 0, oy: 0, sx(x) { return v.W / 2 + (x - this.x) * this.z + this.ox; }, sy(y) { return v.H * v.scene.p.foot - y * this.z + this.oy; } }; this.size(); }
  size() { const r = this.cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 1920 / Math.max(1, r.width), 2); this.W = this.cv.width = Math.max(320, Math.round(r.width * d)); this.H = this.cv.height = Math.max(200, Math.round(r.height * d));  }
  fit(d) { return Math.min(this.W / Math.max(4.6, d + 3), this.H / 3.3); }
  reset() { this.stains = { a: [], b: [] }; this.stuck = { a: [], b: [] }; this.fallen = []; this.flash = 0; this.last = {}; this.cam.x = 0; this.cam.z = this.fit(5); }
  move(n, k, focus) { const m = this.cam, a = S.place(n.a), b = S.place(n.b); let tx = (a + b) / 2, tz = this.fit(Math.abs(a - b)); if (focus) { tx = lerp(tx, S.place(focus), .15); }
    m.x = lerp(m.x, tx, 1 - Math.pow(.93, k)); m.z = lerp(m.z, tz, 1 - Math.pow(.96, k)); if (m.punch > 1 && !this.still) { m.pz = m.punch; m.punch = 0; } m.pz = lerp(m.pz, 1, 1 - Math.pow(.88, k)); m.shake *= Math.pow(.85, k); const s = this.still ? 0 : m.shake * m.z / 390; m.ox = this.ink.rnd(-s, s); m.oy = this.ink.rnd(-s, s) * .6; }
  /* blood soaks into the drawing and stays on that part of the body */
  /* at: the limb that was hit and how far along it (from the event); without it, somewhere on that part */
  stain(w, where, size = 1, at) { const r = (a, b) => this.ink.rnd(a, b), thin = /^(arms|feet|head)$/.test(where), P = at ? at.P : { head: ['head', 'neck'], torso: ['neck', 'pelvis'], body: ['neck', 'pelvis'], arms: ['elL', 'wrL'], legs: ['pelvis', 'kneeL'], feet: ['heL', 'toeL'] }[where] || ['neck', 'pelvis'], u = at ? () => Math.max(.02, Math.min(.98, at.u + r(-.24, .24) * (r(0, 1) + .3))) : () => r(.05, .95); this.stains[w].push({ P, d: Array.from({ length: size < 1 ? 5 : 13 }, (_, i) => [u(), r(-.09, .09) * (thin ? .5 : 1), (i < 3 ? r(.035, .06) : r(.008, .026)) * (thin ? .5 : 1) * size, r(.5, 1.8), r(0, 3)]) }); }
  fighter(w, f, flat) { const c = this.c, m = this.cam; const L = G.packs[w]; let pic = L.render ? L.render(f, m) : f.pic, art = L.render ? null : f.art; if (!pic || !pic.bmp) { this.late++; const l = this.last[w]; if (!l || !l.pic.bmp) return; pic = l.pic; art = l.art; } else this.last[w] = { pic, art };
    const sc = G.packs[w].scale, k = m.z / sc, x = L.render ? L.last.x : f.x + f.face * art[2]; let img = pic.bmp;
    if (this.stains[w].length || flat) { const b = this.body[w], g = b.getContext('2d'); if (b.width < pic.w || b.height < pic.h) { b.width = Math.max(b.width, pic.w); b.height = Math.max(b.height, pic.h); } g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, b.width, b.height); g.drawImage(pic.bmp, 0, 0); g.globalCompositeOperation = 'source-atop';
      if (flat) { g.fillStyle = INK; g.fillRect(0, 0, pic.w, pic.h); } else { g.fillStyle = RED; const L = n => { const p = S.at(f, S.ix[n]); return [(p[0] - f.x) * f.face * sc - pic.x, -p[1] * sc - pic.y]; }; for (const s of this.stains[w]) { const A = L(s.P[0]), B = L(s.P[1]), dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; for (const [u, o, r, e, a] of s.d) { g.globalAlpha = .82; g.beginPath(); g.ellipse(A[0] + dx * u - dy / l * o * sc, A[1] + dy * u + dx / l * o * sc, r * sc * e, r * sc, a, 0, TAU); g.fill(); } } g.globalAlpha = 1; } img = b; }
    c.save(); c.translate(m.sx(x), m.sy(0)); c.scale(f.face * k, k); c.imageSmoothingEnabled = !L.render; c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, pic.w, pic.h, pic.x, pic.y, pic.w, pic.h); c.restore(); }
  /* an arrow: tip at x, y, pointing along dx, dy; L long */
  arrow(x, y, dx, dy, L, clip) { const c = this.c, m = this.cam, l = Math.hypot(dx, dy) || 1, z = m.z; c.save(); c.translate(m.sx(x), m.sy(y)); c.rotate(Math.atan2(-dy, dx)); c.fillStyle = c.strokeStyle = INK; const U = L * z, a = -U, b = clip ? -.10 * z : 0; c.lineWidth = Math.max(1.4, .011 * z); c.beginPath(); c.moveTo(a, 0); c.lineTo(b, 0); c.stroke();
    if (!clip) { c.beginPath(); c.moveTo(0, 0); c.lineTo(-.055 * z, -.017 * z); c.lineTo(-.075 * z, 0); c.lineTo(-.055 * z, .017 * z); c.fill(); } c.beginPath(); for (const s of [-1, 1]) { c.moveTo(a + .03 * z, 0); c.lineTo(a + .005 * z, s * .024 * z); c.lineTo(a + .16 * z, s * .020 * z); c.lineTo(a + .20 * z, 0); } c.fill(); c.restore(); }
  /* what lies about: the bow she let go, arrows in the ground */
  litter(n) { for (const w of ['a', 'b']) { const f = n[w], p = f.prop; if (!p || S.move(f).drops) continue; const K = G.packs[w], pic = K.want([p.src, 0]); if (!pic || !pic.bmp) continue; const c = this.c, m = this.cam, k = m.z / (pic.scale || K.scale); c.save(); c.translate(m.sx(p.x), m.sy(0)); c.scale(p.face * k, k); c.drawImage(pic.bmp, 0, 0, pic.w, pic.h, pic.x, pic.y, pic.w, pic.h); c.restore(); } for (const q of this.fallen) this.arrow(q.x, q.y, q.dx, q.dy, q.L, 0); }
  /* arrows in the air, arrows standing in a body, and the chain round a blade */
  flying(n) { for (const w of ['a', 'b']) { const f = n[w]; for (const q of this.stuck[w]) { const A = S.at(f, S.ix[q.P[0]]), B = S.at(f, S.ix[q.P[1]]), t = Math.atan2(B[1] - A[1], B[0] - A[0]) + q.t; this.arrow(A[0] + (B[0] - A[0]) * q.u, A[1] + (B[1] - A[1]) * q.u, Math.cos(t), Math.sin(t), .72, 1); }
      if (f.bound && !n.ropes) { const c = this.c, m = this.cam, [a, b] = S.blade(f), dx = b[0] - a[0], dy = b[1] - a[1], an = Math.atan2(-dy, dx); c.lineWidth = Math.max(1.5, .012 * m.z); c.strokeStyle = INK; for (let i = 0; i < 6; i++) { const u = .50 + i * .055; c.beginPath(); c.ellipse(m.sx(a[0] + dx * u), m.sy(a[1] + dy * u), .014 * m.z, .036 * m.z, an + .35, 0, TAU); c.stroke(); } } }
    for (const q of n.shots || []) this.arrow(q.x, q.y, q.vx, q.vy, q.L, 0); }
  /* an arrow stays where it struck: q = { P: the two joints of the limb, u: how far along, t: its slant against the limb } */
  pin(w, f, zone, p, v, at) { const P = at ? at.P : { head: ['neck', 'head'], torso: ['neck', 'pelvis'], arms: ['shL', 'elL'], legs: ['pelvis', 'kneeL'] }[zone] || ['neck', 'pelvis'], A = S.at(f, S.ix[P[0]]), B = S.at(f, S.ix[P[1]]), dx = B[0] - A[0], dy = B[1] - A[1], l = dx * dx + dy * dy || 1; this.stuck[w].push({ P, u: at ? at.u : Math.max(.1, Math.min(.9, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / l)), t: Math.atan2(v[1], v[0]) - Math.atan2(dy, dx) }); }
  draw(n) { this.ink.ground.see(n); const c = this.c, m = this.cam, { W, H, img, ink } = this, z0 = m.z; m.z *= m.pz; const o = m.z / 390, X = m.x * 390, red = this.flash > 0; c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0);
    if (red) { c.fillStyle = this.flash > .5 ? '#a3121a' : '#f3e6cd'; c.fillRect(0, 0, W, H); }
    else { this.scene.under(c, this); ink.drawDust(c, m); ink.drawPools(c, m); ink.ground.under(c, this); c.globalAlpha = 1; }
    if (!red) this.litter(n); const back = S.move(n.b).k === 'atk' || n.a.dead ? ['a', 'b'] : ['b', 'a']; for (const w of back) this.fighter(w, n[w], red); if (n.ropes && window.ChainView) for (const w in n.ropes) ChainView.draw(c, m, n.ropes[w]); if (!red) { this.flying(n); for (const w of ['b', 'a']) ink.drawTrail(c, m, w); }
    for (const a of ink.arcs) this.scene.stroke(c, m, a); if (!red || this.flash < .5) ink.drawDrops(c, m); if (!red) ink.drawRings(c, m); m.z = z0; this.scene.over(c, this); }
}
G.View = View;
})(window);

/* engine/effects.js */
/* Sparks, sounds and marks for the things of a duel beyond sword on sword: arrows, the iron weight, the chain. Both pages load it.
   Effects.event(e, now, { ink, view, snd }) returns how many frames the picture should hold still, or -1 if the event is not one of these. */
(function (G) {
'use strict';
const { INK } = G.Ink;
/* a cut that is seen: a red stroke along the way the blade went, and blood both ways */
function cut(ink, e, p, away, n, len) { const v = e.at && e.at.dir, dir = v && Math.hypot(v[0], v[1]) > .5 ? Math.atan2(v[1], v[0]) : away; ink.arc(p[0] - Math.cos(dir) * len * .3, p[1] - Math.sin(dir) * len * .3, dir, len, 12); ink.spray(p[0], p[1], away, n, .052, G.Ink.RED, .012); ink.spray(p[0], p[1], 3.14 - away, 9, .03, G.Ink.RED, .008); }
/* the limb that is lame from now on (fighters' injury.js: the near leg, the far arm unless dead: 'R') carries the blood, so what bleeds is what hangs or drags */
const lame = (V, e) => { const s = !e.at || !V ? 0 : e.where === 'legs' ? 'R' : e.where === 'arms' ? G.Duel.injuries[V.d.id].dead || 'L' : 0; return s ? Object.assign({}, e.at, { P: e.at.P.map(k => k.replace(/[LR]$/, s)) }) : e.at; };
G.Effects = { event(e, now, { ink, view, snd }) { const p = e.p, cam = view.cam, V = now[e.who], back = V ? -V.face : 1, away = back > 0 ? .5 : 2.64;
  switch (e.e) {
    case 'loose': snd.noise(1500, 1.2, .3, .10, 380); snd.ring(.10, 210); return 0;
    case 'arrowcut': ink.ring(p[0], p[1], .34); ink.spray(p[0], p[1], 1.57 + V.face * .6, 9, .03, INK, .007); view.fallen.push({ x: V.x + V.face * .75, y: .02, dx: V.face, dy: -.10, L: .55 }); cam.shake = 6; cam.punch = 1.04; snd.ring(.28, 1500); snd.noise(2600, 1.2, .25, .12, 900); return 4;
    case 'arrowhit': view.pin(e.who, V, e.zone, p, e.v, e.at); snd.noise(900, 1.6, .5, .08, 200); return 0;
    case 'arrowdown': view.fallen.push({ x: p[0], y: 0, dx: e.v[0], dy: Math.min(-.25 * Math.abs(e.v[0]), e.v[1]), L: .95 }); ink.splash(p[0], 4, .02); return 0;
    case 'graze': { const iron = e.why && e.why.armour > .3; cut(ink, e, p, away, 26, .55); if (iron) { ink.spray(p[0], p[1], 1.57, 8, .03, INK, .006); snd.ring(.14, 520); } view.stain(e.who, e.zone, .7, e.at); cam.shake = 11; cam.punch = 1.07; snd.noise(1300, 1.4, .45, .15, 420); snd.noise(500, .8, .3, .22, 160); return 7; }
    case 'wound': cut(ink, e, p, away, 34, .8); view.stain(e.who, e.zone, 1, lame(V, e)); cam.shake = 13; cam.punch = 1.09; snd.noise(1300, 1.4, .5, .16, 420); snd.noise(500, .8, .35, .3, 160); return 8;
    case 'thump': ink.ring(p[0], p[1], .30); ink.spray(p[0], p[1], away, 12, .036, INK, .008); cam.shake = 11; cam.punch = 1.06; snd.drum(.55); snd.noise(300, .9, .4, .14, 120); return 6;
    case 'quake': ink.splash(p[0], 24); cam.shake = 14; snd.drum(.8); snd.noise(160, .8, .5, .3, 60); return 4;
    /* the last act (last.js): quiet, a little red and no more */
    case 'pierce': view.stain(e.who, 'torso', .45, { P: ['neck', 'pelvis'], u: .86 }); ink.spray(p[0], p[1], -1.57, 5, .008, G.Ink.RED, 0); snd.noise(700, 1.2, .16, .16, 240); return 0;
    case 'gone': snd.drum(.45); setTimeout(() => snd.flute(293.66, 3.4), 700); return 0;
    case 'seep': ink.pools.push({ x: p[0] + ink.rnd(-.05, .05) * (1 + e.n * .22), y: -ink.rnd(.01, .06), r: ink.rnd(.018, .034) * (1 + e.n * .06), col: G.Ink.RED, a: .85 }); return 0;
    case 'snare': ink.ring(p[0], p[1], .40); cam.shake = 8; cam.punch = 1.07; snd.ring(.30, 2100); snd.noise(3400, 1.5, .3, .28, 1500); return 5;
  } return -1; } };
})(window);

/* engine/chain-art.js */
/* The iron weight, drawn once from the original picture by tools/iron.js. The ring is at 0, 0 and the weight points right. */
Duel.iron = {"w":241,"h":121,"x":-23,"y":-67,"scale":900,"url":"data:image/webp;base64,UklGRroYAABXRUJQVlA4WAoAAAAwAAAA8AAAeAAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBIhwQAAA2QXdtu3ThwBcNUYKaCYSoYpfJIFViqwHAFoivgeosESSCvj4hwIElKGJ1wKqgxBmH5Avz3WpRWgCjlT+sPrZIdWDxQvrF3DQC3fBfgLL7QSqYLY68mGQ0O8PACqXSVj9NauX2zAunadmb005MsOoL9mSWQLDoqEkNHShLoiOkMT+Rd14M+AF8e9Ymja32icpAgID51Q+xfJwhoQ7F0DQgoNHjTDfg6ix6qMZIJ3LXKdcM2uNIN3DjXg400uqQbvvHwIIiFsV43j/0uJhDfY7uBIOdHTekpPk1p7HwEvyak+/K9yi1PNEo/DjvZm379qHVYci3x+XP+0GtMj4y1byZRl0FMufxEsmsfKd7yX+XV5l9+iICe/iweWD3oRxFDc7D8SODFRUHd65UGcbD8Y+vnDowHL5cpiNGp4Fr2Lc8KeVjCPI5eaC07vWrBhYyZPHgxdIuVz275ltyOesG5e59UIWNkglqR/CFf39OzaxHE5Lf4LHbI+QXIZ5H4JPXccGBZ94i2nJ6IZ1EFnjipCO3YWYASi1N+P+0AIFxTlkjtlo5LhkIyyUOhyQrpkZyhIrog0KMwXXX09DNWZBZzbiQccw85Kr23erUxIhs3QM9tFNw1sg0MAnqmXIjt4S2wcFVdriVO1QrMwRdZq8jiVObZhnruPvQLVKnVjvrHGrBtWflitCjAth4ChpWlqq428mmPNHLc3wBiVRch/ye4dAeRxasSi1LaQF6kqmAv/7AYE8SqIOtkF8gpELZYtEpLJLjwFoDlzoYuW8tI9rv6e6ON2/lKnIiEjqQE4GXTF053UZjE/Q/9FgbfXQTA9C93GCneuckWDi5EpVUkq8Ut+6186jar5ey/fqHWySQ5+8cagoKfkmQzRknVvz55BEggjzOLkml2w46Oh/Yk3uzLa/UwRqR+G51+jED9xl3tyoiEdtoqZwTqNxue0tL02/Hs5hbx8Ps1GAiAT5x+l4rg9rHWp7C9XRtSS13jm+iFr0ZkguqxGEJDXd/J53OhwVafxPq2Z5Fa0cKu0u+3JQ2u+mREs7814bwRUx6Gav89CIlkWLKNUuP0V5Af9pZASgR8u0aHTzOVksj0g56OHtpo1TqsZrPOi5jhsElK2p3S3lKqIyba+kjKCyN15DzQOgCtQ6+8HUSEgoVWiVjhHrHkSPbqQPlblejiNsrXsVLEM2eWlB3uq3bL9SKeuION1fiKJhEXPNYbNopOj/Tk42vcY4xigaeiZ4Dz0/Ns73nsZ4DzDPBswgiWhGC6J642QQ0eK/HN3cBSAhEDXJrodfcsEe2o6o4aXtlQnwGNoiLIHO1YALMfRHyjBadCkBz/DVfMk0QOhh54QoiSo7fas+75gmTqPwfwJPWZ8hvay4xRMvrPPNUdTWJvTbNm95/BkyRTk1w3mNkYkpnW7pzqpstFIwuG1u274XSS/rluMLPCUyBbLpob1edChEoJh3bmDa0Iy9LQ2UXH85kny73xjI3Z78+EeV7Meqpd4zjr8oUWMj+T2t0kuomznixsgh3ygHlDC/IWT//VFwAAVlA4IDwSAADwVACdASrxAHkAPjEUiEKiISEWy24MIAMEs4BprzCvb7MeaqO/mfwBfG7U+wvO8fC9GfmAc8vzDftl6vnpq/yu/Nb0HgNf9J/ET3P+O35/wz8sHsT22/eDn5vUfgT9J/bv3D/Kf518O/kpqI/j385/yf9h/bfjvAB/m39m/4X+B8fTXX8P+wH+sH/G5NugV+k/Vm/zf/b53frL/0+4Z/Of7f/wuBr/W5MSoDiU/zL57qXu5pkWfXOkp+UU3Bu0JcknNuKKKg3YahaSXnl8+PCVkYxzFhOOfNZpQQnLOsKYoIsYiUOqMjjNDNGnovgLctUgRLc4DAWeZzuEyc5xJT7kJRCMawLiUCR3QM/hgxeHwy7tVCHXCPEW6gfkwvH/dgmwbfKMg+u73XP+bnK7+O1oQIu9N/H+5KLYx1rH2VZyTFfFUeDJ9Erp6ljCNQ9FETVtHk5qNaTCMpq4w7l70W6S5I+J9FyAwBVXO8uU6bue9KXnykm8zSrMCRGD/KAx28AQj0LGKPJoBTCYy+rMT66BOrXecniXh4IzujyeV9dr1AbHvu0b1Ihfg2qmhhC+sgH4egq65Wv19eaQ7lIUFSvhUDE0jgLsbSS6/YrKko3ls3KL5ofRBXXRQGKLnKzvqAHzTTCBZam7JQ/XqeKCGyL6aTJj3Q5OoxJEdGqi8opCSp/IW6De3hCU5Qg/hvGOb+gthbWNc+SQ3qDn7UjqDOQs2eQWM0T/4Gsy+iqZbj/SNDpmzLRN/Kgj81WRUlxPSApnryolXmLxRI5BUlg3u9J7EG8ZSKncy6+9fX96gA3tazrCsyvwP4JY1Q7F+21k1NX5+/N6qF8czm96rtv6BBfMSGXR69b1wbJ8D8aeYrUsaAmufiLGAwnzrT0sMelhO/ZTf6JwN3CLSfiwiClnDAgAAP7/DWQAHUikYmmbNDShQDBcfA7Sxv3HmkbM403Z3tvnr1fZTTvrxmA2PCMTs6YeEpUcuKI9V9WJYKD9VQ1U5wrgvUr7JTaCTZzd1dDJ14uZG9hVqvdAo6EMZ4yA7Xq98YUluIoada8x4DXEgXwbiantuEIcwk7soKlZQAAlZ3cG9VbVvgvDIvOg1wlntrW474HNHy0ghhLECvEsr3bbyE1UMpcdGFGwcKHWUFLOHxysGOciALwwe09s0xzDKeRW1RnXIwXT7urQ//E3Ptf/2U4Z6AGalwMZKmQlrTG4139lqfkx6Dm/HQn0g5bnZkFiAawJsJ4WUOb18aAV0Ujns3adLrB0/o0/5IkUoew8uVud7T3R4KHon67VZ/asw/7i10i6nNMA1Ni1a9hdWql8gWY4tI6qdh5wbtKRhuQCpo9v2ZAMUP1qogqt8icXJxHO5xQ7EZ4cvSXWHe77ZcRZGIOMjSjTU6Nb0TOqMKKwdjrACKWCOsiVyawq5yLc8rQYSJsgM0gBkFU1tVxyzNVBsaliLObADaokMrzkZP60UMaPItVjtG8i/EvR6eh/qnTnbrwMgb7GYmsq9edzk4dO+NwNc0InRiELKc2LUegTqtJD5k1gdtM8a/d9z/oKTS7u2D67QpjlauHY3CMf0L6Ywn+xXp9NIhWCyiXAigma8fDqCQiPCfC4raXO//Hn3VavdnCdwSoZIr+R4TSXhm5IWIRUQxPUfbHvcwkzGdPkecwR1fiJyFWzDQYglCLMBE4n3bZAyVM+kG2+7GW2qYN6xc1K415gUQC6w0F4qQxft6ynp+Me9ZybLKBXB1DxxktBQ7LuneGYDe8fU1lpBAPk5kkH9IIlGZW9hj05ZM0DNArK/dPIK7Ofk1qXni4sX4oR42rk6e6zW1Ksb1HKvxg/3/q0rTs91FwDtBcx3tzRpFyxKfIrlFqMyvGxLSxEJOCSQiVqaF320VWqh8IrtaXz31kGQrvqdRwZidX+qn+6CvpjeiIAhMSai1P0g3DvcWMDOH+z6p41RFCiPSnfCCCJFXn/J72rE3R3QfAwJGBUoDqXjVUwnArPi9Xm2V0QEImPqAQ61L65SH7jvqRGejNE+DZsaVsJd5yxPZjApow6wkTu/yVtKAA6+UhYkrOv4wYKs3jg6saHd/Qtl+si0WoYiVqGb/hUcB++0H54DNfTs9cIPiAyzcx2MrgcqMdPh+yz/Ao9djn9ftXqfhdfj8XOpp9Aljr5q3LtmkH3f7Sm3FdcvIAxUm7joy6sOnpVfwVBvPCMarUt2MmWRdc3aTwA7OC44z303CuGxFLPZSsgEFcDgRXVuA5dAcjhqFp0wD94fAa61kuwkm2Lhi/QWWcxgbJgueFWzwBitrVaF3RVrf52WNAgBCV7izb8hOxzjVX8YmgY+to/oB2ltT+1ivJ27b14Yzn18Wx5nLm336dLbs/v+3qYze8gMSNL+sY2slYJrH2HXkC6ANCJVGTjD9vYnbDVnlV6E854pgDLSZXQljdOC3JJGTq6B4DiLcBtzYav87OJPpdIvKli3GC72SHqwOcxFkzkdxirNAqf7orLD7kK4yPcqcEm8YpqAhpOPRqDOIMaBJTwTvUlBtXz3Db69kzirTx9+Ae+x967zE59lFw2Czt2GArZxiMKt5KDooB00XdSzM8ljzKrjtapDNrKTkBXxPCxSTkjsNI2doVTgTrJKck4L2FqM814ZTAPb6xFH34EnU20Wk+lYzxZmT6tKSLx3qztsUN/YxHlsmDF+JhwD1wYnXyjNLTAXvFZtLCdCJi7pSDEGG2znYtuBw0TztaGLz49vMEXJfpTnGGUvLawWO2MzKuA6aELq53DR3sBqoSHYYElrco68REZfJ/cqreR41h4dLUzH4TSWeABIpeeVfbQkmRyr2XBg/AYbhboHRpZ0wpgqs3Wxx6qtmp1IBgBjzk/EFRYN6UjdYtpIR6IUef+JVBHGK9T03bfnUtmko1Ra7GKDGADQyp/FniOq8U8rug/9wprCdopsm9LNOV5jLwUIxKqVFEy9JBf+yN/wnzDHle/Apn7WMiOwTplF+u5NA2AFGSJ0Yp+AgeF9LtH4AMqABRjdd3n18yxAUfkkhutMedi4CgL68wEqkltt7TGNpNUaAG1WBoymWhuUsY4EZ22cSKbDZhjfbwAruVeAwXKEWFEiy6Ez5ZWt6hEVTUnrC4fu7Jv1Ni+wShGELy70HJIA9DEZ6ZAx0hnLZXFw/ALmAuuBKsldyXz6hYsHjhO3Djh4EvzGRdpKyt/Qeemg+ftCZjTzQ+my9aB4rhHghsBRTzEr3AqLCYWI8teVFZ5DIPFQ/lu8YJXysNzWoW2yFvy36HjlX9ZVeGZaY0nf+UHMrMjVO7QDc3G/BK4+7qAAIvSENtXqb+LWQEA4jvJKdI9GAcIRoY7dnH5ODcjwk0mR4MEUDGlCfi84MUSOcZ92AwqHzyt7iycVregBRNP4Huhu64FuYphm3mEtRWx9+CZ6V5VM91BWOu5v5CS2aFklUyU6yHn6TTU+nO7S7eNP/X3qge+uFzCwTHEyni/9OpI7h8k+PjpaVV3P8wgBTNw6gF+dLHjOn6tifQsyuMtcq8L1weQUyQa9I4e8X17qB0G2HhN0e/b3OjQbBTcO2/R/4yFALptrWgVNpzxZl3TuLQvLKgVEfsiQ9PfQ2RokojEv+G5MIbtTTZnnTnD3XJQ++6hYE6I3xQ27R4g1XtLOawZWF2GxTJ7HM7pyrEdzFIWU330R2SWYW6j1GX608ZjpuC11qXrN973Gr/ZEn89j+ZKRWFRB9bG+fw0SF12hODv4Ac8SxW98oXxAJpK8CMXTM2w7rcssfYPvihImQA1uQxulUZ2GJhzQo6cs52ueJy6kYdBEiDDtOuCzbiWYoIeiI/aDvlZKnYLHptFZJcEdqMa0SoO05s/zooyhZfL7UzsYQIcCFCd4ijzxIck8Nr5SfXSF+/hgQYO+c+ynnHrWx6VTVKQvRhAM2ff/uk9AEN8g35hiZTV8aiGKBkDxqAC5LaVMJvNOMVk+FRaAU2tBEWzQ4nczEqeugP+P7SWXI/NEQ4oTY/VzHwKYwhdKfoQJMeLOm6DX7U8S2ybyfAjzDEvQAhHTsTb40xaCyZffpNdvKIrSR0vE2UT+Ogb5U3NcBXEwTAO1tQ7a3S8BYfIGFAx7Zv7BpA6GiF8qoSjQwWCtRligzBil7hYwFSmA+wDbpL7aFaDHHGIjid1Fd9rDFRW8H0txXcFvEPxEbXqZF6CQMj1MLKqhyhFAzuLEkZAS7hy6D+thRglD6ib7cZ/Fg8pipyhkiVCTmDXOmrRTkfTffanHXl3gdqON6N2BkrkZZl8W9kZbADN/P99gNQM8WB3otsLxwl2f4i7znF4XxAFR5+geB2DebBKcHZHCldL8TQNIl8nb/Rr0jzf3AObD6MsosNw/ApnIgAUkZhSdThPU9kptCLnB5v4yzTKzQ4eezOznT3A7LegGWLMJwwO3HCFJSnHEALDTJeMY1HmBN05yTicewDTsc9MqVGMcGvON3ywlLo6SMOMd+VDla96p9UJCrBm3OBFmp9Ry4xqPm0q8WUdL8OAS+8oqKxKwucF5kf0JV3FA5Y2H7I+Os6xHpMfjstWaRfAetrRGfH4nUX6msJGYcYugaZZynaPWcsM7kupNwV2uTQCGjcLoETRDuFIE3rRsDZ1cH9ZlmjO1mUqj0+d3R9ohk5JBxBiisk9IHpppPxes83zo0Ydwvy6chi/OfklOQASys1D2z3S4N1hV87G4Gh162MElLPFbEvFtxJc7k5cE3hXoXPzD0DaC/Sudc+KwYVrpC0fFkOWXBvmK0vkKEslk7mUbIabwfgpWzPd4YoK5BsWzsEp50m7UzUWOzynz1XAn6eaVuFthTYSCZ4B4hMlXsyAJsY+1Z+rHYC+YtlIRGgjr555E2HsL/ItjD77kJZh85paXsrwamTqrRi+x9CE2aNFdYMKhoudmr/YHS1vxjjRpx+PqNhgZZqMvkSZnP8q37qlgZnCVwe32kkv1/CK4VAikNCjzKjeciFePfAy4RnNrvmrI0CtP3nnZCOJRAAtJKomYevSyRzAqs6oDsOZrTgEfy25w6iIiiXIRog7WtKAv83fpdO94+ed5N3898Ajoc1iGFtEPZCZLqnLJSYLr0d4g+Je0IJQaYCdmOSzZu6n8rAXGI/MrEvSBcn3k/32JflNoIToIDw60pXBKK1SA9lW/e+jkfOJW6MNa8jKSAI7G/Jj4wTaTnIKOVbadqajwke/weg4Ba0HtRi0WgmJU/hVW00uxJmNioERUKYJfBngMSkh88S0Jiiq0zFP8NvY1TXR/QtvNtL9xit262LUSUS57x4wHE6V9gPDxLMbhe+MAR6YnNbaFauAqvW9RL+GYpfRM/sFd9DaHIUp4ZlebogJve6NsjZ9EhvGgw9OWodZ6uiuKBROzxBksjm899AkKnki9QtSxRUx331GASpe7oycr6A6BzQja88r0Tf2H9qYZVzzc7zaceNIjUkpNg+3W+BP9S8zhkgcRvcye0h66xfue1UZF+B7mQoCd0lFo3j/4EpBIZAN5bmO8d7OVFKNFD7Q9U8AUNM9w+6SOC3uWtekBPzaJgfnzu0u/ZO0VFypRE0XFOxCRmEdgBXADqkgkp7VZn+i73lN/Apv1vQxl0IfWMUPG9B+U204dSUDV3pJPWvdVLqV1W6SkIBQQdOz/i8LgQHhWne7+54ZQFwoJLWxlV9SIOSRAzyUwMKiAUjs5gZK2SGtcAAFhH7s67AABLQQsDbanAwNhtA4U4ebaprqYeytkG4Ke1FrnrAbRY4iV/SscRKPpn0lp6VF2A2PJmfowQNg3++IV4SKt47q+zhSYEQlHBHwUOPI7NxpLcw+l8ENqDjiqyQw+HrjC/atTY5k733GmwXS+jS2KMiaBdZ2YdUNwpvH6ughfxkc4m50TzUqeq+b29FiJ8A6LsgJvXin3hgyo06imBb9rx7hbmBmEKuB0D8c2OMX6Mp958ORN7hyRktf0YNgrWXiBcIeUZOrFRuLWd3eJ8Mk9xUIOccfrOUCU6Bx0Bj/dKa9I/e2HpVCTY9e011wuL+QFWNFHBPfxYdiBj4ttR8yrgJd6t6ZHz5zxWpvH+B0Kjc1V9sfW1cNX6MKSQ17+zoJkzxyOEctrua3vxxSrl5Hhfu2SI32wbiWPDwAIb+8JnLaAMA8aghcVZKwQas813QYHLW897c+Kv9kl/gQWKsoGZBH9f49Bi3Q2qobVbajkCQFLKf+fUgqBqNxm/w+Rs74AAAAAAA="};

/* engine/chain-view.js */
/* Draws a live chain in ink, link by link, as in the original picture: links turned flat and on edge by turns, spare coils in the hand, the iron weight at the end.
   ChainView.draw(c, cam, rope): rope is one entry of Chain.frame(s). The links are counted from the weight, so they never slide along the chain. Also adds the sound and dust of the weight on the ground to Effects. */
(function (G) {
'use strict';
const PITCH = .046, HL = .0268, HW = .0122, INK = '#1d1916', IRON = '#a79a86', TAU = 2 * Math.PI, { hypot, atan2, cos, sin, min, max } = Math;
let art = null; const iron = () => { if (!art) { art = new Image(); art.src = G.Duel.iron.url; } return art; };
/* evenly spaced places along a line: [x, y, angle, z] */
function places(P, n, dim) { const out = []; let x = P[0], y = P[1], z = dim > 2 ? P[2] : 0, need = PITCH / 2; const at = []; for (let i = 1; i < n; i++) { let X = P[i * dim], Y = P[i * dim + 1], Z = dim > 2 ? P[i * dim + 2] : 0, l = hypot(X - x, Y - y); while (l >= need && l > 0) { const u = need / l; x += (X - x) * u; y += (Y - y) * u; z += (Z - z) * u; at.push([x, y, z]); l -= need; need = PITCH / 2; } need -= l; x = X; y = Y; z = Z; } for (let k = 0; k + 1 < at.length; k += 2) { const a = k ? at[k - 1] : [P[0], P[1]], b = at[k + 1]; out.push([at[k][0], at[k][1], atan2(b[1] - a[1], b[0] - a[0]), at[k][2]]); } return out; }
/* takes the shiver out of a slack line without shortening it much; both ends stay */
const calm = (P, n, dim) => { const Q = P.slice(); for (let r = 0; r < 2; r++) for (let i = 1; i < n - 1; i++) for (let k = 0; k < 2; k++) Q[i * dim + k] = Q[i * dim + k] * .5 + (Q[(i - 1) * dim + k] + Q[(i + 1) * dim + k]) * .25; return Q; };
function links(c, m, L) { const z = m.z, face = new Path2D(), edge = new Path2D(), l = HL * z, w = HW * z, r = w * .95; L.forEach(([x, y, a], k) => { const X = m.sx(x), Y = m.sy(y), C = cos(-a), S = sin(-a), p = (u, v) => [X + C * u - S * v, Y + S * u + C * v]; if (k & 1) { const s = l * .82; edge.moveTo(...p(-s, 0)); edge.lineTo(...p(s, 0)); } else { face.moveTo(...p(-l + r, -w)); face.lineTo(...p(l - r, -w)); face.quadraticCurveTo(...p(l, -w), ...p(l, 0)); face.quadraticCurveTo(...p(l, w), ...p(l - r, w)); face.lineTo(...p(-l + r, w)); face.quadraticCurveTo(...p(-l, w), ...p(-l, 0)); face.quadraticCurveTo(...p(-l, -w), ...p(-l + r, -w)); face.closePath(); } });
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = max(1.5, .0125 * z); c.stroke(face); c.strokeStyle = IRON; c.lineWidth = .0042 * z; c.stroke(face); c.strokeStyle = INK; c.lineWidth = max(1.6, .0150 * z); c.stroke(edge); c.strokeStyle = IRON; c.lineWidth = .0042 * z; c.stroke(edge); }
/* chain he has not paid out hangs from the hand in loops; dropped, they lie on the ground */
function coils(c, m, R) { const h = R.h; for (let k = 0; k < 3; k++) { const len = min(.76 - k * .06, R.spare - k * .76); if (len < .2) break; const low = R.free ? max(0, min(1, 1 - h[1] / .35)) : 0, a = len / TAU * (.62 + low * .75), b = len / TAU * 1.32 * (1 - low * .86), P = [], N = 36, tip = -.02 + k * .025; for (let i = 0; i <= N; i++) { const t = i / N * TAU + Math.PI / 2, x = cos(t) * a, y = sin(t) * b - b; P.push(h[0] + x + tip - y * .10 * (k - 1), max(.012 + k * .008, h[1] + y + low * b)); } links(c, m, places(P, N + 1, 2)); } }
function weight(c, m, R) { const A = G.Duel.iron, img = iron(), k = m.z / A.scale, x = R.p[0], y = R.p[1]; if (!img.complete || !img.naturalWidth) return; c.save(); c.translate(m.sx(x), m.sy(y)); c.rotate(-R.ang); c.scale(k, k); c.imageSmoothingQuality = 'high'; c.drawImage(img, A.x, A.y, A.w, A.h); c.restore(); }
/* the path of the weight in the last ticks, as one dry stroke */
function streak(c, m, T) { const n = T.length; if (n < 4) return; c.save(); c.fillStyle = INK; for (const [o, w, al] of [[0, .030, .20], [.018, .010, .34], [-.020, .007, .30]]) { c.globalAlpha = al; c.beginPath(); const L = [], Q = []; for (let i = 0; i < n; i++) { const a = T[max(0, i - 1)], b = T[min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, u = i / (n - 1), h = w * u * .5, X = T[i][0] - dy / l * o, Y = T[i][1] + dx / l * o; L.push([X - dy / l * h, Y + dx / l * h]); Q.push([X + dy / l * h, Y - dx / l * h]); } L.concat(Q.reverse()).forEach((p, i) => i ? c.lineTo(m.sx(p[0]), m.sy(p[1])) : c.moveTo(m.sx(p[0]), m.sy(p[1]))); c.fill(); } c.restore(); }
/* the turns round a blade or a pair of shins: only their near side is seen */
function turns(c, m, w) { const wide = w.on === 'blade' ? .026 : .115, up = w.on === 'blade' ? .026 : .040, n = min(4, w.turns); for (let k = 0; k < n; k++) { const t = min(1, n - k), cx = w.x + w.d[0] * up * (k - .5), cy = w.y + w.d[1] * up * (k - .5), nx = w.d[1], ny = -w.d[0], P = []; for (let i = 0; i <= 8; i++) { const u = (i / 8 * 2 - 1) * wide * t; P.push(cx + nx * u + w.d[0] * u * .28, cy + ny * u + w.d[1] * u * .28 - (w.on === 'blade' ? 0 : (1 - (u / wide) ** 2) * .018)); } links(c, m, places(P, 9, 2)); } }
G.ChainView = { draw(c, m, R) { if (!R) return; c.save(); if (R.trail) streak(c, m, R.trail); links(c, m, places(calm(R.a, R.a.length / 2, 2), R.a.length / 2, 2)); coils(c, m, R);
    const n = R.p.length / 3; let L = places(R.wrap ? R.p : calm(R.p, n, 3), n, 3); if (R.wrap) { const legs = R.wrap.on === 'legs'; L = L.map(q => q); if (legs) L = L.filter(q => !(q[3] < -.02 && hypot(q[0] - R.wrap.x, q[1] - R.wrap.y) < .13)); } links(c, m, L); if (R.wrap) turns(c, m, R.wrap); weight(c, m, R); c.restore(); } };
const E = G.Effects, was = E && E.event; if (was) E.event = (e, now, o) => { if (e.e !== 'iron') return was(e, now, o); const k = min(1, e.v / 7); o.ink.splash(e.p[0], 4 + k * 9 | 0, .014 + .02 * k); o.snd.drum(.12 + .3 * k); o.snd.ring(.05 + .08 * k, 480); o.view.cam.shake = max(o.view.cam.shake, 3 * k); return 0; };
iron();
})(window);

/* src/compat.js */
/* What browsers a few years old, as in televisions, do not have yet. */
(function (G) {
'use strict';
const E = G.Element && Element.prototype; if (!E) return;
if (!E.replaceChildren) E.replaceChildren = function (...l) { while (this.firstChild) this.removeChild(this.firstChild); this.append(...l); };
/* rows without gaps between their parts */
const d = document.createElement('div'), i = () => d.appendChild(document.createElement('i')); d.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden'; i(); i(); document.body.appendChild(d); if (d.scrollHeight < 1) document.body.classList.add('nogap'); d.remove();
})(typeof window !== 'undefined' ? window : globalThis);

/* src/save.js */
/* What this browser remembers between visits. Without storage the game still runs. */
(function (G) {
'use strict';
const KEY = 'sword-saint.v1', first = { rests: 0, best: 0, runs: 0, wins: 0, learned: false, sound: true, /* settings.js: undefined means the device decides */ volume: 5, shake: undefined, full: undefined, lefty: false, size: 1, keys: null, letters: null, scores: [], light: 0, /* tv.js: true or false once he has chosen */ tv: undefined };
let data = Object.assign({}, first); try { Object.assign(data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* no storage */ }
G.Save = { get: k => data[k], set(o) { Object.assign(data, o); try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* no storage */ } } };
})(window);

/* src/tv.js */
/* Is this a television? Many of them, and most sticks and boxes, do not say so in their name, so three things are asked:
     the name; a graphics chip of the kind only phones, tablets and televisions have, where there is no touch; and how fast the processor is, where there is no touch.
   TV.on: a television: remote control and light picture. TV.slow: a slow device without touch: light picture only.
   What he chose on the title or in the settings (Save 'tv') goes before all of it, and #tv or #full in the address before that. */
(function (G) {
'use strict';
const NAME = /\bTV\b|SmartTV|SMART-TV|Tizen|Web0S|webOS|NetCast|BRAVIA|VIDAA|HbbTV|BrowseHere|CrKey|GoogleTV|AppleTV|MiTV|MIBOX|AQUOS|Hisense|Viera|Vewd|InettvBrowser|SonyCEBrowser|Roku|PlayStation|Xbox|\bDTV|\bAFT[A-Z0-9]+\b|X11.*Silk\//i, CHIP = /Mali|PowerVR|Adreno|VideoCore|Vivante|Immortalis|Tegra/i, SLOW = 30 /* milliseconds for the sum below; a computer takes 5 to 20, a television 40 and more */;
const touch = navigator.maxTouchPoints > 0, ua = navigator.userAgent, desk = /Mac OS|CrOS/.test(ua);
function chip() { try { const g = document.createElement('canvas').getContext('webgl'), i = g && g.getExtension('WEBGL_debug_renderer_info'), n = i ? String(g.getParameter(i.UNMASKED_RENDERER_WEBGL)) : '', x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return n; } catch (e) { return ''; } }
/* the same kind of work as a duel's, three times; the best counts, because the first is slow everywhere */
function speed() { let best = 1e9; for (let k = 0; k < 3; k++) { const t = performance.now(), a = new Float64Array(512); let s = k; for (let i = 0; i < 4e5; i++) { const j = i * 7 & 511; a[j] = Math.hypot(a[j ^ 1] - s, i & 15) * .5; s = a[j] > 9 ? s * .5 : s + .1; } best = Math.min(best, performance.now() - t); if (best < SLOW / 2 || s === .123) break; } return best; }
const asked = /^#(tv|full)$/.exec(location.hash) || /[?&](light|full)\b/.exec(location.search), said = Save.get('tv'), T = G.TV = { on: false, slow: false, full: false, chip: '', ms: 0, touch,
  /* another version from now on: the page begins anew with it */
  choose(v) { Save.set({ tv: v, light: 0 }); try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* not allowed here */ } location.reload(); } };
if (asked) { T.on = asked[1] === 'tv'; T.slow = asked[1] === 'light'; T.full = asked[1] === 'full'; } else if (typeof said === 'boolean') { T.on = said; T.full = !said; }
if (!asked && typeof said !== 'boolean' || asked && asked[1] === 'light') { T.on = NAME.test(ua); if (!T.on && !touch && !desk) { T.chip = chip(); T.on = CHIP.test(T.chip) && !/Direct3D/i.test(T.chip); } }
if (!T.full && !touch) { T.ms = speed(); T.slow = T.slow || T.ms > SLOW; }
})(window);

/* src/board.js */
/* Where the high scores live. The rest of the game knows only this: list (best first), name (the one last used), add(row) and rename(id, name).
   Now it is this browser, under a key of its own, so that nothing else saved can harm it. An online board takes this file's place: it keeps the same four, answers from what it has at once, and sends in its own time.
   Without storage the scores last until the page is closed. A name is only ever text: whoever shows one uses textContent. */
(function (G) {
'use strict';
const KEY = 'sword-saint.scores.v1', KEEP = 5, LONG = 12;
/* letters of any language; no control signs, nothing that is invisible or turns the line round */
const clean = s => [...String(s).replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').replace(/^ /, '')].slice(0, LONG).join('');
const text = v => typeof v === 'string' ? clean(v).trim() : '', order = l => l.sort((a, b) => b.score - a.score).slice(0, KEEP);
const valid = r => r && Number.isFinite(r.score) && r.score > 0 ? { id: String(r.id), name: text(r.name), score: Math.round(r.score), won: Math.max(0, Math.min(5, r.won | 0)) } : null;
let kept = { name: '', rows: [] };
function read() { let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { return !!kept.rows.length; } if (!d || !Array.isArray(d.rows)) return false; kept = { name: text(d.name), rows: order(d.rows.map(valid).filter(Boolean)) }; return true; }
function write() { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) { /* no storage */ } }
/* scores from before there were names: 1000, 2000, 3000 ... for the duels won and up to 1800 more for each. Same duels, same share of the rest, in today's numbers (scores.js) */
if (!read()) { const old = Save.get('scores'); kept.rows = order((Array.isArray(old) ? old : []).map((r, i) => { if (!r || typeof r.k !== 'string') return null; const won = r.k.length; return valid({ id: 'old' + i, name: '', score: won * 10000 + Math.max(0, Math.min(1800 * won, r.n - 500 * won * (won + 1))) * 4 / 3, won }); }).filter(Boolean)); if (kept.rows.length) write(); }
G.Board = {
  clean,
  get list() { return kept.rows; },
  get name() { return kept.name; },
  /* row: { score, won }. Gives its id, or null if it is not among the best. It carries the last name until he types another */
  add(row) { read(); const r = valid({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: kept.name, score: row.score, won: row.won }); if (!r) return null; kept.rows = order(kept.rows.concat(r)); write(); return kept.rows.includes(r) ? r.id : null; },
  rename(id, name) { read(); kept.name = text(name); for (const r of kept.rows) if (r.id === id) r.name = kept.name; write(); },
};
})(window);

/* src/names.js */
/* His name in the table. It stands in his own row from the start, with the name he used last, and every letter counts as it is typed: nothing has to be confirmed, and the coin works at any moment.
   Keyboard, phone and tablet type into a field. A television's remote and a gamepad get letters to choose from (glyphs), and so does an iPad in full screen, which leaves full screen when its own keyboard is used. */
(function (G) {
'use strict';
const $ = i => document.getElementById(i), body = document.body, ROW = 10, DEAF = 500, KEYS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '-', '_', '←', 'OK'], BACK = /^(Escape|GoBack|BrowserBack)$/;
let input, id = null, field, tag, pad, since = 0, fresh = true;
const glyphs = () => !!input && (input.any === 'remote' || input.any === 'pad') || body.classList.contains('corner');
const open = () => $('end').classList.contains('lettering') && body.dataset.screen === 'end';
const mode = () => { const g = glyphs(); body.classList.toggle('glyphs', g); if (!g && pad) close(); };
function show() { tag.textContent = field.value || 'Your name'; tag.classList.toggle('none', !field.value); }
function set(v) { v = Board.clean(v); if (field.value !== v) field.value = v; Board.rename(id, v); show(); }
/* ---- the letters ---- */
function build() { pad = document.createElement('div'); pad.id = 'letters'; pad.append(...KEYS.map(k => { const b = document.createElement('button'); b.textContent = k; b.onclick = () => hit(k); if (k === '←') b.setAttribute('aria-label', 'Delete'); if (k === '_') b.setAttribute('aria-label', 'Space'); return b; })); $('best').after(pad); }
function hit(k) { if (k === 'OK') return done(); set(k === '←' ? [...field.value].slice(0, -1).join('') : field.value + (k === '_' ? ' ' : k)); }
function letters() { if (!pad) build(); $('end').classList.add('lettering'); pad.firstChild.focus({ preventScroll: true }); }
function close() { $('end').classList.remove('lettering'); }
function done() { close(); light(); }
function light() { const a = $('again'); (a.disabled || a.hidden ? $('home') : a).focus({ preventScroll: true }); }

G.Names = {
  field(r) { id = r.id; field = document.createElement('input'); tag = document.createElement('button'); const box = document.createElement('em'); box.className = 'name';
    Object.assign(field, { id: 'myname', type: 'text', value: r.name, placeholder: 'Your name', autocomplete: 'off', spellcheck: false }); for (const [k, v] of [['aria-label', 'Your name'], ['autocorrect', 'off'], ['autocapitalize', 'words'], ['enterkeyhint', 'done']]) field.setAttribute(k, v);
    tag.id = 'mynamed'; tag.onclick = letters; show(); box.append(field, tag);
    field.addEventListener('input', e => { if (!e.isComposing) set(field.value); }); field.addEventListener('compositionend', () => set(field.value));
    field.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); /* the page takes every other touch for itself */
    field.addEventListener('blur', () => { if (Board.name !== field.value) set(field.value.trim()); scrollTo(0, 0); /* a phone's keyboard has moved the page */ });
    return box; },
  /* the end screen is up. Without a name yet he can type at once; on glass the keyboard waits for his finger */
  ask() { close(); mode(); if (!$('best').querySelector('#myname')) return; since = performance.now(); fresh = false; if (field.value || input.any === 'touch') return; (glyphs() ? tag : field).focus({ preventScroll: true }); },
  listen(i) { input = i; const device = i.ondevice, onpad = i.onpad; i.ondevice = d => { device(d); mode(); };
    i.onpad = k => { if (open()) { const l = [...pad.children], at = l.indexOf(document.activeElement), to = at + ({ left: -1, right: 1, up: -ROW, down: ROW }[k] || 0); if (at >= 0 && to !== at) { if (l[to]) l[to].focus(); else if (k === 'down') light(); return true; } if (at >= 0 && k === 'guard') { hit('←'); return true; } if (k === 'start') { done(); return true; } } return onpad(k); };
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => setTimeout(mode)); mode(); },
};
/* first of all listeners, because the remote would take a phone keyboard's Enter for its OK. A key still held or struck in the heat of the duel is not a letter */
addEventListener('keydown', e => {
  if (open() && !e.ctrlKey && !e.metaKey && !e.altKey) { if (BACK.test(e.key) || e.keyCode === 461 || e.keyCode === 10009) { e.preventDefault(); e.stopImmediatePropagation(); done(); return; } if (e.key === 'Backspace' || [...e.key].length === 1 && !(e.key === ' ' && input.any === 'pad')) { e.preventDefault(); e.stopImmediatePropagation(); hit(e.key === 'Backspace' ? '←' : e.key); return; } }
  if (!field || e.target !== field) return; e.stopImmediatePropagation(); if (e.isComposing || e.keyCode === 229) return;
  if (!fresh) { if (e.repeat || performance.now() - since < DEAF) { e.preventDefault(); return; } fresh = true; }
  if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); field.blur(); if (input.any !== 'touch') light(); } }, true);
/* televisions that say Back by going one page back */
addEventListener('popstate', e => { if (open()) { e.stopImmediatePropagation(); done(); } }, true);
})(window);

/* src/levels.js */
/* The levels in order. A level is playable as soon as its fighter is in the build; one that is not there yet is passed over.
   mind changes how sharp the opponent is. react: ticks before he sees what you do. noise: how often he picks badly. sims: how many futures he weighs.
   shake: balance he loses to a good guard. mercy: how often he spares a man off balance. rest: ticks he waits between his attacks. aggression and patience run from 0 to 1. tempo is the speed of time in that duel. */
(function (G) {
'use strict';
G.Levels = [
  { id: 'monk', ring: 'Water', kanji: '水', stage: 'windfarm', mind: { react: 18, noise: 17, slip: 4, sims: 4, aggression: 0.45, patience: 0.7, rest: 125, shake: 56, least: 20 }, tempo: 1 },
  { id: 'brute', ring: 'Fire', kanji: '火', stage: 'foundry', mind: { react: 19, noise: 17, slip: 4, sims: 4, aggression: 0.4, patience: 0.6, rest: 130, shake: 80, mercy: 0.2, least: 22 }, tempo: 1 },
  { id: 'ninja', ring: 'Earth', kanji: '地', stage: 'shrine', mind: { react: 16, noise: 14, slip: 3.5, sims: 4, aggression: 0.5, patience: 0.6, rest: 80, shake: 46, mercy: 0.3, least: 21 }, tempo: 1 },
  { id: 'archer', ring: 'Wind', kanji: '風', stage: 'highway', mind: { react: 16, noise: 11, slip: 3.2, sims: 5, aggression: 0.55, patience: 0.5, rest: 80, shake: 36, mercy: 0.3, least: 21 }, tempo: 1 },
  { id: 'giant', ring: 'Void', kanji: '空', stage: 'city', mind: { react: 12, noise: 9, slip: 2.6, sims: 5, aggression: 0.65, patience: 0.4, rest: 90, shake: 36, mercy: 0.35, least: 20 }, tempo: 1 },
];
/* THE ONE PLACE TO MAKE THE WHOLE GAME HARDER OR EASIER. 0: the numbers above as they stand. .2: a fifth less help for the person in every duel: shorter pauses between attacks, less balance lost to a good guard, less mercy; and half as much off the slowing of quick blows and the time he needs to see what you do */
const HARDER = .2;
for (const { mind: m } of G.Levels) { for (const k of ['rest', 'shake']) m[k] = Math.round(m[k] * (1 - HARDER)); for (const k of ['least', 'react']) m[k] = Math.round(m[k] * (1 - HARDER / 2)); if (m.mercy) m.mercy *= 1 - HARDER; }
/* a fighter's sheet with a level's mind laid over it */
G.Levels.sheet = l => { const d = G.Sim.derive(G.Duel.fighters[l.id]), m = l.mind, by = { react: m.react - d.react, noise: m.noise - d.noise, slip: m.slip - d.slip }; for (const f of new Set(Object.values(d.forms))) { for (const k in by) f[k] += by[k]; f.temper = { aggression: m.aggression, patience: m.patience }; } return d; };   // a wounded man's sheet keeps its own losses
G.Levels.ready = () => G.Levels.filter(l => G.Duel.fighters[l.id] && (G.READY ? G.READY[l.id] : G.Duel.tables[l.id]));
})(typeof window !== 'undefined' ? window : globalThis);

/* src/input.js */
/* The keyboard layout. Ring finger on A and index on D walk, so everything else belongs to fingers that are free while he walks:
   middle finger W (high) and E (thrust), little finger Shift (low), thumb Space (roll, the way he is walking, else back; with Shift a leap). The mouse hand cuts and blocks.
   No move needs more than two letter keys at once, which any keyboard can report; Shift is wired apart. S, F, J, K and L are spares. Ctrl is left alone: Ctrl + W closes the page.
   What the person is pressing: mouse with keyboard, gamepad and touch, turned into one small state.
   x: -1 back, 1 forward. aim: 1 high, 0 middle, -1 low.
   No press is lost: a press keeps for a few ticks, so one made a moment early still counts; a guard, roll or leap keeps for as long as its button is down; the shortest tap on a direction is one small step (nudge), never a leap: quick taps are how he keeps his distance;
   and a guard whose button is still down comes back after whatever broke it (owe). fresh tells game.js that something was pressed, so that it answers in the very next picture. */
(function (G) {
'use strict';
const KEEP = 20, DEFEND = /^(guard|dash|leap)$/, ATTACK = /^(cut|thrust|upper|lower)$/, AIMED = { high: 1, low: -1 };
/* the first layout; Mouse0 and Mouse2 are the left and right button. The first key of an act is the one shown and changed in settings.js, the others are spares */
const KEYS = { KeyA: 'left', KeyD: 'right', KeyW: 'up', ShiftLeft: 'down', KeyE: 'point', Space: 'dash', Mouse0: 'cut', Mouse2: 'guard', ShiftRight: 'down', KeyS: 'down', KeyF: 'point', KeyJ: 'cut', KeyK: 'thrust', KeyL: 'guard', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
class Input {
  constructor() { this.held = {}; this.x = 0; this.aim = 0; this.stance = 0; this.want = null; this.nudge = 0; this.owe = false; this.fresh = false; this.any = null; this.pad = {}; this.keys = KEYS; /* asleep: the menu has the keys and the mouse */ this.asleep = false; }
  /* names: left, right, up, down, point (held), cut, thrust, guard, dash, leap, and high and low: a cut on that line whatever else is held */
  down(k) { if (this.held[k]) return; this.held[k] = 1; this.sum(); this.fresh = true;
    if (k === 'left' || k === 'right') { this.nudge = k === 'right' ? 1 : -1; this.since = 0; }
    else if (k in AIMED) this.press('cut', AIMED[k]); else if (k === 'cut' || k === 'thrust' || k === 'guard' || k === 'dash' || k === 'leap') this.press(k); }
  up(k) { delete this.held[k]; if (k === 'guard') this.owe = false; this.sum(); }
  sum() { const h = this.held; this.x = (h.right ? 1 : 0) - (h.left ? 1 : 0); this.aim = (h.up ? 1 : 0) - (h.down ? 1 : 0) || this.stance; }
  press(k, aim) { if (k === 'cut' && aim === undefined && this.held.point) k = 'thrust'; this.fresh = true; if (k === 'guard') this.owe = !!this.held.guard; this.want = { k, x: this.x, aim: aim === undefined ? this.aim : aim, set: aim !== undefined, age: 0 }; }
  /* touch (touch.js): upper and lower attack as the stance has them; hold: the same again after it; flee: a roll or a leap, x: which way */
  tap(k) { this.held[k] = 1; this.press(k); }
  hold(k) { this.held.again = 1; this.press(k); }
  flee(k, x) { this.held[k] = 1; this.fresh = true; this.want = { k, x, aim: 0, swift: true, age: 0 }; }
  release(k) { delete this.held[k]; delete this.held.again; }
  /* 1 high, 0 middle, -1 low: the line of every cut, thrust and unasked guard until it is changed */
  take(n) { this.stance = n; this.sum(); this.fresh = true; if (this.ontake) this.ontake(n); }
  used() { const w = this.want; this.want = null; if (w) this.owe = w.k !== 'guard' && !!this.held.guard; }
  clear() { this.held = {}; this.want = null; this.nudge = 0; this.owe = false; this.fresh = false; this.sum(); }
  tick() { if (this.nudge && ++this.since > KEEP) this.nudge = 0; const w = this.want; if (w && ++w.age > KEEP && !(DEFEND.test(w.k) && this.held[w.k]) && !(ATTACK.test(w.k) && this.held.again)) this.want = null; if (!this.want && this.owe && this.held.guard) this.want = { k: 'guard', x: this.x, aim: this.aim, age: 0 }; }
  /* ---- devices ---- */
  listen(el) {
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = this.keys[e.code]; if (!k || !this.active || this.asleep || !this.open()) return; e.preventDefault(); this.device('keys'); if (!e.repeat || k === 'left' || k === 'right') this.down(k); /* a walking key still down after a pause walks on */ });
    addEventListener('keyup', e => { const k = this.keys[e.code]; if (k) this.up(k); if (/^Meta/.test(e.code)) this.clear(); /* a Mac does not tell of keys let go while this one is down */ });
    /* the mouse attacks: left attacks, and the held keys say how; right guards, for as long as it is down. mousedown, because a pointer event does not come for a second button */
    let by = ''; addEventListener('pointerdown', e => { by = e.pointerType; }, true); el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('mousedown', e => { const k = this.keys['Mouse' + e.button]; if (!k || by === 'touch' || !this.active || this.asleep || !this.open() || e.target.closest('button')) return; e.preventDefault(); this.device('keys'); this.down(k); }); addEventListener('mouseup', e => { const k = this.keys['Mouse' + e.button]; if (k) this.up(k); });
    addEventListener('blur', () => this.clear());
  }
  /* open: is he fighting right now? On every other screen the keys belong to the page, so that Space presses the button that is marked */
  open() { return true; }
  device(d) { if (this.any !== d) { this.any = d; if (d !== 'touch' && this.stance) this.take(0); /* only the glass has stances */ if (this.ondevice) this.ondevice(d); } }
  /* called once a picture. Standard layout: stick or cross, X cut, Y thrust, B or right shoulder guard, A roll, Start pause */
  poll() {
    let p = null; try { p = [...navigator.getGamepads()].find(g => g && g.connected && g.mapping === 'standard'); } catch (e) { return; } if (!p) return;
    const b = i => p.buttons[i] && p.buttons[i].pressed, now = { left: b(14) || p.axes[0] < -.5, right: b(15) || p.axes[0] > .5, up: b(12) || p.axes[1] < -.5, down: b(13) || p.axes[1] > .5, cut: b(2), thrust: b(3), guard: b(1) || b(5) || b(7), dash: b(0), start: b(9) };
    for (const k in now) if (!!now[k] !== !!this.pad[k]) { this.pad[k] = !!now[k]; if (now[k]) { this.device('pad'); if (this.onpad && this.onpad(k)) continue; if (this.active) this.down(k); } else this.up(k); }
  }
}
Input.KEYS = KEYS; G.Input = Input;
})(typeof window !== 'undefined' ? window : globalThis);

/* src/camera.js */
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

/* src/swipe.js */
/* An iPhone held sideways: the browser gives a page no full screen there (only a tablet's does), but it takes its bars away when the page is swept up.
   So while the bars show, the page behind the picture can be swept, everywhere except on the buttons of a duel, and an arrow at the edge shows it. Once they are gone the page is held again, so no thumb brings them back.
   Upright nothing changes. Opened from the home screen there are no bars. Inside another page's frame the bars are out of reach. */
(function (G) {
'use strict';
const root = document.documentElement, BAR = 24 /* fewer points than this are no bar */, CALM = 500, phone = /iPhone|iPod/.test(navigator.userAgent), home = navigator.standalone === true || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches;
const short = () => innerWidth > innerHeight && innerHeight < Math.min(screen.width, screen.height) - BAR;
let timer = 0, fingers = 0;
const S = G.Swipe = { bars: false,
  /* may this touch move the page? */
  open: e => S.bars && !(e.target.closest && e.target.closest('#touch,input')) && !(e.touches && e.touches.length > 1),
  look() { const wide = innerWidth > innerHeight; S.bars = short(); root.classList.toggle('sideways', wide); root.classList.toggle('bars', S.bars); clearTimeout(timer);
    /* the bars are back, or he is upright: from the top again, or there would be nothing left to sweep */
    timer = setTimeout(() => { if (!fingers && scrollY > 0 && (short() || innerWidth < innerHeight)) scrollTo(0, 0); }, CALM); },
};
if (!phone || window.top !== window.self) return;
if (home) { /* begun sideways, iOS 27 keeps room for a clock that is not there. Asking for the edges anew has it measure again */
  const m = document.querySelector('meta[name=viewport]'), all = m.content, again = () => { if (short()) { m.content = all.replace(',viewport-fit=cover', ''); requestAnimationFrame(() => { m.content = all; }); } };
  addEventListener('load', () => setTimeout(again, 300)); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(again, 300); }); return; }
const arrow = document.createElement('i'); arrow.id = 'swipe'; arrow.setAttribute('aria-hidden', 'true'); arrow.innerHTML = document.querySelector('#walk [data-act=rise]').innerHTML; document.getElementById('stage').append(arrow);
for (const n of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(n, e => { fingers = e.touches.length; if (!fingers) S.look(); }, { capture: true, passive: true });
for (const n of ['resize', 'orientationchange', 'scroll', 'pageshow']) addEventListener(n, S.look); S.look();
})(window);

/* src/touch.js */
/* Two thumbs, three buttons. Every press answers as it lands, so nothing waits to find out which it was.
   Left: one pad with four directions. Its two wide sides walk; two quick taps on one of them roll him forward or dash him back, and the first of them has already begun to walk. The middle, above and below, takes a higher or a lower stance, one for each press: his body shows it, and it changes both attacks and the line of the guard.
   A thumb may slide from one direction to another without lifting. While he walks only the middle of the pad knows up and down, and only for a thumb that stays there (STAY), so one that drifts, or crosses over to turn him round, never changes the stance. The pad reaches as far as the left of the picture does: beside it is walking, over and under its middle a stance.
   Right: attack high, attack low (held, the same follows again) and block. Everything on the right that is not an attack blocks, for as long as the thumb is down.
   Pace, below, lowers the sharpness of the picture on a device that cannot keep up, never the speed of the duel. */
(function (G) {
'use strict';
const HOLD = 240, REACH = 14, LEFT = .46, TURN = 9, OFF = 7, FAR = 18, STAY = 110, TWICE = 280, $ = i => document.getElementById(i);
let input, pad, walk, mark, acts, lines, tapped = { x: 0, t: -1e9 }, turned = -1e9;
const on = new Map(), rect = e => e.getBoundingClientRect();
/* what the thumb landed on: a button and the ring round it, the pad, or the open rest */
function find(e) {
  let best = null, v = REACH; for (const b of acts) { const r = rect(b), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; if (d < v) { v = d; best = b; } } if (best) return best.dataset.act;
  const r = rect(pad), a = rect(acts[0]); const mirrored = document.body.classList.contains('lefty'); /* settings.js: the two hands change sides */ if ((mirrored ? e.clientX < a.right : e.clientX > a.left) && e.clientY > a.top) return acts.map(b => { const q = rect(b); return [Math.abs(e.clientX - q.left - q.width / 2), b.dataset.act]; }).sort((x, y) => x[0] - y[0])[0][1]; return (mirrored ? r.right - e.clientX : e.clientX - r.left) < r.width * LEFT ? 'pad' : 'guard'; }
/* the ground is drawn only a little way below the feet. Under raised men it fades out into the paper, so that no edge shows */
const soft = new WeakMap();
function soften(img) { const g = img.ground; if (soft.has(g)) { img.ground = soft.get(g); return; } const c = document.createElement('canvas'), h = g.height; c.width = g.width; c.height = h; const x = c.getContext('2d'), f = x.createLinearGradient(0, h * .5, 0, h); x.drawImage(g, 0, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = f; x.fillRect(0, 0, c.width, h); soft.set(g, c); soft.set(c, c); img.ground = c; }
/* where on the pad: how far to the right and how far up from its centre, and whether that is its middle */
const spot = (e, less) => { const r = rect(walk), m = rect(lines[0]), x = e.clientX - r.left - r.width / 2; return { x, y: r.top + r.height / 2 - e.clientY, mid: Math.abs(x) < m.width / 2 - less }; };
const others = (p, k) => [...on.values()].some(q => q !== p && q.k === k);
const light = k => { for (const s of [...mark, ...lines]) s.classList.toggle('on', (s.dataset.act || +s.dataset.x) === k); }, button = k => acts.find(b => b.dataset.act === k);
function go(p, x) { if (p.x === x) return; p.x = x; p.y = 0; input.up(x > 0 ? 'left' : 'right'); input.down(x > 0 ? 'right' : 'left'); light(x); }
function halt(p) { p.x = 0; input.up('left'); input.up('right'); input.nudge = 0; }
/* y: 1 a higher stance, -1 a lower one */
function take(p, y) { clearTimeout(p.timer); p.timer = p.due = 0; tapped.x = 0; if (p.x) halt(p); p.y = y; light(y > 0 ? 'rise' : 'sink'); const n = Math.max(-1, Math.min(1, input.stance + y)); if (n !== input.stance) input.take(n); }
/* the first touch: up, down or a side. In the very centre he waits for the thumb to choose */
function land(e, p) { const s = spot(e, 0); if (s.mid) { if (Math.abs(s.y) > OFF) take(p, Math.sign(s.y)); return; } const x = Math.sign(s.x), twice = tapped.x === x && p.t - tapped.t < TWICE; tapped = twice ? { x: 0, t: -1e9 } : { x, t: p.t }; go(p, x); if (twice) { p.fled = x > 0 ? 'dash' : 'leap'; input.flee(p.fled, x); } }
function slide(e, p) { const s = spot(e, p.x ? 6 : 0), y = s.mid && Math.abs(s.y) > (p.x ? FAR : OFF) ? Math.sign(s.y) : 0;
  if (y !== p.due) { clearTimeout(p.timer); p.timer = p.due = 0; }
  if (p.x) { if (s.x * p.x < -TURN) { tapped.x = 0; go(p, -p.x); } if (y && !p.due) { p.due = y; p.timer = setTimeout(() => take(p, y), STAY); } return; }
  if (!s.mid) go(p, Math.sign(s.x)); else if (y && y !== p.y) take(p, y); }
function down(e) { e.preventDefault(); if (on.has(e.pointerId)) return; try { pad.setPointerCapture(e.pointerId); } catch (x) { /* already lifted */ } input.device('touch');
  const k = find(e), p = { k, x: 0, y: 0, due: 0, t: e.timeStamp }; if (others(p, k)) return; on.set(e.pointerId, p);
  if (k === 'pad') { land(e, p); return; } button(k).classList.add('on'); if (k === 'guard') input.down(k); else { input.tap(k); p.timer = setTimeout(() => input.hold(k), HOLD); } }
function move(e) { const p = on.get(e.pointerId); if (p && p.k === 'pad') slide(e, p); }
function lift(id) { const p = on.get(id); if (!p) return; on.delete(id); clearTimeout(p.timer);
  if (p.k === 'pad') { if (p.fled) input.release(p.fled); input.up('left'); input.up('right'); light(0); }
  else { button(p.k).classList.remove('on'); if (p.k === 'guard') input.up('guard'); else input.release(p.k); } }
G.Touch = {
  listen(stage, i) { input = i; pad = $('touch'); walk = $('walk'); mark = [...walk.querySelectorAll('[data-x]')]; acts = [...document.querySelectorAll('#acts button')]; lines = [...walk.querySelectorAll('[data-act]')]; i.ontake = n => { lines[0].classList.toggle('in', n > 0); lines[1].classList.toggle('in', n < 0); walk.dataset.stance = n; }; i.ontake(i.stance);
    pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => lift(e.pointerId));
    /* the page never scrolls, zooms or selects under a thumb */
    for (const n of ['touchstart', 'touchmove']) document.addEventListener(n, e => { if (G.Swipe.open(e)) return; /* swipe.js: an iPhone sideways, its bars still there */ if (n === 'touchmove' || !e.target.closest('button,input') || e.target.closest('#touch')) if (e.cancelable) e.preventDefault(); }, { passive: false });
    for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu', 'selectstart', 'dragstart']) document.addEventListener(n, e => { if (n === 'contextmenu' || !(e.target.closest && e.target.closest('input'))) e.preventDefault(); }, { passive: false });
    /* sound and full screen are allowed only when a finger lifts, not when it lands */
    document.addEventListener('touchend', e => { if (G.Sound.on && G.Sound.ctx && G.Sound.ctx.state !== 'running') G.Sound.ctx.resume(); if (this.wants || e.target.closest && e.target.closest('#learn,#go')) { this.wants = false; this.full(); } }, true); this.watch(); },
  clear() { for (const id of [...on.keys()]) lift(id); }, wants: false,
  /* sideways, the ground is raised so that the men stand above the buttons; their size stays the same (camera.js) */
  fit(view, redraw) { view.measure = () => { const p = view.scene.p, s = rect(view.cv), r = [...acts, walk].map(rect).filter(q => q.width && q.top < s.bottom - 4); if (p.own === undefined) p.own = p.foot; view.raised = r.length > 0; if (view.raised) soften(view.scene.img); p.foot = r.length ? Math.max(.6, Math.min(p.own, (Math.min(...r.map(q => q.top)) - s.top) / s.height)) : p.own; };
    /* a phone gives its new size a moment after it is turned, so the picture follows the canvas, not the turn */
    if (G.ResizeObserver) { let w = 0, h = 0; new ResizeObserver(() => { const r = rect(view.cv); if (Math.abs(r.width - w) + Math.abs(r.height - h) > 1) { w = r.width; h = r.height; view.size(); redraw(); /* a new size wipes the picture, and in a pause no other follows */ } }).observe(view.cv); } },
  /* full screen and sideways, where the browser allows it: Android and iPad do, from the lifting of a finger; an iPhone only from the home screen. No device is asked its name, an iPad gives that of a Mac */
  async full() { const e = document.documentElement, ask = e.requestFullscreen || e.webkitRequestFullscreen; if (this.is() || !ask || navigator.standalone || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches) return; try { await ask.call(e, { navigationUI: 'hide' }); if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (x) { /* not allowed here */ } },
  is: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  /* Safari on an iPad ends full screen whenever a finger sweeps down, takes that touch away from the page, and lets no page forbid it: its gesture lies outside the page (WebKit, WKFullScreenWindowControllerIOS.mm, and bug 206855).
     So there whatever ends it, except the switch in the pause menu, is undone at the next lift of a finger. The pad needs no slide: a tap on it takes a stance. Safari's closing button lies in the upper left corner */
  sweeps: () => 'standalone' in navigator && navigator.maxTouchPoints > 1,
  /* full screen has just begun or ended: the browser may take the focus away for a moment, which is no reason to pause */
  turning: () => performance.now() - turned < 1500,
  watch() { const seen = () => { const f = this.is(); document.body.classList.toggle('corner', f && 'standalone' in navigator); if (!f && this.was && (this.sweeps() ? Save.get('full') !== false : Save.get('full') === true)) this.wants = true; if (f !== this.was) turned = performance.now(); this.was = f; }; for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, seen); },
};
/* picture sharpness, from 1 down to .5 of what the screen could show */
G.Pace = { res: 1, watch(view, busy, redraw) { const size = view.size, P = this; let l = [], last = 0; view.size = function () { const real = window.devicePixelRatio || 1, was = this.W, r = this.cv.getBoundingClientRect(), d = (G.Light.on ? Math.min(real, G.Light.wide / Math.max(1, r.width), G.Light.high / Math.max(1, r.height)) : Math.min(real, 1920 / Math.max(1, r.width), 2)) * P.res; this.W = this.cv.width = Math.max(320, Math.round(r.width * d)); this.H = this.cv.height = Math.max(200, Math.round(r.height * d)); if (this.measure) this.measure(); if (was) this.cam.z *= this.W / was; };
    const beat = t => { requestAnimationFrame(beat); const dt = t - last; last = t; if (!busy() || dt > 250) { l = []; return; } l.push(dt); const many = G.Light.on ? 40 : 100; if (l.length < many) return; const slow = l.sort((a, b) => a - b)[many * .6]; l = []; if (slow > 40 && P.res <= .5) G.Light.give(); /* under 25 pictures a second even so. A phone that saves its battery stays at 30 and is left alone */ if (slow > (G.Light.on ? 37 : 21) && P.res > (G.Light.on ? .7 : .5)) { P.res = Math.max(.5, P.res * .82); view.size(); redraw(); /* a new size wipes the picture */ } }; requestAnimationFrame(beat); void size; } };
})(window);

/* src/player.js */
/* A person's hands in place of a mind. It has the same think(s, me, opp) as Brain, so either can drive a fighter.
   The rules are the engine's own; this only decides which move a press means. Three things hold for a person only:
   a move needs its breath, and a guard that meets nothing costs extra, so swinging and guarding without pause runs him dry;
   and a blow he turns aside costs his opponent more balance (shake), so a few good guards break him.
   Against arrows the engine asks for a guard raised within 4 ticks; a person gets FRESH ticks more, no matter how long the button stays down.
   What answers a press, and when (tools/respond.js measures it):
   walking starts, stops and turns round within the stride; any move may break it off.
   A blow is his word: once begun it lands or misses, and only the second half of its recovery may be broken off, and only by a guard, a roll or a leap.
   A raised guard may turn into anything. The last quarter of a roll or leap too. Off balance or wounded he can do nothing, but what he pressed meanwhile comes at once after it.
   A line chosen a moment after the click (LATE ticks) still counts. A wounded man has fewer moves: spare() gives each button the nearest one he has left, so none is dead.
   On a phone he has stances (S.take): one is taken up at once, whatever he is doing, and gives his two attacks (pair) and his guard their line. A double tap may leave a guard before it is fully up.
   A guard may be held: the swords stay where they block, on that one line, for as long as the button is down and the breath lasts. */
(function (G) {
'use strict';
const S = G.Sim, FRESH = 16, EMPTY_GUARD = 9, HOLD = 45, HOLD_COST = .5, LATE = 4, TAP = 6, HALT = 7, AWAY = /^(roll|dash)$/;
class Player {
  constructor(d, input, shake) {
    this.input = input; input.take(0); this.shake = shake || 0; this.thought = null; this.tired = 0; this.was = null; this.empty = false; this.held = 0; this.guard = { high: 'parryHigh', mid: 'parryMid', low: 'parryLow' };
  }
  /* which of his moves each button means. His sheet can change in the middle of a duel, so it is looked up again when it does */
  hands(d) { if (this.of === d) return; this.of = d; const mv = d.mv, of = f => Object.keys(mv).find(n => f(mv[n])), cut = l => of(m => m.k === 'atk' && !m.chain && !m.point && m.line === l);
    this.cut = { 1: cut('high'), 0: cut('mid'), '-1': cut('low') }; this.thrust = of(m => m.k === 'atk' && m.point); this.chain = of(m => m.chain); this.spare(mv); }
  spare(mv) { const c = this.cut, has = (...l) => l.find(n => n && mv[n]), h = c[1], m = c[0], l = c['-1'], t = this.thrust; this.cut = { 1: has(h, m, t, l), 0: has(m, h, t, l), '-1': has(l, m, t, h) }; this.thrust = has(t, m, h, l);
    this.guard = { high: has('parryHigh', 'parryMid'), mid: has('parryMid', 'parryHigh'), low: has('parryLow', 'parryMid') }; this.off = { rollF: has('rollF', 'dashF', 'stepF'), rollB: has('rollB', 'dashB', 'stepB'), dashF: has('dashF', 'rollF', 'stepF'), dashB: has('dashB', 'rollB', 'stepB') }; }
  /* the line to guard: that of the blow on its way, true or feigned; with none, the one he aims at */
  line(s, me, opp, aim) { const q = this.arrow(s, me); if (q) return q.line; const m = S.move(opp), l = m.k === 'atk' && opp.t <= m.act[1] ? m : m.looks && opp.t < m.shows ? opp.d.mv[m.looks] : null; return l ? l.line : aim > 0 ? 'high' : aim < 0 ? 'low' : 'mid'; }
  arrow(s, me) { return s.shots && s.shots.find(q => (q.vx > 0) === (me.x > q.x)); }
  name(w, s, me, opp) {
    const into = n => w.x > 0 && n && me.d.mv[n + 'In'] && (S.can(me, opp, n + 'In') || me.br && this.halted === me.n && this.fits(me, opp, n + 'In')) ? n + 'In' : n;   // walking forward, he cuts with a step
    if (w.k === 'cut') return this.chain && S.canChain(me) ? this.chain : into(this.cut[w.aim]);
    if (w.k === 'upper' && this.chain && S.canChain(me)) return this.chain; if (w.k === 'upper' || w.k === 'lower') return into(this.pair(me, w.k === 'upper'));
    if (w.k === 'thrust') return into(this.thrust); if (w.k === 'guard') return this.guard[this.line(s, me, opp, w.aim)];
    if (!AWAY.test(w.k) && w.k !== 'leap') return null;   // only its own press ever rolls him
    return this.off[w.k === 'leap' || w.aim < 0 ? (w.x > 0 ? 'dashF' : 'dashB') : w.x > 0 ? 'rollF' : 'rollB'];   // the button rolls; with S (Shift) he leaps
  }
  /* the phone's two attacks, high and low (fighters/musashi/stance.js). High stance: heavy cuts down through the head and at the legs. Middle: a quick cut, a thrust. Low: a cut rising from the ground, a sweep at the legs. Wounded, the nearest he has */
  pair(me, up) { const l = this.input.stance, mv = me.d.mv, n = l > 0 ? (up ? 'chop' : 'fell') : l < 0 ? (up ? 'rise' : 'sweep') : up ? 'flick' : ''; return mv[n] ? n : l > 0 ? this.cut[up ? 1 : -1] : l < 0 ? (up ? this.thrust : this.cut[-1]) : up ? this.cut[0] : this.thrust; }
  think(s, me, opp) {
    if (G.Last.on(me)) return; const i = this.input; S.take(me, i.stance > 0 ? 'high' : i.stance < 0 ? 'low' : ''); this.hands(me.d); i.tick(); if (this.tired > 0) this.tired--;
    const m = S.move(me); if (this.was && this.was !== me.n) { if (this.empty) me.breath = Math.max(0, me.breath - EMPTY_GUARD); this.empty = false; this.held = 0; } this.was = me.n; if (m.k === 'parry') this.empty = !me.turned;
    if (m.k === 'parry' && !me.turned && !me.br && me.t >= m.act[0] && i.held.guard && this.held < HOLD && me.breath > 1) { const at = this.meeting(s, me, opp), end = m.act[1] - 3, go = at === null ? (this.swing(s, me, opp) ? 99 : end) : at; if ((this.arrow(s, me) || S.move(opp).shot) && this.held < FRESH) { me.t--; this.held++; } else if (me.t >= go) { me.t -= me.t > go ? 2 : 1; this.held++; me.breath -= HOLD_COST + .3; } }
    if (me.dead) return; if (m.k === 'stun' && i.held.guard) i.owe = true; this.save(s, me, opp); this.keep(s, me, opp); this.correct(me, i); const w = i.want; this.swift = !!w && !!w.swift;
    if (w) { const n = this.name(w, s, me, opp), v = n && me.d.mv[n]; if (!v) i.used(); else if (me.breath < v.cost) { if (S.can(me, opp, n) || this.breaks(me, v)) { this.tired = 30; i.used(); } } else if (S.begin(me, opp, n) || this.force(s, me, opp, n, v)) { this.new = { n: me.n, aim: w.aim, k: w.k, set: w.set, left: LATE }; if (v.k === 'step') this.whole = me.n; i.used(); i.nudge = 0; if (v.k !== 'parry') this.empty = false; } return; }
    this.walk(me, opp, i); }
  /* may he break off what he is doing for this move? For what the engine itself allows, see S.can */
  breaks(me, v) { const m = S.move(me), t = me.t, away = AWAY.test(v.k) || v.k === 'parry' || v.k === 'step'; if (me.dead || me.bound || me.stuck) return false; if (m.k === 'step') return true; if (m.k === 'idle') return !me.br || me.br.soft || away || this.halted === me.n; if (me.br) return false;
    if (m.k === 'parry') return v.k === 'parry' || v.k === 'step' ? t > m.act[1] : t >= m.act[0] || this.swift; if (m.k === 'atk') return away && v.k !== 'step' && t > m.act[1] + (m.total - m.act[1]) / 2; return AWAY.test(m.k) && t > m.total * .75; }
  /* begins a move the engine would not: one that breaks off another, or a roll or leap with too little ground for all of it (keep() stops him short) */
  force(s, me, opp, n, v) { if (!this.breaks(me, v) || v.k === 'step' && !this.fits(me, opp, n)) return false; me.breath = Math.max(0, me.breath - v.cost); S.enter(me, n, me.act !== 'idle' || !!me.br ? 1 : me.d.stance ? 2 : 0); return true; }
  fits(me, opp, n) { const c = S.clone(me); c.x = S.place(me); c.act = 'idle'; c.t = 0; c.br = null; return S.can(c, opp, n); }
  walk(me, opp, i) { const m = S.move(me), x = i.x || i.nudge, n = x > 0 ? 'stepF' : 'stepB';
    if (m.k === 'step') { if (x && m.travel * x > 0) { if (me.t > 1) i.nudge = 0; return; } if (!x && (me.t < TAP || this.whole === me.n)) return; S.enter(me, 'idle', 1); if (me.br) me.br.len = Math.min(me.br.len, HALT); this.halted = me.n; }
    if (!x) return; if (S.free(me) ? S.begin(me, opp, n) : this.breaks(me, me.d.mv[n]) && this.fits(me, opp, n) && (S.enter(me, n, 1), true)) { i.nudge = 0; } }
  /* W, Shift or E a moment after the click: the blow has only just begun, and goes to that line instead */
  correct(me, i) { const c = this.new; if (!c || c.n !== me.n || c.left-- <= 0 || c.k !== 'cut' || c.set || S.move(me).chain) return; let n = i.held.point ? this.thrust : c.aim === 0 && i.aim ? this.cut[i.aim] : null; if (/In$/.test(me.act) && n && me.d.mv[n + 'In']) n += 'In'; if (!n || n === me.act) return; const t = me.t; S.enter(me, n, 1); me.t = t; this.new = null; }
  keep(s, me, opp) { const m = S.move(me); if (!/^(roll|dash)$/.test(m.k)) { this.gap = null; return; } const f = me.face, at = S.place(me), far = (S.place(opp) - at) * f; if (this.gap === null || this.of2 !== me.n) { this.of2 = me.n; this.gap = Math.min(S.apart(me, opp), far); } if (m.travel > 0 && far < this.gap) me.x -= f * (this.gap - far); const p = S.place(me); if (Math.abs(p) > S.ARENA) me.x += Math.sign(p) * (S.ARENA - Math.abs(p)); }
  /* some blows are met only by a guard in motion: would letting it run on from here meet this one? */
  swing(s, me, opp) { const o = S.move(opp); if (o.k !== 'atk' || o.shot || o.line !== S.move(me).line || opp.t > o.act[1]) return false; const w = { t: s.t, a: S.clone(me), b: S.clone(opp), ev: [], shots: [], over: 0, last: 0 }; for (let k = 0; k < 14 && !w.over && !w.a.turned && w.a.act === me.act; k++) S.step(w, false); return !!w.a.turned; }
  /* a held guard goes to where the coming blow will be met: each place the drawn guard passes through is tried in a copy of the duel */
  meeting(s, me, opp) {
    const o = S.move(opp), m = S.move(me); if (o.k !== 'atk' || o.shot || o.line !== m.line || opp.t > o.act[1]) return null; const key = opp.n + ':' + (opp.t > o.act[0] - 5 ? 1 : 0) + me.n; if (this.met && this.met.key === key) return this.met.at;
    let at = null, near = 99; for (let t = m.act[0]; t < m.act[1] - 1; t++) { if (Math.abs(t - me.t) >= near) continue; const w = { t: s.t, a: S.clone(me), b: S.clone(opp), ev: [], shots: [], over: 0, last: 0 }; w.a.t = t; for (let k = 0; k < 50 && !w.over && !w.a.turned && w.a.act === me.act && w.b.n === opp.n && w.b.t <= o.act[1]; k++) { w.a.t = t - 1; S.step(w, false); } if (w.a.turned) { near = Math.abs(t - me.t); at = t; } }
    this.met = { key, at }; return at; }
  /* a fast short blade can pass a guard between two ticks. If the guard is up on the right line and the blow would still land, the guard has it */
  save(s, me, opp) { const o = S.move(opp), m = S.move(me); if (m.k !== 'parry' || me.br || me.turned || me.t < m.act[0] || me.t >= m.act[1] || o.k !== 'atk' || o.shot || o.crush || o.binds || o.line !== m.line || opp.br || opp.done || opp.t < o.act[0] - 3 || opp.t > o.act[1] + 2) return;
    const w = { t: s.t, a: S.clone(me), b: S.clone(opp), ev: [], shots: [], over: 0, last: 0 }; let hurt = false; for (let k = 0; k < 3 && !hurt; k++) { S.step(w, true); if (w.a.turned) return; hurt = w.ev.some(e => (e.e === 'wound' || e.e === 'kill' || e.e === 'graze') && e.who === 'a'); } if (!hurt) return;
    const A = S.blade(me)[1], B = S.blade(opp, o.off)[1]; opp.done = 2; me.turned = 1; s.last = s.t; opp.poise -= 26; const broke = opp.poise <= 0; if (broke) opp.poise = 70; S.enter(opp, broke ? 'broken' : 'reel', 1); this.saved = [{ e: 'deflect', who: 'b', on: 'a', m: o.name, p: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], gap: 0 }].concat(broke ? [{ e: 'break', who: 'b' }] : []); }
  /* after the tick: a guard that met its blow */
  turns(s) { if (this.saved) { s.ev.push(...this.saved); this.saved = null; } const f = s.b; if (!this.shake || s.over || !s.ev.some(e => e.e === 'deflect' && e.on === 'a')) return; const broke = s.ev.some(e => e.e === 'break' && e.who === 'b'); f.poise -= this.shake; if (broke || f.poise > 0) { f.poise = Math.max(1, f.poise); return; } f.poise = 70; S.enter(f, 'broken', 1); s.ev.push({ e: 'break', who: 'b' }); }
}
G.Player = Player;
})(typeof window !== 'undefined' ? window : globalThis);

/* src/foe.js */
/* The engine's own mind, with a rhythm a person can read: after a blow of his own, and at the opening, he takes a moment before the next.
   mercy: how often he lets a man who has lost his balance find it again.
   least: the shortest wind-up a blow may have, in ticks. A quicker one is slowed evenly from its first tick, with no stop in it that gives it away.
   rest: ticks between his attacks. He still guards, steps and gets away while he waits, and he does not wait to finish a man who is down or off balance. */
(function (G) {
'use strict';
const S = G.Sim, PATIENCE = 300, SHY = 300, CHAIN = 420;   // CHAIN: ticks before he may throw the chain again. SHY: the longest he goes without a blow of his own
class Foe extends G.Brain {
  constructor(d, seed, o) { super(d, seed, { sims: o.sims }); this.rest = o.rest || 0; this.until = 40 + this.rest * .7; this.blow = -1; this.mercy = o.mercy || 0; this.threw = 0; this.least = o.least || 0; this.owed = 0; }
  /* think, but with no blow to choose from; or, with only, with every blow but the chain */
  hold(s, me, opp, only) { const can = S.can, bars = m => m && (only ? m.binds || m.looks && me.d.mv[m.looks].binds : /^(atk|feint)$/.test(m.k)); S.can = (f, o, n) => !(f === me && bars(f.d.mv[n])) && can(f, o, n); try { super.think(s, me, opp); } finally { S.can = can; } }
  /* when neither has struck for a while he stops weighing it and comes */
  come(s, me, opp) { const far = Math.abs(S.place(opp) - S.place(me)), l = me.d.attacks.filter(n => far < me.d.mv[n].reach + .1 && !(me.d.mv[n].binds && s.t < this.threw) && S.can(me, opp, n)); const sw = (me.d.switches || []).find(n => me.d.mv[n].when(far, me, opp) > 0 && S.can(me, opp, n)); if (l.length) S.begin(me, opp, l[this.r() * l.length | 0]); else if (sw) S.begin(me, opp, sw); else for (const n of far > S.apart(me, opp) + .2 ? ['stepF', 'dashF', 'stepB'] : ['stepB', 'stepF']) if (me.d.mv[n] && S.begin(me, opp, n)) return;
    if (S.free(me) && !l.length) for (const n of me.d.attacks) { const m = me.d.mv[n], min = m.min; if (!min || far >= m.reach) continue; m.min = 0; const went = S.begin(me, opp, n); m.min = min; if (went) return; } }   // his back to the edge and too close for his long weapon: he strikes anyway, or he would stand there for good
  think(s, me, opp) { if (G.Last.on(me) || G.Last.on(opp)) return; if (S.move(opp).k === 'atk') this.struck = s.t; const m = S.move(me); if ((m.k === 'atk' || m.k === 'feint') && this.blow !== me.n) { this.blow = me.n; this.struck = this.mine = s.t; if (m.binds) this.threw = s.t + CHAIN; this.until = s.t + m.total + this.rest * (.6 + .8 * this.r()); }
    const l = m.looks ? me.d.mv[m.looks] : m; if (!me.br && !me.dead && l.k === 'atk' && l.act[0] < this.least && me.t > 1 && me.t < l.act[0]) { this.owed += 1 - l.act[0] / this.least; if (this.owed >= 1) { this.owed--; me.t--; } } else this.owed = 0;
    if ((s.t - (this.struck || 0) > PATIENCE || s.t - (this.mine || 0) > SHY) && S.free(me) && !opp.dead) { this.come(s, me, opp); return; }
    if (S.isHelpless(opp) && this.fallen !== opp.n) { this.fallen = opp.n; this.spares = !S.move(opp).hold && this.r() < this.mercy; }
    if (s.t < this.until && !S.isHelpless(opp) && !S.move(opp).hold || this.spares && this.fallen === opp.n) this.hold(s, me, opp); else if (s.t < this.threw) this.hold(s, me, opp, true); else super.think(s, me, opp); }
}
G.Foe = Foe;
})(typeof window !== 'undefined' ? window : globalThis);

/* src/bout.js */
/* One duel, tick by tick, with no lead: what is pressed now is seen now. Each side is driven by anything that has think(s, me, opp).
   Each man is drawn anew every tick (engine/live.js), so nothing has to be known ahead. */
(function (G) {
'use strict';
const S = G.Sim, NEARER = .86; /* they begin a little closer than on the duel page, so that both can be drawn large */
class Bout {
  constructor(o) { // o: da, db sheets; ma, mb minds; packs {a, b}; gap
    this.s = S.newDuel(o.da, o.db, o.gap || Math.min(5.2, NEARER * G.Duel.gap(o.da.def, o.db.def)), o.seed); this.mind = { a: o.ma, b: o.mb }; this.packs = o.packs; this.phase = 'fight'; this.pt = 0; this.shown = {};
    this.turn = 0; if (!(o.ma instanceof G.Brain)) this.s.mine = 'a'; /* a person decides for himself when to give up (last.js) */ }
  /* he gives up: false if it is already over, or he has begun */
  giveUp() { return G.Last.giveUp(this.s, this.s.a); }
  next() { const s = this.s; this.pt++;
    if (this.phase === 'fight') { this.mind.a.think(s, s.a, s.b); this.mind.b.think(s, s.b, s.a); }
    S.step(s, true); if (this.mind.a.turns) this.mind.a.turns(s);
    /* both on their knees and neither able to rise: after four seconds the person finds the strength to stand, so no duel can hang */
    this.down = !s.over && !G.Last.on(s.a) && !G.Last.on(s.b) && S.move(s.a).hold && S.move(s.b).hold ? (this.down || 0) + 1 : 0; if (this.down > 240) { this.down = 0; s.a.legs = 1; S.enter(s.a, 'idle', 1); }
    if (s.over && this.phase === 'fight') { this.phase = 'over'; this.pt = 0; }
    if (this.phase === 'over' && this.pt > 80) { const w = s.a.dead ? s.b : s.a; if (S.move(w).k === 'idle' && w.d.mv.win && !G.Last.on(w === s.a ? s.b : s.a)) S.enter(w, 'win'); }
    const n = { t: s.t, s, a: S.clone(s.a), b: S.clone(s.b), ev: s.ev.slice(), phase: this.phase, pt: this.pt, say: {} }; if (S.frame) Object.assign(n, S.frame(s)); // arrows and whatever else flies
    for (const w of ['a', 'b']) { const th = this.mind[w].thought; if (th && th !== this.shown[w]) { this.shown[w] = th; n.say[w] = th.w; } if (this.packs) this.packs[w].step(n[w]); } return n; }
}
G.Bout = Bout;
})(typeof window !== 'undefined' ? window : globalThis);

/* src/lesson.js */
/* Learning the sword against his own reflection. Each step waits until it has been done; nobody can die here for long. */
(function (G) {
'use strict';
/* on the glass a button is shown as it is drawn there */
const icon = k => { const b = typeof document !== 'undefined' && document.querySelector(`[data-act=${k}]`); return b ? b.innerHTML : k; };
const S = G.Sim, KEYS = { keys: { move: 'A D', high: 'W + left click', mid: 'left click', low: 'Shift + left click', again: 'left click', thrust: 'E + left click', guard: 'right click', dash: 'Shift + Space', roll: 'Space', rollF: 'D + Space' }, pad: { move: 'the stick', high: 'up + X', mid: 'X', low: 'down + X', again: 'X', thrust: 'Y', guard: 'B', dash: 'down + A', roll: 'A', rollF: 'forward + A' }, touch: { move: '← →', rise: icon('rise'), sink: icon('sink'), stance: `${icon('rise')} ${icon('sink')}`, upper: icon('upper'), lower: icon('lower'), high: '', mid: '', low: '', again: `${icon('upper')} ${icon('upper')}`, thrust: '', guard: icon('guard'), dash: '← ←', roll: '', rollF: '→ →' } };
/* played with stances: the glass and a television's remote */
const STANCES = /^(touch|remote)$/;
/* need: how many times. seen(x): true on the tick it happens; x.began is the move just begun, x.ev this tick's events. keys, glass: a step only for the keyboard or only for thumbs */
const each = (...l) => x => l.includes(x.began.replace('In', '')) && !x.had[x.began.replace('In', '')];
const STEPS = [
  { id: 'walk', need: 3, text: k => `Walk <b>${k.move}</b>`, seen: x => /^step/.test(x.began) },
  { id: 'cut', keys: 1, need: 3, text: k => `Cut <b>${k.mid}</b>, high <b>${k.high}</b>, low <b>${k.low}</b>`, seen: each('cutHigh', 'cutMid', 'cutLow') },
  { id: 'high', glass: 1, need: 2, text: k => `High stance <b>${k.rise}</b>: heavy cuts <b>${k.upper} ${k.lower}</b>`, seen: each('chop', 'fell') },
  { id: 'again', need: 1, text: k => k.upper ? `Then <b>${k.again}</b>` : `High or low cut, then <b>${k.again}</b> again`, seen: x => x.began === 'cross' },
  { id: 'middle', glass: 1, need: 2, text: k => `Middle stance <b>${k.stance}</b>: quick cut <b>${k.upper}</b>, thrust <b>${k.lower}</b>`, seen: each('flick', 'thrust') },
  { id: 'low', glass: 1, need: 2, text: k => `Low stance <b>${k.sink}</b>: rising cut <b>${k.upper}</b>, leg sweep <b>${k.lower}</b>`, seen: each('rise', 'sweep') },
  { id: 'thrust', keys: 1, need: 1, text: k => `Thrust <b>${k.thrust}</b>`, seen: x => /^thrust/.test(x.began) },
  { id: 'block', need: 3, attack: 1, text: k => `Block <b>${k.guard}</b>`, seen: x => x.ev.some(e => e.e === 'deflect' && e.on === 'a') },
  { id: 'strike', need: 1, attack: 1, text: k => `Block, then strike`, seen: x => x.ev.some(e => (e.e === 'wound' || e.e === 'graze' || e.e === 'kill') && e.by === 'a') && x.t - x.turned < 70 },
  { id: 'back', need: 1, keys: 1, text: k => `Roll back <b>${k.roll}</b>`, seen: x => x.began === 'rollB' },
  { id: 'roll', need: 1, text: k => `Roll forward <b>${k.rollF}</b>`, seen: x => x.began === 'rollF' },
  { id: 'leap', need: 1, text: k => `${k.upper ? 'Dash back' : 'Leap'} <b>${k.dash}</b>`, seen: x => /^dash/.test(x.began) },
];
/* the reflection: stands, keeps his distance, and cuts only when the lesson asks for it */
class Mirror {
  constructor(d, seed) { this.r = G.Duel.rng(seed); this.d = d; this.wait = 100; this.attack = 0; }
  think(s, me, opp) { if (me.dead || opp.dead || !S.free(me)) return; const far = Math.abs(S.place(opp) - S.place(me)); if (far > 2.6 && this.attack) { S.begin(me, opp, 'stepF'); return; } if (!this.attack || --this.wait > 0) return; const l = ['cutMid', 'cutLow']; if (S.begin(me, opp, l[this.r() * 2 | 0])) this.wait = 95; }
}
class Lesson {
  constructor(device) { this.i = 0; this.n = 0; this.had = {}; this.last = null; this.turned = -999; this.device = device || 'keys'; this.done = false; this.t = 0; }
  get step() { return STEPS[this.i]; }
  html() { const s = this.step, k = KEYS[this.device] || KEYS.keys; return s.text(k) + (s.need > 1 ? ` <i>${this.n}/${s.need}</i>` : ''); }
  /* past the steps that this device has no press for */
  skip() { const i = this.i; while (STANCES.test(this.device) ? this.step.keys : this.step.glass) this.i++; return this.i !== i; }
  tick(now) { if (this.done) return false; if (this.skip()) { this.n = 0; return true; } this.t++; const f = now.a, began = f.n !== this.last && this.last !== null ? f.act : ''; this.last = f.n; const x = { began, ev: now.ev, had: this.had, t: this.t, turned: this.turned }, ok = this.step.seen(x); if (now.ev.some(e => e.e === 'deflect' && e.on === 'a')) this.turned = this.t; if (!ok) return false; if (began) this.had[began.replace('In', '')] = 1; if (++this.n >= this.step.need) { this.n = 0; if (++this.i >= STEPS.length) { this.i = STEPS.length - 1; this.done = true; } this.skip(); } return true; }
}
Object.assign(G, { Lesson, Mirror, KeyNames: KEYS }); Lesson.count = STEPS.length;
})(typeof window !== 'undefined' ? window : globalThis);

/* src/remote.js */
/* A television's remote control. It wakes only when one is used, and then keyboard, mouse and touch are as they were as soon as they are used again.
   Every remote has four arrows, OK and Back, and most can send only one button at a time, so no move needs two at once, and every press answers as it lands:
     left, right    walk; twice quickly: dash back, roll forward
     up, down       attack high, attack low, as the stance has them; held, the same follows again
     OK             block, for as long as it is held
     wheel          a higher or a lower stance
     Back           pause; in the menus one step back
   Remotes without a wheel change the stance with channel up and down or with 1, 2, 3 (high, middle, low), where the browser passes those on, with play and pause, or with OK pressed twice: middle, high, low, and again.
   Extras where they exist: fast forward leaps in, rewind rolls back, red pauses.
   Menus: the arrows go to the nearest button that way, OK presses it.
   Two more things television browsers do. Some send a press and its release at once and repeat that while the button is down (PULSE). And some never tell the page of the arrows at all, but move a pointer with them:
   there the pointer's own movement is read as the arrow, which only an arrow can draw so straight (glide). */
(function (G) {
'use strict';
const TWICE = 320, NOTCH = 140, PULSE = 20, LINGER = 170, RECENT = 300, HOLD = 240, GLIDE = 150, EDGE = 500, body = document.body, $ = i => document.getElementById(i), clock = () => at || performance.now();
const CODES = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 461: 'back', 10009: 'back', 19: 'play', 179: 'play', 415: 'play', 413: 'play', 10252: 'play', 403: 'back', 33: 'higher', 34: 'deeper', 427: 'higher', 428: 'deeper', 166: 'higher', 167: 'deeper', 49: 'one', 50: 'two', 51: 'three', 29460: 'up', 29461: 'down', 4: 'left', 5: 'right', 29443: 'ok', 23: 'ok', 417: 'ahead', 228: 'ahead', 412: 'behind', 227: 'behind' };
const NAMES = { Left: 'left', Up: 'up', Right: 'right', Down: 'down', OK: 'ok', XF86Back: 'back', ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', Enter: 'ok', Select: 'ok', Accept: 'ok', GoBack: 'back', BrowserBack: 'back', MediaPlayPause: 'play', MediaPlay: 'play', MediaPause: 'play', MediaStop: 'play', ColorF0Red: 'back', ChannelUp: 'higher', ChannelDown: 'deeper', PageUp: 'higher', PageDown: 'deeper', 1: 'one', 2: 'two', 3: 'three', MediaFastForward: 'ahead', MediaRewind: 'behind' };
const STEP = { left: -1, right: 1 };
let at = 0 /* when the button now being heard was pressed, however late a slow television gets to it */, input, hands = false, turned = { s: 0, t: -1e9 }, okayed = -1e9, tapped = { x: 0, t: -1e9 }, stepped = { x: 0, t: -1e9 }, lastBack = -1e9;
const on = {}; // the buttons now down: { t, n: repeats, off: what lifting it does }
const R = G.Remote = { tv: G.TV.on, get on() { return !!input && input.any === 'remote'; } };
const playing = () => body.dataset.screen === 'duel' && !body.classList.contains('paused') && !body.classList.contains('yield') && input.active;
const what = e => NAMES[e.key] || CODES[e.keyCode];
/* a remote, and not a keyboard's arrows? On a television until letters are typed; elsewhere by a button no keyboard has, by one that names no place on a keyboard, or by OK or an arrow in a duel where neither letters nor the mouse have been used */
const EXTRA = /^(one|two|three|higher|deeper)$/, remote = (e, k) => R.on && (R.tv || !EXTRA.test(k) || !e.code) || R.tv && (!hands || k === 'ok') || e.keyCode === 461 || e.keyCode === 10009 || e.key === 'GoBack' || !e.code && !EXTRA.test(k) || !hands && /^(ok|left|right|up|down)$/.test(k) && playing();
function wake() { if (!R.on) { hands = false; input.clear(); input.device('remote'); } }

/* ---- in a duel ---- */
function flee(k, x) { input.flee(k, x); return () => input.release(k); }
function strike(k) { input.tap(k); const w = input.want, s = stepped; if (w && !w.x && s.x > 0 && clock() - s.t < RECENT) w.x = 1; /* he was walking in until the thumb went to the attack */ const timer = setTimeout(() => input.hold(k), HOLD); return () => { clearTimeout(timer); input.release(k); }; }
function take(n) { n = Math.max(-1, Math.min(1, n)); if (n !== input.stance) input.take(n); }
const next = () => take((input.stance + 5) % 3 - 1);
/* OK: the guard is up at once; twice quickly, the stance changes with it */
function block() { const t = clock(); if (t - okayed < TWICE) { okayed = -1e9; next(); } else okayed = t; input.down('guard'); return () => input.up('guard'); }
const ACTS = { left: () => go(-1), right: () => go(1), up: () => strike('upper'), down: () => strike('lower'), ok: block, play: next, higher: () => take(input.stance + 1), deeper: () => take(input.stance - 1), one: () => take(1), two: () => take(0), three: () => take(-1), ahead: () => flee('leap', 1), behind: () => flee('dash', -1) };
function go(x) { const k = x > 0 ? 'right' : 'left', t = clock(), twice = tapped.x === x && t - tapped.t < TWICE; tapped = twice ? { x: 0, t: -1e9 } : { x, t }; input.up(x > 0 ? 'left' : 'right'); input.down(k); const off = twice ? flee(x > 0 ? 'dash' : 'leap', x) : null; return () => { if (off) off(); input.up(k); stepped = { x, t: clock() }; }; }
function press(k) { const p = on[k]; if (p) { clearTimeout(p.timer); p.t = clock(); p.n++; return; } if (!STEP[k]) tapped.x = 0; if (k !== 'ok') okayed = -1e9; const off = ACTS[k] && ACTS[k](); on[k] = { t: clock(), n: 0, off }; }
function lift(k, now) { const p = on[k]; if (!p) return; clearTimeout(p.timer); if (!now && clock() - p.t < PULSE) { p.timer = setTimeout(() => lift(k, true), LINGER); return; } delete on[k]; if (p.off) p.off(); }
function drop() { for (const k in on) lift(k, true); tapped.x = stepped.x = 0; }
/* some remotes repeat a button and never say that it was let go */
setInterval(() => { for (const k in on) if (on[k].n > 1 && clock() - on[k].t > 700) lift(k, true); }, 100);

/* ---- in the menus ---- */
const area = () => body.classList.contains('paused') ? $('paused') : body.dataset.screen === 'duel' ? document.querySelector('nav') : $(body.dataset.screen);
const seen = e => !e.disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
const list = () => { const a = area(); return a ? [...a.querySelectorAll('button,input,select,a[href]')].filter(seen) : []; };
const lit = () => { const e = document.activeElement; return list().includes(e) ? e : null; };
function light(e) { if (e) { e.focus({ preventScroll: true }); if (e.scrollIntoView && area().scrollHeight > area().clientHeight) e.scrollIntoView({ block: 'nearest' }); } }
function first() { const l = list(); return l.find(e => e.id === 'begin') || l.find(e => e.closest('.menu')) || l[0]; }
function move(k) { const from = lit(); if (!from) return light(first()); const a = from.getBoundingClientRect(), flat = k in STEP, s = k === 'left' || k === 'up' ? -1 : 1, mid = (r, h) => h ? r.left + r.width / 2 : r.top + r.height / 2; let best = null, v = 1e9;
  for (const e of list()) { if (e === from) continue; const b = e.getBoundingClientRect(), ahead = (mid(b, flat) - mid(a, flat)) * s, clear = flat ? (s > 0 ? b.left - a.right : a.left - b.right) : s > 0 ? b.top - a.bottom : a.top - b.bottom; if (ahead <= 1 || clear < -4) continue;
    const side = flat ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right), cost = Math.max(0, clear) + side * 3 + Math.abs(mid(b, !flat) - mid(a, !flat)) * .1; if (cost < v) { v = cost; best = e; } } light(best); }
/* what the rest of the game already understands, said in its own words */
const say = (key, code) => { const e = new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }); e.remote = true; dispatchEvent(e); };
function menu(k) { const e = lit(); if (k in STEP || k === 'up' || k === 'down') return move(k); if (k !== 'ok') return; if (!e && !list().length) return; const b = e || first(); if (b.id === 'begin') { say('Enter', 'Enter'); if (R.tv) G.Touch.full(); return; } const was = area(); b.click(); /* a button that stays keeps the light */ setTimeout(() => { if (R.on && !lit() && area() === was && list().includes(b)) light(b); }); }
function back() { const t = clock(); if (t - lastBack < 400) return; lastBack = t; if (body.dataset.screen === 'end') { $('home').click(); return; } say('Escape', 'Escape'); }

/* ---- hearing them ---- */
/* The game stands in a frame of another page, and until that frame has been pressed the buttons go to the page around it. So the game asks for them itself: once as it opens, at every touch of the pointer, and on a television whenever it has lost them */
function ask() { if (document.hidden || document.hasFocus()) return; const e = document.activeElement; try { window.focus(); if (!document.hasFocus()) { if (body.tabIndex < 0) body.tabIndex = -1; (e && e !== body ? e : first() || body).focus({ preventScroll: true }); } } catch (x) { /* not allowed here */ } }
/* some browsers keep the press of a button for themselves and pass on only its release */
const heard = {}; addEventListener('keydown', e => { const k = what(e); if (k) heard[k] = 1; }, true); /* here, not in listen(), so that it comes before every other listener */
function alone(e) { const k = what(e); if (!k || heard[k]) { delete heard[k]; return false; } if (!R.tv && e.code || e.isTrusted === false || clock() - came < 1500 || k === 'ok' && !playing()) return false; key(e); return true; } let came = 0;
function key(e) { if (e.remote || e.defaultPrevented || body.dataset.listening !== undefined) return; if (e.ctrlKey || e.metaKey || e.altKey) return; const k = what(e);
  if (!k || !remote(e, k)) { if (!k && /^(Key|Digit|Space|Shift)/.test(e.code)) { hands = true; drop(); } return; }
  const title = body.dataset.screen === 'title'; if (k === 'back' && title) return; /* on the title it leaves the page, as anywhere else */
  const field = document.activeElement && document.activeElement.matches('input[type=range],select') && k in STEP; wake(); if (field && !playing()) { e.stopImmediatePropagation(); return; }
  e.preventDefault(); e.stopImmediatePropagation(); stay(); if (k === 'back') { if (!e.repeat) back(); return; }
  if (playing()) { if (e.repeat && !on[k]) return; press(k); } else if (!e.repeat || k !== 'ok') menu(k); }
function keyup(e) { const only = alone(e), k = what(e); if (!k || !on[k]) return; e.stopImmediatePropagation(); /* the keyboard's own arrows must not end it */ if (only) setTimeout(() => lift(k, true), LINGER); else lift(k); }
/* a browser that keeps Back for itself goes one page back with it: there is one to go back to, this same page */
function stay() { if (body.dataset.screen === 'title' || history.state && history.state.remote) return; try { history.pushState({ remote: 1 }, ''); } catch (x) { /* not allowed here */ } }

/* the wheel of a remote (LG's sends what a mouse's wheel does, with or without its pointer): one stance a notch, however many events a notch is. In the menus it moves the light */
function wheel(e) { if (!(R.on || R.tv && !hands) || !e.deltaY) return; e.preventDefault(); e.stopImmediatePropagation(); wake(); const s = Math.sign(e.deltaY), t = clock(); if (s === turned.s && t - turned.t < NOTCH) return; turned = { s, t }; if (playing()) take(input.stance - s); else menu(s < 0 ? 'up' : 'down'); }

/* ---- a pointer moved by the arrows ---- */
let px = null, py = null, still = 0, drawn = null;
function glide(e) { if (!R.tv || hands || e.pointerType === 'touch') return; const x = e.screenX, y = e.screenY, dx = px === null ? 0 : x - px, dy = py === null ? 0 : y - py; px = x; py = y; if (!dx === !dy) { if (dx) { still = clock() + 2000; rest(); } return; } if (clock() < still || !playing()) return;
  wake(); const k = dx ? dx < 0 ? 'left' : 'right' : dy < 0 ? 'up' : 'down'; if (drawn && drawn.k !== k) rest(); if (!drawn) { drawn = { k }; press(k); } clearTimeout(drawn.timer); const edge = e.clientX <= 2 || e.clientY <= 2 || e.clientX >= innerWidth - 3 || e.clientY >= innerHeight - 3; drawn.timer = setTimeout(rest, edge ? EDGE : GLIDE); }
function rest() { if (!drawn) return; clearTimeout(drawn.timer); const k = drawn.k; drawn = null; lift(k, true); }
function mouse(e) { if (R.tv && !hands && e.button === 0 && playing() && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); e.stopImmediatePropagation(); wake(); rest(); press('ok'); } else if (!R.tv && e.isTrusted && playing()) hands = true; }

R.ask = () => { if (!G.TV.touch || R.tv) ask(); };
R.listen = i => { input = i;
  const timed = f => e => { at = e.timeStamp; try { f(e); } finally { at = 0; } }; addEventListener('keydown', timed(key), true); addEventListener('keyup', timed(keyup), true); addEventListener('mousedown', mouse, true); addEventListener('mouseup', e => { if (e.button === 0 && on.ok) lift('ok', true); }, true); addEventListener('pointermove', glide, true); addEventListener('wheel', timed(wheel), { capture: true, passive: false }); addEventListener('blur', () => { drop(); for (const k in heard) delete heard[k]; came = performance.now(); }); addEventListener('focus', () => { came = performance.now(); });
  if (!G.TV.touch || R.tv) { ask(); addEventListener('load', ask); addEventListener('pointerdown', ask, true); } if (R.tv) { addEventListener('pointermove', ask, true); setInterval(ask, 400); }
  addEventListener('popstate', () => { if (R.on && body.dataset.screen !== 'title') back(); });
  /* Back also ends full screen, and then the page hears nothing else of it */
  let full = false; for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { const f = G.Touch.is(); if (full && !f && R.on && playing()) back(); full = f; });
  new MutationObserver(() => { const p = playing(); if (!p) drop(); if (R.on && !p && !lit()) light(first()); }).observe(body, { attributes: true, attributeFilter: ['class', 'data-screen', 'data-attract'] });
  /* the wait after a death is over: the light goes to the coin, unless he has moved it */
  new MutationObserver(() => { const a = $('again'), e = document.activeElement; if (R.on && !a.disabled && seen(a) && (e === body || e === $('home'))) light(a); }).observe($('again'), { attributes: true, attributeFilter: ['disabled'] });
  if (R.tv) { input.any = 'remote'; body.classList.add('remote'); } };
/* what "Learn the sword" calls them: up and down as the arrows are drawn elsewhere. Every step of the lesson for thumbs holds here too */
{ const icon = k => document.querySelector(`[data-act=${k}]`).innerHTML, up = icon('rise'), down = icon('sink'), turn = 'wheel'; G.KeyNames.remote = { move: '← →', rise: turn, sink: turn, stance: turn, upper: up, lower: down, high: '', mid: '', low: '', again: `${up} ${up}`, thrust: '', guard: 'OK', dash: '← ←', roll: '', rollF: '→ →' }; }
})(window);

/* src/stagecraft.js */
/* Sparks, blood, splashes, shake and sound for what happens in a duel. It reads the frame and never changes the duel. */
(function (G) {
'use strict';
const S = G.Sim, snd = G.Sound, { INK, RED } = G.Ink, heavy = f => f.d.T.h > 1.2, SCALE = [293.66, 311.13, 392, 440, 466.16, 587.33];
class Stagecraft {
  constructor(view, ink, still) { this.view = view; this.ink = ink; this.still = still; this.reset(); }
  reset() { this.stop = 0; this.slow = 1; this.focus = null; this.fell = false; this.note = 120; }
  event(e, now) {
    if (G.Effects) { const hold = G.Effects.event(e, now, { ink: this.ink, view: this.view, snd }); if (hold >= 0) { this.stop = Math.max(this.stop, hold); return; } }   // the engine's own show for arrows, chains and the like
    const ink = this.ink, view = this.view, cam = view.cam, V = now[e.on && e.e !== 'glance' ? e.on : e.who], A = e.e === 'glance' ? now[e.who] : V === now.a ? now.b : now.a, side = Math.sign(V.x - A.x) || 1, p = e.p || [V.x, 1];
    if (e.e === 'deflect') { ink.ring(p[0], p[1], .44); ink.spray(p[0], p[1], 1.57 - side * .9, 10, .038, INK, .008); this.stop = 5; cam.shake = 9; cam.punch = 1.05; snd.ring(.42, ink.rnd(1050, 1350)); snd.noise(2400, 1, .2, .2, 5200); }
    if (e.e === 'clash') { ink.ring(p[0], p[1], .6); ink.spray(p[0], p[1], 1.57, 18, .043, INK, .008); this.stop = 8; cam.shake = 14; cam.punch = 1.07; snd.ring(.55, 780); snd.drum(.3); }
    if (e.e === 'glance') { const s = Math.sign(p[0] - A.x); ink.ring(p[0], p[1], .28); ink.spray(p[0], p[1], s > 0 ? 2.7 : .44, 7, .03, INK, .005); this.stop = 3; cam.shake = 5; snd.ring(.22, 620); }
    if (e.e === 'break') { cam.punch = 1.1; snd.drum(.5); }
    if (e.e === 'kneel') ink.splash(V.x, 9, .028);
    if (e.e === 'kill') { this.stop = 16; view.flash = this.still ? 0 : 1; this.slow = .16; cam.shake = 18; this.focus = V; view.stain(e.who, e.zone, 1, e.at); ink.arc(p[0], p[1], side > 0 ? .5 : 2.64, 1.43); ink.spray(p[0], p[1], side > 0 ? .6 : 2.54, 90, .067, RED, .016); snd.noise(3200, .9, .7, .28, 300); snd.drum(.9); setTimeout(() => snd.flute(293.66, 3.4), 900); }
  }
  tick(now) {
    const ink = this.ink, cam = this.view.cam; for (const e of now.ev) this.event(e, now);
    for (const w of ['a', 'b']) { const f = now[w], m = S.move(f), big = heavy(f), atk = m.k === 'atk' && !f.stuck;
      ink.stroke(w, atk && !m.shot && !(m.off && now.ropes && now.ropes[w]) && !f.br && f.t >= m.live[0] - 1 && f.t <= m.live[1] ? S.blade(f, m.off) : null);
      if (atk && f.t === m.act[0] - 2) snd.noise(big ? 420 : 900, 1.1, big ? .42 : .26, big ? .3 : .18, big ? 1300 : 3000);
      if (m.heavy && f.t === m.act[1] - 1 && !f.zone) { ink.splash(S.at(f, S.ix.b1)[0], 20, .046); cam.shake = 10; snd.drum(.5); }
      if ((m.k === 'step' || m.k === 'dash') && (f.t === (m.total >> 1) || f.t === m.total - 1)) { if (big) { cam.shake = Math.max(cam.shake, 3); snd.drum(.16); } snd.noise(700, .7, big ? .05 : .02, .13, 300); }
      if (f.dead && !this.fell && !m.last) { const h = S.at(f, S.ix.head); if (h[1] < .4) { this.fell = true; cam.shake = 12; snd.drum(.8); snd.noise(420, .6, .4, .6, 180); } }
      const hurt = f.legs + f.arms + f.body; if (hurt && ink.R() < .05 * hurt) { const p = S.at(f, S.ix[f.arms ? 'wrL' : 'pelvis']); ink.drops.push({ x: p[0], y: p[1], vx: 0, vy: 0, r: ink.rnd(.005, .01), col: RED }); } }
    if (now.phase === 'over' && now.pt > 24) this.slow = Math.min(1, this.slow + .02);
    ink.dust(cam.x); ink.tick(1); if (--this.note < 0) { snd.flute(SCALE[ink.R() * 6 | 0], ink.rnd(1.6, 3)); this.note = ink.rnd(260, 620); }
  }
}
G.Stagecraft = Stagecraft;
})(window);
/* a coin: two bright notes, the second held */
{ const S = window.Sound; S.coin = () => { const play = () => { S.tone(988, .16, .09, 'square'); setTimeout(() => S.tone(1319, .16, .55, 'square'), 80); S.ring(.10, 2300); }; if (!S.on || !S.ctx) return; if (S.ctx.state === 'running') play(); else S.ctx.resume().then(play); }; }

/* src/screens.js */
/* The words on the page: which screen is up and what it says. It knows nothing about the rules of the duel. */
(function (G) {
'use strict';
const $ = i => document.getElementById(i), body = document.body;
G.Screens = {
  $, show(name, play) { body.dataset.screen = name; if (play !== undefined) body.dataset.play = play; if (name !== 'duel') { this.teach(''); } const b = document.querySelector(`#${name} .menu button:not([disabled])`); if (b) b.focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur(); },
  get at() { return body.dataset.screen; },
  bar(u) { $('bar').style.width = Math.min(100, u * 100) + '%'; },
  /* 1 to 99 as they are written */
  number(n) { const D = '〇一二三四五六七八九', t = n / 10 | 0; return n < 10 ? D[n] : (t > 1 ? D[t] : '') + '十' + (n % 10 ? D[n % 10] : ''); },
  signs(e, word) { e.replaceChildren(...[...word].map(k => Object.assign(document.createElement('i'), { textContent: k }))); },
  /* the seconds left: written, with the figure beside it */
  count(e, n) { const b = document.createElement('b'); b.lang = 'ja'; b.textContent = this.number(n); e.replaceChildren(b, Object.assign(document.createElement('small'), { textContent: n })); },
  names(a, b) { for (const [w, d] of [['a', a], ['b', b]]) { const e = $('name-' + w); this.signs(e.children[0], d.kanji); e.children[1].textContent = d.name; } },
  card(l, def, n, of) { $('ring').textContent = l.kanji; this.signs($('where'), `第${this.number(n)}戦`); this.signs($('foe-ja'), def.kanji); $('foe').textContent = def.name; },
  /* k: the one large sign. who: { kanji, name }. duel: how far he came */
  end(k, who, duel, again) { $('verdict').textContent = k; $('end').className = k === '勝' ? 'won' : ''; this.signs($('end-ja'), who.kanji); this.signs($('reached'), `第${this.number(duel)}戦`); $('result').textContent = who.name; $('points').textContent = Scores.now ? Scores.now.toLocaleString('en-US') : ''; Scores.draw($('best')); const b = $('again'); b.textContent = again || ''; b.hidden = !again; },
  /* two rows of fighters, one for each side */
  pick(defs, pair, chose) { for (const side of [0, 1]) { const row = $('side-' + 'ab'[side]); row.replaceChildren(...defs.map(d => { const b = document.createElement('button'), k = document.createElement('i'), n = document.createElement('span'); k.className = 'face'; k.dataset.id = d.id; n.textContent = d.name; b.append(k, n); b.setAttribute('aria-pressed', d.id === pair[side]); b.onclick = () => { for (const o of row.children) o.setAttribute('aria-pressed', o === b); chose(side, d.id); }; return b; })); } },
  self(f) { for (const [i, v] of [['breath', f.breath], ['poise', f.poise]]) { const b = $(i); b.style.width = Math.max(0, Math.min(100, v)) + '%'; b.parentNode.parentNode.className = v < 25 ? 'low' : ''; } },
  teach(html) { const e = $('teach'); e.innerHTML = html; e.className = html ? 'on' : ''; },          // only the lesson's own fixed sentences come here
};
})(window);

/* src/call.js */
/* One word on the picture for a moment: the start of a duel and its end. It never holds anything up. */
(function (G) {
'use strict';
let timer = 0; const $ = i => document.getElementById(i), sign = (e, s) => e.replaceChildren(...[...s].map(k => Object.assign(document.createElement('i'), { textContent: k })));
G.Call = {
  show(word, red) { const e = $('call'); clearTimeout(timer); sign(e, word); e.className = ''; void e.offsetWidth; e.className = red ? 'on red' : 'on'; timer = setTimeout(() => { e.className = ''; }, red ? 2200 : 900); },
  drop() { clearTimeout(timer); $('call').className = ''; },
};
})(window);

/* src/scores.js */
/* The score of a road, and how the table of the best is drawn.
   10,000 for every opponent beaten, so the first figure says how far he came and nobody passes one who came further. On top of that, for each of them, up to 1,500 for speed (25 for every second under a minute) and up to 900 for staying whole (300 less for every wound).
   The opponent who beats him still gives 100 for every wound he was dealt, 300 at most, so a road that ends in the first duel can count too. */
(function (G) {
'use strict';
const EACH = 10000, SECOND = 25, MINUTE = 60, WHOLE = 300, DEALT = 100, wounds = f => f.legs + f.arms + f.body, el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
G.Scores = {
  now: 0, won: 0, id: null,
  begin() { this.now = 0; this.won = 0; this.id = null; },
  win(s) { this.now += EACH + Math.round(Math.max(0, MINUTE - s.t / 60)) * SECOND + Math.max(0, 3 - wounds(s.a)) * WHOLE; this.won++; },
  /* lost: the duel he did not win, if there was one */
  end(lost) { if (lost) this.now += (lost.b.dead ? 3 : Math.min(3, wounds(lost.b))) * DEALT; this.id = this.now ? Board.add({ score: this.now, won: this.won }) : null; },
  get list() { return Board.list; },
  /* on the end screen the name in his own row is a field (names.js) */
  draw(ol) { const signs = G.Levels.map(l => l.kanji), l = this.list; ol.replaceChildren(...l.map((r, i) => { const li = document.createElement('li'), mine = r.id === this.id, rank = el('b', Screens.number(i + 1)), won = el('i', signs.slice(0, r.won).join('')); rank.lang = won.lang = 'ja'; if (mine) li.className = 'mine'; li.append(rank, mine && ol.closest('#end') ? Names.field(r) : el('em', r.name || '---'), el('span', r.score.toLocaleString('en-US')), won); return li; })); ol.hidden = !l.length; },
};
})(window);

/* src/light.js */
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

/* src/loader.js */
/* Fetches fighters and backdrops, each once. The next opponent loads while the present one is being fought.
   A fighter is two files, his joints (tables/) and his drawing (live/), and is drawn with a WebGL picture of his own. A phone allows only a few of those, so keep() lets go of the others. */
(function (G) {
'use strict';
const lives = {}, making = {}, files = {}, got = {}, packs = {}, rest = {};
const script = src => files[src] = files[src] || new Promise((ok, no) => { const e = document.createElement('script'); e.src = (G.WHERE || {})[src] || src; e.onload = ok; e.onerror = () => { delete files[src]; e.remove(); no(new Error('The opponent did not load.')); }; document.head.append(e); });
G.Loader = {
  has: id => !!got[id],
  /* only the files, not yet unpacked */
  async fetch(id) { if (G.Light.has(id)) { const [a, b, c] = G.Light.files(id), get = f => packs[f] = packs[f] || G.Light.load(id, f, (G.WHERE || {})[f] || f, script); await Promise.all([script(`tables/${id}.js`), get(a)]); got[id] = 1; rest[id] = rest[id] || get(b); rest[id].then(() => { if (rest[id]) get(c).catch(() => {}); }, () => { delete rest[id]; delete packs[b]; }); return; } await Promise.all([script(`tables/${id}.js`), script(`live/${id}.js`)]); got[id] = 1; },
  /* light: the title only needs him standing; a duel waits for all he can do */
  async whole(ids) { await Promise.all(ids.map(async id => { if (!G.Light.has(id)) return; if (!rest[id]) await this.fetch(id); await rest[id]; })); },
  /* key: another name for a second man of the same kind */
  fighter(id, key = id) { return making[key] = making[key] || (async () => { await this.fetch(id); await new Promise(r => setTimeout(r)); return lives[key] = await new (G.Light.has(id) ? G.Light.Drawn : G.Live)(id).ready(); })().catch(e => { delete making[key]; throw e; }); },
  keep(keys) { for (const k in lives) if (!keys.includes(k)) { const g = lives[k].pen && lives[k].pen.g, x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); if (lives[k].close) this.forget(lives[k].id, k, keys); delete lives[k]; delete making[k]; } },
  /* light: the pictures of a man who has gone are let go too, unless he is still wanted */
  forget(id, k, keys) { if (keys.some(q => q.split(' ')[0] === id)) return; lives[k].close(); G.Light.drop(id); delete rest[id]; for (const f of G.Light.files(id)) { delete files[f]; delete packs[f]; } delete got[id]; },
  /* the device has just gone over to the light version */
  light() { this.keep([]); for (const k in got) delete got[k]; },
  /* the next opponent, during a duel. Light: only brought to the device, and unpacked later, so that the duel does not falter */
  ahead(id) { if (!G.Light.has(id)) return this.fetch(id).catch(() => {}); for (const f of [`tables/${id}.js`, ...G.Light.files(id).slice(0, 2)]) { const l = document.createElement('link'); l.rel = 'preload'; l.as = f.startsWith('light') ? 'fetch' : 'script'; if (l.as === 'fetch') l.crossOrigin = 'anonymous'; l.href = (G.WHERE || {})[f] || f; document.head.append(l); } },
  share(ids) { let a = 0, b = 0; for (const i of ids) { const n = G.Light.has(i) ? G.LIGHT[i] : G.READY[i]; b += n; if (got[i]) a += n; } return a / b; },
  place: name => G.Scene.load(G.Scene.PLACES[name] ? name : 'city'),
};
})(window);

/* src/attract.js */
/* The arcade opening. While nobody plays, the title and the best scores take turns, and INSERT COIN blinks through both.
   Any key, click, tap or pad button is the coin; it counts on the way down, before any loading. */
(function (G) {
'use strict';
const TITLE = 9000, SCORES = 6000, body = document.body, QUIET = /^(Tab|Escape|F\d+|Control|Shift|Alt|Meta|CapsLock|Audio|Media|Browser|Launch|Print)/;
G.Attract = {
  timer: 0,
  listen(coin) { const up = () => body.dataset.screen === 'title', other = e => e.target.closest && e.target.closest('#learn, #watch, #tv, nav');
    addEventListener('keydown', e => { if (!up() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || QUIET.test(e.key) || other(e)) return; e.preventDefault(); coin(); }, true);
    /* where the page can be swept (swipe.js) the coin waits for the finger to lift, and a sweep, which the browser takes for itself, is none */
    let down = 0; for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { const was = down; down = 0; if (was && n === 'pointerup' && up() && Math.abs(e.clientY - was) < 12) coin(); }, true);
    addEventListener('pointerdown', e => { if (up() && !other(e)) { if (Swipe.open(e)) { down = e.clientY || 1; return; } e.preventDefault(); coin(); } }, true); },
  show(at = 'title') { clearTimeout(this.timer); const some = Scores.list.length > 0; body.dataset.attract = at; if (at === 'scores') Scores.draw(document.getElementById('table')); this.timer = setTimeout(() => { if (body.dataset.screen === 'title') this.show(at === 'title' && some ? 'scores' : 'title'); }, at === 'title' ? TITLE : SCORES); },
};
})(window);

/* src/settings.js */
/* Settings, in the pause menu. One row each: sound, shake, full screen, and what the device in use needs: keys, or the hand and the size of the buttons.
   Everything here is made of buttons, so that a thumb, a mouse, the keys and a pad all work it (the page swallows sliding thumbs, so no sliders). A change counts at once and is kept by save.js.
   The game gives listen() what it needs: input, sound(): sound on or off as saved, size(): measure and draw again, keys(): the keys have new names, away(): pause. */
(function (G) {
'use strict';
const $ = i => document.getElementById(i), body = document.body, LOUD = 5, SIZES = ['Small', 'Normal', 'Large'], SCALE = [.85, 1, 1.2], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ACTS = { left: 'Back', right: 'Forward', up: 'High', down: 'Low', point: 'Thrust', dash: 'Roll', cut: 'Attack', guard: 'Block' }, FIRST = Object.fromEntries(Object.keys(ACTS).map(a => [a, Object.keys(Input.KEYS).find(c => Input.KEYS[c] === a)]));
const NAMES = { Mouse0: 'left click', Mouse1: 'middle click', Mouse2: 'right click', ShiftLeft: 'Shift', ShiftRight: 'right Shift', ArrowLeft: 'left arrow', ArrowRight: 'right arrow', ArrowUp: 'up arrow', ArrowDown: 'down arrow' };
/* Escape and P are the pause itself; Ctrl, Alt and the like belong to the browser */
const NEVER = /^(Escape|KeyP|Tab|F\d+|Control|Alt|Meta|OS|ContextMenu|CapsLock|NumLock|ScrollLock|PrintScreen|Pause|Audio|Media|Browser|Launch|Volume|$)/;
let on, view, asking = null, swallow = false;
const get = (k, ok, or) => { const v = Save.get(k); return ok(v) ? v : or; }, bool = v => typeof v === 'boolean';
const volume = () => get('volume', v => Number.isInteger(v) && v > 0 && v <= LOUD, LOUD), shake = () => get('shake', bool, !calm), lefty = () => Save.get('lefty') === true, size = () => get('size', v => SCALE[v] > 0, 1);

/* ---- keys ---- */
/* what he chose, each act with a key of its own; anything odd in the store counts as the first layout */
function chosen() { const s = Save.get('keys'), k = Object.assign({}, FIRST); if (s && typeof s === 'object') for (const a in k) if (typeof s[a] === 'string' && !NEVER.test(s[a])) k[a] = s[a]; return new Set(Object.values(k)).size === Object.keys(k).length ? k : Object.assign({}, FIRST); }
function name(code) { const n = Save.get('letters'), l = n && n[code]; return NAMES[code] || (typeof l === 'string' && l.length < 3 ? l : code.replace(/^(Key|Digit)/, '').replace(/([a-z])([A-Z0-9])/g, '$1 $2')); }
function setKeys() { const k = chosen(), t = {}; for (const c in Input.KEYS) if (c !== FIRST[Input.KEYS[c]]) t[c] = Input.KEYS[c]; /* the spare keys stay, unless he uses them */ for (const a in k) t[k[a]] = a; on.input.keys = t;
  const e = a => name(k[a]).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), K = G.KeyNames.keys; Object.assign(K, { move: `${e('left')} ${e('right')}`, high: `${e('up')} + ${e('cut')}`, mid: e('cut'), low: `${e('down')} + ${e('cut')}`, again: e('cut'), thrust: `${e('point')} + ${e('cut')}`, guard: e('guard'), dash: `${e('down')} + ${e('dash')}`, roll: e('dash'), rollF: `${e('right')} + ${e('dash')}` }); on.keys(); }
/* a key that already does something changes places with this one, so no act is ever without a key */
function bind(act, code, letter) { const k = chosen(), other = Object.keys(k).find(a => k[a] === code); if (other) k[other] = k[act]; k[act] = code; const o = { keys: k }; if (letter && letter.length === 1 && letter !== ' ') o.letters = Object.assign({}, Save.get('letters'), { [code]: letter.toUpperCase() }); Save.set(o); setKeys(); }
function ask(act) { asking = asking === act ? null : act; draw(); }
function answer(code, letter) { const act = asking; asking = null; bind(act, code, letter); draw(); }

/* ---- the rows ---- */
const button = (id, text, press, label) => { const b = document.createElement('button'); b.id = id; b.textContent = text; if (label) b.setAttribute('aria-label', label); b.onclick = press; return b; };
const row = (cls, label, ...parts) => { const p = document.createElement('p'), s = document.createElement('span'); p.className = cls; s.textContent = label; p.append(s, ...parts); return p; };
const flip = (id, label, press, cls = '') => row(cls, label, button(id, '', press, label));
function louder(d) { const v = volume(), up = Save.get('sound'); if (d > 0) Save.set(up ? { volume: Math.min(LOUD, v + 1) } : { sound: true }); else if (up) Save.set(v > 1 ? { volume: v - 1 } : { sound: false }); on.sound(); loud(); if (d > 0 || Save.get('sound')) Sound.ring(.3, 1200); }
function loud() { if (Sound.out) Sound.out.gain.value = .8 * Math.pow(volume() / LOUD, 1.6); }
function build() { const bars = document.createElement('i'); bars.id = 'loud'; bars.append(...Array.from({ length: LOUD }, () => document.createElement('b')));
  $('set').append(row('', 'Sound', button('quieter', '–', () => louder(-1), 'Quieter'), bars, button('louder', '+', () => louder(1), 'Louder')), flip('shake', 'Screen shake', () => { Save.set({ shake: !shake() }); shaken(); draw(); }),
    flip('full', 'Full screen', full, 'can-full'), flip('lefty', 'Left-handed', () => { Save.set({ lefty: !lefty() }); hands(); }, 'glass'), flip('size', 'Button size', () => { Save.set({ size: (size() + 1) % SCALE.length }); hands(); }, 'glass'), row('desk', 'Keys', button('keys', 'Change', () => page('keys'))));
  $('binds').append(...Object.keys(ACTS).map(a => flip('key-' + a, ACTS[a], () => ask(a))), row('last', '', button('first', 'Reset', () => { asking = null; Save.set({ keys: null }); setKeys(); draw(); }), button('done', 'Back', () => page('')))); }
/* data-listening: other modules leave the keys alone while one is asked for */
function draw() { body.toggleAttribute('data-listening', !!asking); const at = document.activeElement, n = Save.get('sound') ? volume() : 0; [...$('loud').children].forEach((b, i) => b.className = i < n ? 'on' : ''); $('quieter').disabled = n === 0; $('louder').disabled = n === LOUD; if (at === $('quieter') && !n) $('louder').focus({ preventScroll: true }); if (at === $('louder') && n === LOUD) $('quieter').focus({ preventScroll: true }); const say = (id, t) => { $(id).textContent = t; }, yes = v => v ? 'On' : 'Off';
  say('shake', yes(shake())); say('full', yes(Touch.is())); say('lefty', yes(lefty())); say('size', SIZES[size()]); const k = chosen(); for (const a in ACTS) { say('key-' + a, asking === a ? '...' : name(k[a])); $('key-' + a).setAttribute('aria-pressed', asking === a); } }
function page(p) { asking = null; $('paused').dataset.page = p; draw(); const b = $(p ? 'key-left' : 'keys'); if (b.offsetParent) b.focus({ preventScroll: true }); }

/* ---- what they do ---- */
function shaken() { if (view) { view.still = !shake(); view.cam.shake = 0; } }
function hands() { body.classList.toggle('lefty', lefty()); $('touch').style.setProperty('--size', SCALE[size()]); if (on) on.size(); draw(); }
const can = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !navigator.standalone && !matchMedia('(display-mode:standalone)').matches;
async function full() { if (Touch.is()) { Save.set({ full: false }); Touch.wants = false; try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* already left */ } } else { Save.set({ full: true }); await Touch.full(); } draw(); }
/* a finger's lift asks for full screen by itself (touch.js), unless he has turned it off; a computer goes full only if he has turned it on */
const go = Touch.full; Touch.full = function () { return Save.get('full') === false ? Promise.resolve() : go.call(this); };
const start = Sound.start; Sound.start = function () { start.call(this); loud(); };

G.Settings = {
  view(v) { view = v; shaken(); },
  /* the menu opens on its first page, with nothing half chosen */
  open() { page(''); },
  refresh() { if (on) draw(); },
  coin(device) { if (device !== 'touch' && Save.get('full') === true) Touch.full(); },
  listen(o) { on = o; build(); setKeys(); hands(); body.classList.toggle('can-full', can());
    const take = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    /* before every other listener: while a key is asked for, the next one pressed is the answer, and nothing else hears of it */
    addEventListener('keydown', e => { if (!body.classList.contains('paused')) return; if (asking) { take(e); if (e.repeat) return; if (e.code === 'Escape') { asking = null; draw(); } else if (!NEVER.test(e.code)) { swallow = true; answer(e.code, e.key); } return; }
      if (e.code === 'Escape' && $('paused').dataset.page) { take(e); if (!e.repeat) page(''); return; } /* one level back */
      const d = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[e.code]; if (d) { take(e); const l = [...document.querySelectorAll('#paused button')].filter(b => !b.disabled && b.offsetParent), i = l.indexOf(document.activeElement); l[i < 0 ? 0 : (i + d + l.length) % l.length].focus(); } }, true);
    addEventListener('keyup', e => { if (swallow) { swallow = false; e.preventDefault(); } }, true);
    /* a click is an answer too, on the asking row or beside the buttons; on another button it means that button */
    addEventListener('mousedown', e => { swallow = false; if (!asking || e.button > 2) return; const b = e.target.closest && e.target.closest('button'); if (b && b.id !== 'key-' + asking) { asking = null; draw(); return; } take(e); swallow = !!b && e.button === 0; answer('Mouse' + e.button); }, true);
    addEventListener('click', e => { if (swallow) { swallow = false; take(e); } }, true);
    /* Escape in full screen only leaves full screen, so that pauses him as well */
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { draw(); if (!Touch.is() && on.input.any !== 'touch' && !body.classList.contains('paused')) on.away(); }); },
};
})(window);

/* src/game.js */
/* The Sword Saint: the road itself. Title, lesson, five duels on one life, death and its wait, the end, and duels to watch.
   A new kind of opponent or helper comes in through start(): anything with think(s, me, opp) can hold either sword. */
(function (G) {
'use strict';
const REST = 15, COIN = 'INSERT COIN', ME = 'musashi', { $ } = Screens, S = Sim, ui = Screens, still = matchMedia('(prefers-reduced-motion: reduce)').matches, R = Duel.rng(Date.now() & 0xffff);
const ink = new Ink(R), input = new Input(), levels = Levels.ready(), nobody = { think() {} };
let view, fx, bout, now, mode = 'title', lesson = null, road = null, acc = 0, last = 0, paused = false, busy = 0, clock = 0, tempo = 1, held = 0, opening = false;
const plain = id => S.derive(Duel.fighters[id]), seed = () => R() * 1e6 | 0;

/* ---- starting a duel of any kind ---- */
async function start(o) { // o: mode, foe (level or null for the reflection) or pair [left id, right id], ma, mb(db), gap, stage
  Call.drop(); opening = false; if (Light.turn()) { Loader.light(); if (view) Light.view(view); } const turn = ++busy, [one, id] = o.pair || [ME, o.foe ? o.foe.id : ME], twin = one === id ? id + ' 2' : id, need = [...new Set([one, id])], waiting = setInterval(() => ui.bar(Loader.share(need)), 80);
  try { const [pa, pb, img] = await Promise.all([Loader.fighter(one), Loader.fighter(id, twin), Loader.place(o.stage || (o.foe ? o.foe.stage : 'city')), o.mode === 'title' ? 0 : Loader.whole(need)]); if (turn !== busy) return false;
    if (!view) { view = new View($('view'), img, ink, still); if (Light.on) Light.view(view); Pace.watch(view, () => ui.at === 'duel' && !paused, () => now && view.draw(now)); Camera.set(view); Touch.fit(view, () => now && view.draw(now)); Settings.view(view); fx = new Stagecraft(view, ink, still); } view.scene = new (Light.on ? Light.Scene : Scene)(img); view.size();
    const da = plain(one), db = o.foe ? Levels.sheet(o.foe) : plain(id), b = new Bout({ da, db, ma: o.ma(da), mb: o.mb(db), packs: { a: pa, b: pb }, seed: seed(), gap: o.gap }); G.packs = b.packs; for (const p of [pa, pb]) p.F = null; /* cloth and hair start at rest */ Loader.keep([one, twin]);
    mode = o.mode; tempo = 1; ink.clear(); view.reset(); fx.reset(); acc = 0; clock = 0; input.clear(); input.active = o.mode === 'road' || o.mode === 'learn'; bout = b; now = b.next(); return true;
  } finally { clearInterval(waiting); } }

async function title() { lesson = null; road = null; setPause(false); $('names').className = ''; const l = levels[0]; if (!await start({ mode: 'title', foe: l, ma: () => nobody, mb: () => nobody, gap: innerWidth > 2 * innerHeight ? 4.6 : 3.3 })) return; ui.show('title', 'none'); Attract.show(); Remote.ask(); rest(); }
/* ---- the wait after a death ---- */
const left = () => Math.min(REST, Math.ceil((Save.get('rests') - Date.now()) / 1000));
function rest() { const n = left(), b = $('begin'); b.className = n > 0 ? 'wait' : ''; word(b, n); const a = $('again'); if (ui.at === 'end' && a.dataset.rise) { a.disabled = n > 0; a.className = n > 0 ? 'coin wait' : 'coin'; word(a, n); if (n <= 0 && document.activeElement === document.body) a.focus({ preventScroll: true }); } }
/* the sign for the seconds changes once a second, not at every look */
const word = (b, n) => { const k = n > 0 ? String(n) : COIN; if (b.dataset.says === k) return; b.dataset.says = k; if (n > 0) ui.count(b, n); else b.textContent = COIN; };
function coin() { if (left() > 0) return; judge(); hear(); Sound.coin(); Touch.wants = input.any === 'touch'; Settings.coin(input.any); walk(); }

/* ---- the road ---- */
function walk() { if (left() > 0) return; road = { i: 0 }; Scores.begin(); Save.set({ runs: Save.get('runs') + 1 }); card(); }
async function card() { const l = levels[road.i]; ui.card(l, Duel.fighters[l.id], road.i + 1, levels.length); $('fight').disabled = true; $('fight').textContent = '...'; ui.show('card', 'me'); mode = 'card';
  try { const ok = await start({ mode: 'road', foe: l, ma: d => new Player(d, input, l.mind.shake), mb: d => new Foe(d, seed(), l.mind) }); if (!ok) return; } catch (e) { $('fight').textContent = 'Not loaded. Try again'; $('fight').disabled = false; $('fight').onclick = card; return; }
  mode = 'card'; $('fight').textContent = 'Fight'; $('fight').disabled = false; $('fight').onclick = draw; $('fight').focus({ preventScroll: true }); if (levels[road.i + 1]) Loader.ahead(levels[road.i + 1].id); }
function draw() { if (mode !== 'card') return; mode = 'road'; ui.show('duel', 'me'); $('self').className = 'hide'; view.size(); open(); }
/* the word to begin, and the duel is on. Their names stay on the picture */
function open() { opening = true; const c = view.cam, a = S.place(bout.s.a), b = S.place(bout.s.b); view.move(now, 1, null); c.x = (a + b) / 2; c.z = view.fit(Math.abs(a - b)); /* the camera already stands where the duel needs it */ ui.names(bout.s.a.d.def, bout.s.b.d.def); $('names').className = '';  }
function settled() { yielding = 0; document.body.classList.remove('yield'); const won = bout.s.b.dead && !bout.s.a.dead, foe = bout.s.b.d.def; if (won) { Scores.win(bout.s); Save.set({ best: Math.max(Save.get('best'), road.i + 1) }); if (++road.i < levels.length) return card(); return victory(); }
  Save.set({ rests: Date.now() + REST * 1000 }); $('again').dataset.rise = 1; Scores.end(bout.s); ui.end('死', foe, road.i + 1, ' '); mode = 'dead'; ui.show('end', 'me'); rest(); Names.ask(); }
function victory() { Save.set({ wins: Save.get('wins') + 1 }); delete $('again').dataset.rise; mode = 'won'; Scores.end(); ui.end('勝', { kanji: '剣聖', name: 'The Sword Saint' }, levels.length, COIN); $('again').dataset.says = COIN; $('again').disabled = false; $('again').className = 'coin'; ui.show('end', 'me'); Names.ask(); Sound.flute(587.33, 4); }

/* ---- learning and watching ---- */
async function learn() { ui.show('load', 'learn'); lesson = lesson || new Lesson(input.any); if (!await start({ mode: 'learn', foe: null, ma: d => new Player(d, input), mb: d => new Mirror(d, seed()), gap: 3.4 })) return; ui.show('duel', 'learn'); view.size(); teach(); }
function teach() { ui.teach(lesson.done ? 'You are ready.' : lesson.html()); }
/* any two fighters, the same one twice too, each with the engine's own mind at full strength; the same pair goes again until he leaves */
const pair = [ME, levels[0] && levels[0].id];
function pick() { busy++; Call.drop(); mode = 'pick'; $('names').className = ''; ui.pick([ME, ...levels.map(l => l.id)].map(id => Duel.fighters[id]), pair, (side, id) => { pair[side] = id; Loader.fetch(id).catch(() => {}); }); ui.show('pick', 'ai'); $('go').focus({ preventScroll: true }); }
async function watch() { const at = pair.filter(id => id !== ME).pop(), l = levels.find(l => l.id === at); $('next').disabled = $('go').disabled = true; if (ui.at !== 'duel') ui.show('load', 'ai');
  try { if (!await start({ mode: 'watch', pair: [...pair], stage: l && l.stage, ma: d => new Brain(d, seed()), mb: d => new Brain(d, seed()) })) return; } catch (e) { return pick(); } finally { $('next').disabled = $('go').disabled = false; }
  ui.show('duel', 'ai'); view.size(); open(); }

/* ---- one tick, and one picture ---- */
function tick() {
  if (bout.phase !== 'fight') { input.want = null; input.nudge = 0; }      // a click made before the duel begins is not a cut
  now = bout.next(); clock++; fx.tick(now); const over = now.phase === 'over', my = mode === 'road' || mode === 'learn';
  if (opening && now.phase === 'fight') { opening = false; Call.show('始め'); $('names').className = 'show'; $('self').className = ''; Sound.drum(.7); }
  if (over && now.pt === 60 && mode !== 'learn' && (mode === 'watch' || now.b.dead && !now.a.dead)) Call.show('勝', true);
  if (my) ui.self(now.a);
  if (mode === 'learn' && lesson) { const s = bout.s; for (const f of [s.a, s.b]) { f.legs = f.arms = f.body = 0; if (f.d.wound && S.move(f).k === 'idle' && !f.br) f.d = f.d.forms['']; } bout.mind.b.attack = lesson.step.attack && !lesson.done; if (lesson.tick(now)) { Sound.flute(440, .8); teach(); if (lesson.done) Save.set({ learned: true }); } if (over && now.pt === 95) learn(); if (s.a.act === 'kneel' || s.b.act === 'kneel') { for (const f of [s.a, s.b]) if (f.act === 'kneel' && f.t > 30) S.enter(f, 'idle', 1); } }
  if (mode === 'watch') { if (over && now.pt === 330) watch(); }
  if (mode === 'road' && over && now.pt === (Last.on(now.a) || Last.on(now.b) ? 230 : now.a.dead ? 150 : 210)) settled();
}
function frame(t) { requestAnimationFrame(frame); if (Light.on && t - last < 25) return; /* light: every second picture, evenly */ const dt = Math.min(60, t - last || 16); last = t; input.poll(); if (!now || paused) return; let k = dt / 16.667; if (Math.abs(k - 1) < .1) k = 1; if (Light.on && Math.abs(k - 2) < .2) k = 2; /* a steady 60 pictures a second: one tick each, never none and then two */ move(k); view.draw(now); }
/* a press is answered in this very picture: it ends the held moment after a blow (all but its first two pictures) and, in slowed time, brings the next tick forward; that tick is then taken off the ones that follow */
function move(k) { if (mode === 'card') { view.move(now, k, null); return; } const asked = input.fresh && input.active; input.fresh = false; if (asked && fx.stop > 0) fx.stop = Math.min(fx.stop, Math.max(0, held - 2) ? 0 : 2); held = fx.stop > 0 ? held + k : 0; if (fx.stop > 0) fx.stop -= k; else { acc += k * fx.slow * tempo; let n = 0, lent = 0; if (asked && acc < 1) { lent = 1 - acc; acc = 1; } while (acc >= 1 && n < 4) { const b = bout; tick(); acc--; n++; if (fx.stop > 0 || bout !== b) { acc = 0; lent = 0; break; } } if (n === 4) acc = 0; acc -= lent; } if (view.flash > 0) view.flash = Math.max(0, view.flash - .055 * k); view.move(now, k, fx.focus); }

/* he has given up: he ends it on his knees (last.js), and any key, click or tap goes straight to the end of it */
let yielding = 0;
function skip(e) { if (!yielding || performance.now() - yielding < 500 || e.repeat || e.target.closest && e.target.closest('#sound')) return false; e.preventDefault(); e.stopPropagation(); settled(); return true; }
for (const n of ['keydown', 'pointerdown']) addEventListener(n, skip, true);
function setPause(v) { paused = v; input.asleep = v; Touch.clear(); document.body.classList.toggle('paused', v); input.clear(); if (v) { $('quit').textContent = mode === 'road' ? 'Give up' : 'Title'; Settings.open(); $('resume').focus({ preventScroll: true }); } }
const canPause = () => ui.at === 'duel' && mode !== 'watch' && !yielding;
/* ---- buttons, keys, pad ---- */
const press = { learn() { lesson = null; learn(); }, watch: pick, go: watch, next: watch, again: coin, home: title, tv: () => TV.choose(!TV.on), leave: () => mode === 'watch' ? pick() : title(), back: title, resume: () => setPause(false), pause: () => canPause() && setPause(true), quit() { if (mode !== 'road') return title(); setPause(false); if (!yielding && !bout.s.over && bout.giveUp()) { yielding = performance.now(); document.body.classList.add('yield'); input.active = false; } else settled(); }, sound() { Save.set({ sound: !Save.get('sound') }); hear(); } };
/* on the glass no click comes while another finger is down, so pause answers the finger itself */
$('pause').addEventListener('pointerdown', e => { if (e.pointerType === 'touch') press.pause(); });
for (const k in press) $(k).addEventListener('click', e => { hear(); e.currentTarget.blur(); press[k](); });
function hear() { const on = Save.get('sound'); if (on && !Sound.on) Sound.start(); if (!on && Sound.on) Sound.stop(); $('sound').setAttribute('aria-pressed', on); Settings.refresh(); }
addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat && (ui.at === 'pick' || mode === 'watch')) return ui.at === 'pick' ? title() : pick(); if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (paused) setPause(false); else if (canPause()) setPause(true); } });
const away = () => { if (canPause() && mode === 'road' && now && now.phase !== 'over' && !G.HOLD) setPause(true); }; addEventListener('blur', () => { if (input.any !== 'touch' && !Remote.tv) return away(); setTimeout(() => { if (!document.hasFocus() && !Touch.turning()) away(); }, 700); }); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); if (Sound.on && Sound.ctx) document.hidden ? Sound.ctx.suspend() : Sound.ctx.resume(); });
let wide = innerWidth > innerHeight; addEventListener('resize', () => { const w = innerWidth > innerHeight; if (w !== wide && document.body.classList.contains('touch')) away(); wide = w; if (view) { view.size(); if (now) view.draw(now); } });   // a phone turned round in mid-duel waits for him
input.open = () => ui.at === 'duel' && !paused; Settings.listen({ input, sound: hear, away, keys: () => { if (mode === 'learn' && lesson) teach(); }, size: () => { if (view && now) { view.size(); view.draw(now); } } }); Remote.listen(input); input.listen($('stage')); Touch.listen($('stage'), input); Attract.listen(coin); input.ondevice = d => { document.body.classList.toggle('touch', d === 'touch'); document.body.classList.toggle('remote', d === 'remote'); if (lesson && mode === 'learn') { lesson.device = d; teach(); } }; if (!Remote.tv && TV.touch && matchMedia('(pointer: coarse)').matches) input.device('touch');
input.onpad = k => { if (yielding) { if (performance.now() - yielding > 500) settled(); return true; } if (k === 'start') { if (paused) setPause(false); else if (canPause()) setPause(true); return true; } if (ui.at === 'duel' && !paused) return false; if (ui.at === 'title') { coin(); return true; } const l = [...document.querySelectorAll(paused ? '#paused button' : `#${ui.at} button`)].filter(b => !b.disabled && b.offsetParent), i = l.indexOf(document.activeElement); if (k === 'dash' || k === 'cut') { const b = l[Math.max(0, i)]; if (b) b.click(); } else if (l.length) l[(i + (k === 'left' || k === 'up' ? l.length - 1 : 1)) % l.length].focus(); return true; };
Names.listen(input); $('tv').hidden = TV.touch && !TV.on; $('tv').setAttribute('aria-pressed', TV.on);
/* without touch, the title itself shows whether this device can draw the men live. If not, the first duel is already light */
const pace = []; let seen = 0;
function judge() { if (Light.on || Light.next || TV.full || TV.touch || G.HOLD || pace.length < 4) return; const l = pace.slice().sort((a, b) => a - b); if (l[l.length * .6 | 0] > 30) Light.give(); }
if (!Light.on && !TV.full && !TV.touch && !G.HOLD) { let n = 0; const see = t => { if (ui.at === 'title') { if (seen && n++ > 3) pace.push(t - seen); seen = t; if (pace.length === 40) judge(); } else seen = 0; if (pace.length < 40 && !road) requestAnimationFrame(see); }; requestAnimationFrame(see); }
setInterval(rest, 250);

/* for the automatic play tests */
G.game = { input, levels, get now() { return now; }, get bout() { return bout; }, get mode() { return mode; }, get view() { return view; }, get fx() { return fx; }, get lesson() { return lesson; }, get road() { return road; }, card, step(k) { move(k || 1); }, draw() { view.draw(now); }, get late() { return view.late; } };
if (!levels.length) $('loading').textContent = 'No opponent is in this build.'; else title().then(() => { if (!G.HOLD) requestAnimationFrame(frame); }).catch(e => { $('loading').textContent = 'The game could not start. ' + e.message; });
})(window);
