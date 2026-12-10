# 014 — Fold hand-typed curves into the shared easing tokens

- **Status**: DONE (2026-12-10)
- **Commit**: n/a (project is not a git repository; written 2026-12-10)
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 2 files (`site/styles.css`, `site/js/photo-spin.js`), ~8 lines

## Problem

The page has two easing tokens, but several curves are typed by hand and nearly duplicate them:

```css
/* site/styles.css:10-15 — current tokens */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);       /* strong ease-out for UI */
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);   /* strong ease-in-out for on-screen movement */

/* site/styles.css:268 — current: almost exactly --ease-out */
  transition: --g 0.9s cubic-bezier(0.22, 1, 0.36, 1);   /* quick bloom, slow settle, like a bulb warming */

/* site/styles.css:1258 — current: the same curve as photo-spin.js:271, typed twice */
      animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
```

```js
// site/js/photo-spin.js:72 and :74 — current: a weaker press curve than the page's --ease-out
  const squeeze = () => press(1, { duration: 140, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' });
  const letGo = () => press(0, { duration: 160, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' });   // it became a drag
// site/js/photo-spin.js:271 — current
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',   // exponential ease-out: fast spill, long settle
```

## Target

- A third token, `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);`, for the long "light spreading" moments.
- `--g` uses `var(--ease-out)`; the room glow uses `var(--ease-out-expo)`.
- In `photo-spin.js`, two named constants mirror the CSS tokens (WAAPI's `easing` cannot read CSS variables):

```js
// target, near the top of init() in site/js/photo-spin.js
  // the same curves as the CSS tokens --ease-out and --ease-out-expo (styles.css :root)
  const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const EASE_OUT_EXPO = 'cubic-bezier(0.16, 1, 0.3, 1)';
```

## Repo conventions to follow

- Tokens live in `:root` at the top of `site/styles.css` (lines 10-15), one per line with a trailing comment.
- The inline script in `site/index.html:296` already uses the literal `'cubic-bezier(0.23, 1, 0.32, 1)'` for WAAPI — the same value as `EASE_OUT`.

## Steps

1. `site/styles.css`, `:root`: directly after the `--ease-in-out` line, add
   `  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);   /* long spill: light spreading, night falling */`
2. `site/styles.css:268`: change `transition: --g 0.9s cubic-bezier(0.22, 1, 0.36, 1);` to `transition: --g 900ms var(--ease-out);` (keep the trailing comment).
3. `site/styles.css:1258`: change `animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);` to `animation-timing-function: var(--ease-out-expo);`.
4. `site/js/photo-spin.js`: directly after the line `const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;` (inside `init`), add the two constants from Target with their comment.
5. `site/js/photo-spin.js:72` and `:74`: replace `'cubic-bezier(0.33, 1, 0.68, 1)'` with `EASE_OUT` in both lines (no quotes).
6. `site/js/photo-spin.js:271`: replace `'cubic-bezier(0.16, 1, 0.3, 1)'` with `EASE_OUT_EXPO` (no quotes); keep the comment.

## Boundaries

- Do NOT change the light-wave curves in `photo-spin.js` (`cubic-bezier(0.3, 0.55, 0.35, 1)` and `cubic-bezier(0.65, 0, 0.35, 1)`): they were tuned frame by frame.
- Do NOT change the spring (`SPRING`), the `tap-pulse` curve (`site/styles.css:402`), or the room-dark curve (`site/styles.css:1250`, a deliberate slow start).
- Do NOT change any duration.
- If a line doesn't match, STOP and report.

## Verification

- **Mechanical**: `node --check site/js/photo-spin.js` prints nothing. `grep -n "0.33, 1, 0.68, 1\|0.22, 1, 0.36, 1" site/styles.css site/js/photo-spin.js` returns only `styles.css:402` (tap-pulse).
- **Feel check**: serve the site; press and hold the lamp photo in the hero, then release.
  - The squash lands a touch faster and crisper than before; the spring-back is unchanged.
  - Tap the lamp: the brightness still blooms quickly and settles slowly; night still spreads from the tap.
  - Scroll to "Find its corner" while lit: the room glow still blooms from the lamp.
- **Done when**: steps 1-6 are applied and the checks pass.
