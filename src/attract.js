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
