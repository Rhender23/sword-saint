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
