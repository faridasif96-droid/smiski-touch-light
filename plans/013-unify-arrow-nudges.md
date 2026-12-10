# 013 — Give the three hover arrows one timing

- **Status**: DONE (2026-12-10)
- **Commit**: n/a (project is not a git repository; written 2026-12-10)
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 1 file (`site/styles.css`), 3 lines

## Problem

Three arrows nudge on hover — the round arrow in the header, the arrow in "See the glow ↓", and the
arrow in "Back to the light ↑" — and each uses a different timing. They are the same gesture and
should feel identical.

```css
/* site/styles.css:157 — current (inside .nav-arrow) */
  transition: transform 150ms ease;
/* site/styles.css:459 — current */
.hero-cta-arrow { display: inline-block; transition: transform 150ms ease; }
/* site/styles.css:795 — current */
.life-back-arrow { display: inline-block; transition: transform 200ms var(--ease-out); }
```

## Target

All three use `transform 160ms var(--ease-out)`, the same value the page's press feedback uses.

```css
/* target */
  transition: transform 160ms var(--ease-out);                                     /* .nav-arrow */
.hero-cta-arrow { display: inline-block; transition: transform 160ms var(--ease-out); }
.life-back-arrow { display: inline-block; transition: transform 160ms var(--ease-out); }
```

## Repo conventions to follow

- `--ease-out: cubic-bezier(0.23, 1, 0.32, 1);` lives in `:root` (`site/styles.css:13`).
- Exemplar: the press feedback on `.hero-cta` uses `transition: transform 160ms var(--ease-out);` (`site/styles.css:457`).

## Steps

1. `site/styles.css:157`: change `transition: transform 150ms ease;` to `transition: transform 160ms var(--ease-out);`.
2. `site/styles.css:459`: change `transition: transform 150ms ease;` to `transition: transform 160ms var(--ease-out);`.
3. `site/styles.css:795`: change `transition: transform 200ms var(--ease-out);` to `transition: transform 160ms var(--ease-out);`.

## Boundaries

- Do NOT change the hover distances (`translateY(-0.25rem)`, `0.25rem`, `-0.2rem` at `site/styles.css:96-99`).
- Do NOT touch `.nav-link::after` (the underline, line 145).
- If a line doesn't match, STOP and report.

## Verification

- **Mechanical**: `grep -n "transform 150ms ease" site/styles.css` returns nothing.
- **Feel check** (desktop, real mouse): hover the header's round arrow, then "See the glow ↓", then "Back to the light ↑" in the footer.
  - All three nudge with the same snap and settle.
  - With reduced motion emulated, none of them move (existing rule at `site/styles.css:1066-1077`).
- **Done when**: the three rules read exactly as in Target.
