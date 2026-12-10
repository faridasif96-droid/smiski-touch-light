# 005 — Give the buttons a press

- **Status**: DONE (2026-12-09)
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: LOW
- **Category**: Physicality & origin
- **Estimated scope**: 1 file, ~10 lines
- **Depends on**: 006 (`--ease-out`), 002 (`.mode-button` transform transition)

## Problem

The three most-pressed controls give no physical response when pressed, which feels flat on touch screens:

- `.mode-button` (Low / Mid / High), `site/styles.css:503`
- `.hero-status` (the "Glow off" pill in the hero), `site/styles.css:297-302`:
  ```css
  .hero-status { cursor: pointer; border: 0; font-family: inherit; transition: background-color 250ms ease; }
  ```
- `.hero-cta` ("Tap into it"), `site/styles.css:369`, which has no transition.

At ≥640px `.mode-button.is-active` already uses `transform: translateX(0.5rem)` (`site/styles.css:827`), so its press must keep that translate.

## Target

```css
/* press feedback: a small, quick squeeze */
.hero-status,
.hero-cta { transition: background-color 250ms ease, transform 160ms var(--ease-out); }
.mode-button:active,
.hero-status:active,
.hero-cta:active { transform: scale(0.97); }
```

and inside the existing `@media (min-width: 640px)` block, right after line 827:

```css
  .mode-button.is-active:active { transform: translateX(0.5rem) scale(0.97); }
```

`.mode-button` gets its `transform 160ms var(--ease-out)` from plan 002.

## Steps

1. Replace `.hero-status`'s `transition: background-color 250ms ease;` with `transition: background-color 250ms ease, transform 160ms var(--ease-out);`.
2. Add `transition: transform 160ms var(--ease-out);` to `.hero-cta`.
3. Add the `:active` rule from Target right after the `.mode-meter` rule (around line 525).
4. Add the `.mode-button.is-active:active` line inside the 640px media block after line 827.

## Boundaries

- Keep the scale between 0.95 and 0.98; use exactly 0.97.
- Do NOT add press feedback to the hero spin stage (it is a drag surface).

## Verification

- **Feel check**: press and hold each button: it shrinks slightly at once and springs back on release. On a wide window, pressing the selected Low/Mid/High button keeps it shifted right while squeezing (no jump left). DevTools Animations at 10%: the squeeze lasts ~160 ms.
- **Done when**: all three controls squeeze on press.
