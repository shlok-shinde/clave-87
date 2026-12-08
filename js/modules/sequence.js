import { ScrollTrigger } from '../core/lib.js';
import { num } from '../core/events.js';

// Apple-style scroll-scrubbed image sequence on a canvas.
//   <div class="sequence">
//     <img class="cover" src="media/seq/0001.webp" alt="…" fetchpriority="high">   ← poster: LCP + static fallback
//     <canvas class="cover" data-sequence="media/seq/####.webp" data-frames="120"></canvas>
//   </div>
// #### is replaced by the zero-padded frame number (data-start="1" by default).
// Inside a scene it scrubs across the scene's runway (data-range="0 0.7" maps it to part of it);
// elsewhere across the element's own pass through the viewport.
// Frames load progressively (every 16th, then 8th, 4th …) so scrubbing works before all arrive.
// Budget: 60–150 frames, 1600–1920px wide WebP/AVIF at q≈70, ≈40–120 KB each. Give phones their own
// set (data-sequence-mobile + data-frames-mobile: ~half the frames at ~900px wide).
export default {
  name: 'sequence',
  selector: 'canvas[data-sequence]',
  motionOnly: true,
  init(canvas, ctx) {
    // Phones: data-sequence-mobile / data-frames-mobile point at a smaller, sparser set.
    const m = ctx.mobile && canvas.dataset.sequenceMobile;
    const pattern = m ? canvas.dataset.sequenceMobile : canvas.dataset.sequence;
    const count = num(m ? canvas.dataset.framesMobile : canvas.dataset.frames, 100);
    const first = num(canvas.dataset.start, 1);
    const pad = (pattern.match(/#+/) || ['####'])[0].length;
    const url = (i) => pattern.replace(/#+/, String(i + first).padStart(pad, '0'));
    const [r0, r1] = (canvas.dataset.range || '0 1').split(/\s+/).map(Number);
    const ctx2d = canvas.getContext('2d');
    const frames = new Array(count);
    let target = 0, drawn = -1, alive = true;

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      drawn = -1; draw();
    };
    const nearestLoaded = (i) => {
      for (let d = 0; d < count; d++) {
        if (frames[i - d]?.complete && frames[i - d].naturalWidth) return i - d;
        if (frames[i + d]?.complete && frames[i + d].naturalWidth) return i + d;
      }
      return -1;
    };
    function draw() {
      const i = nearestLoaded(target);
      if (i < 0 || i === drawn) return;
      const img = frames[i], cw = canvas.width, ch = canvas.height;
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx2d.clearRect(0, 0, cw, ch);
      ctx2d.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      drawn = i;
    }

    // Progressive loading order: 0, then strides of 16, 8, 4, 2, 1.
    const order = [0]; const seen = new Set(order);
    for (const stride of [16, 8, 4, 2, 1]) for (let i = 0; i < count; i += stride) if (!seen.has(i)) { seen.add(i); order.push(i); }
    let next = 0;
    const pump = () => {
      if (!alive || next >= order.length) return;
      const i = order[next++];
      const img = new Image(); img.decoding = 'async'; img.src = url(i); frames[i] = img;
      img.onload = img.onerror = () => { if (Math.abs(i - target) < 20) draw(); pump(); };
    };
    for (let k = 0; k < 6; k++) pump();

    const scene = canvas.closest('[data-scene]');
    const st = ScrollTrigger.create({
      trigger: scene || canvas,
      start: scene ? 'top top' : 'top bottom',
      end: scene ? 'bottom bottom' : 'bottom top',
      onUpdate(self) {
        const p = Math.min(1, Math.max(0, (self.progress - r0) / (r1 - r0)));
        target = Math.round(p * (count - 1)); draw();
      },
    });
    const ro = new ResizeObserver(fit); ro.observe(canvas);
    return () => { alive = false; ro.disconnect(); st.kill(); };
  },
};
