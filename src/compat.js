/* What browsers a few years old, as in televisions, do not have yet. */
(function (G) {
'use strict';
const E = G.Element && Element.prototype; if (!E) return;
if (!E.replaceChildren) E.replaceChildren = function (...l) { while (this.firstChild) this.removeChild(this.firstChild); this.append(...l); };
/* rows without gaps between their parts */
const d = document.createElement('div'), i = () => d.appendChild(document.createElement('i')); d.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden'; i(); i(); document.body.appendChild(d); if (d.scrollHeight < 1) document.body.classList.add('nogap'); d.remove();
})(typeof window !== 'undefined' ? window : globalThis);
