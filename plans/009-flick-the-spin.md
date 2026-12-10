# 009 — Let the spin coast after a flick

- **Status**: DONE (2026-12-09). Changed after testing: grabbing a coasting lamp stops it without counting as a tap. Shortened at the user's request: `COAST_TAU` 150, cap a third of a turn (`vMax = count / 3 / COAST_TAU`), stop below 0.006 frames/ms — a flick now coasts about 0.3 s and at most 5 frames
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: MEDIUM (missed opportunity — the biggest "fluid" gain)
- **Category**: Interruptibility (gesture velocity)
- **Estimated scope**: 1 file (`site/js/photo-spin.js`), ~35 lines

## Problem

Dragging the hero lamp turns it frame by frame (18 frames, 14 px per frame), but on release it stops dead, even after a fast flick. Real objects keep turning and slow down; the dead stop makes the spin feel like a slider.

```js
// site/js/photo-spin.js:55-76 — current
const PX_PER_FRAME = 14;
let drag = null;
stage.addEventListener('pointerdown', (e) => {
  touched = true;
  stopAuto();
  drag = { x: e.clientX, start: index, moved: 0 };
  stage.setPointerCapture(e.pointerId);
  stage.classList.add('is-dragging');
});
stage.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  drag.moved = Math.max(drag.moved, Math.abs(dx));
  show(drag.start - Math.round(dx / PX_PER_FRAME));
});
const end = () => {
  if (!drag) return;
  const wasClick = drag.moved <= 6;
  drag = null;
  stage.classList.remove('is-dragging');
  if (wasClick) nextLevel();
};
stage.addEventListener('pointerup', end);
```

`show(i)` wraps any integer to a valid frame. `reduceMotion` is already defined at line 14.

## Target

Track recent pointer samples; on release, if the pointer was moving faster than 0.3 px/ms, keep turning with that velocity and decay it exponentially with a 325 ms time constant (iOS-style momentum) until below 2 frames/s. Any new pointerdown or arrow key catches it instantly.

```js
const PX_PER_FRAME = 14;
const COAST_TAU = 325;        // ms, momentum decay time constant
const MIN_FLICK = 0.3;        // px per ms
let drag = null;
let coast = null;
const stopCoast = () => { if (coast !== null) cancelAnimationFrame(coast); coast = null; };

function startCoast(pos, vx) {           // pos: fractional frame, vx: pointer px/ms
  if (reduceMotion || Math.abs(vx) < MIN_FLICK) return;
  let v = -vx / PX_PER_FRAME;            // frames per ms; dragging right lowers the frame
  let last = performance.now();
  const step = (now) => {
    const dt = Math.min(now - last, 32);
    last = now;
    pos += v * dt;
    v *= Math.exp(-dt / COAST_TAU);
    show(Math.round(pos));
    coast = Math.abs(v) > 0.002 ? requestAnimationFrame(step) : null;
  };
  coast = requestAnimationFrame(step);
}

stage.addEventListener('pointerdown', (e) => {
  touched = true;
  stopAuto();
  stopCoast();
  drag = { x: e.clientX, start: index, moved: 0, samples: [{ t: e.timeStamp, x: e.clientX }] };
  stage.setPointerCapture(e.pointerId);
  stage.classList.add('is-dragging');
});
stage.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  drag.moved = Math.max(drag.moved, Math.abs(dx));
  drag.samples.push({ t: e.timeStamp, x: e.clientX });
  while (drag.samples.length > 2 && e.timeStamp - drag.samples[0].t > 80) drag.samples.shift();
  show(drag.start - Math.round(dx / PX_PER_FRAME));
});
const end = (e) => {
  if (!drag) return;
  const wasClick = drag.moved <= 6;
  const s = drag.samples;
  const first = s[0], last = s[s.length - 1];
  const fresh = e && e.timeStamp - last.t < 50;          // finger still moving at release
  const vx = fresh && last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
  const pos = drag.start - (last.x - drag.x) / PX_PER_FRAME;
  drag = null;
  stage.classList.remove('is-dragging');
  if (wasClick) nextLevel();
  else startCoast(pos, vx);
};
stage.addEventListener('pointerup', end);
```

Also add `stopCoast();` as the first statement inside the `ArrowLeft`/`ArrowRight` branch of the keydown handler (line ~83), next to `stopAuto();`.

## Steps

1. Replace lines 55-77 (from `const PX_PER_FRAME = 14;` through `stage.addEventListener('pointerup', end);`) with the Target code.
2. Leave the `pointercancel` listener as it is.
3. Add `stopCoast();` in the arrow-key branch.

## Boundaries

- Do NOT change `show`, the frame preload, the auto-turn, the glow levels or the keyboard Enter/Space behaviour.
- A click (moved ≤ 6 px) must still step the glow level and must never coast.
- No libraries.

## Verification

- **Feel check** (do this on a real phone too, via the PC's LAN address):
  - Flick fast and let go: the lamp keeps turning for roughly half a turn to a turn, slowing smoothly to a stop.
  - Drag slowly, stop, then lift: no coasting.
  - Flick, then touch it mid-coast: it stops under the finger at once.
  - Click/tap without moving: glow level changes, no spin.
  - Arrow keys mid-coast: coasting stops, one frame per press.
  - With `prefers-reduced-motion: reduce` emulated: no coasting.
- If it coasts too far, raise `MIN_FLICK` or lower `COAST_TAU` (to no less than 250); don't change other values.
- **Done when**: all checks above hold and the console has no errors.
