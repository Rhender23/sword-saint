/* The keyboard layout. Ring finger on A and index on D walk, so everything else belongs to fingers that are free while he walks:
   middle finger W (high) and E (thrust), little finger Shift (low), thumb Space (roll, the way he is walking, else back; with Shift a leap). The mouse hand cuts and blocks.
   No move needs more than two letter keys at once, which any keyboard can report; Shift is wired apart. S, F, J, K and L are spares. Ctrl is left alone: Ctrl + W closes the page.
   What the person is pressing: mouse with keyboard, gamepad and touch, turned into one small state.
   x: -1 back, 1 forward. aim: 1 high, 0 middle, -1 low.
   No press is lost: a press keeps for a few ticks, so one made a moment early still counts; a guard, roll or leap keeps for as long as its button is down; the shortest tap on a direction is one small step (nudge), never a leap: quick taps are how he keeps his distance;
   and a guard whose button is still down comes back after whatever broke it (owe). fresh tells game.js that something was pressed, so that it answers in the very next picture. */
(function (G) {
'use strict';
const KEEP = 20, DEFEND = /^(guard|dash|leap)$/, ATTACK = /^(cut|thrust|upper|lower)$/, AIMED = { high: 1, low: -1 };
/* the first layout; Mouse0 and Mouse2 are the left and right button. The first key of an act is the one shown and changed in settings.js, the others are spares */
const KEYS = { KeyA: 'left', KeyD: 'right', KeyW: 'up', ShiftLeft: 'down', KeyE: 'point', Space: 'dash', Mouse0: 'cut', Mouse2: 'guard', ShiftRight: 'down', KeyS: 'down', KeyF: 'point', KeyJ: 'cut', KeyK: 'thrust', KeyL: 'guard', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
class Input {
  constructor() { this.held = {}; this.x = 0; this.aim = 0; this.stance = 0; this.want = null; this.nudge = 0; this.owe = false; this.fresh = false; this.any = null; this.pad = {}; this.keys = KEYS; /* asleep: the menu has the keys and the mouse */ this.asleep = false; }
  /* names: left, right, up, down, point (held), cut, thrust, guard, dash, leap, and high and low: a cut on that line whatever else is held */
  down(k) { if (this.held[k]) return; this.held[k] = 1; this.sum(); this.fresh = true;
    if (k === 'left' || k === 'right') { this.nudge = k === 'right' ? 1 : -1; this.since = 0; }
    else if (k in AIMED) this.press('cut', AIMED[k]); else if (k === 'cut' || k === 'thrust' || k === 'guard' || k === 'dash' || k === 'leap') this.press(k); }
  up(k) { delete this.held[k]; if (k === 'guard') this.owe = false; this.sum(); }
  sum() { const h = this.held; this.x = (h.right ? 1 : 0) - (h.left ? 1 : 0); this.aim = (h.up ? 1 : 0) - (h.down ? 1 : 0) || this.stance; }
  press(k, aim) { if (k === 'cut' && aim === undefined && this.held.point) k = 'thrust'; this.fresh = true; if (k === 'guard') this.owe = !!this.held.guard; this.want = { k, x: this.x, aim: aim === undefined ? this.aim : aim, set: aim !== undefined, age: 0 }; }
  /* touch (touch.js): upper and lower attack as the stance has them; hold: the same again after it; flee: a roll or a leap, x: which way */
  tap(k) { this.held[k] = 1; this.press(k); }
  hold(k) { this.held.again = 1; this.press(k); }
  flee(k, x) { this.held[k] = 1; this.fresh = true; this.want = { k, x, aim: 0, swift: true, age: 0 }; }
  release(k) { delete this.held[k]; delete this.held.again; }
  /* 1 high, 0 middle, -1 low: the line of every cut, thrust and unasked guard until it is changed */
  take(n) { this.stance = n; this.sum(); this.fresh = true; if (this.ontake) this.ontake(n); }
  used() { const w = this.want; this.want = null; if (w) this.owe = w.k !== 'guard' && !!this.held.guard; }
  clear() { this.held = {}; this.want = null; this.nudge = 0; this.owe = false; this.fresh = false; this.sum(); }
  tick() { if (this.nudge && ++this.since > KEEP) this.nudge = 0; const w = this.want; if (w && ++w.age > KEEP && !(DEFEND.test(w.k) && this.held[w.k]) && !(ATTACK.test(w.k) && this.held.again)) this.want = null; if (!this.want && this.owe && this.held.guard) this.want = { k: 'guard', x: this.x, aim: this.aim, age: 0 }; }
  /* ---- devices ---- */
  listen(el) {
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = this.keys[e.code]; if (!k || !this.active || this.asleep || !this.open()) return; e.preventDefault(); this.device('keys'); if (!e.repeat || k === 'left' || k === 'right') this.down(k); /* a walking key still down after a pause walks on */ });
    addEventListener('keyup', e => { const k = this.keys[e.code]; if (k) this.up(k); if (/^Meta/.test(e.code)) this.clear(); /* a Mac does not tell of keys let go while this one is down */ });
    /* the mouse attacks: left attacks, and the held keys say how; right guards, for as long as it is down. mousedown, because a pointer event does not come for a second button */
    let by = ''; addEventListener('pointerdown', e => { by = e.pointerType; }, true); el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('mousedown', e => { const k = this.keys['Mouse' + e.button]; if (!k || by === 'touch' || !this.active || this.asleep || !this.open() || e.target.closest('button')) return; e.preventDefault(); this.device('keys'); this.down(k); }); addEventListener('mouseup', e => { const k = this.keys['Mouse' + e.button]; if (k) this.up(k); });
    addEventListener('blur', () => this.clear());
  }
  /* open: is he fighting right now? On every other screen the keys belong to the page, so that Space presses the button that is marked */
  open() { return true; }
  device(d) { if (this.any !== d) { this.any = d; if (d !== 'touch' && this.stance) this.take(0); /* only the glass has stances */ if (this.ondevice) this.ondevice(d); } }
  /* called once a picture. Standard layout: stick or cross, X cut, Y thrust, B or right shoulder guard, A roll, Start pause */
  poll() {
    let p = null; try { p = [...navigator.getGamepads()].find(g => g && g.connected && g.mapping === 'standard'); } catch (e) { return; } if (!p) return;
    const b = i => p.buttons[i] && p.buttons[i].pressed, now = { left: b(14) || p.axes[0] < -.5, right: b(15) || p.axes[0] > .5, up: b(12) || p.axes[1] < -.5, down: b(13) || p.axes[1] > .5, cut: b(2), thrust: b(3), guard: b(1) || b(5) || b(7), dash: b(0), start: b(9) };
    for (const k in now) if (!!now[k] !== !!this.pad[k]) { this.pad[k] = !!now[k]; if (now[k]) { this.device('pad'); if (this.onpad && this.onpad(k)) continue; if (this.active) this.down(k); } else this.up(k); }
  }
}
Input.KEYS = KEYS; G.Input = Input;
})(typeof window !== 'undefined' ? window : globalThis);
