import { gsap } from '../core/lib.js';
import { num, cue } from '../core/events.js';

// A scene is a tall section whose sticky stage is driven by one scrubbed timeline.
//   <section class="scene" data-scene="hero" style="--length: 4"> <div class="scene__stage">…</div> </section>
// The timeline spans the whole runway: author it in "screens", 0 … (--length − 1).
// Builders live in js/scenes.js:  export const scenes = { hero({ tl, q, stage, beats }) { … } }
// Without a builder, a scene with a .beats list gets the default beat sequence.
// data-scrub="1"      seconds of catch-up (0.5–1.5 feels weighted; "true" = locked to the bar)
// data-snap="beats"   settle on the nearest beat label when the visitor stops scrolling. Nearest, not
//                     directional: directional snapping jumps to distant beats after keyboard,
//                     anchor or instant scrolls. Use it only on scenes whose beats are resting points.
// q() is scoped to the section: an .actor-shot the carried product has taken is no longer in it;
// select those by id from the document.
// data-length-mobile="2"  a shorter runway on phones
// data-scene-mobile="off" no scene on phones at all: the section is its static layout (the
//                         reduced-motion page), beats stacked; scope motion-only page CSS with
//                         .scene:not(.is-scene-off)
// A [data-beat-count] element inside shows "2 / 4" so a held stage says where you are.
//
// The timeline starts when the stage sticks (section top at viewport top). The stage is already on
// screen for a whole screen before that, so anything a builder hides at time 0 is invisible while
// the scene arrives. Put first-frame entrances (the chapter label, the heading) in enter(), which
// plays in time as the section comes into view and reverses above it:
//   hero({ tl, q, enter }) { enter(q('.head'), { y: 30 }); tl.to(…) }
// cut(out, in, t, { lead, flash }) is a hard cut that reads as an edit, not a glitch (see cut() below).
// The module warns in the console about text still hidden at time 0 that is not a beat. Text that
// arrives later in the timeline on purpose (a line that lands as the push finishes) gets data-later.
export default {
  name: 'scene',
  selector: '[data-scene]',
  motionOnly: true,
  init(section, ctx) {
    const name = section.dataset.scene;
    if (ctx.mobile && section.dataset.sceneMobile === 'off') {
      section.classList.add('is-scene-off');
      return () => section.classList.remove('is-scene-off');
    }
    // data-length-mobile="2": a shorter runway on phones (the inline --length would beat a media query)
    const desktopLength = section.style.getPropertyValue('--length');
    if (ctx.mobile && section.dataset.lengthMobile) section.style.setProperty('--length', section.dataset.lengthMobile);
    const stage = section.querySelector('.scene__stage') || section;
    const q = gsap.utils.selector(section);
    const scrub = section.dataset.scrub === 'true' ? true : num(section.dataset.scrub, 1);
    const counter = section.querySelector('[data-beat-count]');
    // The counter follows the timeline, not the scroll: with scrub > 0 the timeline is still catching
    // up after the last scroll event, so a count read on scroll lags a beat behind what is on screen.
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      onUpdate: counter ? () => updateCount(tl, counter) : undefined,
      scrollTrigger: {
        trigger: section, start: 'top top', end: 'bottom bottom', scrub, invalidateOnRefresh: true,
        // Snap to the beat nearest to where the visitor stopped. Not GSAP's 'labels' snapTo: that one
        // projects the scroll velocity, so a jump (keyboard, anchor, an instant scroll) flings it to
        // the first or last beat.
        // window.__qaNoSnap: set by scrollshots --no-snap, so the sheets can show the moves between beats
        snap: section.dataset.snap === 'beats' && !window.__qaNoSnap ? { snapTo: () => nearestBeat(tl), inertia: false, duration: { min: 0.2, max: 0.8 }, delay: 0.08, ease: 'power1.inOut' } : undefined,
      },
    });
    const api = { tl, section, stage, q, ctx, beats: (container, opts) => beats(tl, container, opts), enter: (targets, from, opts) => enter(section, targets, from, opts), cut: (out, inn, t, opts) => cut(tl, out, inn, t, opts) };
    const build = ctx.scenes[name];
    if (build) build(api);
    else if (q('.beats').length) api.beats(q('.beats')[0]);
    else console.warn(`[scene] no builder named "${name}" in scenes.js`);
    // Keep the timeline as long as the runway so builders can think in screens.
    const screens = Math.max(1, num(getComputedStyle(section).getPropertyValue('--length'), 3) - 1);
    if (tl.duration() < screens) tl.to({}, { duration: screens - tl.duration() });
    if (counter) { updateCount(tl, counter); counter.__live = true; }
    warnHiddenAtStart(section, name);
    return () => { if (ctx.mobile && section.dataset.lengthMobile) section.style.setProperty('--length', desktopLength); };
  },
};

// Beats: children of `container` that replace each other. Beat 0 starts visible; each later beat
// arrives after the previous one has left (two half-faded headlines on top of each other read as a
// glitch, never as a crossfade); the last one stays. Adds labels beat-0, beat-1 …
// Pass `show` to change the arriving beat's end state, e.g. a wipe:
//   beats(q('.beats')[0], { from: { clipPath: 'inset(0% 100% 0% 0%)' }, show: { clipPath: 'inset(0% 0% 0% 0%)' },
//                            to: { clipPath: 'inset(0% 0% 0% 100%)' } })
export function beats(tl, container, { from = { autoAlpha: 0, yPercent: 30 }, to = { autoAlpha: 0, yPercent: -30 }, show = { autoAlpha: 1, yPercent: 0, xPercent: 0 }, hold = 0.6, move = 0.4, at = 0 } = {}) {
  const items = [...container.children];
  let t = at;
  items.forEach((b, i) => {
    if (i > 0) { tl.fromTo(b, from, { autoAlpha: 1, ...show, duration: move * 0.55, ease: 'out' }, t + move * 0.45); t += move; }
    tl.addLabel(`beat-${i}`, t);
    if (i > 0) tl.call(() => cue('beat'), null, t);
    t += hold;
    if (i < items.length - 1) tl.to(b, { ...to, duration: move * 0.45, ease: 'power2.in' }, t);
  });
  tl.__beatCount = items.length;
  return t;
}

function updateCount(tl, el) {
  const labels = Object.entries(tl.labels).filter(([k]) => k.startsWith('beat-')).sort((a, b) => a[1] - b[1]);
  if (!labels.length) return;
  let i = 0; const time = tl.time();
  labels.forEach(([, t], j) => { if (time >= t - 0.2) i = j; });
  const text = `${i + 1} / ${labels.length}`;
  if (el.textContent === text) return;
  // The count rolls rather than flips: the new number rises into place (a state change is a
  // transition too, rule 14). Writes before the scene is built are silent.
  el.textContent = text;
  if (el.__live) gsap.fromTo(el, { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.35, ease: 'out', overwrite: true });
}

// A hard cut on the scrubbed timeline. A bare zero-duration swap reads as a glitch on the web: the
// visitor did not choose the moment, and nothing told them it was coming. Give it an edit's manners:
//   lead   J-cut: this element (the incoming subtitle, timecode or label) arrives just before the
//          picture, so the eye is already moving when the cut lands
//   flash  an overlay, <i class="scene__flash" aria-hidden="true"></i> in the stage, that rises for a
//          frame or two and decays: a flash frame (--flash: white) or a dip (--flash: black) hides the swap
//   settle the incoming picture lands 3–4% large and settles, as a cut on action does
// Cut where the visitor is moving (mid-runway), not where a beat snap parks them.
export function cut(tl, out, inn, t, { lead, flash, settle = true, leadBy = 0.1 } = {}) {
  if (lead) tl.fromTo(lead, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.12, ease: 'out', immediateRender: false }, t - leadBy);
  if (out) tl.set(out, { autoAlpha: 0 }, t);
  if (inn) tl.set(inn, { autoAlpha: 1 }, t);
  tl.call(() => cue('cut'), null, t);   // heard only when the visitor turned sound on
  if (inn && settle) tl.fromTo(inn, { scale: 1.035 }, { scale: 1, duration: 0.3, ease: 'out', immediateRender: false }, t);
  if (flash) {   // rises over the last few frames of the outgoing shot, decays over the incoming one
    tl.fromTo(flash, { autoAlpha: 0 }, { autoAlpha: 0.85, duration: 0.06, ease: 'power1.in', immediateRender: false }, t - 0.06);
    tl.to(flash, { autoAlpha: 0, duration: 0.18, ease: 'power2.out' }, t);
  }
  return tl;
}

// A time-based entrance for the scene's first frame: plays when the section top reaches 90% of the
// viewport, reverses when the visitor scrolls back above it.
export function enter(section, targets, from = {}, { start = 'top 90%', duration = 0.9, stagger = 0.08 } = {}) {
  gsap.utils.toArray(targets).forEach((t) => t.setAttribute('data-enter', ''));
  return gsap.from(targets, {
    autoAlpha: 0, y: 30, ...from, duration, stagger, ease: 'out',
    scrollTrigger: { trigger: section, start, toggleActions: 'play none none reverse' },
  });
}

function warnHiddenAtStart(section, name) {
  const hidden = [...section.querySelectorAll('h1, h2, h3, h4, p, li, .label')].filter((el) => {
    if (el.closest('.beats, [data-swap], [aria-hidden="true"], [data-actor-screens], [data-reveal], [data-ink], [data-later], [data-enter]')) return false;
    if (!el.textContent.trim()) return false;
    for (let n = el; n && n !== section.parentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || +cs.opacity < 0.1) return true;
    }
    return false;
  });
  if (hidden.length) console.warn(`[scene] "${name}": ${hidden.length} text element(s) hidden when the stage arrives (first: "${hidden[0].textContent.trim().slice(0, 40)}"). Use enter() for first-frame entrances, or put them in .beats.`);
}

function nearestBeat(tl) {
  const st = tl.scrollTrigger, d = tl.duration() || 1, p = st ? st.progress : 0;
  const stops = Object.entries(tl.labels).filter(([k]) => k.startsWith('beat-')).map(([, t]) => t / d);
  if (!stops.length) return p;
  return stops.reduce((best, s) => (Math.abs(s - p) < Math.abs(best - p) ? s : best), stops[0]);
}
