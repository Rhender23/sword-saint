/* The levels in order. A level is playable as soon as its fighter is in the build; one that is not there yet is passed over.
   mind changes how sharp the opponent is. react: ticks before he sees what you do. noise: how often he picks badly. sims: how many futures he weighs.
   shake: balance he loses to a good guard. mercy: how often he spares a man off balance. rest: ticks he waits between his attacks. aggression and patience run from 0 to 1. tempo is the speed of time in that duel. */
(function (G) {
'use strict';
G.Levels = [
  { id: 'monk', ring: 'Water', kanji: '水', stage: 'windfarm', mind: { react: 18, noise: 17, slip: 4, sims: 4, aggression: 0.45, patience: 0.7, rest: 125, shake: 56, least: 20 }, tempo: 1 },
  { id: 'brute', ring: 'Fire', kanji: '火', stage: 'foundry', mind: { react: 19, noise: 17, slip: 4, sims: 4, aggression: 0.4, patience: 0.6, rest: 130, shake: 80, mercy: 0.2, least: 22 }, tempo: 1 },
  { id: 'ninja', ring: 'Earth', kanji: '地', stage: 'shrine', mind: { react: 16, noise: 14, slip: 3.5, sims: 4, aggression: 0.5, patience: 0.6, rest: 80, shake: 46, mercy: 0.3, least: 21 }, tempo: 1 },
  { id: 'archer', ring: 'Wind', kanji: '風', stage: 'highway', mind: { react: 16, noise: 11, slip: 3.2, sims: 5, aggression: 0.55, patience: 0.5, rest: 80, shake: 36, mercy: 0.3, least: 21 }, tempo: 1 },
  { id: 'giant', ring: 'Void', kanji: '空', stage: 'city', mind: { react: 12, noise: 9, slip: 2.6, sims: 5, aggression: 0.65, patience: 0.4, rest: 90, shake: 36, mercy: 0.35, least: 20 }, tempo: 1 },
];
/* THE ONE PLACE TO MAKE THE WHOLE GAME HARDER OR EASIER. 0: the numbers above as they stand. .2: a fifth less help for the person in every duel: shorter pauses between attacks, less balance lost to a good guard, less mercy; and half as much off the slowing of quick blows and the time he needs to see what you do */
const HARDER = .2;
for (const { mind: m } of G.Levels) { for (const k of ['rest', 'shake']) m[k] = Math.round(m[k] * (1 - HARDER)); for (const k of ['least', 'react']) m[k] = Math.round(m[k] * (1 - HARDER / 2)); if (m.mercy) m.mercy *= 1 - HARDER; }
/* a fighter's sheet with a level's mind laid over it */
G.Levels.sheet = l => { const d = G.Sim.derive(G.Duel.fighters[l.id]), m = l.mind, by = { react: m.react - d.react, noise: m.noise - d.noise, slip: m.slip - d.slip }; for (const f of new Set(Object.values(d.forms))) { for (const k in by) f[k] += by[k]; f.temper = { aggression: m.aggression, patience: m.patience }; } return d; };   // a wounded man's sheet keeps its own losses
G.Levels.ready = () => G.Levels.filter(l => G.Duel.fighters[l.id] && (G.READY ? G.READY[l.id] : G.Duel.tables[l.id]));
})(typeof window !== 'undefined' ? window : globalThis);
