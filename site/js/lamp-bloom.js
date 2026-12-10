// Camera bloom: light spilling past SMISKI's outline, the way a glowing lamp looks in a
// photograph. A WebGL2 layer over the spin photos reads the current frame's cut-out, blurs
// it through the texture's mip levels, and lays the spill over the dark stage in screen
// blend: a lime halo near his body that warms toward its soft edge.
//
// It follows the page rather than leading it: the strength is the hero's --g (already
// animated level to level by CSS), the shape is whatever frame the spin shows, the squash
// is the stage's --press, and a brighter step only reaches as far as the light wave that
// photo-spin.js sends out from the fingertip. Without WebGL2 nothing changes: the CSS
// glow underneath is the whole effect, as before.

const root = document.querySelector('[data-photo-spin]');
const stage = root?.querySelector('[data-spin-stage]');
const img = root?.querySelector('[data-spin-frame]');
const light = root?.querySelector('[data-spin-light]');
const plain = matchMedia('(forced-colors: active), (prefers-contrast: more)').matches;
if (stage && img && !plain) start();

function start() {
  const canvas = document.createElement('canvas');
  canvas.className = 'spin-bloom';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return;
  (light ?? img).after(canvas);
  root.classList.add('has-bloom');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- shader ----------
  const vs = `#version 300 es
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);   // one triangle covers the screen
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`;
  const fs = `#version 300 es
    precision highp float;
    uniform sampler2D uTex;
    uniform vec4 uRect;      // where the padded cut-out sits, in canvas pixels (x, y, w, h)
    uniform vec2 uRes;
    uniform float uG;        // glow strength now
    uniform float uGFrom;    // strength before this step: beyond the wave, the old light holds
    uniform vec3 uWave;      // fingertip wave: x, y, radius (radius < 0: no wave)
    uniform float uBreath;
    out vec4 o;
    float A(vec2 uv, float l) { return textureLod(uTex, uv, l).a; }
    // a smooth blur at mip level l: cubic B-spline filtering (four bilinear taps), so the coarse
    // levels fade without the creases plain linear filtering leaves between their big texels
    vec4 cubic(float v) {
      vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
      vec4 s = n * n * n;
      float x = s.x, y = s.y - 4.0 * s.x, z = s.z - 4.0 * s.y + 6.0 * s.x;
      return vec4(x, y, z, 6.0 - x - y - z) / 6.0;
    }
    float S(vec2 uv, float l) {
      vec2 ts = vec2(textureSize(uTex, int(l)));
      vec2 c = uv * ts - 0.5, f = fract(c);
      c -= f;
      vec4 xc = cubic(f.x), yc = cubic(f.y);
      vec4 cc = c.xxyy + vec2(-0.5, 1.5).xyxy;
      vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
      vec4 off = (cc + vec4(xc.yw, yc.yw) / s) / ts.xxyy;
      float sx = s.x / (s.x + s.y), sy = s.z / (s.z + s.w);
      return mix(mix(A(off.yw, l), A(off.xw, l), sx), mix(A(off.yz, l), A(off.xz, l), sx), sy);
    }
    void main() {
      vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
      vec2 uv = (p - uRect.xy) / uRect.zw;
      float body = A(uv, 0.5);
      // wide, soft spill: a weighted stack of ever blurrier copies of his silhouette
      float near = S(uv, 2.0) * 0.45 + S(uv, 3.0) * 0.55;
      float far  = S(uv, 4.0) * 0.45 + S(uv, 5.0) * 0.55;
      float g = uG;
      if (uWave.z >= 0.0) {
        float gate = smoothstep(uWave.z * 1.1, uWave.z * 0.6, distance(p, uWave.xy));
        g = mix(min(uGFrom, uG), uG, gate);
      }
      g *= uBreath;
      // low glow barely leaves the body; high glow floods the air around him. The wide layers are
      // lifted (pow) because blurring thins them out, then a film-like roll-off keeps the peak soft.
      float spill = near * (0.9 * g) + pow(far, 0.75) * (1.15 * g * g);
      spill = 1.0 - exp(-1.4 * spill);
      spill *= 1.0 - body * 0.85;
      // fade to nothing well inside the texture's margin, so no edge of it ever shows
      vec2 e = smoothstep(vec2(0.0), vec2(0.12), uv) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - uv);
      spill *= e.x * e.y;              // he is lit by the CSS layer: the bloom is what escapes him
      vec3 lime = vec3(0.85, 1.0, 0.42);
      vec3 warm = vec3(1.0, 0.86, 0.52);       // halation: the outer fringe runs warm, like film
      float edge = clamp(far / max(near + far, 1e-3) * 1.4 - 0.25, 0.0, 1.0);
      vec3 col = mix(lime, warm, edge * 0.55);
      float a = clamp(spill, 0.0, 1.0);
      o = vec4(col * a, a);
    }`;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); root.classList.remove('has-bloom'); return; }
  gl.useProgram(prog);
  gl.bindVertexArray(gl.createVertexArray());
  const u = Object.fromEntries(['uTex', 'uRect', 'uRes', 'uG', 'uGFrom', 'uWave', 'uBreath'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.uniform1i(u.uTex, 0);
  gl.clearColor(0, 0, 0, 0);

  // ---------- one small mipmapped texture per spin frame, with clear margin for the spill ----------
  const PAD = 0.5;                           // margin around the photo, as a share of its width
  const TW = 320;                            // texture width; the bloom is soft, so small is plenty
  const scratch = document.createElement('canvas');
  const sctx = scratch.getContext('2d');
  const textures = new Map();
  let aspect = 0;
  function textureFor(el) {
    const key = el.currentSrc || el.src;
    if (textures.has(key)) return textures.get(key);
    if (!el.complete || !el.naturalWidth) return null;
    const w = el.naturalWidth, h = el.naturalHeight, pad = w * PAD;
    aspect = h / w;
    const k = TW / (w + 2 * pad);
    scratch.width = TW;
    scratch.height = Math.round((h + 2 * pad) * k);
    sctx.clearRect(0, 0, scratch.width, scratch.height);
    sctx.drawImage(el, pad * k, pad * k, w * k, h * k);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scratch);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    textures.set(key, t);
    return t;
  }

  // ---------- the wave photo-spin.js sends out from the fingertip ----------
  let waveFrom = 0;
  root.addEventListener('lamp-wave', (e) => { waveFrom = e.detail.fromG; kick(); });

  // ---------- render loop: only while lit (or fading) and on screen ----------
  const SCALE = 0.6;                         // a soft glow needs few pixels
  let onScreen = true;
  let raf = 0;
  let drawnClear = false;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; kick(); }).observe(stage);
  document.addEventListener('visibilitychange', kick);
  window.addEventListener('lamp-level', kick);
  root.addEventListener('transitionrun', kick);
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); raf = -1; canvas.remove(); root.classList.remove('has-bloom'); });

  function kick() { if (raf === 0) raf = requestAnimationFrame(frame); }

  // draw only when something moved: the level, the wave, the squash, the frame; the slow breath
  // alone needs no more than ~30 frames a second
  let last = '';
  let lastAt = 0;
  function frame(now) {
    raf = 0;
    const g = parseFloat(getComputedStyle(root).getPropertyValue('--g')) || 0;
    const waving = !!light?.getAnimations().length;
    const press = parseFloat(getComputedStyle(stage).getPropertyValue('--press')) || 0;
    const state = `${g}|${press}|${img.currentSrc}|${stage.clientWidth}x${stage.clientHeight}|${waving}`;
    if (!waving && state === last && (reduceMotion || now - lastAt < 33) && !document.hidden && onScreen && g >= 0.002) { kick(); return; }
    last = state;
    lastAt = now;
    if (document.hidden || !onScreen || (g < 0.002 && !waving)) {
      if (!drawnClear) { gl.clear(gl.COLOR_BUFFER_BIT); drawnClear = true; }
      return;                                // asleep until the next kick
    }
    drawnClear = false;

    const W = stage.clientWidth, H = stage.clientHeight;
    const cw = Math.max(1, Math.round(W * SCALE)), ch = Math.max(1, Math.round(H * SCALE));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);

    const tex = textureFor(img);
    if (tex) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      // the photo is object-fit: contain inside its padding, set 50% 55%; then squashed by --press
      const cs = getComputedStyle(img);
      const pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight);
      const pt = parseFloat(cs.paddingTop), pb = parseFloat(cs.paddingBottom);
      const bw = W - pl - pr, bh = H - pt - pb;
      const s = Math.min(bw, bh / aspect);
      const dw = s, dh = s * aspect;
      let x = pl + (bw - dw) * 0.5, y = pt + (bh - dh) * 0.55;
      const sx = 1 + 0.035 * press, sy = 1 - 0.05 * press, ox = W * 0.5, oy = H * 0.86;
      x = ox + (x - ox) * sx; y = oy + (y - oy) * sy;
      const pad = dw * PAD;
      gl.uniform4f(u.uRect, (x - pad * sx) * SCALE, (y - pad * sy) * SCALE, (dw + 2 * pad) * sx * SCALE, (dh + 2 * pad) * sy * SCALE);
      gl.uniform2f(u.uRes, cw, ch);
      gl.uniform1f(u.uG, g);
      gl.uniform1f(u.uGFrom, waveFrom);
      if (waving) {
        const ls = getComputedStyle(light);
        gl.uniform3f(u.uWave, (parseFloat(ls.getPropertyValue('--lx')) || 0) * SCALE, (parseFloat(ls.getPropertyValue('--ly')) || 0) * SCALE, (parseFloat(ls.getPropertyValue('--lr')) || 0) * SCALE);
      } else {
        gl.uniform3f(u.uWave, 0, 0, -1);
      }
      // the same slow 4.5 s breath as the CSS glow
      gl.uniform1f(u.uBreath, reduceMotion ? 1 : 1 + 0.07 * Math.sin((now / 4500) * Math.PI * 2));
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    kick();
  }
  kick();
}
