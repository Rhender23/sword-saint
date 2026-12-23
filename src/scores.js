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
