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
