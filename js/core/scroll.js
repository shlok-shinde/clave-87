import { gsap, ScrollTrigger, Lenis } from './lib.js';

// Lenis smooth scroll driven by GSAP's ticker, so ScrollTrigger and Lenis share one frame loop.
// Native scroll position is preserved (Lenis does not transform the page), so position: sticky,
// anchors, find-in-page and the scrollbar all keep working. Touch stays native (syncTouch: false).
//
// The scroll has a feel, and the feel belongs to the concept: <html data-scroll-feel="…">
//   glide     long, floating follow (luxury, travel, spatial): lerp .065
//   weighted  the default, a little mass: lerp .11
//   crisp     quick and exact (editorial, Swiss, tools, broadcast): lerp .2
//   heavy     slow to start, slow to stop, for big objects (hardware, cars, architecture): lerp .05, wheel .8
//   native    no smoothing at all: the browser's own scroll (docs-like honesty, archive, brutalist)
// Touch always stays native.
const FEELS = { glide: { lerp: 0.065, wheelMultiplier: 0.95 }, weighted: { lerp: 0.11, wheelMultiplier: 1 }, crisp: { lerp: 0.2, wheelMultiplier: 1.1 }, heavy: { lerp: 0.05, wheelMultiplier: 0.8 } };
export function initScroll(opts = {}) {
  ScrollTrigger.config({ ignoreMobileResize: true });
  const feel = document.documentElement.dataset.scrollFeel || 'weighted';
  if (!Lenis || feel === 'native') return null;
  const { lerp, wheelMultiplier } = { ...(FEELS[feel] || FEELS.weighted), ...opts };
  const lenis = new Lenis({ lerp, wheelMultiplier, anchors: true, autoRaf: false });
  lenis.__feel = feel;
  lenis.on('scroll', ScrollTrigger.update);
  const tick = (time) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  lenis.__tick = tick;
  window.__lenis = lenis; // scrollshots.mjs and debugging use this
  return lenis;
}

// For SPAs / client routers: tear down before swapping pages (see references/recipes.md §6).
export function destroyScroll(lenis) {
  if (!lenis) return;
  gsap.ticker.remove(lenis.__tick);
  lenis.destroy();
  if (window.__lenis === lenis) window.__lenis = null;
}

// Stop / start page scroll (menus, dialogs, the intro overlay).
export function lockScroll(lenis, locked) {
  if (lenis) locked ? lenis.stop() : lenis.start();
  document.documentElement.style.overflow = locked ? 'clip' : '';
}
