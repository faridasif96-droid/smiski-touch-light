# 011 — Animate the brightness readout when the level changes

- **Status**: DONE (2026-12-09)
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: LOW (missed opportunity)
- **Category**: Missed opportunities (content swap that teleports)
- **Estimated scope**: 1 file (`site/index.html` inline script), ~12 lines

## Problem

In "Pick your kind of glow", choosing Low/Mid/High swaps the level name ("Mid"), its description and the big "02/03" number instantly, while the photo underneath crossfades. The text teleports.

```js
// site/index.html — inline <script> near the end, current
function setMode(index) {
  const mode = modes[index];
  document.querySelectorAll('[data-glow]').forEach(el => { el.style.boxShadow = mode.glow; });
  document.querySelectorAll('[data-level]').forEach(el => { el.textContent = mode.level; });
  document.querySelector('[data-name]').textContent = mode.name;
  document.querySelector('[data-desc]').textContent = mode.description;
  ...
}
```

Targets: `[data-name]` (`.glow-readout-name`), `[data-desc]` (`.glow-readout-desc`) and the big `.glow-level` number. `setMode(1)` runs on page load (must not animate) and also runs when the hero lamp changes level (via the `lamp-level` event; should animate).

## Target

A 180 ms fade-and-rise using the Web Animations API, only when the level actually changes:

```js
const readoutReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let currentMode = null;
function swapIn(el) {
  el.animate(
    readoutReduce.matches
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ opacity: 0, transform: 'translateY(0.35rem)' }, { opacity: 1, transform: 'none' }],
    { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
  );
}
```

and in `setMode`, after the text is set:

```js
  if (currentMode !== null && currentMode !== index) {
    [document.querySelector('[data-name]'), document.querySelector('[data-desc]'), document.querySelector('.glow-level')]
      .forEach(swapIn);
  }
  currentMode = index;
```

Restarting on rapid clicks is acceptable here: each click brings new text, so starting from zero is correct.

## Steps

1. In the inline script in `site/index.html`, add `readoutReduce`, `currentMode` and `swapIn` right after `const images = document.querySelectorAll('.glow-img');`.
2. Add the `if (currentMode …) … currentMode = index;` lines at the end of `setMode`, after the `buttons.forEach(...)` loop.

## Boundaries

- Do NOT change the `lamp-level` event wiring or the photo crossfade.
- Do NOT animate the small "Brightness · 02 / 03" label.

## Verification

- **Feel check**: open http://localhost:5173#glow. On load nothing animates. Click Low → High: name, description and big number fade up quickly together. Click the same level again: nothing animates. Click the hero lamp to step levels: the readout animates too. With reduced motion emulated: text fades without rising.
- **Done when**: the readout animates on every real change and never on load.
