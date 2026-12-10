# 004 — Make the glow "breathing" loop cheap to draw

- **Status**: DONE (2026-12-09)
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: MEDIUM
- **Category**: Performance
- **Estimated scope**: 1 file, 2 lines

## Problem

While the hero lamp is lit, an infinite loop animates `filter: brightness()` on `.spin-glow`, a full-size layer of three radial gradients with `mix-blend-mode: screen`. Animating `filter` repaints that whole layer on every frame for as long as the lamp is on.

```css
/* site/styles.css:278-282 — current */
@keyframes glow-breathe {
  0%, 100% { transform: scale(1); filter: brightness(1); }
  50% { transform: scale(1.04); filter: brightness(1.12); }
}
.is-glowing .spin-glow { animation: glow-breathe 4.5s ease-in-out infinite; }
```

`opacity` can't be used instead: `.spin-glow` already sets `opacity: var(--g)` (the glow level) and an animation would override it.

## Target

Transform only (composited, no repaint), with slightly more scale to keep the pulse visible:

```css
@keyframes glow-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
}
.is-glowing .spin-glow { animation: glow-breathe 4.5s ease-in-out infinite; }
```

`ease-in-out` stays: this is a constant looping movement, and the reduced-motion block at lines 283-286 already turns it off.

## Steps

1. Replace the two keyframe lines with the Target keyframes. Leave the `.is-glowing .spin-glow` line unchanged.

## Boundaries

- Do NOT touch `.spin-glow`'s `opacity: var(--g)` or its gradients.
- Do NOT add `will-change`.

## Verification

- **Mechanical**: `grep -n "brightness(1.12)" site/styles.css` returns nothing.
- **Feel check**: open http://localhost:5173, click the lamp to High and watch 10 s: the bloom swells and settles gently. DevTools → Rendering → Paint flashing: the glow area should not flash green every frame while idle-lit. If the pulse now reads too weak, raise 1.06 to 1.08 at most; never re-add `filter`.
- **Done when**: the keyframes animate only `transform`.
