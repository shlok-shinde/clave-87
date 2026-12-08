# Clave 87 — concept product site

Live: https://shlok-shinde.github.io/clave-87/

A fictional tenkeyless mechanical keyboard, built as a portfolio piece. The page is one keystroke:
scroll is key travel (0.0 mm at the top, 4.0 mm at the close).

## Routes
- `/` — the story: hero, the keystroke scene (plus "The Clave key": F13 remap playable) (switch section + force curve + ms timecode), FIG. 3
  dimension lines over the photograph, the exploded stack, details, the Sound Lab (playable, synthesized
  in the browser), test log, order slip, notes, close.
- `/drawings/` — drawing set (GA, switch section, exploded, case section, concept sketch) with an ink/pencil toggle.
- `/order/` — configurator; the price adds up from the parts, "Email this build" opens a mailto.
- `404.html`

## Run
```
python3 -m http.server 8787
```
then open http://localhost:8787 (modules don't run from file://). Any static host works
(Netlify, Vercel, GitHub Pages; `404.html` uses root paths).

## Files
- `tools/draw.mjs` regenerates `assets/drawings/*.svg` from dimensions (`node tools/draw.mjs`).
- `assets/img/` WebP at 2400/1200/640; `board-cut-*.webp` is the hero cut-out.
- `storyboard.md`, `trends.md` — concept and references.

## Credits
All photographs: JL Cabrera (@thekidph) on Unsplash, one studio session, Unsplash License.
The real board is a custom keyboard; no maker's badge appears on the page. Clave 87 is fictional.
