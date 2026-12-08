import { gsap, ScrollTrigger } from '../core/lib.js';
import { num } from '../core/events.js';

// <div class="marquee" data-marquee data-speed="80" data-direction="-1">
//   <div class="marquee__track"><span class="marquee__item">Words that travel —</span></div>
// </div>
// Fills the track with aria-hidden copies and loops seamlessly. Scroll speed boosts it, scroll
// direction flips it (data-follow-scroll="false" to keep one direction), it stops off screen and
// under the pointer. Under reduced motion it is not started at all (the first set stays still).
export default {
  name: 'marquee',
  selector: '[data-marquee]',
  motionOnly: true,
  init(el) {
    const track = el.querySelector('.marquee__track');
    const items = [...track.children];
    const speed = num(el.dataset.speed, 80);                    // px per second
    const base = num(el.dataset.direction, -1) < 0 ? 1 : -1;    // 1 = travels left
    const follow = el.dataset.followScroll !== 'false';
    const setX = gsap.quickSetter(track, 'x', 'px');
    let clones = [], setW = 1, x = 0, mult = 1, flip = 1, active = true, hover = false, lastW = 0;

    const build = () => {
      if (el.clientWidth === lastW) return; lastW = el.clientWidth;
      clones.forEach((c) => c.remove()); clones = [];
      setX(0); setW = track.scrollWidth || 1;
      const copies = Math.ceil(el.clientWidth / setW) + 1;
      for (let k = 0; k < copies; k++) for (const it of items) {
        const c = it.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.appendChild(c); clones.push(c);
      }
    };
    const tick = (_t, dt) => {
      if (!active || hover) return;
      mult += (1 - mult) * 0.05;
      x = gsap.utils.wrap(-setW, 0, x - base * flip * speed * mult * (dt / 1000));
      setX(x);
    };
    build();
    gsap.ticker.add(tick);
    ScrollTrigger.create({
      trigger: el, start: 'top bottom', end: 'bottom top',
      onToggle: (s) => { active = s.isActive; },
      onUpdate: (s) => {
        if (follow) flip = s.direction === 1 ? 1 : -1;
        mult = Math.max(mult, 1 + Math.min(Math.abs(s.getVelocity()) / 400, 4));
      },
    });
    const on = () => { hover = true; }, off = () => { hover = false; };
    el.addEventListener('pointerenter', on); el.addEventListener('pointerleave', off);
    const ro = new ResizeObserver(build); ro.observe(el);
    return () => {
      gsap.ticker.remove(tick); ro.disconnect();
      el.removeEventListener('pointerenter', on); el.removeEventListener('pointerleave', off);
      clones.forEach((c) => c.remove()); setX(0);
    };
  },
};
