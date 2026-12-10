// Hero photo spin: the turntable photos play in order as you drag, so the lamp
// turns 360°. A click/tap (not a drag) or the glow button steps through the
// lamp's levels like the real touch light: off → low → mid → high → off. The
// glow is a lighting effect laid over the photos, driven by the --g CSS variable. Arrow keys turn it when the stage has focus.

const root = document.querySelector('[data-photo-spin]');
if (root) init(root);

function init(root) {
  const stage = root.querySelector('[data-spin-stage]');
  const img = root.querySelector('[data-spin-frame]');
  const toggle = root.querySelector('[data-glow-toggle]');
  const label = root.querySelector('[data-glow-label]');
  const offButton = root.querySelector('[data-glow-off]');
  const light = root.querySelector('[data-spin-light]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the same curves as the CSS tokens --ease-out and --ease-out-expo (styles.css :root)
  const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const EASE_OUT_EXPO = 'cubic-bezier(0.16, 1, 0.3, 1)';

  const count = Number(root.dataset.frames);
  const src = (i) => root.dataset.pattern.replace('{n}', String(i + 1).padStart(2, '0'));

  // Preload every frame so dragging never shows a blank, but only once the page has
  // finished loading: on a slow connection the other angles (~470 KB) would otherwise
  // compete with the fonts and the first screen. Grabbing the lamp starts them at once.
  const frames = Array.from({ length: count }, () => {
    const im = new Image();
    im.decoding = 'async';
    return im;
  });
  let preloaded = null;
  const preload = () => {
    if (!preloaded) {
      frames.forEach((im, i) => { im.src = src(i); });
      preloaded = Promise.all(frames.map((f) => f.decode().catch(() => {})));
    }
    return preloaded;
  };
  if (document.readyState === 'complete') preload();
  else window.addEventListener('load', preload, { once: true });
  stage.addEventListener('pointerdown', preload, { once: true });
  stage.addEventListener('focus', preload, { once: true });

  let index = 0;
  const show = (i) => {
    index = ((i % count) + count) % count;
    img.src = src(index);
    light?.style.setProperty('--frame', `url("${src(index)}")`);   // the light keeps to this frame's silhouette
  };

  // ---------- touch: the soft body squashes under a finger and springs back ----------
  // A damped spring, sampled into a linear() easing: it overshoots into a small stretch
  // and settles, like pressed silicone. Older browsers get a single overshoot curve.
  const SPRING = (() => {
    const zeta = 0.32, omega = 2 * Math.PI * 2.1, n = 48;   // ~0.7 s to settle
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const pts = [];
    for (let k = 0; k <= n; k++) {
      const t = (k / n) * 0.7;
      const v = 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + (zeta * omega / wd) * Math.sin(wd * t));
      pts.push(k === n ? 1 : +v.toFixed(4));
    }
    const easing = `linear(${pts.join(', ')})`;
    return CSS.supports('transition-timing-function', easing) ? easing : 'cubic-bezier(0.34, 1.56, 0.64, 1)';
  })();
  const pressNow = () => parseFloat(getComputedStyle(stage).getPropertyValue('--press')) || 0;
  let pressAnim = null;
  const press = (to, opts) => {
    if (reduceMotion) return;
    const from = pressNow();
    pressAnim?.cancel();
    pressAnim = stage.animate({ '--press': [from, to] }, { fill: 'forwards', ...opts });
  };
  const squeeze = () => press(1, { duration: 140, easing: EASE_OUT });
  const springBack = () => press(0, { duration: 700, easing: SPRING });
  const letGo = () => press(0, { duration: 160, easing: EASE_OUT });   // it became a drag

  // ---------- touch: the light starts where he was touched ----------
  // A brighter step sends a ring of light out from the touch point through his body, and the
  // steady glow (--g) follows it; switching off draws the light back into that point.
  let lightAnim = null;
  function bloom(from, to, point) {
    if (!light || reduceMotion || from === to) return;
    const r = stage.getBoundingClientRect();
    const x = point ? point.x - r.left : r.width / 2;                // no touch (pill, keys, picker): his belly
    const y = point ? point.y - r.top : r.height * 0.6;
    light.style.setProperty('--lx', `${x}px`);
    light.style.setProperty('--ly', `${y}px`);
    const reach = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));   // to the farthest edge
    lightAnim?.cancel();
    if (to > from) root.dispatchEvent(new CustomEvent('lamp-wave', { detail: { fromG: LEVELS[from].g } }));   // the camera bloom (lamp-bloom.js) rides this wave
    lightAnim = to > from
      ? light.animate(
        [
          { '--lr': '24px', opacity: 1 },
          { '--lr': `${reach * 0.85}px`, opacity: 0.95, offset: 0.55 },
          { '--lr': `${reach * 1.35}px`, opacity: 0 },
        ],
        { duration: 1150 + 150 * to, easing: 'cubic-bezier(0.3, 0.55, 0.35, 1)' },   // brighter steps linger a little longer
      )
      : light.animate(
        [
          { '--lr': `${reach * 1.4}px`, opacity: 0 },
          { '--lr': `${reach * 0.9}px`, opacity: 0.8, offset: 0.25 },
          { '--lr': '0px', opacity: 0.9, offset: 0.92 },
          { '--lr': '0px', opacity: 0 },
        ],
        { duration: 900, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
      );
  }

  // ---------- gentle auto-turn until the visitor takes over ----------
  // One full turn to show it's interactive, then it rests on the front view.
  // It only plays while the hero is on screen.
  let auto = null;
  let touched = false;
  let autoSteps = 0;
  const stopAuto = () => { clearInterval(auto); auto = null; };
  const startAuto = () => {
    if (auto !== null || touched || autoSteps >= count) return;
    auto = setInterval(() => {
      show(index + 1);
      if (++autoSteps >= count) stopAuto();
    }, 220);
  };
  if (!reduceMotion) {
    new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true })))
      .then(preload)
      .then(() => {
        new IntersectionObserver(([entry]) => (entry.isIntersecting ? startAuto() : stopAuto()), { threshold: 0.4 })
          .observe(root);
      });
  }

  // ---------- drag to spin ----------
  const PX_PER_FRAME = 14;
  // a flick keeps the lamp turning, slowing like a real object (iOS-style momentum)
  const COAST_TAU = 150;        // ms, momentum decay time constant (lower = stops sooner)
  const MIN_FLICK = 0.3;        // px per ms
  let drag = null;
  let coast = null;
  const stopCoast = () => { if (coast !== null) cancelAnimationFrame(coast); coast = null; };

  function startCoast(pos, vx) {           // pos: fractional frame, vx: pointer px/ms
    if (reduceMotion || Math.abs(vx) < MIN_FLICK) return;
    let v = -vx / PX_PER_FRAME;            // frames per ms; dragging right lowers the frame
    const vMax = count / 3 / COAST_TAU;    // the hardest flick coasts a third of a turn at most
    v = Math.max(-vMax, Math.min(vMax, v));
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(now - last, 32);
      last = now;
      pos += v * dt;
      v *= Math.exp(-dt / COAST_TAU);
      show(Math.round(pos));
      coast = Math.abs(v) > 0.006 ? requestAnimationFrame(step) : null;   // stop below 6 frames a second, no slow crawl
    };
    coast = requestAnimationFrame(step);
  }

  // A tap on the photo switches the whole page, so only a deliberate one counts: short,
  // still, and not the touch that stops the page coasting. Scroll swipes never reach here
  // (touch-action: pan-y hands them to the browser, which cancels the pointer).
  const TAP_MAX_MS = 450;        // longer is a press-and-hold (reading, or about to drag)
  const SCROLL_SETTLE_MS = 250;  // a touch this soon after scrolling is catching the page
  let lastScroll = -Infinity;
  addEventListener('scroll', (e) => { lastScroll = e.timeStamp; }, { passive: true });

  stage.addEventListener('pointerdown', (e) => {
    touched = true;
    stopAuto();
    setTurning(false);
    const caught = coast !== null                                   // grabbing a coasting lamp stops it
      || e.timeStamp - lastScroll < SCROLL_SETTLE_MS;               // so does catching a coasting page
    stopCoast();
    drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, start: index, moved: 0, caught, samples: [{ t: e.timeStamp, x: e.clientX }] };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('is-dragging');
    if (!caught) squeeze();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const wasStill = drag.moved <= 6;
    drag.moved = Math.max(drag.moved, Math.abs(dx), Math.abs(e.clientY - drag.y));
    if (wasStill && drag.moved > 6) letGo();   // it's a spin, not a press: let the body go
    drag.samples.push({ t: e.timeStamp, x: e.clientX });
    while (drag.samples.length > 2 && e.timeStamp - drag.samples[0].t > 80) drag.samples.shift();
    show(drag.start - Math.round(dx / PX_PER_FRAME));
  });
  const end = (e) => {
    if (!drag) return;
    const wasClick = drag.moved <= 6 && !drag.caught && e && e.timeStamp - drag.t <= TAP_MAX_MS;
    const s = drag.samples;
    const first = s[0], last = s[s.length - 1];
    const fresh = e && e.timeStamp - last.t < 50;          // finger still moving at release
    const vx = fresh && last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
    const pos = drag.start - (last.x - drag.x) / PX_PER_FRAME;
    const held = drag.moved <= 6;
    drag = null;
    stage.classList.remove('is-dragging');
    if (wasClick) { springBack(); nextLevel({ x: e.clientX, y: e.clientY }); }
    else { if (held) springBack(); startCoast(pos, vx); }   // a long press still springs back, without switching
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', () => { drag = null; stage.classList.remove('is-dragging'); letGo(); });

  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      touched = true;
      stopAuto();
      stopCoast();
      setTurning(false);
      show(index + (e.key === 'ArrowRight' ? 1 : -1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) { squeeze(); setTimeout(springBack, 110); }   // the keyboard presses him too
      nextLevel();
    }
  });

  // ---------- turn button: keeps him slowly turning until pressed again or grabbed ----------
  // Pauses while the hero is off screen.
  const turnButton = root.querySelector('[data-spin-turn]');
  const TURN_MS = 260;
  let turning = null;
  let inView = true;
  const isOn = () => turnButton.getAttribute('aria-pressed') === 'true';
  const runTurn = () => {
    if (turning === null && isOn() && inView) turning = setInterval(() => show(index + 1), TURN_MS);
  };
  const haltTurn = () => { clearInterval(turning); turning = null; };
  function setTurning(on) {
    turnButton.setAttribute('aria-pressed', String(on));
    if (on) runTurn(); else haltTurn();
  }
  turnButton.addEventListener('click', () => {
    touched = true;
    stopAuto();
    stopCoast();
    setTurning(!isOn());
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) runTurn(); else haltTurn();
  }).observe(root);

  // Escape is "lights off" from anywhere on the page while the lamp is lit, not only on the
  // photo: keyboard users mostly press the glow pill, the picker or the send-off switch.
  // Focus stays where it is (setLevel moves it off the Off button, which disappears).
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || level === 0 || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    setLevel(0);
  });

  // ---------- glow: three tap levels ----------
  // `pill` is what the glow button shows: the level now, and what a tap does next
  const LEVELS = [
    { g: 0, label: 'Glow off', pill: 'Tap to glow' },
    { g: 0.45, label: 'Low glow', pill: 'Low glow · Mid next' },
    { g: 0.72, label: 'Mid glow', pill: 'Mid glow · High next' },
    { g: 1, label: 'High glow', pill: 'High glow · Off next' },
  ];
  let level = 0;

  // Lights out: when the lamp turns on, night spreads across the page from the
  // lamp; when it turns off, daylight spreads back the same way.
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const DAY_THEME = themeColor?.getAttribute('content') ?? '#d8ff68';
  // "Goodnight" (the send-off switch) puts the lamp out but leaves the room dark for a beat,
  // then morning comes back slowly. Any switch pressed in that beat cancels the morning.
  const GOODNIGHT_HOLD_MS = 1800;
  let dawn = null;
  function setNight(on, origin, { hold = false, slow = false } = {}) {
    const html = document.documentElement;
    clearTimeout(dawn); dawn = null;
    if (html.classList.contains('is-night') === on) return;
    if (!on && hold) {
      dawn = setTimeout(() => { dawn = null; setNight(false, origin, { slow: true }); }, GOODNIGHT_HOLD_MS);
      return;
    }
    const apply = () => {
      html.classList.toggle('is-night', on);
      // the phone browser's bar follows the page: lime by day, the night background after dark
      themeColor?.setAttribute('content', on ? '#060d08' : DAY_THEME);
    };
    if (reduceMotion || !document.startViewTransition) { apply(); return; }

    // the light spreads from what was tapped: the lamp, or a brightness button further down
    const r = stage.getBoundingClientRect();
    const x = origin ? origin.x : r.left + r.width / 2;
    const y = origin ? origin.y : r.top + r.height * 0.55;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: on ? 1200 : slow ? 1800 : 900,   // after goodnight, morning comes up slowly
          easing: EASE_OUT_EXPO,   // exponential ease-out: fast spill, long settle
          pseudoElement: '::view-transition-new(root)',
        },
      );
    }).catch(() => {});
  }

  // The hero lamp and the Low/Mid/High buttons in "Pick your kind of glow" are one
  // lamp: each tells the other through a "lamp-level" event (1 low, 2 mid, 3 high, 0 off).
  // a phone you can feel: one tick for low, two for mid, three for high, a soft long one for off.
  // Android only; iPhones and desktops ignore it.
  const HAPTICS = [[34], [12], [12, 70, 12], [12, 70, 12, 70, 12]];
  let labelAnim = null;
  // the label's new words rise in, matching the brightness readout further down (index.html swapIn)
  function swapLabel(text, animate) {
    label.textContent = text;
    if (!animate) return;
    labelAnim?.cancel();
    labelAnim = label.animate(
      reduceMotion
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'translateY(0.35rem)' }, { opacity: 1, transform: 'none' }],
      { duration: 180, easing: EASE_OUT },
    );
  }
  function setLevel(n, { from = 'hero', origin, hold = false, point } = {}) {
    const was = level;
    if (n > 0 !== level > 0) setNight(n > 0, origin, { hold });
    if (from !== 'init' && n !== level) navigator.vibrate?.(HAPTICS[n]);
    if (from !== 'init') bloom(level, n, point);
    level = n;
    const { g, label: text, pill } = LEVELS[n];
    root.style.setProperty('--g', g);
    root.dataset.glowLevel = n;   // not data-level: the brightness section uses that name
    root.classList.toggle('is-glowing', n > 0);
    if (from !== 'init') root.classList.add('has-glowed');   // the first real change ends the tap-me pulse
    // a four-step cycle, not an on/off toggle, so no aria-pressed: the name says it all
    swapLabel(pill, from !== 'init' && n !== was);
    // the direct way back to daylight; if it had focus, focus moves to the glow pill
    if (n === 0 && document.activeElement === offButton) toggle.focus();
    offButton.hidden = n === 0;
    // the photo is a control too: its name carries the current level, so a screen reader
    // says what pressing it just did
    stage.setAttribute('aria-label', `SMISKI Touch Light photo, ${text.toLowerCase()}`);
    if (from === 'hero') window.dispatchEvent(new CustomEvent('lamp-level', { detail: { level: n, source: 'hero' } }));
  }
  window.addEventListener('lamp-level', (e) => {
    if (e.detail.source !== 'hero') setLevel(e.detail.level, { from: e.detail.source, origin: e.detail.origin, hold: e.detail.hold });
  });
  // point: where he was touched, so the light starts there and night spreads from there
  const nextLevel = (point) => setLevel((level + 1) % LEVELS.length, point ? { point, origin: point } : {});
  toggle.addEventListener('click', () => nextLevel());
  offButton.addEventListener('click', () => {
    const r = offButton.getBoundingClientRect();   // daylight spreads back from the Off button
    setLevel(0, { origin: { x: r.left + r.width / 2, y: r.top + r.height / 2 } });
  });

  show(0);
  setLevel(0, { from: 'init' });
}
