# 015 — Grow the lamplight pool with `scale`, not a repainted gradient

- **Status**: REVERTED (2026-12-10) — applied and measured, then restored. With the pool scaled (and correctly centred), paint during two brightness steps was 111 ms and 135 ms against a 108 ms baseline (headless Chrome, software rendering): no gain, so the plan's own rule said revert. Worth re-measuring on a real phone GPU before trying again.
- **Commit**: n/a (project is not a git repository; written 2026-12-10)
- **Severity**: LOW
- **Category**: Performance
- **Estimated scope**: 2 files (`site/styles.css`, `site/js/lamplight.js`), ~15 lines
- **Measure before you keep it**: this is a performance change whose payoff depends on the device. Keep it only if step 6 shows less paint.

## Problem

While the lamp is lit, a fixed full-page layer (`.lamplight`, 320vmax square, `mix-blend-mode: soft-light`) draws a pool of
light. Each brightness step transitions two registered custom properties for 600ms. `--reach` multiplies every gradient
stop, so the whole gradient is re-rasterized on every frame of that transition.

```css
/* site/styles.css:1298-1316 — current (excerpt) */
.lamplight {
  position: fixed;
  left: 0; top: 0;
  z-index: 50;
  width: 320vmax; height: 320vmax;
  margin: -160vmax 0 0 -160vmax;
  pointer-events: none;
  mix-blend-mode: soft-light;
  background: radial-gradient(
    circle closest-side,
    rgb(216 255 104 / 0.13) 0,
    rgb(216 255 104 / 0.055) calc(150px * var(--reach)),
    rgb(4 9 6 / 0) calc(290px * var(--reach)),
    rgb(4 9 6 / calc(0.22 * var(--dim))) calc(475px * var(--reach)),
    rgb(4 9 6 / calc(0.4 * var(--dim))) calc(775px * var(--reach))    /* soft-light halves the dimming, … */
  );
  opacity: 0;
  visibility: hidden;
  transition: opacity 400ms var(--ease-out), visibility 0s 400ms, --reach 600ms var(--ease-out), --dim 600ms var(--ease-out);
}
/* site/styles.css:1323-1325 — current */
.lamplight { --reach: 1; --dim: 1; }
html:has([data-photo-spin][data-glow-level="2"]) .lamplight { --reach: 1.3; --dim: 0.7; }
html:has([data-photo-spin][data-glow-level="3"]) .lamplight { --reach: 1.65; --dim: 0.4; }
/* site/styles.css:1330 — current (inside html.is-night:has([data-photo-spin].is-glowing) .lamplight) */
  transition: opacity 900ms var(--ease-out) 450ms, visibility 0s, --reach 600ms var(--ease-out), --dim 600ms var(--ease-out);
```

```js
// site/js/lamplight.js:27 — current: the pool is positioned with `transform`
const place = () => { light.style.transform = `translate3d(${x}px, ${y}px, 0)`; };
```

## Target

Every stop is a multiple of `--reach`, so scaling the element by the same factor draws an identical pool. Use the individual
`scale` property (composited) for the reach, and position with the individual `translate` property, so the scale happens
around the pool's centre. `transform` must not be used: with `transform: translate3d(...)` plus `scale`, the browser would
scale the translation too and the pool would drift away from the pointer.

```css
/* target */
.lamplight {
  /* …unchanged properties… */
  background: radial-gradient(
    circle closest-side,
    rgb(216 255 104 / 0.13) 0,
    rgb(216 255 104 / 0.055) 150px,
    rgb(4 9 6 / 0) 290px,
    rgb(4 9 6 / calc(0.22 * var(--dim))) 475px,
    rgb(4 9 6 / calc(0.4 * var(--dim))) 775px    /* keep the existing comment */
  );
  scale: 1;
  transition: opacity 400ms var(--ease-out), visibility 0s 400ms, scale 600ms var(--ease-out), --dim 600ms var(--ease-out);
}
.lamplight { --dim: 1; }
html:has([data-photo-spin][data-glow-level="2"]) .lamplight { scale: 1.3; --dim: 0.7; }
html:has([data-photo-spin][data-glow-level="3"]) .lamplight { scale: 1.65; --dim: 0.4; }
/* in the html.is-night:has(...) .lamplight rule */
  transition: opacity 900ms var(--ease-out) 450ms, visibility 0s, scale 600ms var(--ease-out), --dim 600ms var(--ease-out);
```

```js
// target, site/js/lamplight.js:27
const place = () => { light.style.translate = `${x}px ${y}px`; };
```

## Repo conventions to follow

- The `--reach` comment block above these rules (`site/styles.css:1318-1320`) explains why a brighter lamp widens the
  pool; keep it, and change its wording from "the pool widens" only if it mentions `--reach` by name.
- `--dim` stays a registered custom property (`@property --dim`, `site/styles.css:1322`).

## Steps

1. `site/styles.css`, `.lamplight` background: remove `calc(` … `* var(--reach))` from the four stops so they read `150px`, `290px`, `475px`, `775px` (see Target). Keep the `--dim` calcs.
2. `site/styles.css:1316`: in the transition list, replace `--reach 600ms var(--ease-out)` with `scale 600ms var(--ease-out)`. Add `scale: 1;` as a property of `.lamplight`.
3. `site/styles.css:1323-1325`: replace with the three Target lines (`--reach` removed, `scale` added).
4. `site/styles.css:1330`: replace `--reach 600ms var(--ease-out)` with `scale 600ms var(--ease-out)`.
5. Delete the `@property --reach { … }` registration (`site/styles.css:1321`) — but only after `grep -n "\-\-reach" site/styles.css site/js/*.js` shows no other users. If something else uses it, STOP and report.
6. `site/js/lamplight.js:27`: replace the `place` line with the Target line. Then `grep -n "style.transform" site/js/lamplight.js` — it must return nothing. If another line sets `light.style.transform`, STOP and report.

## Boundaries

- Do NOT change the pool's colours, opacity timings, or the JS follow logic (`FOLLOW`, `step`, focus handling).
- Do NOT touch `.lamplight` rules for print, forced colours or `prefers-contrast` (`site/styles.css:1333-1336`).
- If a step doesn't match, STOP and report.

## Verification

- **Mechanical**: `node --check site/js/lamplight.js` prints nothing; no console errors after serving the site.
- **Measure** (keep or revert): in Chrome DevTools → Performance, record clicking the hero pill from Low to Mid to High, before and after
  the change. Keep the change only if "Paint" time during the 600ms steps is lower afterwards. Otherwise restore both files.
- **Feel check**: serve the site, switch the lamp on, move the mouse around.
  - The pool stays centred on the pointer at Low, Mid and High (it must not drift toward a corner as it grows).
  - Stepping Low → Mid → High widens the pool smoothly, exactly as before.
  - Emulate reduced motion: the pool sits still in the middle of the screen and still widens with the level.
  - Tab through links while lit: the pool still follows keyboard focus.
- **Done when**: the pool looks identical to before at every level and the paint measurement improved.
