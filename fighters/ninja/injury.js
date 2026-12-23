(function () {
'use strict';
/* The fox-masked ninja wounded: cloth and a wooden mask, almost no armour. weight: what he strikes with, 1 being a long sword; the sickle is light.
   His pose is a list of joint angles (N.stateOf), so wounds are laid over those; the chain follows his hands.
   A dead arm is the chain arm: no throw and no leap, the weight drags on the ground. On a bad leg he cannot hop, pounce or leap. */
const D = Math.PI / 180;
/* chain: from the weight up to the dead hand it hangs, what is too long lies behind him; from there it sags to the butt of the sickle */
const lay = (q, f, hang) => { const N = Saint.ninja, S = Saint.fighters.ninja.sheet, J0 = Saint.skeleton(q, S), R = (J0.duelRope || N.rope(q.tk)).pts, s = Object.assign({}, N.stateOf(q)); f(s); const P = N.joints(s);
  const dl = [P.gL[0] - J0.gL[0], P.gL[1] - J0.gL[1]], b0 = J0.butt || R[R.length - 1], db = [P.butt[0] - b0[0], P.butt[1] - b0[1]]; let iL = 0, v = 9; R.forEach((p, i) => { const e = Math.hypot(p[0] - J0.gL[0], p[1] - J0.gL[1]); if (e < v) { v = e; iL = i; } });
  const n = R.length - 1, rope = R.map((p, i) => { if (hang) { const g = P.gL, b = P.butt, w = 8; if (i <= w) { const s = .42 * (1 - i / w), y = g[1] - s; return [g[0] - Math.max(0, .012 - y), Math.max(.012, y), 0]; } const u = (i - w) / (n - w), L = Math.hypot(b[0] - g[0], b[1] - g[1]), sag = Math.max(.02, .22 * (.9 - L)); return [g[0] + (b[0] - g[0]) * u, Math.max(.012, g[1] + (b[1] - g[1]) * u - 4 * sag * u * (1 - u)), 0]; } const u = i <= iL ? 0 : (i - iL) / Math.max(1, n - iL), k = i < iL ? .25 + .75 * i / iL : 1; return [p[0] + (dl[0] * (1 - u) + db[0] * u), Math.max(.012, p[1] + (dl[1] * (1 - u) + db[1] * u) * k), 0]; });
  return N.pose(s, { mv: 0, tk: 0, rope }); };
const turn = (s, a) => { s.a_trunk -= a * D; s.a_head -= a * .6 * D; };
/* the chain arm hangs dead and swings; the near leg is towed behind him, toes on the ground (engine/limp.js) */
const st = q => Saint.ninja.stateOf(q), where = q => { const s = st(q); return s.px + s.l_trunk * Math.cos(s.a_trunk); }, at = (L, t) => L[Math.max(0, Math.min(L.length - 1, Math.round(t)))];
const arm = (s, t, m) => { const [a, b] = at(Duel.dangle(m, '', where), t); turn(s, 9); s.py -= .03; s.shyL -= .03; s.a_upL = (a - 92) * D; s.a_foreL = (b - 90) * D; s.a_handL = (b - 88) * D; };
/* the bad leg cannot drive him into a blow: he comes less far */
const on = (s, m) => { const g = st(m.pose(0)), off = k => Math.abs(Math.atan2(Math.sin(s[k] - g[k]), Math.cos(s[k] - g[k]))), u = Math.min(1, Math.max(0, (Math.max(off('a_upR'), off('a_upL')) - .3) / .9)); return .07 - .16 * u * u * (3 - 2 * u); };
const FOOT = { len: .87, lift: .17, back: .02 }, leg = (s, t, n, m) => { const k = Duel.sink(m, t, n), x = Duel.tow(m, '', .96, FOOT, (q, u) => { const z = st(q); return [z.px + on(z, m), z.py - .04 - .05 * Duel.sink(m, u, n)]; }); turn(s, 13 + 8 * k); s.px += on(s, m); s.py -= .04 + .05 * k; s.fxR = at(x, t); s.fyR = 0; s.a_footR += (38 + 5 * k) * D; };
const body = s => { turn(s, 33); s.py -= .07; s.a_upL -= 14 * D; s.a_foreL += 24 * D; };
Duel.injury('ninja', {
  weight: .97,
  armour: { head: .3, neck: 0, torso: .36, upperarm: .3, forearm: .28, thigh: .3, shin: .15 },
  postures: {
    arm: { slow: 1.2, drag: 1.1, adj: (q, t, n, m) => lay(q, s => arm(s, t, m), 1), moves: { idle: {}, cutHigh: {}, hook: {}, parryHigh: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    armleg: { slow: 1.35, drag: 1.6, adj: (q, t, n, m) => lay(q, s => { arm(s, t, m); leg(s, t, n, m); }, 1), moves: { idle: {}, cutHigh: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    leg: { slow: 1.15, drag: 1.6, adj: (q, t, n, m) => lay(q, s => leg(s, t, n, m)), moves: { idle: {}, cutHigh: {}, cast: {}, parryHigh: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
    body: { slow: 1.18, drag: 1.3, adj: q => lay(q, body), moves: { idle: {}, cutHigh: {}, cast: {}, parryMid: {}, stepF: {}, stepB: {}, hurt: {}, reel: {} } },
  } });
})();
