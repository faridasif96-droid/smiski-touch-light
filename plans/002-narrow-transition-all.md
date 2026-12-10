# 002 — Replace the two "animate everything" transitions

- **Status**: DONE (2026-12-09)
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: MEDIUM
- **Category**: Performance
- **Estimated scope**: 1 file, 2 declarations
- **Depends on**: 006 (`--ease-out` token)

## Problem

Two transitions animate every property that changes, so unintended properties (layout, colour of children, anything added later) animate too.

```css
/* site/styles.css:424-430 — current */
.glow-halo {
  position: absolute;
  width: 60%; height: 60%;
  border-radius: 999px;
  background: rgba(216, 255, 104, 0.05);
  transition: all 700ms cubic-bezier(.4, 0, .2, 1);
}
/* site/styles.css:503-516 — current (inside .mode-button) */
  transition: 250ms ease;
```

The only property JavaScript changes on `.glow-halo` is `box-shadow` (the inline script in `site/index.html` sets `el.style.boxShadow` on every `[data-glow]`). `.mode-button` changes `color`, `background-color`, `border-color`, `box-shadow` (on `.is-active`) and `transform` (`translateX(0.5rem)` on `.is-active` at ≥640px, `site/styles.css:827`).

## Target

```css
.glow-halo {
  ...
  transition: box-shadow 700ms var(--ease-out);
}
.mode-button {
  ...
  transition:
    color 200ms var(--ease-out),
    background-color 200ms var(--ease-out),
    border-color 200ms var(--ease-out),
    box-shadow 200ms var(--ease-out),
    transform 160ms var(--ease-out);
}
```

## Steps

1. In `.glow-halo`, replace `transition: all 700ms cubic-bezier(.4, 0, .2, 1);` with `transition: box-shadow 700ms var(--ease-out);`.
2. In `.mode-button`, replace `transition: 250ms ease;` with the five-property transition from Target.

## Boundaries

- Do NOT change any other declarations in these rules.
- If `--ease-out` is not defined in `:root`, STOP: run plan 006 first.

## Verification

- **Mechanical**: `grep -nE "transition: (all|[0-9]+ms ease;)" site/styles.css` returns nothing.
- **Feel check**: open http://localhost:5173#glow and click Low → High → Low quickly. The halo glow grows and shrinks smoothly and reverses mid-way without jumping. The selected button fills with lime crisply (about 0.2 s) and, on a wide window, slides right without lag. DevTools → Animations at 10%: only colour, border, shadow and transform animate.
- **Done when**: neither rule uses `all` or a bare duration.
