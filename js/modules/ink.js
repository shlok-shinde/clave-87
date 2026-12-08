import { gsap, SplitText } from '../core/lib.js';
import { num } from '../core/events.js';

// <p class="statement" data-ink>…</p>  words fill from pale to full ink as the statement rises
// through the screen. One per page: it paces the one statement that matters.
// data-ink="chars" for a character fill; data-ink-from="0.4" sets the starting ink (never below 0.3).
export default {
  name: 'ink',
  selector: '[data-ink]',
  motionOnly: true,
  init(el) {
    const unit = el.dataset.ink === 'chars' ? 'chars' : 'words';
    const from = Math.max(0.3, num(el.dataset.inkFrom, 0.4));
    if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block'; // see reveal.js
    SplitText.create(el, {
      type: unit === 'chars' ? 'words,chars' : 'words',
      autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(self[unit], { opacity: from }, {
          opacity: 1, ease: 'none', stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 42%', scrub: true },
        });
      },
    });
  },
};
