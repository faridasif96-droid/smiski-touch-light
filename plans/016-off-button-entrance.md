# 016 — Let the Off button appear instead of popping in

- **Status**: DONE (2026-12-10)
- **Commit**: n/a (project is not a git repository; written 2026-12-10)
- **Severity**: LOW (missed opportunity)
- **Category**: Missed opportunities
- **Estimated scope**: 1 file (`site/styles.css`), ~12 lines

## Problem

In the hero, when the lamp is switched on, an "Off" button appears beside the glow pill. It is shown by removing the
`hidden` attribute (`site/js/photo-spin.js`, `offButton.hidden = n === 0;`), so it teleports in at full size in the same
moment the page turns to night. Nothing tells the eye it belongs to the pill.

```html
<!-- site/index.html:64-68 — current -->
<button type="button" class="pill hero-status" data-glow-toggle> … </button>
<button type="button" class="pill hero-off" data-glow-off hidden>
```

```css
/* site/styles.css:360-378 — current (excerpt) */
.hero-off {
  position: relative;
  display: flex;
  …
  transition: background-color 200ms ease, border-color 200ms ease, transform 160ms var(--ease-out);
}
.hero-off[hidden] { display: none; }
.hero-off:active { transform: scale(0.97); }
```

## Target

On appearing, the button fades in from 96% size, growing out of its left edge (the side facing the pill), in 180ms.
Disappearing stays instant (an exit should be faster than an entrance, and the page is already switching to day).
Use `@starting-style` and the individual `scale` property, so the entrance never fights the `:active` press, which uses `transform`.

```css
/* target */
.hero-off {
  /* …unchanged properties… */
  transform-origin: left center;   /* it grows out of the side facing the pill */
  transition:
    background-color 200ms ease,
    border-color 200ms ease,
    transform 160ms var(--ease-out),
    opacity 180ms var(--ease-out),
    scale 180ms var(--ease-out);
}
@starting-style {
  .hero-off { opacity: 0; }
}
@media (prefers-reduced-motion: no-preference) {
  @starting-style {
    .hero-off { scale: 0.96; }
  }
}
```

Browsers without `@starting-style` (Firefox before 129, Safari before 17.5) show the button instantly, as today.

## Repo conventions to follow

- `--ease-out: cubic-bezier(0.23, 1, 0.32, 1);` lives in `:root` (`site/styles.css:13`).
- Reduced motion keeps fades and drops movement; exemplar: the hero entrance swaps to `hero-fade` (`site/styles.css:1351-1356`).

## Steps

1. `site/styles.css`, the `.hero-off` block (starts at line 360): add `transform-origin: left center;` and replace its
   `transition:` line with the five-part transition from Target.
2. Directly after the `.hero-off[hidden] { display: none; }` line (`site/styles.css:375`), add the two `@starting-style`
   blocks from Target, exactly as written.

## Boundaries

- Do NOT change `site/js/photo-spin.js` or the markup.
- Do NOT animate the exit.
- Do NOT touch `.hero-status`.
- If a step doesn't match, STOP and report.

## Verification

- **Mechanical**: serve the site; no console errors.
- **Feel check**: open http://localhost:5173 in Chrome, click "Tap to glow".
  - "Off" fades in beside the pill, growing slightly out of its left edge; it does not slide.
  - DevTools → Animations panel at 10% speed: the entrance starts at about 96% size and 0 opacity and ends at 100% in 180ms.
  - Click "Off": it disappears at once.
  - Press and hold "Off": it still squeezes to 97% (the `:active` press is unaffected).
  - Emulate `prefers-reduced-motion: reduce`: it only fades in, with no size change.
- **Done when**: the entrance plays in Chrome and Safari 17.5+, and the press still works.
