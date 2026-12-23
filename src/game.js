/* The Sword Saint: the road itself. Title, lesson, five duels on one life, death and its wait, the end, and duels to watch.
   A new kind of opponent or helper comes in through start(): anything with think(s, me, opp) can hold either sword. */
(function (G) {
'use strict';
const REST = 15, COIN = 'INSERT COIN', ME = 'musashi', { $ } = Screens, S = Sim, ui = Screens, still = matchMedia('(prefers-reduced-motion: reduce)').matches, R = Duel.rng(Date.now() & 0xffff);
const ink = new Ink(R), input = new Input(), levels = Levels.ready(), nobody = { think() {} };
let view, fx, bout, now, mode = 'title', lesson = null, road = null, acc = 0, last = 0, paused = false, busy = 0, clock = 0, tempo = 1, held = 0, opening = false;
const plain = id => S.derive(Duel.fighters[id]), seed = () => R() * 1e6 | 0;

/* ---- starting a duel of any kind ---- */
async function start(o) { // o: mode, foe (level or null for the reflection) or pair [left id, right id], ma, mb(db), gap, stage
  Call.drop(); opening = false; if (Light.turn()) { Loader.light(); if (view) Light.view(view); } const turn = ++busy, [one, id] = o.pair || [ME, o.foe ? o.foe.id : ME], twin = one === id ? id + ' 2' : id, need = [...new Set([one, id])], waiting = setInterval(() => ui.bar(Loader.share(need)), 80);
  try { const [pa, pb, img] = await Promise.all([Loader.fighter(one), Loader.fighter(id, twin), Loader.place(o.stage || (o.foe ? o.foe.stage : 'city')), o.mode === 'title' ? 0 : Loader.whole(need)]); if (turn !== busy) return false;
    if (!view) { view = new View($('view'), img, ink, still); if (Light.on) Light.view(view); Pace.watch(view, () => ui.at === 'duel' && !paused, () => now && view.draw(now)); Camera.set(view); Touch.fit(view, () => now && view.draw(now)); Settings.view(view); fx = new Stagecraft(view, ink, still); } view.scene = new (Light.on ? Light.Scene : Scene)(img); view.size();
    const da = plain(one), db = o.foe ? Levels.sheet(o.foe) : plain(id), b = new Bout({ da, db, ma: o.ma(da), mb: o.mb(db), packs: { a: pa, b: pb }, seed: seed(), gap: o.gap }); G.packs = b.packs; for (const p of [pa, pb]) p.F = null; /* cloth and hair start at rest */ Loader.keep([one, twin]);
    mode = o.mode; tempo = 1; ink.clear(); view.reset(); fx.reset(); acc = 0; clock = 0; input.clear(); input.active = o.mode === 'road' || o.mode === 'learn'; bout = b; now = b.next(); return true;
  } finally { clearInterval(waiting); } }

async function title() { lesson = null; road = null; setPause(false); $('names').className = ''; const l = levels[0]; if (!await start({ mode: 'title', foe: l, ma: () => nobody, mb: () => nobody, gap: innerWidth > 2 * innerHeight ? 4.6 : 3.3 })) return; ui.show('title', 'none'); Attract.show(); Remote.ask(); rest(); }
/* ---- the wait after a death ---- */
const left = () => Math.min(REST, Math.ceil((Save.get('rests') - Date.now()) / 1000));
function rest() { const n = left(), b = $('begin'); b.className = n > 0 ? 'wait' : ''; word(b, n); const a = $('again'); if (ui.at === 'end' && a.dataset.rise) { a.disabled = n > 0; a.className = n > 0 ? 'coin wait' : 'coin'; word(a, n); if (n <= 0 && document.activeElement === document.body) a.focus({ preventScroll: true }); } }
/* the sign for the seconds changes once a second, not at every look */
const word = (b, n) => { const k = n > 0 ? String(n) : COIN; if (b.dataset.says === k) return; b.dataset.says = k; if (n > 0) ui.count(b, n); else b.textContent = COIN; };
function coin() { if (left() > 0) return; judge(); hear(); Sound.coin(); Touch.wants = input.any === 'touch'; Settings.coin(input.any); walk(); }

/* ---- the road ---- */
function walk() { if (left() > 0) return; road = { i: 0 }; Scores.begin(); Save.set({ runs: Save.get('runs') + 1 }); card(); }
async function card() { const l = levels[road.i]; ui.card(l, Duel.fighters[l.id], road.i + 1, levels.length); $('fight').disabled = true; $('fight').textContent = '...'; ui.show('card', 'me'); mode = 'card';
  try { const ok = await start({ mode: 'road', foe: l, ma: d => new Player(d, input, l.mind.shake), mb: d => new Foe(d, seed(), l.mind) }); if (!ok) return; } catch (e) { $('fight').textContent = 'Not loaded. Try again'; $('fight').disabled = false; $('fight').onclick = card; return; }
  mode = 'card'; $('fight').textContent = 'Fight'; $('fight').disabled = false; $('fight').onclick = draw; $('fight').focus({ preventScroll: true }); if (levels[road.i + 1]) Loader.ahead(levels[road.i + 1].id); }
function draw() { if (mode !== 'card') return; mode = 'road'; ui.show('duel', 'me'); $('self').className = 'hide'; view.size(); open(); }
/* the word to begin, and the duel is on. Their names stay on the picture */
function open() { opening = true; const c = view.cam, a = S.place(bout.s.a), b = S.place(bout.s.b); view.move(now, 1, null); c.x = (a + b) / 2; c.z = view.fit(Math.abs(a - b)); /* the camera already stands where the duel needs it */ ui.names(bout.s.a.d.def, bout.s.b.d.def); $('names').className = '';  }
function settled() { yielding = 0; document.body.classList.remove('yield'); const won = bout.s.b.dead && !bout.s.a.dead, foe = bout.s.b.d.def; if (won) { Scores.win(bout.s); Save.set({ best: Math.max(Save.get('best'), road.i + 1) }); if (++road.i < levels.length) return card(); return victory(); }
  Save.set({ rests: Date.now() + REST * 1000 }); $('again').dataset.rise = 1; Scores.end(bout.s); ui.end('死', foe, road.i + 1, ' '); mode = 'dead'; ui.show('end', 'me'); rest(); Names.ask(); }
function victory() { Save.set({ wins: Save.get('wins') + 1 }); delete $('again').dataset.rise; mode = 'won'; Scores.end(); ui.end('勝', { kanji: '剣聖', name: 'The Sword Saint' }, levels.length, COIN); $('again').dataset.says = COIN; $('again').disabled = false; $('again').className = 'coin'; ui.show('end', 'me'); Names.ask(); Sound.flute(587.33, 4); }

/* ---- learning and watching ---- */
async function learn() { ui.show('load', 'learn'); lesson = lesson || new Lesson(input.any); if (!await start({ mode: 'learn', foe: null, ma: d => new Player(d, input), mb: d => new Mirror(d, seed()), gap: 3.4 })) return; ui.show('duel', 'learn'); view.size(); teach(); }
function teach() { ui.teach(lesson.done ? 'You are ready.' : lesson.html()); }
/* any two fighters, the same one twice too, each with the engine's own mind at full strength; the same pair goes again until he leaves */
const pair = [ME, levels[0] && levels[0].id];
function pick() { busy++; Call.drop(); mode = 'pick'; $('names').className = ''; ui.pick([ME, ...levels.map(l => l.id)].map(id => Duel.fighters[id]), pair, (side, id) => { pair[side] = id; Loader.fetch(id).catch(() => {}); }); ui.show('pick', 'ai'); $('go').focus({ preventScroll: true }); }
async function watch() { const at = pair.filter(id => id !== ME).pop(), l = levels.find(l => l.id === at); $('next').disabled = $('go').disabled = true; if (ui.at !== 'duel') ui.show('load', 'ai');
  try { if (!await start({ mode: 'watch', pair: [...pair], stage: l && l.stage, ma: d => new Brain(d, seed()), mb: d => new Brain(d, seed()) })) return; } catch (e) { return pick(); } finally { $('next').disabled = $('go').disabled = false; }
  ui.show('duel', 'ai'); view.size(); open(); }

/* ---- one tick, and one picture ---- */
function tick() {
  if (bout.phase !== 'fight') { input.want = null; input.nudge = 0; }      // a click made before the duel begins is not a cut
  now = bout.next(); clock++; fx.tick(now); const over = now.phase === 'over', my = mode === 'road' || mode === 'learn';
  if (opening && now.phase === 'fight') { opening = false; Call.show('始め'); $('names').className = 'show'; $('self').className = ''; Sound.drum(.7); }
  if (over && now.pt === 60 && mode !== 'learn' && (mode === 'watch' || now.b.dead && !now.a.dead)) Call.show('勝', true);
  if (my) ui.self(now.a);
  if (mode === 'learn' && lesson) { const s = bout.s; for (const f of [s.a, s.b]) { f.legs = f.arms = f.body = 0; if (f.d.wound && S.move(f).k === 'idle' && !f.br) f.d = f.d.forms['']; } bout.mind.b.attack = lesson.step.attack && !lesson.done; if (lesson.tick(now)) { Sound.flute(440, .8); teach(); if (lesson.done) Save.set({ learned: true }); } if (over && now.pt === 95) learn(); if (s.a.act === 'kneel' || s.b.act === 'kneel') { for (const f of [s.a, s.b]) if (f.act === 'kneel' && f.t > 30) S.enter(f, 'idle', 1); } }
  if (mode === 'watch') { if (over && now.pt === 330) watch(); }
  if (mode === 'road' && over && now.pt === (Last.on(now.a) || Last.on(now.b) ? 230 : now.a.dead ? 150 : 210)) settled();
}
function frame(t) { requestAnimationFrame(frame); if (Light.on && t - last < 25) return; /* light: every second picture, evenly */ const dt = Math.min(60, t - last || 16); last = t; input.poll(); if (!now || paused) return; let k = dt / 16.667; if (Math.abs(k - 1) < .1) k = 1; if (Light.on && Math.abs(k - 2) < .2) k = 2; /* a steady 60 pictures a second: one tick each, never none and then two */ move(k); view.draw(now); }
/* a press is answered in this very picture: it ends the held moment after a blow (all but its first two pictures) and, in slowed time, brings the next tick forward; that tick is then taken off the ones that follow */
function move(k) { if (mode === 'card') { view.move(now, k, null); return; } const asked = input.fresh && input.active; input.fresh = false; if (asked && fx.stop > 0) fx.stop = Math.min(fx.stop, Math.max(0, held - 2) ? 0 : 2); held = fx.stop > 0 ? held + k : 0; if (fx.stop > 0) fx.stop -= k; else { acc += k * fx.slow * tempo; let n = 0, lent = 0; if (asked && acc < 1) { lent = 1 - acc; acc = 1; } while (acc >= 1 && n < 4) { const b = bout; tick(); acc--; n++; if (fx.stop > 0 || bout !== b) { acc = 0; lent = 0; break; } } if (n === 4) acc = 0; acc -= lent; } if (view.flash > 0) view.flash = Math.max(0, view.flash - .055 * k); view.move(now, k, fx.focus); }

/* he has given up: he ends it on his knees (last.js), and any key, click or tap goes straight to the end of it */
let yielding = 0;
function skip(e) { if (!yielding || performance.now() - yielding < 500 || e.repeat || e.target.closest && e.target.closest('#sound')) return false; e.preventDefault(); e.stopPropagation(); settled(); return true; }
for (const n of ['keydown', 'pointerdown']) addEventListener(n, skip, true);
function setPause(v) { paused = v; input.asleep = v; Touch.clear(); document.body.classList.toggle('paused', v); input.clear(); if (v) { $('quit').textContent = mode === 'road' ? 'Give up' : 'Title'; Settings.open(); $('resume').focus({ preventScroll: true }); } }
const canPause = () => ui.at === 'duel' && mode !== 'watch' && !yielding;
/* ---- buttons, keys, pad ---- */
const press = { learn() { lesson = null; learn(); }, watch: pick, go: watch, next: watch, again: coin, home: title, tv: () => TV.choose(!TV.on), leave: () => mode === 'watch' ? pick() : title(), back: title, resume: () => setPause(false), pause: () => canPause() && setPause(true), quit() { if (mode !== 'road') return title(); setPause(false); if (!yielding && !bout.s.over && bout.giveUp()) { yielding = performance.now(); document.body.classList.add('yield'); input.active = false; } else settled(); }, sound() { Save.set({ sound: !Save.get('sound') }); hear(); } };
/* on the glass no click comes while another finger is down, so pause answers the finger itself */
$('pause').addEventListener('pointerdown', e => { if (e.pointerType === 'touch') press.pause(); });
for (const k in press) $(k).addEventListener('click', e => { hear(); e.currentTarget.blur(); press[k](); });
function hear() { const on = Save.get('sound'); if (on && !Sound.on) Sound.start(); if (!on && Sound.on) Sound.stop(); $('sound').setAttribute('aria-pressed', on); Settings.refresh(); }
addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat && (ui.at === 'pick' || mode === 'watch')) return ui.at === 'pick' ? title() : pick(); if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (paused) setPause(false); else if (canPause()) setPause(true); } });
const away = () => { if (canPause() && mode === 'road' && now && now.phase !== 'over' && !G.HOLD) setPause(true); }; addEventListener('blur', () => { if (input.any !== 'touch' && !Remote.tv) return away(); setTimeout(() => { if (!document.hasFocus() && !Touch.turning()) away(); }, 700); }); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); if (Sound.on && Sound.ctx) document.hidden ? Sound.ctx.suspend() : Sound.ctx.resume(); });
let wide = innerWidth > innerHeight; addEventListener('resize', () => { const w = innerWidth > innerHeight; if (w !== wide && document.body.classList.contains('touch')) away(); wide = w; if (view) { view.size(); if (now) view.draw(now); } });   // a phone turned round in mid-duel waits for him
input.open = () => ui.at === 'duel' && !paused; Settings.listen({ input, sound: hear, away, keys: () => { if (mode === 'learn' && lesson) teach(); }, size: () => { if (view && now) { view.size(); view.draw(now); } } }); Remote.listen(input); input.listen($('stage')); Touch.listen($('stage'), input); Attract.listen(coin); input.ondevice = d => { document.body.classList.toggle('touch', d === 'touch'); document.body.classList.toggle('remote', d === 'remote'); if (lesson && mode === 'learn') { lesson.device = d; teach(); } }; if (!Remote.tv && TV.touch && matchMedia('(pointer: coarse)').matches) input.device('touch');
input.onpad = k => { if (yielding) { if (performance.now() - yielding > 500) settled(); return true; } if (k === 'start') { if (paused) setPause(false); else if (canPause()) setPause(true); return true; } if (ui.at === 'duel' && !paused) return false; if (ui.at === 'title') { coin(); return true; } const l = [...document.querySelectorAll(paused ? '#paused button' : `#${ui.at} button`)].filter(b => !b.disabled && b.offsetParent), i = l.indexOf(document.activeElement); if (k === 'dash' || k === 'cut') { const b = l[Math.max(0, i)]; if (b) b.click(); } else if (l.length) l[(i + (k === 'left' || k === 'up' ? l.length - 1 : 1)) % l.length].focus(); return true; };
Names.listen(input); $('tv').hidden = TV.touch && !TV.on; $('tv').setAttribute('aria-pressed', TV.on);
/* without touch, the title itself shows whether this device can draw the men live. If not, the first duel is already light */
const pace = []; let seen = 0;
function judge() { if (Light.on || Light.next || TV.full || TV.touch || G.HOLD || pace.length < 4) return; const l = pace.slice().sort((a, b) => a - b); if (l[l.length * .6 | 0] > 30) Light.give(); }
if (!Light.on && !TV.full && !TV.touch && !G.HOLD) { let n = 0; const see = t => { if (ui.at === 'title') { if (seen && n++ > 3) pace.push(t - seen); seen = t; if (pace.length === 40) judge(); } else seen = 0; if (pace.length < 40 && !road) requestAnimationFrame(see); }; requestAnimationFrame(see); }
setInterval(rest, 250);

/* for the automatic play tests */
G.game = { input, levels, get now() { return now; }, get bout() { return bout; }, get mode() { return mode; }, get view() { return view; }, get fx() { return fx; }, get lesson() { return lesson; }, get road() { return road; }, card, step(k) { move(k || 1); }, draw() { view.draw(now); }, get late() { return view.late; } };
if (!levels.length) $('loading').textContent = 'No opponent is in this build.'; else title().then(() => { if (!G.HOLD) requestAnimationFrame(frame); }).catch(e => { $('loading').textContent = 'The game could not start. ' + e.message; });
})(window);
