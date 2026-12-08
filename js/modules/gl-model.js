import { gsap, ScrollTrigger } from '../core/lib.js';
import { num } from '../core/events.js';

// A real-time 3D product (GLB) that turns with the scroll and leans toward the pointer.
// Three.js loads only when the canvas nears the viewport (needs the import map in index.html).
//   <div class="gl">
//     <img class="cover" src="media/product-still.avif" alt="…">             ← poster / fallback / LCP
//     <canvas class="cover" data-gl-model="media/product.glb" data-gl-turns="1"></canvas>
//   </div>
// Inside a scene it follows the scene's runway. Compress models first:
//   npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp
// Budgets: ≤ 2–4 MB GLB, ≤ 2k textures, pixel ratio capped at 2 (1.5 on phones).
export default {
  name: 'gl-model',
  selector: 'canvas[data-gl-model]',
  lazy: true,
  init(canvas, ctx) {
    let dead = false, cleanup = () => {};
    (async () => {
      const THREE = await import('three');
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
      const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
      if (dead) return;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      camera.position.set(0, 0, num(canvas.dataset.glDistance, 6));
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(canvas.dataset.glModel);
      if (dead) { renderer.dispose(); return; }
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      model.position.sub(box.getCenter(new THREE.Vector3()));
      const pivot = new THREE.Group(); pivot.add(model);
      pivot.scale.setScalar(2.2 / Math.max(...box.getSize(new THREE.Vector3()).toArray()));
      scene.add(pivot);

      const render = () => renderer.render(scene, camera);
      const resize = () => {
        const { width, height } = canvas.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ctx.mobile ? 1.5 : 2));
        renderer.setSize(width, height, false);
        camera.aspect = width / height; camera.updateProjectionMatrix(); render();
      };
      const s = { p: 0, x: 0, y: 0 };
      const turns = num(canvas.dataset.glTurns, 1);
      const host = canvas.closest('[data-scene]');
      const st = ScrollTrigger.create({ trigger: host || canvas, start: host ? 'top top' : 'top bottom', end: host ? 'bottom bottom' : 'bottom top', onUpdate: (t) => { s.p = t.progress; } });
      const move = (e) => { s.x = e.clientX / innerWidth - 0.5; s.y = e.clientY / innerHeight - 0.5; };
      if (ctx.fine && ctx.motion) window.addEventListener('pointermove', move);
      let visible = true;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(canvas);
      const tick = () => {
        if (!visible || document.hidden) return;
        pivot.rotation.y += (s.p * Math.PI * 2 * turns + s.x * 0.5 - pivot.rotation.y) * 0.08;
        pivot.rotation.x += (s.y * 0.3 - pivot.rotation.x) * 0.08;
        render();
      };
      if (ctx.motion) gsap.ticker.add(tick);
      const ro = new ResizeObserver(resize); ro.observe(canvas);
      const lost = (e) => { e.preventDefault(); gsap.ticker.remove(tick); canvas.classList.remove('is-ready'); };
      canvas.addEventListener('webglcontextlost', lost);
      resize(); canvas.classList.add('is-ready');
      cleanup = () => {
        gsap.ticker.remove(tick); ro.disconnect(); io.disconnect(); st.kill();
        window.removeEventListener('pointermove', move); canvas.removeEventListener('webglcontextlost', lost);
        scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { Object.values(m).forEach((v) => v?.isTexture && v.dispose()); m.dispose(); }); });
        pmrem.dispose(); renderer.dispose();
      };
    })().catch((err) => console.error('[gl-model]', err));
    return () => { dead = true; cleanup(); };
  },
};
