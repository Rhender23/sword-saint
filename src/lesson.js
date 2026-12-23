/* Learning the sword against his own reflection. Each step waits until it has been done; nobody can die here for long. */
(function (G) {
'use strict';
/* on the glass a button is shown as it is drawn there */
const icon = k => { const b = typeof document !== 'undefined' && document.querySelector(`[data-act=${k}]`); return b ? b.innerHTML : k; };
const S = G.Sim, KEYS = { keys: { move: 'A D', high: 'W + left click', mid: 'left click', low: 'Shift + left click', again: 'left click', thrust: 'E + left click', guard: 'right click', dash: 'Shift + Space', roll: 'Space', rollF: 'D + Space' }, pad: { move: 'the stick', high: 'up + X', mid: 'X', low: 'down + X', again: 'X', thrust: 'Y', guard: 'B', dash: 'down + A', roll: 'A', rollF: 'forward + A' }, touch: { move: '← →', rise: icon('rise'), sink: icon('sink'), stance: `${icon('rise')} ${icon('sink')}`, upper: icon('upper'), lower: icon('lower'), high: '', mid: '', low: '', again: `${icon('upper')} ${icon('upper')}`, thrust: '', guard: icon('guard'), dash: '← ←', roll: '', rollF: '→ →' } };
/* played with stances: the glass and a television's remote */
const STANCES = /^(touch|remote)$/;
/* need: how many times. seen(x): true on the tick it happens; x.began is the move just begun, x.ev this tick's events. keys, glass: a step only for the keyboard or only for thumbs */
const each = (...l) => x => l.includes(x.began.replace('In', '')) && !x.had[x.began.replace('In', '')];
const STEPS = [
  { id: 'walk', need: 3, text: k => `Walk <b>${k.move}</b>`, seen: x => /^step/.test(x.began) },
  { id: 'cut', keys: 1, need: 3, text: k => `Cut <b>${k.mid}</b>, high <b>${k.high}</b>, low <b>${k.low}</b>`, seen: each('cutHigh', 'cutMid', 'cutLow') },
  { id: 'high', glass: 1, need: 2, text: k => `High stance <b>${k.rise}</b>: heavy cuts <b>${k.upper} ${k.lower}</b>`, seen: each('chop', 'fell') },
  { id: 'again', need: 1, text: k => k.upper ? `Then <b>${k.again}</b>` : `High or low cut, then <b>${k.again}</b> again`, seen: x => x.began === 'cross' },
  { id: 'middle', glass: 1, need: 2, text: k => `Middle stance <b>${k.stance}</b>: quick cut <b>${k.upper}</b>, thrust <b>${k.lower}</b>`, seen: each('flick', 'thrust') },
  { id: 'low', glass: 1, need: 2, text: k => `Low stance <b>${k.sink}</b>: rising cut <b>${k.upper}</b>, leg sweep <b>${k.lower}</b>`, seen: each('rise', 'sweep') },
  { id: 'thrust', keys: 1, need: 1, text: k => `Thrust <b>${k.thrust}</b>`, seen: x => /^thrust/.test(x.began) },
  { id: 'block', need: 3, attack: 1, text: k => `Block <b>${k.guard}</b>`, seen: x => x.ev.some(e => e.e === 'deflect' && e.on === 'a') },
  { id: 'strike', need: 1, attack: 1, text: k => `Block, then strike`, seen: x => x.ev.some(e => (e.e === 'wound' || e.e === 'graze' || e.e === 'kill') && e.by === 'a') && x.t - x.turned < 70 },
  { id: 'back', need: 1, keys: 1, text: k => `Roll back <b>${k.roll}</b>`, seen: x => x.began === 'rollB' },
  { id: 'roll', need: 1, text: k => `Roll forward <b>${k.rollF}</b>`, seen: x => x.began === 'rollF' },
  { id: 'leap', need: 1, text: k => `${k.upper ? 'Dash back' : 'Leap'} <b>${k.dash}</b>`, seen: x => /^dash/.test(x.began) },
];
/* the reflection: stands, keeps his distance, and cuts only when the lesson asks for it */
class Mirror {
  constructor(d, seed) { this.r = G.Duel.rng(seed); this.d = d; this.wait = 100; this.attack = 0; }
  think(s, me, opp) { if (me.dead || opp.dead || !S.free(me)) return; const far = Math.abs(S.place(opp) - S.place(me)); if (far > 2.6 && this.attack) { S.begin(me, opp, 'stepF'); return; } if (!this.attack || --this.wait > 0) return; const l = ['cutMid', 'cutLow']; if (S.begin(me, opp, l[this.r() * 2 | 0])) this.wait = 95; }
}
class Lesson {
  constructor(device) { this.i = 0; this.n = 0; this.had = {}; this.last = null; this.turned = -999; this.device = device || 'keys'; this.done = false; this.t = 0; }
  get step() { return STEPS[this.i]; }
  html() { const s = this.step, k = KEYS[this.device] || KEYS.keys; return s.text(k) + (s.need > 1 ? ` <i>${this.n}/${s.need}</i>` : ''); }
  /* past the steps that this device has no press for */
  skip() { const i = this.i; while (STANCES.test(this.device) ? this.step.keys : this.step.glass) this.i++; return this.i !== i; }
  tick(now) { if (this.done) return false; if (this.skip()) { this.n = 0; return true; } this.t++; const f = now.a, began = f.n !== this.last && this.last !== null ? f.act : ''; this.last = f.n; const x = { began, ev: now.ev, had: this.had, t: this.t, turned: this.turned }, ok = this.step.seen(x); if (now.ev.some(e => e.e === 'deflect' && e.on === 'a')) this.turned = this.t; if (!ok) return false; if (began) this.had[began.replace('In', '')] = 1; if (++this.n >= this.step.need) { this.n = 0; if (++this.i >= STEPS.length) { this.i = STEPS.length - 1; this.done = true; } this.skip(); } return true; }
}
Object.assign(G, { Lesson, Mirror, KeyNames: KEYS }); Lesson.count = STEPS.length;
})(typeof window !== 'undefined' ? window : globalThis);
