/* Sparks, sounds and marks for the things of a duel beyond sword on sword: arrows, the iron weight, the chain. Both pages load it.
   Effects.event(e, now, { ink, view, snd }) returns how many frames the picture should hold still, or -1 if the event is not one of these. */
(function (G) {
'use strict';
const { INK } = G.Ink;
/* a cut that is seen: a red stroke along the way the blade went, and blood both ways */
function cut(ink, e, p, away, n, len) { const v = e.at && e.at.dir, dir = v && Math.hypot(v[0], v[1]) > .5 ? Math.atan2(v[1], v[0]) : away; ink.arc(p[0] - Math.cos(dir) * len * .3, p[1] - Math.sin(dir) * len * .3, dir, len, 12); ink.spray(p[0], p[1], away, n, .052, G.Ink.RED, .012); ink.spray(p[0], p[1], 3.14 - away, 9, .03, G.Ink.RED, .008); }
/* the limb that is lame from now on (fighters' injury.js: the near leg, the far arm unless dead: 'R') carries the blood, so what bleeds is what hangs or drags */
const lame = (V, e) => { const s = !e.at || !V ? 0 : e.where === 'legs' ? 'R' : e.where === 'arms' ? G.Duel.injuries[V.d.id].dead || 'L' : 0; return s ? Object.assign({}, e.at, { P: e.at.P.map(k => k.replace(/[LR]$/, s)) }) : e.at; };
G.Effects = { event(e, now, { ink, view, snd }) { const p = e.p, cam = view.cam, V = now[e.who], back = V ? -V.face : 1, away = back > 0 ? .5 : 2.64;
  switch (e.e) {
    case 'loose': snd.noise(1500, 1.2, .3, .10, 380); snd.ring(.10, 210); return 0;
    case 'arrowcut': ink.ring(p[0], p[1], .34); ink.spray(p[0], p[1], 1.57 + V.face * .6, 9, .03, INK, .007); view.fallen.push({ x: V.x + V.face * .75, y: .02, dx: V.face, dy: -.10, L: .55 }); cam.shake = 6; cam.punch = 1.04; snd.ring(.28, 1500); snd.noise(2600, 1.2, .25, .12, 900); return 4;
    case 'arrowhit': view.pin(e.who, V, e.zone, p, e.v, e.at); snd.noise(900, 1.6, .5, .08, 200); return 0;
    case 'arrowdown': view.fallen.push({ x: p[0], y: 0, dx: e.v[0], dy: Math.min(-.25 * Math.abs(e.v[0]), e.v[1]), L: .95 }); ink.splash(p[0], 4, .02); return 0;
    case 'graze': { const iron = e.why && e.why.armour > .3; cut(ink, e, p, away, 26, .55); if (iron) { ink.spray(p[0], p[1], 1.57, 8, .03, INK, .006); snd.ring(.14, 520); } view.stain(e.who, e.zone, .7, e.at); cam.shake = 11; cam.punch = 1.07; snd.noise(1300, 1.4, .45, .15, 420); snd.noise(500, .8, .3, .22, 160); return 7; }
    case 'wound': cut(ink, e, p, away, 34, .8); view.stain(e.who, e.zone, 1, lame(V, e)); cam.shake = 13; cam.punch = 1.09; snd.noise(1300, 1.4, .5, .16, 420); snd.noise(500, .8, .35, .3, 160); return 8;
    case 'thump': ink.ring(p[0], p[1], .30); ink.spray(p[0], p[1], away, 12, .036, INK, .008); cam.shake = 11; cam.punch = 1.06; snd.drum(.55); snd.noise(300, .9, .4, .14, 120); return 6;
    case 'quake': ink.splash(p[0], 24); cam.shake = 14; snd.drum(.8); snd.noise(160, .8, .5, .3, 60); return 4;
    /* the last act (last.js): quiet, a little red and no more */
    case 'pierce': view.stain(e.who, 'torso', .45, { P: ['neck', 'pelvis'], u: .86 }); ink.spray(p[0], p[1], -1.57, 5, .008, G.Ink.RED, 0); snd.noise(700, 1.2, .16, .16, 240); return 0;
    case 'gone': snd.drum(.45); setTimeout(() => snd.flute(293.66, 3.4), 700); return 0;
    case 'seep': ink.pools.push({ x: p[0] + ink.rnd(-.05, .05) * (1 + e.n * .22), y: -ink.rnd(.01, .06), r: ink.rnd(.018, .034) * (1 + e.n * .06), col: G.Ink.RED, a: .85 }); return 0;
    case 'snare': ink.ring(p[0], p[1], .40); cam.shake = 8; cam.punch = 1.07; snd.ring(.30, 2100); snd.noise(3400, 1.5, .3, .28, 1500); return 5;
  } return -1; } };
})(window);
