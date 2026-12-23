/* Fetches fighters and backdrops, each once. The next opponent loads while the present one is being fought.
   A fighter is two files, his joints (tables/) and his drawing (live/), and is drawn with a WebGL picture of his own. A phone allows only a few of those, so keep() lets go of the others. */
(function (G) {
'use strict';
const lives = {}, making = {}, files = {}, got = {}, packs = {}, rest = {};
const script = src => files[src] = files[src] || new Promise((ok, no) => { const e = document.createElement('script'); e.src = (G.WHERE || {})[src] || src; e.onload = ok; e.onerror = () => { delete files[src]; e.remove(); no(new Error('The opponent did not load.')); }; document.head.append(e); });
G.Loader = {
  has: id => !!got[id],
  /* only the files, not yet unpacked */
  async fetch(id) { if (G.Light.has(id)) { const [a, b, c] = G.Light.files(id), get = f => packs[f] = packs[f] || G.Light.load(id, f, (G.WHERE || {})[f] || f, script); await Promise.all([script(`tables/${id}.js`), get(a)]); got[id] = 1; rest[id] = rest[id] || get(b); rest[id].then(() => { if (rest[id]) get(c).catch(() => {}); }, () => { delete rest[id]; delete packs[b]; }); return; } await Promise.all([script(`tables/${id}.js`), script(`live/${id}.js`)]); got[id] = 1; },
  /* light: the title only needs him standing; a duel waits for all he can do */
  async whole(ids) { await Promise.all(ids.map(async id => { if (!G.Light.has(id)) return; if (!rest[id]) await this.fetch(id); await rest[id]; })); },
  /* key: another name for a second man of the same kind */
  fighter(id, key = id) { return making[key] = making[key] || (async () => { await this.fetch(id); await new Promise(r => setTimeout(r)); return lives[key] = await new (G.Light.has(id) ? G.Light.Drawn : G.Live)(id).ready(); })().catch(e => { delete making[key]; throw e; }); },
  keep(keys) { for (const k in lives) if (!keys.includes(k)) { const g = lives[k].pen && lives[k].pen.g, x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); if (lives[k].close) this.forget(lives[k].id, k, keys); delete lives[k]; delete making[k]; } },
  /* light: the pictures of a man who has gone are let go too, unless he is still wanted */
  forget(id, k, keys) { if (keys.some(q => q.split(' ')[0] === id)) return; lives[k].close(); G.Light.drop(id); delete rest[id]; for (const f of G.Light.files(id)) { delete files[f]; delete packs[f]; } delete got[id]; },
  /* the device has just gone over to the light version */
  light() { this.keep([]); for (const k in got) delete got[k]; },
  /* the next opponent, during a duel. Light: only brought to the device, and unpacked later, so that the duel does not falter */
  ahead(id) { if (!G.Light.has(id)) return this.fetch(id).catch(() => {}); for (const f of [`tables/${id}.js`, ...G.Light.files(id).slice(0, 2)]) { const l = document.createElement('link'); l.rel = 'preload'; l.as = f.startsWith('light') ? 'fetch' : 'script'; if (l.as === 'fetch') l.crossOrigin = 'anonymous'; l.href = (G.WHERE || {})[f] || f; document.head.append(l); } },
  share(ids) { let a = 0, b = 0; for (const i of ids) { const n = G.Light.has(i) ? G.LIGHT[i] : G.READY[i]; b += n; if (got[i]) a += n; } return a / b; },
  place: name => G.Scene.load(G.Scene.PLACES[name] ? name : 'city'),
};
})(window);
