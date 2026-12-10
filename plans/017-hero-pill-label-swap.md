# 017 — Rise the hero pill's label in, like the picker readout

- **Status**: DONE (2026-12-10)
- **Commit**: n/a (project is not a git repository; written 2026-12-10)
- **Severity**: LOW (missed opportunity)
- **Category**: Missed opportunities / Cohesion
- **Estimated scope**: 2 files (`site/js/photo-spin.js`, `site/styles.css`), ~12 lines
- **Run after**: 014 (both edit `site/js/photo-spin.js`; 014 adds the `EASE_OUT` constant used here)

## Problem

The hero's glow pill is the page's most used control. Each tap swaps its label ("Tap to glow" → "Low glow · Mid next" →
"Mid glow · High next" → …) by setting `textContent`, so the words teleport. The brightness readout further down the page
already rises its new text in over 180ms; the two controls show the same lamp state but don't move alike.

```js
// site/js/photo-spin.js:294 — current (inside setLevel)
    label.textContent = pill;
```

```js
// site/index.html:291-297 — the existing readout swap to match (inline <script>)
  function swapIn(el) {
    el.animate(
      readoutReduce.matches
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'translateY(0.35rem)' }, { opacity: 1, transform: 'none' }],
      { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
    );
  }
```

```html
<!-- site/index.html:66 — the label is an inline span, so it cannot take a transform yet -->
            <span data-glow-label>Tap to glow</span>
```

## Target

When the level changes (not on the initial setup), the label rises 0.35rem and fades in over 180ms with
`cubic-bezier(0.23, 1, 0.32, 1)`. A newer tap cancels the running swap. With reduced motion, it only fades.

```js
// target, inside init() in site/js/photo-spin.js, next to the other consts near the top of setLevel's helpers
  let labelAnim = null;
  // the label's new words rise in, matching the brightness readout further down (index.html swapIn)
  function swapLabel(text, animate) {
    label.textContent = text;
    if (!animate) return;
    labelAnim?.cancel();
    labelAnim = label.animate(
      reduceMotion
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'translateY(0.35rem)' }, { opacity: 1, transform: 'none' }],
      { duration: 180, easing: EASE_OUT },
    );
  }

// target, replacing line 294 in setLevel
    swapLabel(pill, from !== 'init' && n !== level);
```

Note: inside `setLevel`, `level` is reassigned to `n` before line 294 (`level = n;`). So `n !== level` would always be
false at that point. Capture the old level first — see step 2.

```css
/* target, site/styles.css — after the .hero-status rule at line 197 */
.hero-status [data-glow-label] { display: inline-block; }   /* inline spans can't take a transform */
```

## Repo conventions to follow

- `reduceMotion` is already defined at the top of `init()` in `photo-spin.js`.
- `EASE_OUT` is added by plan 014. If 014 has not been run, STOP and run 014 first.
- The exemplar is `swapIn` in `site/index.html:291-297`; match its keyframes and duration exactly.

## Steps

1. `site/js/photo-spin.js`: directly above `function setLevel(`, add the `labelAnim` variable and the `swapLabel` function from Target.
2. In `setLevel`, at the very first line of the function body, add `const was = level;`. Then replace
   `label.textContent = pill;` (line 294) with `swapLabel(pill, from !== 'init' && n !== was);`.
3. `site/styles.css`: directly after the `.hero-status { … }` block that ends at line 197, add the `[data-glow-label]` rule from Target.

## Boundaries

- Do NOT change the pill's width behaviour, padding, or the `aria-label` handling in `setLevel`.
- Do NOT change `swapIn` in `site/index.html`.
- If a step doesn't match, STOP and report.

## Verification

- **Mechanical**: `node --check site/js/photo-spin.js` prints nothing; no console errors after serving.
- **Feel check**: tap the lamp photo or the pill repeatedly.
  - Each new label rises in quickly; tapping fast never shows two labels at once and never leaves the label invisible.
  - Scroll down and pick a level in "Pick your kind of glow": the readout there and the pill (scroll back up) move alike.
  - On page load, "Tap to glow" does not animate.
  - Emulate reduced motion: the label only fades.
  - With a screen reader, the pill's name still announces the new level (the `aria-label` on the photo is unchanged).
- **Done when**: the label swap plays on every level change except the first setup.
