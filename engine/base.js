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
