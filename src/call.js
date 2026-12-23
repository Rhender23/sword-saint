/* One word on the picture for a moment: the start of a duel and its end. It never holds anything up. */
(function (G) {
'use strict';
let timer = 0; const $ = i => document.getElementById(i), sign = (e, s) => e.replaceChildren(...[...s].map(k => Object.assign(document.createElement('i'), { textContent: k })));
G.Call = {
  show(word, red) { const e = $('call'); clearTimeout(timer); sign(e, word); e.className = ''; void e.offsetWidth; e.className = red ? 'on red' : 'on'; timer = setTimeout(() => { e.className = ''; }, red ? 2200 : 900); },
  drop() { clearTimeout(timer); $('call').className = ''; },
};
})(window);
