/* Two thumbs, three buttons. Every press answers as it lands, so nothing waits to find out which it was.
   Left: one pad with four directions. Its two wide sides walk; two quick taps on one of them roll him forward or dash him back, and the first of them has already begun to walk. The middle, above and below, takes a higher or a lower stance, one for each press: his body shows it, and it changes both attacks and the line of the guard.
   A thumb may slide from one direction to another without lifting. While he walks only the middle of the pad knows up and down, and only for a thumb that stays there (STAY), so one that drifts, or crosses over to turn him round, never changes the stance. The pad reaches as far as the left of the picture does: beside it is walking, over and under its middle a stance.
   Right: attack high, attack low (held, the same follows again) and block. Everything on the right that is not an attack blocks, for as long as the thumb is down.
   Pace, below, lowers the sharpness of the picture on a device that cannot keep up, never the speed of the duel. */
(function (G) {
'use strict';
const HOLD = 240, REACH = 14, LEFT = .46, TURN = 9, OFF = 7, FAR = 18, STAY = 110, TWICE = 280, $ = i => document.getElementById(i);
let input, pad, walk, mark, acts, lines, tapped = { x: 0, t: -1e9 }, turned = -1e9;
const on = new Map(), rect = e => e.getBoundingClientRect();
/* what the thumb landed on: a button and the ring round it, the pad, or the open rest */
function find(e) {
  let best = null, v = REACH; for (const b of acts) { const r = rect(b), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; if (d < v) { v = d; best = b; } } if (best) return best.dataset.act;
  const r = rect(pad), a = rect(acts[0]); const mirrored = document.body.classList.contains('lefty'); /* settings.js: the two hands change sides */ if ((mirrored ? e.clientX < a.right : e.clientX > a.left) && e.clientY > a.top) return acts.map(b => { const q = rect(b); return [Math.abs(e.clientX - q.left - q.width / 2), b.dataset.act]; }).sort((x, y) => x[0] - y[0])[0][1]; return (mirrored ? r.right - e.clientX : e.clientX - r.left) < r.width * LEFT ? 'pad' : 'guard'; }
/* the ground is drawn only a little way below the feet. Under raised men it fades out into the paper, so that no edge shows */
const soft = new WeakMap();
function soften(img) { const g = img.ground; if (soft.has(g)) { img.ground = soft.get(g); return; } const c = document.createElement('canvas'), h = g.height; c.width = g.width; c.height = h; const x = c.getContext('2d'), f = x.createLinearGradient(0, h * .5, 0, h); x.drawImage(g, 0, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = f; x.fillRect(0, 0, c.width, h); soft.set(g, c); soft.set(c, c); img.ground = c; }
/* where on the pad: how far to the right and how far up from its centre, and whether that is its middle */
const spot = (e, less) => { const r = rect(walk), m = rect(lines[0]), x = e.clientX - r.left - r.width / 2; return { x, y: r.top + r.height / 2 - e.clientY, mid: Math.abs(x) < m.width / 2 - less }; };
const others = (p, k) => [...on.values()].some(q => q !== p && q.k === k);
const light = k => { for (const s of [...mark, ...lines]) s.classList.toggle('on', (s.dataset.act || +s.dataset.x) === k); }, button = k => acts.find(b => b.dataset.act === k);
function go(p, x) { if (p.x === x) return; p.x = x; p.y = 0; input.up(x > 0 ? 'left' : 'right'); input.down(x > 0 ? 'right' : 'left'); light(x); }
function halt(p) { p.x = 0; input.up('left'); input.up('right'); input.nudge = 0; }
/* y: 1 a higher stance, -1 a lower one */
function take(p, y) { clearTimeout(p.timer); p.timer = p.due = 0; tapped.x = 0; if (p.x) halt(p); p.y = y; light(y > 0 ? 'rise' : 'sink'); const n = Math.max(-1, Math.min(1, input.stance + y)); if (n !== input.stance) input.take(n); }
/* the first touch: up, down or a side. In the very centre he waits for the thumb to choose */
function land(e, p) { const s = spot(e, 0); if (s.mid) { if (Math.abs(s.y) > OFF) take(p, Math.sign(s.y)); return; } const x = Math.sign(s.x), twice = tapped.x === x && p.t - tapped.t < TWICE; tapped = twice ? { x: 0, t: -1e9 } : { x, t: p.t }; go(p, x); if (twice) { p.fled = x > 0 ? 'dash' : 'leap'; input.flee(p.fled, x); } }
function slide(e, p) { const s = spot(e, p.x ? 6 : 0), y = s.mid && Math.abs(s.y) > (p.x ? FAR : OFF) ? Math.sign(s.y) : 0;
  if (y !== p.due) { clearTimeout(p.timer); p.timer = p.due = 0; }
  if (p.x) { if (s.x * p.x < -TURN) { tapped.x = 0; go(p, -p.x); } if (y && !p.due) { p.due = y; p.timer = setTimeout(() => take(p, y), STAY); } return; }
  if (!s.mid) go(p, Math.sign(s.x)); else if (y && y !== p.y) take(p, y); }
function down(e) { e.preventDefault(); if (on.has(e.pointerId)) return; try { pad.setPointerCapture(e.pointerId); } catch (x) { /* already lifted */ } input.device('touch');
  const k = find(e), p = { k, x: 0, y: 0, due: 0, t: e.timeStamp }; if (others(p, k)) return; on.set(e.pointerId, p);
  if (k === 'pad') { land(e, p); return; } button(k).classList.add('on'); if (k === 'guard') input.down(k); else { input.tap(k); p.timer = setTimeout(() => input.hold(k), HOLD); } }
function move(e) { const p = on.get(e.pointerId); if (p && p.k === 'pad') slide(e, p); }
function lift(id) { const p = on.get(id); if (!p) return; on.delete(id); clearTimeout(p.timer);
  if (p.k === 'pad') { if (p.fled) input.release(p.fled); input.up('left'); input.up('right'); light(0); }
  else { button(p.k).classList.remove('on'); if (p.k === 'guard') input.up('guard'); else input.release(p.k); } }
G.Touch = {
  listen(stage, i) { input = i; pad = $('touch'); walk = $('walk'); mark = [...walk.querySelectorAll('[data-x]')]; acts = [...document.querySelectorAll('#acts button')]; lines = [...walk.querySelectorAll('[data-act]')]; i.ontake = n => { lines[0].classList.toggle('in', n > 0); lines[1].classList.toggle('in', n < 0); walk.dataset.stance = n; }; i.ontake(i.stance);
    pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => lift(e.pointerId));
    /* the page never scrolls, zooms or selects under a thumb */
    for (const n of ['touchstart', 'touchmove']) document.addEventListener(n, e => { if (G.Swipe.open(e)) return; /* swipe.js: an iPhone sideways, its bars still there */ if (n === 'touchmove' || !e.target.closest('button,input') || e.target.closest('#touch')) if (e.cancelable) e.preventDefault(); }, { passive: false });
    for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu', 'selectstart', 'dragstart']) document.addEventListener(n, e => { if (n === 'contextmenu' || !(e.target.closest && e.target.closest('input'))) e.preventDefault(); }, { passive: false });
    /* sound and full screen are allowed only when a finger lifts, not when it lands */
    document.addEventListener('touchend', e => { if (G.Sound.on && G.Sound.ctx && G.Sound.ctx.state !== 'running') G.Sound.ctx.resume(); if (this.wants || e.target.closest && e.target.closest('#learn,#go')) { this.wants = false; this.full(); } }, true); this.watch(); },
  clear() { for (const id of [...on.keys()]) lift(id); }, wants: false,
  /* sideways, the ground is raised so that the men stand above the buttons; their size stays the same (camera.js) */
  fit(view, redraw) { view.measure = () => { const p = view.scene.p, s = rect(view.cv), r = [...acts, walk].map(rect).filter(q => q.width && q.top < s.bottom - 4); if (p.own === undefined) p.own = p.foot; view.raised = r.length > 0; if (view.raised) soften(view.scene.img); p.foot = r.length ? Math.max(.6, Math.min(p.own, (Math.min(...r.map(q => q.top)) - s.top) / s.height)) : p.own; };
    /* a phone gives its new size a moment after it is turned, so the picture follows the canvas, not the turn */
    if (G.ResizeObserver) { let w = 0, h = 0; new ResizeObserver(() => { const r = rect(view.cv); if (Math.abs(r.width - w) + Math.abs(r.height - h) > 1) { w = r.width; h = r.height; view.size(); redraw(); /* a new size wipes the picture, and in a pause no other follows */ } }).observe(view.cv); } },
  /* full screen and sideways, where the browser allows it: Android and iPad do, from the lifting of a finger; an iPhone only from the home screen. No device is asked its name, an iPad gives that of a Mac */
  async full() { const e = document.documentElement, ask = e.requestFullscreen || e.webkitRequestFullscreen; if (this.is() || !ask || navigator.standalone || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches) return; try { await ask.call(e, { navigationUI: 'hide' }); if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (x) { /* not allowed here */ } },
  is: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  /* Safari on an iPad ends full screen whenever a finger sweeps down, takes that touch away from the page, and lets no page forbid it: its gesture lies outside the page (WebKit, WKFullScreenWindowControllerIOS.mm, and bug 206855).
     So there whatever ends it, except the switch in the pause menu, is undone at the next lift of a finger. The pad needs no slide: a tap on it takes a stance. Safari's closing button lies in the upper left corner */
  sweeps: () => 'standalone' in navigator && navigator.maxTouchPoints > 1,
  /* full screen has just begun or ended: the browser may take the focus away for a moment, which is no reason to pause */
  turning: () => performance.now() - turned < 1500,
  watch() { const seen = () => { const f = this.is(); document.body.classList.toggle('corner', f && 'standalone' in navigator); if (!f && this.was && (this.sweeps() ? Save.get('full') !== false : Save.get('full') === true)) this.wants = true; if (f !== this.was) turned = performance.now(); this.was = f; }; for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, seen); },
};
/* picture sharpness, from 1 down to .5 of what the screen could show */
G.Pace = { res: 1, watch(view, busy, redraw) { const size = view.size, P = this; let l = [], last = 0; view.size = function () { const real = window.devicePixelRatio || 1, was = this.W, r = this.cv.getBoundingClientRect(), d = (G.Light.on ? Math.min(real, G.Light.wide / Math.max(1, r.width), G.Light.high / Math.max(1, r.height)) : Math.min(real, 1920 / Math.max(1, r.width), 2)) * P.res; this.W = this.cv.width = Math.max(320, Math.round(r.width * d)); this.H = this.cv.height = Math.max(200, Math.round(r.height * d)); if (this.measure) this.measure(); if (was) this.cam.z *= this.W / was; };
    const beat = t => { requestAnimationFrame(beat); const dt = t - last; last = t; if (!busy() || dt > 250) { l = []; return; } l.push(dt); const many = G.Light.on ? 40 : 100; if (l.length < many) return; const slow = l.sort((a, b) => a - b)[many * .6]; l = []; if (slow > 40 && P.res <= .5) G.Light.give(); /* under 25 pictures a second even so. A phone that saves its battery stays at 30 and is left alone */ if (slow > (G.Light.on ? 37 : 21) && P.res > (G.Light.on ? .7 : .5)) { P.res = Math.max(.5, P.res * .82); view.size(); redraw(); /* a new size wipes the picture */ } }; requestAnimationFrame(beat); void size; } };
})(window);
