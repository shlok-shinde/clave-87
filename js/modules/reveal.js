import { gsap, ScrollTrigger, SplitText } from '../core/lib.js';
import { introPending, whenIntroDone, num } from '../core/events.js';

// <h2 data-reveal="lines">…</h2>        lines rise out of their own masks (headings, statements)
// data-reveal="words" | "chars"         chars only for 1–3 word headings
// data-reveal="rise" | "fade" | "blur" | "scale" | "clip" | "wipe"
// wipe: the box wipes on from one edge, like a broadcast graphic or a highlighter
//       (data-reveal-from="left|right|top|bottom", default left)
// data-reveal-on="load"                 plays on load (after the intro), not on scroll: hero only
// data-reveal-delay="0.2"               seconds
// data-reveal-children                  animate the element's children in sequence instead of itself
// data-reveal-after="actor"             wait until the carried product has settled in this section's
//                                       slot, so it never flies across copy that is still arriving
// Hidden state lives in CSS under .is-motion, so reduced motion and failures show finished content.
const SPLIT = { lines: 'lines', words: 'words', chars: 'chars' };
const STAGGER = { lines: 0.1, words: 0.035, chars: 0.022 };

export default {
  name: 'reveal',
  selector: '[data-reveal]',
  motionOnly: true,
  init(el) {
    const type = el.dataset.reveal || 'rise';
    const delay = num(el.dataset.revealDelay, 0);
    const onLoad = el.dataset.revealOn === 'load';
    const waiting = onLoad && introPending();
    const afterActor = !onLoad && el.dataset.revealAfter === 'actor';
    const st = onLoad || afterActor ? undefined : { trigger: el, start: 'top 88%', once: true };
    const play = (tw) => {
      if (waiting && tw) { tw.pause(); whenIntroDone(() => tw.play()); }
      if (afterActor && tw) { tw.pause(); afterSettle(el, () => tw.play()); }
      return tw;
    };

    if (SPLIT[type] && SplitText) {
      // An inline element changes width when split into masked lines, which re-triggers autoSplit
      // forever (the tab hangs). Lines only exist on boxes: promote inline targets first.
      if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
      SplitText.create(el, {
        type: type === 'lines' ? 'lines' : `${type},lines`,
        mask: type,
        linesClass: 'line',
        autoSplit: true,
        onSplit(self) {
          gsap.set(el, { visibility: 'visible' });
          return play(gsap.from(self[type], { yPercent: 115, duration: type === 'lines' ? 1.15 : 0.9, stagger: STAGGER[type], delay, ease: 'out', scrollTrigger: st }));
        },
      });
      return;
    }

    const targets = el.hasAttribute('data-reveal-children') ? [...el.children] : el;
    if (targets !== el) gsap.set(el, { visibility: 'visible' });
    const stagger = targets === el ? 0 : 0.08;
    const vars = { duration: 1, delay, stagger, ease: 'out', scrollTrigger: st };
    let tw;
    switch (type) {
      case 'fade': tw = gsap.from(targets, { autoAlpha: 0, ...vars }); break;
      case 'blur': tw = gsap.from(targets, { autoAlpha: 0, filter: 'blur(24px)', ...vars, duration: 1.2, clearProps: 'filter' }); break;
      case 'scale': tw = gsap.from(targets, { autoAlpha: 0, scale: 0.92, ...vars }); break;
      case 'clip': {
        gsap.set(el, { visibility: 'visible' });
        const media = el.querySelector('img, video');
        const tl = gsap.timeline({ delay, scrollTrigger: st });
        tl.fromTo(el, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'io' });
        if (media) tl.from(media, { scale: 1.25, duration: 1.6, ease: 'out' }, 0);
        tw = tl; break;
      }
      case 'wipe': {
        const from = { left: 'inset(0% 100% 0% 0%)', right: 'inset(0% 0% 0% 100%)', top: 'inset(0% 0% 100% 0%)', bottom: 'inset(100% 0% 0% 0%)' }[el.dataset.revealFrom || 'left'];
        gsap.set(el, { visibility: 'visible' });
        tw = gsap.fromTo(targets, { clipPath: from }, { clipPath: 'inset(0% 0% 0% 0%)', ...vars, duration: 0.8, ease: 'io', clearProps: 'clipPath' });
        break;
      }
      default: tw = gsap.from(targets, { autoAlpha: 0, y: 36, ...vars });
    }
    play(tw);
  },
};

// Plays `go` once `el` is on screen and the carried product has reached (or passed) the slot of
// el's section; immediately when there is no travelling product or that section has no slot.
// 2.5 s failsafe.
function afterSettle(el, go) {
  let done = false, onScreen = false;
  const fire = () => { if (done) return; done = true; document.removeEventListener('actor:settle', check); go(); };
  const section = el.closest('[data-actor-section], section, .scene') || document.body;
  const slot = section.querySelector('[data-actor-slot]');
  const index = slot ? [...document.querySelectorAll('[data-actor-slot]')].indexOf(slot) : -1;
  function check() { if (onScreen && (!window.__actor || index < 0 || (window.__actorReached ?? -1) >= index)) fire(); }
  document.addEventListener('actor:settle', check);
  ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => { onScreen = true; check(); setTimeout(fire, 2500); } });
}
