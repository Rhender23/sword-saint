/* What this browser remembers between visits. Without storage the game still runs. */
(function (G) {
'use strict';
const KEY = 'sword-saint.v1', first = { rests: 0, best: 0, runs: 0, wins: 0, learned: false, sound: true, /* settings.js: undefined means the device decides */ volume: 5, shake: undefined, full: undefined, lefty: false, size: 1, keys: null, letters: null, scores: [], light: 0, /* tv.js: true or false once he has chosen */ tv: undefined };
let data = Object.assign({}, first); try { Object.assign(data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* no storage */ }
G.Save = { get: k => data[k], set(o) { Object.assign(data, o); try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* no storage */ } } };
})(window);
