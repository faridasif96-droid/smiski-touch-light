# 010 — Add a one-time hero entrance on load

- **Status**: DONE (2026-12-09)
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: LOW (missed opportunity)
- **Category**: Missed opportunities / Cohesion (stagger)
- **Estimated scope**: 1 file (`site/styles.css`), ~25 lines
- **Depends on**: 006 (`--ease-out`)

## Problem

The hero appears all at once. This is the first and only time a visitor sees it, a rare moment where a little delight is allowed. The hero markup (`site/index.html`, inside `.hero-card`):

```html
<div class="hero-media hero-viewer" data-photo-spin ...>
  <div class="spin-stage" data-spin-stage ...> ... </div>
  ...
</div>
<div class="hero-copy">
  <div class="hero-copy-top">
    <p class="hero-kicker">A tiny daydreamer with a very bright idea</p>
  </div>
  <div class="hero-headline">
    <p class="hero-lede">The SMISKI Touch Light, your new favorite night owl.</p>
    <h1 class="font-display">Little<br />light.<br /><span class="lime">Big mood.</span></h1>
  </div>
  <div class="hero-foot"> ...stats, blurb, "Tap into it" link... </div>
</div>
```

None of `.spin-stage`, `.hero-kicker`, `.hero-lede`, `.hero-headline h1`, `.hero-foot` currently set `transform` or `animation` (check with grep before starting; if any does, STOP and report).

## Target

One entrance per container, non-uniform delays, never blocking interaction. Append to the end of `site/styles.css`:

```css
/* ---------- Hero entrance (plays once on load) ---------- */
@keyframes hero-rise { from { opacity: 0; transform: translateY(1rem); } }
@keyframes hero-settle { from { opacity: 0; transform: scale(0.96); } }
@keyframes hero-fade { from { opacity: 0; } }

.spin-stage { animation: hero-settle 900ms var(--ease-out) both; }
.hero-kicker,
.hero-lede,
.hero-headline h1,
.hero-foot { animation: hero-rise 700ms var(--ease-out) both; }
.hero-kicker { animation-delay: 80ms; }
.hero-lede { animation-delay: 140ms; }
.hero-headline h1 { animation-delay: 210ms; }
.hero-foot { animation-delay: 320ms; }

@media (prefers-reduced-motion: reduce) {
  .spin-stage,
  .hero-kicker,
  .hero-lede,
  .hero-headline h1,
  .hero-foot { animation-name: hero-fade; }
}
```

Keyframes are fine here: the entrance runs once and is never interrupted. `both` fill keeps elements hidden only during their short delay (max 320 ms), so nothing blocks clicks for long.

## Steps

1. Grep `site/styles.css` for `.spin-stage`, `.hero-kicker`, `.hero-lede`, `.hero-headline h1`, `.hero-foot` and confirm none sets `transform` or `animation`.
2. Append the Target block to the end of `site/styles.css`.

## Boundaries

- Do NOT animate `.hero-media` itself or the nav.
- Do NOT add JavaScript.
- Do NOT add per-letter or per-line splitting.

## Verification

- **Feel check**: hard-reload http://localhost:5173 several times. The lamp fades up and settles from slightly smaller; the kicker, lede, headline and footer rise in quick succession. The whole entrance is finished within about 1 s. Clicking or dragging the lamp during the entrance works immediately. DevTools Animations at 10%: delays read 80 / 140 / 210 / 320 ms.
- With reduced motion emulated: everything fades in without moving.
- Scrolling down and back up does NOT replay it.
- **Done when**: the entrance plays once per load as described.
