# 006 — Add shared easing tokens and retune the photo zooms

- **Status**: DONE (2026-12-09)
- **Commit**: n/a (project is not a git repository; written 2026-12-09)
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 1 file (`site/styles.css`), ~10 lines
- **Run this plan first**: plans 001–005 and 007–011 use `var(--ease-out)`.

## Problem

There are no motion tokens. Six different curves are typed by hand, and the hover photo zooms use a material-style ease-in-out (`cubic-bezier(.4, 0, .2, 1)`) over 700 ms, which starts slowly and feels late on hover.

```css
/* site/styles.css:2-12 — current :root (no motion tokens) */
:root {
  --lime: #d8ff68;
  ...
  --font-display: 'DM Serif Display', serif;
}
/* site/styles.css:83 */
.zoom img { transition: transform 700ms cubic-bezier(.4, 0, .2, 1); }
/* site/styles.css:443 */
  transition: box-shadow 500ms cubic-bezier(.4, 0, .2, 1);
/* site/styles.css:452 */
  transition: opacity 500ms cubic-bezier(.4, 0, .2, 1);
```

## Target

```css
:root {
  /* ...existing tokens unchanged... */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);       /* strong ease-out for UI */
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);   /* strong ease-in-out for on-screen movement */
}
.zoom img { transition: transform 500ms var(--ease-out); }
/* .glow-orb */  transition: box-shadow 500ms var(--ease-out);
/* .glow-img */  transition: opacity 500ms var(--ease-out);
```

## Repo conventions to follow

- Tokens live in the `:root` block at the top of `site/styles.css` (`--lime`, `--ink`…). Put the two new lines at the end of that block.

## Steps

1. In `site/styles.css` `:root`, after `--font-display: 'DM Serif Display', serif;`, add the two `--ease-*` lines exactly as in Target.
2. Line 83: replace `transition: transform 700ms cubic-bezier(.4, 0, .2, 1);` with `transition: transform 500ms var(--ease-out);`.
3. In `.glow-orb` (around line 443) replace `cubic-bezier(.4, 0, .2, 1)` with `var(--ease-out)`, keeping 500ms.
4. In `.glow-img` (around line 452) replace `cubic-bezier(.4, 0, .2, 1)` with `var(--ease-out)`, keeping 500ms.

## Boundaries

- Do NOT change `.hero-viewer { transition: --g 0.9s cubic-bezier(0.22, 1, 0.36, 1); }` — that curve is a deliberate, commented "bulb warming" choice.
- Do NOT change the easing in `site/js/photo-spin.js` (the lights-out reveal is deliberately `cubic-bezier(0.16, 1, 0.3, 1)`).
- `.glow-halo` and `.hero-media img` are handled by plans 002 and 001; leave them.
- If the code differs from the excerpts, STOP and report.

## Verification

- **Mechanical**: `grep -n "cubic-bezier(.4, 0, .2, 1)" site/styles.css` returns only `.glow-halo` (if plan 002 is not done yet) and `.hero-media img` (if plan 001 is not done yet).
- **Feel check**: serve with `python -m http.server 5173 --directory site`, open http://localhost:5173. Hover the lifestyle photos: the zoom should start immediately and settle softly, not ease in. Click Low/Mid/High: the photo crossfade should feel quick to start.
- **Done when**: both tokens exist and steps 2–4 are applied.
