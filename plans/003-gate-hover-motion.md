# 003 — Only play hover motion on devices that can hover

- **Status**: DONE (2026-12-09)
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 1 file, move 6 rules into one media query

## Problem

On phones a tap fires `:hover`, and it sticks until the visitor taps elsewhere: a photo stays zoomed, the nav arrow stays lifted, the underline stays drawn. None of these hover-motion rules are gated:

```css
/* site/styles.css:84-86 */
.zoom:hover img { transform: scale(1.025); }
.zoom-more:hover img { transform: scale(1.035); }
.charge-figure.zoom:hover img { transform: scale(1.02); }
/* site/styles.css:134 */
.nav-link:hover::after { transform: scaleX(1); transform-origin: left; }
/* site/styles.css:145 */
.nav-arrow:hover { transform: translateY(-0.25rem); }
/* site/styles.css:382 */
.hero-cta:hover .hero-cta-arrow { transform: translateY(0.25rem); }
```

## Target

The same six rules, unchanged in content, moved into one block placed directly after line 86 (`.charge-figure.zoom:hover img …`):

```css
/* hover motion only where a real pointer hovers; a tap on a phone would leave it stuck */
@media (hover: hover) and (pointer: fine) {
  .zoom:hover img { transform: scale(1.025); }
  .zoom-more:hover img { transform: scale(1.035); }
  .charge-figure.zoom:hover img { transform: scale(1.02); }
  .nav-link:hover::after { transform: scaleX(1); transform-origin: left; }
  .nav-arrow:hover { transform: translateY(-0.25rem); }
  .hero-cta:hover .hero-cta-arrow { transform: translateY(0.25rem); }
}
```

Keep the base rules (`.zoom img { transition … }`, `.nav-link::after {…}`, `.nav-arrow {…}`, `.hero-cta-arrow {…}`) where they are.

## Steps

1. Delete the six `:hover` lines listed in Problem from their current places.
2. Insert the Target block right after where line 86 was.
3. Keep the source order: the block must come after `.zoom img`, which it does, and selectors are equal or higher specificity than their base rules.

## Boundaries

- Do NOT gate colour-only hovers (`.hero-status:hover`, `.life-back:hover`, `.footer-link:hover`, `.mode-button:hover` at ~826): colour changes don't move anything and are harmless if they stick.
- Do NOT touch `.mode-button.is-active:hover` (it is an active state, not hover motion).

## Verification

- **Mechanical**: `grep -n ":hover" site/styles.css` shows the six rules only inside the `@media (hover: hover) and (pointer: fine)` block.
- **Feel check**: desktop — every hover still zooms/lifts/draws as before. DevTools device toolbar → a phone preset (touch), reload, tap a lifestyle photo and the nav arrow: nothing zooms or lifts.
- **Done when**: no transform hover exists outside the media query.
