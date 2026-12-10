# 007 — Reduced motion: drop movement, keep the fades

- **Status**: DONE (2026-12-09)
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: LOW
- **Category**: Accessibility
- **Estimated scope**: 1 file, ~15 lines
- **Run after**: 003, 005, 010, 011 (it lists their moving rules)

## Problem

The reduced-motion block makes every transition and animation instant, so visitors who ask for less motion also lose helpful fades: the Low/Mid/High photo crossfade, the hero lamp's glow fading up, colour changes on buttons. Reduced motion should mean fewer and gentler, not zero.

```css
/* site/styles.css:885-891 — current */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
/* site/styles.css:283-286 — current */
@media (prefers-reduced-motion: reduce) {
  .hero-viewer { transition: none; }
  .is-glowing .spin-glow { animation: none; }
}
```

## Target

Replace the global block with one that removes only movement:

```css
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  /* no zooms, lifts, slides or squeezes; colour and opacity fades stay */
  .zoom:hover img,
  .nav-arrow:hover,
  .hero-cta:hover .hero-cta-arrow,
  .mode-button:active,
  .hero-status:active,
  .hero-cta:active,
  .mode-button.is-active,
  .mode-button.is-active:hover,
  .mode-button.is-active:active { transform: none; }
  .nav-link::after { transition: none; }
}
```

and in the block at lines 283-286, delete only `.hero-viewer { transition: none; }` so the glow still fades (it is brightness and colour, not movement). Keep `.is-glowing .spin-glow { animation: none; }`.

Plans 010 and 011 add their own reduced-motion variants (opacity only); keep those.

## Steps

1. Replace the block at lines 885-891 with the Target block. Selectors need enough specificity: if `.mode-button.is-active` still slides in the 640px query, add `!important` to `transform: none` in this block only.
2. Delete `.hero-viewer { transition: none; }` from the block at lines 283-286.

## Boundaries

- Do NOT change `site/js/photo-spin.js` — it already skips auto-turn and the circular night reveal when reduced motion is on.

## Verification

- **Feel check**: DevTools → Rendering → Emulate `prefers-reduced-motion: reduce`, reload. Hover photos: no zoom. Click Low/Mid/High: the photo still crossfades and the selected button changes colour but does not slide. Click the hero lamp: the glow fades up (no circular reveal, no breathing). Nav links still change on hover without the underline drawing.
- **Done when**: no `0.01ms !important` remains and the checks above hold.
