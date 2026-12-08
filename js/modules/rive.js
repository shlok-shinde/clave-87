// Rive animation (interactive vector: logos, icons, buttons, characters, transitions). Lazy:
// the runtime loads only when the element nears the viewport.
//   <canvas data-rive="media/helmet.riv" data-rive-sm="State Machine 1" width="800" height="800"></canvas>
// Rive ≥2.5x prefers Data Binding (autoBind + viewModelInstance) over state-machine inputs; reach
// the bound view model through canvas.__rive.viewModelInstance to drive it (e.g. from scroll).
// Under reduced motion it shows the first frame and does not play.
// Pinned to 2.54.0. From 2.57 the plural `stateMachines` option is deprecated in favour of
// `stateMachine`: rename it below if you upgrade.
const RIVE_URL = 'https://cdn.jsdelivr.net/npm/@rive-app/canvas@2.54.0/rive.js';
let loading;
const loadRive = () => (window.rive ? Promise.resolve(window.rive) : (loading ||= new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = RIVE_URL; s.onload = () => res(window.rive); s.onerror = rej; document.head.appendChild(s);
})));

export default {
  name: 'rive',
  selector: 'canvas[data-rive]',
  lazy: true,
  init(canvas, ctx) {
    let r, io, dead = false;
    loadRive().then((rive) => {
      if (dead) return;
      r = new rive.Rive({
        src: canvas.dataset.rive, canvas, autoplay: ctx.motion, autoBind: true,
        stateMachines: canvas.dataset.riveSm || undefined,
        layout: new rive.Layout({ fit: rive.Fit[canvas.dataset.riveFit || 'Cover'], alignment: rive.Alignment.Center }),
        onLoad: () => r.resizeDrawingSurfaceToCanvas(),
      });
      canvas.__rive = r;
      if (ctx.motion) {
        io = new IntersectionObserver(([e]) => (e.isIntersecting ? r.play() : r.pause()));
        io.observe(canvas);
      }
    }).catch((e) => console.error('[rive] runtime failed to load', e));
    return () => { dead = true; io?.disconnect(); r?.cleanup(); };
  },
};
