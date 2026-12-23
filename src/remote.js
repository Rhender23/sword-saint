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
