# 001 — Stop the lamp growing when the pointer is over the hero

- **Status**: DONE (2026-12-09)
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: MEDIUM
- **Category**: Purpose & frequency
- **Estimated scope**: 1 file, delete 2 lines

## Problem

The hero used to show a static photo with a slow hover zoom. The hero is now a 360° photo spin (`<img class="spin-frame">` inside `.hero-media`), and the old rule still matches it. `.hero-media:hover img` (specificity 0,2,1) beats `.hero-media .spin-frame` (0,2,0), so the lamp swells 2.5% over 1 second every time the pointer enters — including while the visitor is dragging it to spin. A drag target must not change size under the finger.

```css
/* site/styles.css:158-167 — current */
.hero-media img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 67% center;
  transition: transform 1000ms cubic-bezier(.4, 0, .2, 1);
}
.hero-media:hover img { transform: scale(1.025); }
```

## Target

```css
.hero-media img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 67% center;
}
/* (the .hero-media:hover img rule is gone) */
```

## Steps

1. In `site/styles.css`, delete the line `  transition: transform 1000ms cubic-bezier(.4, 0, .2, 1);` inside `.hero-media img`.
2. Delete the whole line `.hero-media:hover img { transform: scale(1.025); }`.

## Boundaries

- Do NOT touch `.hero-media .spin-frame` (its `filter` drives the glow).
- Do NOT change any other hover zoom (`.zoom`) — plan 003 gates those.
- If the code differs, STOP and report.

## Verification

- **Mechanical**: `grep -n "hero-media:hover" site/styles.css` returns nothing.
- **Feel check**: open http://localhost:5173, move the pointer onto the lamp and wait 2 s: it must not change size. Drag to spin: the lamp stays the same size throughout. Click it: the glow still works.
- **Done when**: both lines are gone and the lamp never scales on hover.
