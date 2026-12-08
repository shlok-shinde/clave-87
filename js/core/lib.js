// The one place the starter touches its libraries.
// CDN build (default): index.html loads GSAP + plugins + Lenis as classic <script defer> tags, which
// put them on window before this module runs.
// npm / Vite / Next / Astro: replace this file with
//   import gsap from 'gsap';
//   import { ScrollTrigger } from 'gsap/ScrollTrigger';
//   import { SplitText } from 'gsap/SplitText';
//   import { CustomEase } from 'gsap/CustomEase';
//   import { Flip } from 'gsap/Flip';
//   import Lenis from 'lenis';
//   export { gsap, ScrollTrigger, SplitText, CustomEase, Flip, Lenis };
// and nothing else changes.
const w = window;
if (!w.gsap) throw new Error('GSAP did not load: check the <script defer> tags in index.html.');
export const gsap = w.gsap;
export const ScrollTrigger = w.ScrollTrigger;
export const SplitText = w.SplitText;
export const CustomEase = w.CustomEase;
export const Flip = w.Flip;
export const Lenis = w.Lenis;
