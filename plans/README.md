# Animation plans — SMISKI Touch Light site

Written 2026-12-09 by `improve-animations` from an audit of `site/styles.css`, `site/js/photo-spin.js` and the inline script in `site/index.html`. The project is not a git repository, so plans carry the date instead of a commit.

Serve the site for any feel check with: `python -m http.server 5173 --directory site`, then open http://localhost:5173.

| # | Title | Severity | Status |
|---|---|---|---|
| 001 | [Stop the lamp growing when the pointer is over the hero](001-remove-hero-hover-zoom.md) | MEDIUM | DONE |
| 002 | [Replace the two "animate everything" transitions](002-narrow-transition-all.md) | MEDIUM | DONE |
| 003 | [Only play hover motion on devices that can hover](003-gate-hover-motion.md) | MEDIUM | DONE |
| 004 | [Make the glow "breathing" loop cheap to draw](004-cheaper-glow-breathing.md) | MEDIUM | DONE |
| 005 | [Give the buttons a press](005-press-feedback.md) | LOW | DONE |
| 006 | [Add shared easing tokens and retune the photo zooms](006-easing-tokens.md) | LOW | DONE |
| 007 | [Reduced motion: drop movement, keep the fades](007-gentler-reduced-motion.md) | LOW | DONE |
| 008 | [Check the Low/Mid/High photo crossfade for double exposure](008-glow-crossfade-check.md) | LOW | DONE |
| 009 | [Let the spin coast after a flick](009-flick-the-spin.md) | MEDIUM | DONE |
| 010 | [Add a one-time hero entrance on load](010-hero-entrance.md) | LOW | DONE |
| 011 | [Animate the brightness readout when the level changes](011-readout-swap.md) | LOW | DONE |
| 012 | [Fade the picker's glow instead of animating box-shadow](012-glow-picker-opacity-halo.md) | MEDIUM | DONE |
| 013 | [Give the three hover arrows one timing](013-unify-arrow-nudges.md) | LOW | DONE |
| 014 | [Fold hand-typed curves into the shared easing tokens](014-consolidate-curves.md) | LOW | DONE |
| 015 | [Grow the lamplight pool with `scale`, not a repainted gradient](015-lamplight-scale.md) | LOW | REVERTED (no measured gain) |
| 016 | [Let the Off button appear instead of popping in](016-off-button-entrance.md) | LOW | DONE |
| 017 | [Rise the hero pill's label in, like the picker readout](017-hero-pill-label-swap.md) | LOW | DONE |
| 018 | [Let "Goodnight, SMISKI." land](018-goodnight-line.md) | LOW | DONE |

## Execution order

1. **006** first — it adds `--ease-out` / `--ease-in-out`, which most other plans use.
2. **001, 002, 003, 004** — independent corrective fixes (002 needs 006).
3. **005** — after 002 (shares `.mode-button`'s transform transition).
4. **009, 010, 011** — additive; independent of each other (010 needs 006).
5. **008** — look first; usually a no-op or a 4-line change.
6. **007** last — its reduced-motion block lists the moving rules from 003, 005, 010 and 011.

## Dependencies

- 002, 005, 010 → 006
- 005 → 002
- 007 → 003, 005, 010, 011
- 001, 003, 004, 008, 009, 011 have no prerequisites beyond the order above.

Every plan edits `site/styles.css` except 009 (`site/js/photo-spin.js`) and 011 (`site/index.html`), so run the CSS plans one at a time, not in parallel.

## Second round (written 2026-12-10)

Audited after the squash-and-bloom tap, the WebGL camera bloom (`site/js/lamp-bloom.js`) and the polish pass.
Plans 001–011 are done; these build on them.

### Execution order

1. **014** first — it adds `--ease-out-expo` and the `EASE_OUT` / `EASE_OUT_EXPO` constants in `photo-spin.js`, which 017 uses.
2. **012** — the one MEDIUM fix (picker glow repaint).
3. **013, 016** — small CSS-only changes; independent of each other.
4. **017** — after 014 (same file, uses `EASE_OUT`).
5. **018** — after 012 (same inline `<script>` in `site/index.html`).
6. **015** last — measure before and after; revert it if paint time doesn't drop.

### Dependencies

- 017 → 014
- 018 → 012
- 012, 013, 014, 015 and 016 all edit `site/styles.css`: run them one at a time, not in parallel.

