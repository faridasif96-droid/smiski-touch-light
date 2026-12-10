# 018 — Let "Goodnight, SMISKI." land

- **Status**: DONE (2026-12-10)
- **Commit**: n/a (project is not a git repository; written 2026-12-10)
- **Severity**: LOW (missed opportunity)
- **Category**: Missed opportunities
- **Estimated scope**: 1 file (`site/index.html`, inline script), ~10 lines
- **Run after**: 012 (both edit the same inline `<script>` in `site/index.html`)

## Problem

At the bottom of the page, the send-off card's button says "Lights out, goodnight" while the lamp is lit. Pressing it puts
the lamp out, holds the room dark for a beat, and replaces the card's sentence with "Goodnight, SMISKI. Sleep well." This is
the page's most emotional moment, but the sentence swaps in instantly. The reverse swap, back to the invitation when the lamp
is relit, is also instant, and it re-sets the same text on every level change while lit.

```js
// site/index.html:291-297 — current helper (same <script>)
  function swapIn(el) {
    el.animate(
      readoutReduce.matches
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'translateY(0.35rem)' }, { opacity: 1, transform: 'none' }],
      { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
    );
  }
// site/index.html:351-355 — current
  window.addEventListener('lamp-level', (e) => {
    lampLevel = e.detail.level;
    labelSendOff();
    if (lampLevel > 0) sendOffText.textContent = SEND_OFF_TEXT;   // lit again: back to the invitation
  });
// site/index.html:362 — current (inside the send-off click handler)
    if (goodnight) sendOffText.textContent = 'Goodnight, SMISKI. Sleep well.';
```

## Target

- `swapIn` takes an optional duration (default 180ms, so existing callers are unchanged).
- The goodnight line rises in slowly: 420ms. It is a rare moment, so it may take longer than UI motion.
- Returning to the invitation uses the normal 180ms, and only when the text actually changes.

```js
// target
  function swapIn(el, duration = 180) {
    el.animate(
      readoutReduce.matches
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'translateY(0.35rem)' }, { opacity: 1, transform: 'none' }],
      { duration, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
    );
  }
  …
  window.addEventListener('lamp-level', (e) => {
    lampLevel = e.detail.level;
    labelSendOff();
    if (lampLevel > 0 && sendOffText.textContent !== SEND_OFF_TEXT) {   // lit again: back to the invitation
      sendOffText.textContent = SEND_OFF_TEXT;
      swapIn(sendOffText);
    }
  });
  …
    if (goodnight) {
      sendOffText.textContent = 'Goodnight, SMISKI. Sleep well.';
      swapIn(sendOffText, 420);   // the last line of the page gets a slower, softer arrival
    }
```

## Repo conventions to follow

- `swapIn` and `readoutReduce` already exist in this script (`site/index.html:290-297`); reuse them, add nothing new.
- `sendOffText` is a `<p>` (block element), so it can take a transform without CSS changes.

## Steps

1. `site/index.html:291`: change `function swapIn(el) {` to `function swapIn(el, duration = 180) {`, and in its options object
   change `duration: 180` to `duration`.
2. `site/index.html:351-355`: replace the `lamp-level` listener for the send-off with the Target version.
3. `site/index.html:362`: replace the single `if (goodnight) …` line with the Target block.

## Boundaries

- Do NOT change the copy, the `aria-live` attribute, the button label logic (`labelSendOff`), or the goodnight hold timing in `photo-spin.js`.
- Do NOT change existing `swapIn` callers in `setMode`.
- If a step doesn't match, STOP and report.

## Verification

- **Mechanical**: serve the site; no console errors.
- **Feel check**: scroll to "One last tap.", press "Leave the light on", wait, then press "Lights out, goodnight".
  - "Goodnight, SMISKI. Sleep well." rises in gently over about half a second while the room stays dark.
  - Press "Leave the light on" again: the invitation returns with the quick 180ms rise.
  - While lit, change the level from the hero pill: the invitation text does not flicker or re-animate.
  - Emulate reduced motion: both swaps only fade.
  - With a screen reader on, the goodnight line is still announced once (the `aria-live="polite"` region).
- **Done when**: both swaps animate as described and nothing animates on level changes that keep the same text.
