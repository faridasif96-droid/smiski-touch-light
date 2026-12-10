# 008 — Check the Low/Mid/High photo crossfade for double exposure

- **Status**: DONE (2026-12-09) — checked mid-fade: one lamp, no ghosting, so no change was needed
- **Commit**: n/a (not a git repository; written 2026-12-09)
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 1 file, 0–4 lines (only if step 1 finds a problem)

## Problem

Switching brightness fades three stacked photos in and out over 500 ms:

```css
/* site/styles.css:445-454 */
.glow-img {
  position: absolute;
  inset: 0;
  width: 100%; height: 100%;
  object-fit: cover;
  object-position: 52% center;
  opacity: 0;
  transition: opacity 500ms cubic-bezier(.4, 0, .2, 1);   /* var(--ease-out) after plan 006 */
}
.glow-img.is-active { opacity: 1; }
```

The photos are `site/images/glow-low.webp`, `glow-medium.webp`, `glow-high.webp`. If the lamp sits in a different place in each, both versions show at once mid-fade (a ghosted double image). This can't be judged from code.

## Steps

1. **Look first.** Serve the site, open http://localhost:5173#glow, DevTools → Animations → 10% speed. Click Low → High and pause mid-fade.
   - If the lamp's outline lines up (one lamp, just changing brightness): mark this plan DONE with "no change needed" and stop.
   - If you see two lamps or a ghost edge: go to step 2.
2. Add a brief blur during the swap to mask it:
   ```css
   .glow-img {
     /* existing declarations */
     filter: blur(2px);
     transition: opacity 500ms var(--ease-out), filter 500ms var(--ease-out);
   }
   .glow-img.is-active { opacity: 1; filter: blur(0); }
   ```
   Keep the blur at 2px (never above 4px; heavy blur is slow in Safari).

## Boundaries

- Do NOT re-crop or replace the images.

## Verification

- **Feel check**: at 10% speed the swap reads as one lamp changing, not two overlapping. At normal speed the active photo is sharp.
- **Done when**: step 1's result is recorded, and step 2 applied only if needed.
