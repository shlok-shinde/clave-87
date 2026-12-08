import { boot } from './core/boot.js';
import { scenes } from './scenes.js';
import { playables } from './playables.js';
import reveal from './modules/reveal.js';
import scene from './modules/scene.js';
import sound from './modules/sound.js';
import playable from './modules/playable.js';
import { counter, magnetic, roll, header, seams, cursor, motionToggle } from './modules/small.js';
import { inlineSvgs, page } from './page.js';

// Drawings live once in assets/drawings/*.svg; inline them so scenes can move their parts.
await inlineSvgs();
page();
boot({
  scenes,
  playables,
  modules: [sound, playable, roll, header, seams, motionToggle, scene, reveal, counter, magnetic, cursor],
});
