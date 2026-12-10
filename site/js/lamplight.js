// "Carry the light": once the lamp is on and the page goes dark (html.is-night),
// a soft pool of lamplight follows the pointer around the page. Outside the pool
// the page is dimmed a little, never enough to make text hard to read.
//
// The pool is one oversized element moved with transform only, so following the
// pointer never repaints the page. It eases toward the pointer like a lamp carried
// in the hand, and the loop sleeps whenever it has caught up.

const root = document.documentElement;
// Reduced motion: the pool never moves. It rests in the middle of the screen, where
// the reading happens, instead of wherever the lamp happened to be switched on.
const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion = reduceQuery.matches;

const light = document.createElement('div');
light.className = 'lamplight';
light.setAttribute('aria-hidden', 'true');
document.body.append(light);

// where the light is, and where it is heading
let x = innerWidth / 2;
let y = innerHeight * 0.45;
let tx = x;
let ty = y;
let raf = null;

const place = () => { light.style.transform = `translate3d(${x}px, ${y}px, 0)`; };

const FOLLOW = 0.22;   // share of the remaining distance covered each frame: a slight, hand-held lag
function step() {
  x += (tx - x) * FOLLOW;
  y += (ty - y) * FOLLOW;
  if (Math.abs(tx - x) < 0.5 && Math.abs(ty - y) < 0.5) { x = tx; y = ty; raf = null; }
  else raf = requestAnimationFrame(step);
  place();
}
const follow = () => { if (raf === null) raf = requestAnimationFrame(step); };

function centre() {
  if (raf !== null) { cancelAnimationFrame(raf); raf = null; }
  x = tx = innerWidth / 2; y = ty = innerHeight * 0.45;
  place();
}
reduceQuery.addEventListener('change', (e) => { reduceMotion = e.matches; if (reduceMotion) centre(); });

// Keyboard: the light follows focus the way it follows the mouse. The element is kept,
// not just its position, because tabbing often scrolls the page under it.
let focusTarget = null;
function aimAtFocus() {
  const r = focusTarget.getBoundingClientRect();
  if (!r.width && !r.height) return false;  // hidden or removed: leave the light where it is
  tx = r.left + r.width / 2; ty = r.top + r.height / 2;
  return true;
}
addEventListener('focusin', (e) => {
  if (reduceMotion || !(e.target instanceof Element) || !e.target.matches(':focus-visible')) return;
  focusTarget = e.target;
  if (!aimAtFocus()) return;
  if (root.classList.contains('is-night')) follow();
  else { x = tx; y = ty; place(); }         // while it's day, wait on the focused control, ready to switch on
});

addEventListener('pointermove', (e) => {
  if (reduceMotion) return;                 // reduced motion: the pool stays in the middle
  focusTarget = null;                       // the mouse has taken over from the keyboard
  tx = e.clientX; ty = e.clientY;
  if (root.classList.contains('is-night')) follow();
  else { x = tx; y = ty; place(); }         // while it's day, just keep it ready under the pointer
}, { passive: true });

// The light starts where the lamp was switched on: the hero lamp or a brightness button.
// Once it's dark, a touch screen has no hovering pointer, so a tap carries the light
// to the finger instead.
addEventListener('pointerdown', (e) => {
  if (reduceMotion) return;
  focusTarget = null;
  if (!root.classList.contains('is-night')) {
    x = tx = e.clientX; y = ty = e.clientY;
    place();
  } else if (e.pointerType !== 'mouse' && !reduceMotion) {
    tx = e.clientX; ty = e.clientY;
    follow();
  }
}, { passive: true });

// Touch screens: scrolling glides the light back to the middle of the screen, as if
// the phone itself were the lamp, so it never stays parked in a corner.
const touchOnly = window.matchMedia('(hover: none)');
addEventListener('scroll', () => {
  if (reduceMotion || !root.classList.contains('is-night')) return;
  if (focusTarget) { if (aimAtFocus()) follow(); return; }   // keep the focused control lit as the page scrolls
  if (!touchOnly.matches) return;
  tx = innerWidth / 2; ty = innerHeight * 0.45;
  follow();
}, { passive: true });

addEventListener('resize', () => {
  tx = Math.min(tx, innerWidth); ty = Math.min(ty, innerHeight);
  if (reduceMotion) centre();
});

place();
