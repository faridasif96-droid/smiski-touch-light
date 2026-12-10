# 012 — Fade the picker's glow instead of animating box-shadow

- **Status**: DONE (2026-12-10)
- **Commit**: n/a (project is not a git repository; written 2026-12-10)
- **Severity**: MEDIUM
- **Category**: Performance
- **Estimated scope**: 2 files (`site/styles.css`, `site/index.html`), ~30 lines

## Problem

In the "Pick your kind of glow" section, every brightness pick (Off / Low / Mid / High) sets an
inline `box-shadow` on two elements, and both transition it. The browser repaints a large blurred
shadow (up to `110px` blur, `45px` spread) on every frame for 500–700ms.

```html
<!-- site/index.html:117-119 — current -->
<div class="glow-halo" data-glow></div>
<div class="glow-ring"></div>
<div class="glow-orb is-off" data-glow>
```

```js
// site/index.html:277-282 — current (inside the inline <script>)
const modes = [
  { name: 'Off',  level: '00', description: 'Resting in the dark until you tap.', glow: '0 0 0 0 rgba(204, 255, 77, 0)' },
  { name: 'Low',  level: '01', description: 'A soft glow for winding down.',     glow: '0 0 55px 18px rgba(204, 255, 77, .16)' },
  { name: 'Mid',  level: '02', description: 'Cozy light for late-night reading.', glow: '0 0 80px 30px rgba(204, 255, 77, .3)' },
  { name: 'High', level: '03', description: 'A bright little room companion.',    glow: '0 0 110px 45px rgba(204, 255, 77, .48)' },
];
// site/index.html:302 — current (inside setMode)
document.querySelectorAll('[data-glow]').forEach(el => { el.style.boxShadow = mode.glow; });
```

```css
/* site/styles.css:489-495 — current */
.glow-halo {
  position: absolute;
  width: 60%; height: 60%;
  border-radius: 999px;
  background: rgba(216, 255, 104, 0.05);
  transition: box-shadow 700ms var(--ease-out);
}
/* site/styles.css:502-509 — current */
.glow-orb {
  position: relative;
  aspect-ratio: 1 / 1;
  width: 82%;
  overflow: hidden;
  border-radius: 999px;
  transition: box-shadow 500ms var(--ease-out);
}
```

## Target

Draw the brightest glow once, on a `::after` layer of `.glow-halo`, and step only its `opacity`
and a small `scale` per level. Both are composited, so nothing repaints. The orb stops carrying
a shadow; the halo carries the whole glow.

```css
/* target */
.glow-halo {
  position: absolute;
  width: 60%; height: 60%;
  border-radius: 999px;
  background: rgba(216, 255, 104, 0.05);
}
/* the brightest glow, drawn once; each level only fades and sizes it (no repaint) */
.glow-halo::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: 0 0 110px 45px rgba(204, 255, 77, 0.48);
  opacity: 0;
  transform: scale(0.85);
  transition: opacity 400ms var(--ease-out), transform 400ms var(--ease-out);
}
.glow-halo[data-halo="1"]::after { opacity: 0.33; transform: scale(0.9); }
.glow-halo[data-halo="2"]::after { opacity: 0.62; transform: scale(0.95); }
.glow-halo[data-halo="3"]::after { opacity: 1; transform: scale(1); }
@media (prefers-reduced-motion: reduce) {
  .glow-halo::after { transform: none !important; }   /* keep the fade, drop the size change */
}
@media (forced-colors: active) {
  .glow-halo::after { display: none; }
}
.glow-orb {
  position: relative;
  aspect-ratio: 1 / 1;
  width: 82%;
  overflow: hidden;
  border-radius: 999px;
}
```

## Repo conventions to follow

- Easing token `--ease-out: cubic-bezier(0.23, 1, 0.32, 1);` already exists in `:root` (`site/styles.css:13`).
- Reduced-motion and forced-colors rules sit right next to the rule they adjust, as in
  `site/styles.css:329-332` (`.is-glowing .spin-glow` and its reduced-motion override).

## Steps

1. `site/index.html:119`: change `<div class="glow-orb is-off" data-glow>` to `<div class="glow-orb is-off">`
   (remove only the `data-glow` attribute). Leave line 117 (`.glow-halo` with `data-glow`) as it is.
2. `site/index.html`, the `modes` array (lines 277-281): delete the `glow: '…'` property from all
   four entries. Change nothing else in those lines.
3. `site/index.html:302`: replace
   `document.querySelectorAll('[data-glow]').forEach(el => { el.style.boxShadow = mode.glow; });`
   with
   `document.querySelectorAll('[data-glow]').forEach(el => { el.dataset.halo = index; });`
4. `site/styles.css:489-495`: replace the `.glow-halo` block with the target `.glow-halo` block plus the
   `::after`, `[data-halo]`, reduced-motion and forced-colors rules shown above.
5. `site/styles.css:502-509`: delete the line `transition: box-shadow 500ms var(--ease-out);` from `.glow-orb`.

## Boundaries

- Do NOT touch `.glow-ring`, `.glow-img`, the buttons or the readout.
- Do NOT change the `.glow-orb` rules at `site/styles.css:940` and `:985` (responsive sizes).
- Do NOT add dependencies.
- If a step doesn't match the code you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: serve with `python -m http.server 5173 --directory site`; the browser console shows no errors.
  `grep -n "boxShadow" site/index.html` returns nothing.
- **Feel check**: open http://localhost:5173, scroll to "Pick your kind of glow", click Off → Low → Mid → High → Off.
  - The glow grows and fades smoothly with each step; it never flashes or jumps.
  - At High the glow visibly hugs the orb's edge, as before. If it now starts noticeably inside
    the orb's edge, raise the spread in `.glow-halo::after` from `45px` to `65px` and check again.
  - Clicking quickly through all four levels never restarts the glow from zero (transitions retarget).
  - DevTools → Rendering → Paint flashing: clicking a level no longer flashes the glow area green.
  - DevTools → Rendering → emulate `prefers-reduced-motion: reduce`: the glow still fades between levels,
    without changing size.
- **Done when**: no `box-shadow` transition remains on `.glow-halo` or `.glow-orb`, and paint flashing shows no
  repaint around the orb during a level change.
