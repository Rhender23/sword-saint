/* Sparks, blood, splashes, shake and sound for what happens in a duel. It reads the frame and never changes the duel. */
(function (G) {
'use strict';
const S = G.Sim, snd = G.Sound, { INK, RED } = G.Ink, heavy = f => f.d.T.h > 1.2, SCALE = [293.66, 311.13, 392, 440, 466.16, 587.33];
class Stagecraft {
  constructor(view, ink, still) { this.view = view; this.ink = ink; this.still = still; this.reset(); }
  reset() { this.stop = 0; this.slow = 1; this.focus = null; this.fell = false; this.note = 120; }
  event(e, now) {
    if (G.Effects) { const hold = G.Effects.event(e, now, { ink: this.ink, view: this.view, snd }); if (hold >= 0) { this.stop = Math.max(this.stop, hold); return; } }   // the engine's own show for arrows, chains and the like
    const ink = this.ink, view = this.view, cam = view.cam, V = now[e.on && e.e !== 'glance' ? e.on : e.who], A = e.e === 'glance' ? now[e.who] : V === now.a ? now.b : now.a, side = Math.sign(V.x - A.x) || 1, p = e.p || [V.x, 1];
    if (e.e === 'deflect') { ink.ring(p[0], p[1], .44); ink.spray(p[0], p[1], 1.57 - side * .9, 10, .038, INK, .008); this.stop = 5; cam.shake = 9; cam.punch = 1.05; snd.ring(.42, ink.rnd(1050, 1350)); snd.noise(2400, 1, .2, .2, 5200); }
    if (e.e === 'clash') { ink.ring(p[0], p[1], .6); ink.spray(p[0], p[1], 1.57, 18, .043, INK, .008); this.stop = 8; cam.shake = 14; cam.punch = 1.07; snd.ring(.55, 780); snd.drum(.3); }
    if (e.e === 'glance') { const s = Math.sign(p[0] - A.x); ink.ring(p[0], p[1], .28); ink.spray(p[0], p[1], s > 0 ? 2.7 : .44, 7, .03, INK, .005); this.stop = 3; cam.shake = 5; snd.ring(.22, 620); }
    if (e.e === 'break') { cam.punch = 1.1; snd.drum(.5); }
    if (e.e === 'kneel') ink.splash(V.x, 9, .028);
    if (e.e === 'kill') { this.stop = 16; view.flash = this.still ? 0 : 1; this.slow = .16; cam.shake = 18; this.focus = V; view.stain(e.who, e.zone, 1, e.at); ink.arc(p[0], p[1], side > 0 ? .5 : 2.64, 1.43); ink.spray(p[0], p[1], side > 0 ? .6 : 2.54, 90, .067, RED, .016); snd.noise(3200, .9, .7, .28, 300); snd.drum(.9); setTimeout(() => snd.flute(293.66, 3.4), 900); }
  }
  tick(now) {
    const ink = this.ink, cam = this.view.cam; for (const e of now.ev) this.event(e, now);
    for (const w of ['a', 'b']) { const f = now[w], m = S.move(f), big = heavy(f), atk = m.k === 'atk' && !f.stuck;
      ink.stroke(w, atk && !m.shot && !(m.off && now.ropes && now.ropes[w]) && !f.br && f.t >= m.live[0] - 1 && f.t <= m.live[1] ? S.blade(f, m.off) : null);
      if (atk && f.t === m.act[0] - 2) snd.noise(big ? 420 : 900, 1.1, big ? .42 : .26, big ? .3 : .18, big ? 1300 : 3000);
      if (m.heavy && f.t === m.act[1] - 1 && !f.zone) { ink.splash(S.at(f, S.ix.b1)[0], 20, .046); cam.shake = 10; snd.drum(.5); }
      if ((m.k === 'step' || m.k === 'dash') && (f.t === (m.total >> 1) || f.t === m.total - 1)) { if (big) { cam.shake = Math.max(cam.shake, 3); snd.drum(.16); } snd.noise(700, .7, big ? .05 : .02, .13, 300); }
      if (f.dead && !this.fell && !m.last) { const h = S.at(f, S.ix.head); if (h[1] < .4) { this.fell = true; cam.shake = 12; snd.drum(.8); snd.noise(420, .6, .4, .6, 180); } }
      const hurt = f.legs + f.arms + f.body; if (hurt && ink.R() < .05 * hurt) { const p = S.at(f, S.ix[f.arms ? 'wrL' : 'pelvis']); ink.drops.push({ x: p[0], y: p[1], vx: 0, vy: 0, r: ink.rnd(.005, .01), col: RED }); } }
    if (now.phase === 'over' && now.pt > 24) this.slow = Math.min(1, this.slow + .02);
    ink.dust(cam.x); ink.tick(1); if (--this.note < 0) { snd.flute(SCALE[ink.R() * 6 | 0], ink.rnd(1.6, 3)); this.note = ink.rnd(260, 620); }
  }
}
G.Stagecraft = Stagecraft;
})(window);
/* a coin: two bright notes, the second held */
{ const S = window.Sound; S.coin = () => { const play = () => { S.tone(988, .16, .09, 'square'); setTimeout(() => S.tone(1319, .16, .55, 'square'), 80); S.ring(.10, 2300); }; if (!S.on || !S.ctx) return; if (S.ctx.state === 'running') play(); else S.ctx.resume().then(play); }; }
