/* Is this a television? Many of them, and most sticks and boxes, do not say so in their name, so three things are asked:
     the name; a graphics chip of the kind only phones, tablets and televisions have, where there is no touch; and how fast the processor is, where there is no touch.
   TV.on: a television: remote control and light picture. TV.slow: a slow device without touch: light picture only.
   What he chose on the title or in the settings (Save 'tv') goes before all of it, and #tv or #full in the address before that. */
(function (G) {
'use strict';
const NAME = /\bTV\b|SmartTV|SMART-TV|Tizen|Web0S|webOS|NetCast|BRAVIA|VIDAA|HbbTV|BrowseHere|CrKey|GoogleTV|AppleTV|MiTV|MIBOX|AQUOS|Hisense|Viera|Vewd|InettvBrowser|SonyCEBrowser|Roku|PlayStation|Xbox|\bDTV|\bAFT[A-Z0-9]+\b|X11.*Silk\//i, CHIP = /Mali|PowerVR|Adreno|VideoCore|Vivante|Immortalis|Tegra/i, SLOW = 30 /* milliseconds for the sum below; a computer takes 5 to 20, a television 40 and more */;
const touch = navigator.maxTouchPoints > 0, ua = navigator.userAgent, desk = /Mac OS|CrOS/.test(ua);
function chip() { try { const g = document.createElement('canvas').getContext('webgl'), i = g && g.getExtension('WEBGL_debug_renderer_info'), n = i ? String(g.getParameter(i.UNMASKED_RENDERER_WEBGL)) : '', x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return n; } catch (e) { return ''; } }
/* the same kind of work as a duel's, three times; the best counts, because the first is slow everywhere */
function speed() { let best = 1e9; for (let k = 0; k < 3; k++) { const t = performance.now(), a = new Float64Array(512); let s = k; for (let i = 0; i < 4e5; i++) { const j = i * 7 & 511; a[j] = Math.hypot(a[j ^ 1] - s, i & 15) * .5; s = a[j] > 9 ? s * .5 : s + .1; } best = Math.min(best, performance.now() - t); if (best < SLOW / 2 || s === .123) break; } return best; }
const asked = /^#(tv|full)$/.exec(location.hash) || /[?&](light|full)\b/.exec(location.search), said = Save.get('tv'), T = G.TV = { on: false, slow: false, full: false, chip: '', ms: 0, touch,
  /* another version from now on: the page begins anew with it */
  choose(v) { Save.set({ tv: v, light: 0 }); try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* not allowed here */ } location.reload(); } };
if (asked) { T.on = asked[1] === 'tv'; T.slow = asked[1] === 'light'; T.full = asked[1] === 'full'; } else if (typeof said === 'boolean') { T.on = said; T.full = !said; }
if (!asked && typeof said !== 'boolean' || asked && asked[1] === 'light') { T.on = NAME.test(ua); if (!T.on && !touch && !desk) { T.chip = chip(); T.on = CHIP.test(T.chip) && !/Direct3D/i.test(T.chip); } }
if (!T.full && !touch) { T.ms = speed(); T.slow = T.slow || T.ms > SLOW; }
})(window);
