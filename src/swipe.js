/* An iPhone held sideways: the browser gives a page no full screen there (only a tablet's does), but it takes its bars away when the page is swept up.
   So while the bars show, the page behind the picture can be swept, everywhere except on the buttons of a duel, and an arrow at the edge shows it. Once they are gone the page is held again, so no thumb brings them back.
   Upright nothing changes. Opened from the home screen there are no bars. Inside another page's frame the bars are out of reach. */
(function (G) {
'use strict';
const root = document.documentElement, BAR = 24 /* fewer points than this are no bar */, CALM = 500, phone = /iPhone|iPod/.test(navigator.userAgent), home = navigator.standalone === true || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches;
const short = () => innerWidth > innerHeight && innerHeight < Math.min(screen.width, screen.height) - BAR;
let timer = 0, fingers = 0;
const S = G.Swipe = { bars: false,
  /* may this touch move the page? */
  open: e => S.bars && !(e.target.closest && e.target.closest('#touch,input')) && !(e.touches && e.touches.length > 1),
  look() { const wide = innerWidth > innerHeight; S.bars = short(); root.classList.toggle('sideways', wide); root.classList.toggle('bars', S.bars); clearTimeout(timer);
    /* the bars are back, or he is upright: from the top again, or there would be nothing left to sweep */
    timer = setTimeout(() => { if (!fingers && scrollY > 0 && (short() || innerWidth < innerHeight)) scrollTo(0, 0); }, CALM); },
};
if (!phone || window.top !== window.self) return;
if (home) { /* begun sideways, iOS 27 keeps room for a clock that is not there. Asking for the edges anew has it measure again */
  const m = document.querySelector('meta[name=viewport]'), all = m.content, again = () => { if (short()) { m.content = all.replace(',viewport-fit=cover', ''); requestAnimationFrame(() => { m.content = all; }); } };
  addEventListener('load', () => setTimeout(again, 300)); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(again, 300); }); return; }
const arrow = document.createElement('i'); arrow.id = 'swipe'; arrow.setAttribute('aria-hidden', 'true'); arrow.innerHTML = document.querySelector('#walk [data-act=rise]').innerHTML; document.getElementById('stage').append(arrow);
for (const n of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(n, e => { fingers = e.touches.length; if (!fingers) S.look(); }, { capture: true, passive: true });
for (const n of ['resize', 'orientationchange', 'scroll', 'pageshow']) addEventListener(n, S.look); S.look();
})(window);
