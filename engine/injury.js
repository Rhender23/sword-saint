/* The Sword Saint: what a blow does to a body, and what the wound does to the man. Loaded before sim.js. No drawing in here.

   judge() is asked once for every blow that lands. Nothing bounces off: armour only lowers the chance that a blow kills or injures.
     force   weight behind the edge x speed of the blade at the very point that touches him (metres a second), against REF, a full cut by a grown man with a long sword
     line    how squarely the edge meets him (a cut), or how straight the point goes in (a thrust); a flat or sliding blade does little
     depth   how far into the limb or trunk the blade goes on the drawing, against its thickness
     armour  0 bare to 1 iron at that exact spot, from fighters/<id>/injury.js. A point finds the gaps, a weight does not care much, and a man standing open shows the gaps
   These give `hurt` (0 to about 3) and from it the chances. One roll of the duel's own dice (s.seed) decides, so the same seed always gives the same duel.
     graze   it cuts and bleeds and shakes him, but he fights on as before. Each graze makes the next injury likelier
     injury  arm, leg or trunk is hurt for the rest of the duel: he takes up a wounded sheet (d.forms) with other postures, fewer moves and slower ones
     maim    a very deep one: counts as two
     death   a clean blow to the head, neck or trunk: always when it is bare, often through armour, and nearly always the second time at the same place. Never arm or leg unless he can no longer defend himself
   Every answer carries `why`: all these numbers and a sentence. */
(function (G) {
'use strict';
const D = G.Duel, REF = 16, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NAME = { head: 'head', neck: 'neck', torso: 'trunk', upperarm: 'upper arm', forearm: 'forearm', hand: 'hand', thigh: 'thigh', shin: 'shin', foot: 'foot' };
/* the dice. Imagined duels (no seed) get dice of their own, so a mind never learns what the real ones will say */
const roll = s => { const n = s.dice = (s.dice || 0) + 1; return D.rng((s.seed === undefined ? 90001 + s.t * 131 : s.seed * 7 + 13) + n * 7919)(); };
const map = d => { const x = D.injuries[d.id]; if (x) return x.armour; const a = [0, .2, .45, .75][d.armour] || 0; return { head: a, neck: a * .5, torso: a, upperarm: a * .8, forearm: a * .7, thigh: a * .7, shin: a * .8 }; };

/* hit = { spot, zone, speed, weight, line, depth (0..1), point, blunt, bare (cannot defend himself), open, leaving, cover (below 1 while he charges behind something) } */
function judge(s, V, hit) {
  const small = hit.blunt && hit.weight < 1; const M = map(V.d), spot = M[hit.spot] === undefined ? { hand: 'forearm', foot: 'shin' }[hit.spot] : hit.spot, iron = M[spot] || 0, armour = iron * (hit.blunt ? .5 : hit.point ? .8 : 1) * (hit.bare ? .35 : hit.open ? .7 : 1);
  const force = hit.weight * hit.speed / REF, hurt = clamp(force * (.25 + .75 * hit.line) * (.35 + .9 * hit.depth) * (hit.leaving ? .6 : 1), 0, 3) * (1 + .15 * (V.nicks || 0));
  const through = hurt * (1 - armour), r = roll(s), vital = hit.zone === 'head' || hit.zone === 'torso';
  /* chance that it injures at all, that it is grave, and that it kills */
  let pInjury = hit.bare && iron < .1 ? 1 : clamp(1 - Math.exp(-2.6 * through), .04, .97), pGrave = hit.spot === 'hand' || hit.spot === 'foot' ? 0 : clamp((through - 1) * .2, 0, .2);
  /* what looks deadly is deadly: a clean blow to the head, neck or trunk kills. Clean: it goes in, and comes with the edge or the point. Only armour gives him a chance, once at each place, and what it stops still injures him */
  let pDeath = 0; const again = hit.zone === 'head' && V.skull && hit.depth >= .12, clean = vital && !small && (again || hit.depth >= (hit.spot === 'neck' ? .45 : .3) && (hit.depth >= .5 && !hit.blunt || force * (.25 + .75 * hit.line) >= (hit.point ? .2 : .4)));   // a blade seen deep in him needs no more speed
  if (clean) { const at = hit.zone === 'head' ? 'skull' : 'trunk'; pDeath = hit.bare ? 1 : (hit.blunt || hit.dull || hit.firm) && at === 'trunk' ? (V[at] ? .97 : .35) /* a crushed chest, or one arrow in a man built like these: the first may leave him standing */ : iron <= .2 ? 1 : V[at] ? .97 : clamp(.85 - .75 * armour, .2, .8); pInjury = 1; V[at] = (V[at] || 0) + 1; }
  else if (vital && hit.bare) pDeath = clamp(1.8 * (1 - Math.exp(-through)), 0, .97);   // he cannot defend himself any more
  if (small && !hit.bare) pInjury *= hit.open ? .55 : .3;   // a thrown iron weight, a kick or a shaft staggers more than it wounds; a hammer is another matter
  if (hit.cover && !hit.bare) { pDeath *= hit.cover; pInjury *= hit.cover; }   // he charges behind his shoulder or his weapon
  const res = hit.end || r < pDeath || hit.bare && !vital && r < pInjury ? 'death' : r < Math.max(pInjury, pDeath) ? (!vital && r < pInjury * pGrave ? 'maim' : 'injury') : 'graze';
  return { res, why: { spot: hit.spot, speed: +hit.speed.toFixed(1), force: +force.toFixed(2), line: +hit.line.toFixed(2), depth: +hit.depth.toFixed(2), armour: +iron.toFixed(2), chance: +pInjury.toFixed(2), death: +pDeath.toFixed(2), roll: +r.toFixed(2), say: s.seed === undefined ? '' : tell(res, hit, iron, force) } };
}
function tell(res, h, iron, force) { const where = NAME[h.spot], how = force > 1.3 ? 'A crushing blow' : force > .7 ? 'A full blow' : force > .4 ? 'A quick blow' : 'A light touch', q = h.line < .5 ? ', badly angled' : '', dp = h.depth > .7 ? (res === 'graze' ? '' : ', deep') : h.depth < .3 ? ', barely in' : '', a = iron > .6 ? ' through heavy armor' : iron > .25 ? ' through light armor' : ''; return `${how} to the ${where}${a}${q}${dp}: ${{ graze: h.depth > .7 ? 'it misses anything vital' : 'only a graze', injury: 'it injures', maim: 'it cripples', death: 'it kills' }[res]}.`; }

/* the wounded sheet he now fights with, or undefined when he has none */
function posture(f) { const F = f.d.forms, base = f.d.wound ? f.d.base : f.d.stance ? '' : f.d.form, key = f.legs && f.arms ? ['armleg', 'leg', 'arm'] : f.legs ? ['leg'] : f.arms ? ['arm'] : f.body ? ['body'] : []; for (const k of key) { const n = base ? base + '_' + k : k; if (F[n] && F[n].mv.idle) return n; const y = (D.injuries[f.d.id].yields || {})[k]; if (y && F[y]) return y; } return undefined; }
/* yields: { arm: 'dagger_arm' }: with this wound he cannot hold what he fights with, and takes up that sheet instead. The first moment of it is the move `lost` */

/* ---------- what it means to the mind ---------- */
/* how much worse off he is, in the points brain.js counts with */
const worth = f => 27 * (f.legs + f.arms + f.body) + 5 * Math.min(4, f.nicks || 0) + (f.legs > 1 ? 45 : 0) + (f.arms ? 6 : 0) + (f.legs === 1 ? 8 : 0);
/* a hurt man waits behind his guard for one good blow; a dying man has nothing left to save. Against a hurt man: press him, and quickly while he can still not get away */
function mood(me, opp) { const a = me.legs + me.arms + me.body, b = opp.legs + opp.arms + opp.body; const last = a >= 3; return { attack: (last ? 9 : -4 * a) + 5 * b, wait: last ? 0 : Math.max(0, 1 + .45 * a - .55 * b), room: a && !last && !b ? .25 : 0 }; }
/* he says so, once for each change */
function remark(me, opp, seen) { const k = [me.legs, me.arms, me.body, opp.legs, opp.arms, opp.body].map(n => n ? 1 : 0).join(''); if (seen.k === k) return ''; const was = seen.k || '000000'; seen.k = k; const n = i => k[i] === '1' && was[i] === '0'; return n(1) ? 'The arm is dead. The other one, then.' : n(0) ? 'The leg will not hold. Let him come to me.' : n(2) ? 'Deep. Breathe. One good cut left.' : n(3) ? 'He is lame. Press him.' : n(4) ? 'He has one arm. Now.' : n(5) ? 'He folds. Do not let him rest.' : ''; }
G.Injury = { judge, posture, worth, mood, remark, roll };
})(typeof window !== 'undefined' ? window : globalThis);
