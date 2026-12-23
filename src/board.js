/* Where the high scores live. The rest of the game knows only this: list (best first), name (the one last used), add(row) and rename(id, name).
   Now it is this browser, under a key of its own, so that nothing else saved can harm it. An online board takes this file's place: it keeps the same four, answers from what it has at once, and sends in its own time.
   Without storage the scores last until the page is closed. A name is only ever text: whoever shows one uses textContent. */
(function (G) {
'use strict';
const KEY = 'sword-saint.scores.v1', KEEP = 5, LONG = 12;
/* letters of any language; no control signs, nothing that is invisible or turns the line round */
const clean = s => [...String(s).replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').replace(/^ /, '')].slice(0, LONG).join('');
const text = v => typeof v === 'string' ? clean(v).trim() : '', order = l => l.sort((a, b) => b.score - a.score).slice(0, KEEP);
const valid = r => r && Number.isFinite(r.score) && r.score > 0 ? { id: String(r.id), name: text(r.name), score: Math.round(r.score), won: Math.max(0, Math.min(5, r.won | 0)) } : null;
let kept = { name: '', rows: [] };
function read() { let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { return !!kept.rows.length; } if (!d || !Array.isArray(d.rows)) return false; kept = { name: text(d.name), rows: order(d.rows.map(valid).filter(Boolean)) }; return true; }
function write() { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) { /* no storage */ } }
/* scores from before there were names: 1000, 2000, 3000 ... for the duels won and up to 1800 more for each. Same duels, same share of the rest, in today's numbers (scores.js) */
if (!read()) { const old = Save.get('scores'); kept.rows = order((Array.isArray(old) ? old : []).map((r, i) => { if (!r || typeof r.k !== 'string') return null; const won = r.k.length; return valid({ id: 'old' + i, name: '', score: won * 10000 + Math.max(0, Math.min(1800 * won, r.n - 500 * won * (won + 1))) * 4 / 3, won }); }).filter(Boolean)); if (kept.rows.length) write(); }
G.Board = {
  clean,
  get list() { return kept.rows; },
  get name() { return kept.name; },
  /* row: { score, won }. Gives its id, or null if it is not among the best. It carries the last name until he types another */
  add(row) { read(); const r = valid({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: kept.name, score: row.score, won: row.won }); if (!r) return null; kept.rows = order(kept.rows.concat(r)); write(); return kept.rows.includes(r) ? r.id : null; },
  rename(id, name) { read(); kept.name = text(name); for (const r of kept.rows) if (r.id === id) r.name = kept.name; write(); },
};
})(window);
