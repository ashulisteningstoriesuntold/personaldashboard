// Makes a widget fill whatever box it is given: text and spacing grow or shrink together.
// Wide, short boxes get a side-by-side layout when that keeps the text bigger.
const SMALLEST = 0.75, BIGGEST = 1.6; // below the smallest size it scrolls, so it stays readable
const NARROW = 300, WIDE = 620; // layout widths, before scaling
let tapped = 0; // a tap that changes the text keeps the size steady if it still fits
const root = document.documentElement, card = document.querySelector('main');

const place = (size, wide) => { card.style.zoom = size; card.classList.toggle('wide', wide); };
const fits = () => root.scrollHeight <= innerHeight && root.scrollWidth <= innerWidth;

/** The biggest size, up to max, that fits this layout. Null if even the smallest does not. */
function largest(wide, max) {
  place(SMALLEST, wide);
  if (!fits()) return null;
  let lo = SMALLEST, hi = max;
  place(hi, wide);
  if (fits()) return hi;
  for (let i = 0; i < 7; i++) {
    const mid = (lo + hi) / 2;
    place(mid, wide);
    if (fits()) lo = mid; else hi = mid;
  }
  return lo;
}

function fit() {
  if (!innerWidth || !innerHeight) return; // inside a closed toggle
  root.style.overflow = 'hidden'; // no scrollbar while measuring
  card.style.minHeight = '0';
  const limit = width => Math.min(BIGGEST, Math.max(SMALLEST, innerWidth / width));
  const tall = largest(false, limit(NARROW));
  const side = innerWidth / SMALLEST >= WIDE ? largest(true, limit(WIDE)) : null;
  const wide = side !== null && side > (tall ?? 0);
  const size = wide ? side : tall;
  place(size ?? Math.min(1, limit(NARROW)), wide);
  card.style.minHeight = '';
  root.style.overflow = size === null ? 'auto' : 'hidden';
}

addEventListener('resize', fit);
card.addEventListener('click', () => { tapped = Date.now(); }, true);
new MutationObserver(() => { if (Date.now() - tapped > 500 || !fits()) fit(); }).observe(card, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
document.fonts?.ready.then(fit);
document.fonts?.addEventListener('loadingdone', fit);
fit();
