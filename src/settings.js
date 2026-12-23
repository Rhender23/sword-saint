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
