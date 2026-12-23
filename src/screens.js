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
