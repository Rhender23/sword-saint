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
