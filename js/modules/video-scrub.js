import { gsap, ScrollTrigger } from '../core/lib.js';

// Scroll-scrubbed video: the scroll position is the playhead.
//   <video class="cover" data-video-scrub muted playsinline preload="auto" poster="media/poster.avif">
//     <source src="media/scrub.webm" type="video/webm"><source src="media/scrub.mp4" type="video/mp4">
//   </video>
// Encode every frame as a keyframe or seeking stutters (see references/product-showcase.md):
//   ffmpeg -i in.mov -vf "scale=1920:-2,fps=30" -c:v libx264 -preset slow -crf 22 -g 1 -pix_fmt yuv420p -movflags +faststart -an scrub.mp4
// Inside a scene it follows the scene's runway; elsewhere its own pass through the viewport.
export default {
  name: 'video-scrub',
  selector: 'video[data-video-scrub]',
  motionOnly: true,
  init(video) {
    video.pause();
    // iOS Safari only seeks a video that has started once.
    const prime = () => { video.play().then(() => video.pause()).catch(() => {}); };
    window.addEventListener('touchstart', prime, { once: true, passive: true });
    const state = { t: 0 };
    const scene = video.closest('[data-scene]');
    const seek = gsap.quickTo(state, 't', { duration: 0.35, ease: 'power2.out', onUpdate: () => {
      if (video.readyState >= 1 && Math.abs(video.currentTime - state.t) > 1 / 60) video.currentTime = state.t;
    } });
    const st = ScrollTrigger.create({
      trigger: scene || video,
      start: scene ? 'top top' : 'top bottom',
      end: scene ? 'bottom bottom' : 'bottom top',
      onUpdate: (self) => { if (video.duration) seek(self.progress * (video.duration - 0.05)); },
    });
    return () => { st.kill(); window.removeEventListener('touchstart', prime); };
  },
};
