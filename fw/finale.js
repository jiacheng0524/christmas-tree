// A low fan is a brief, sharp accent. Its sparks never have time to turn
// into long hanging strands. Some tips split into four short crossettes.
function salute(g, v, s, x, y, r, age) {
  if (age > 1.38) return;
  const { id, main, dir, split } = s;
  const flash = exp(-14 * age);
  const power = 1 - smooth(0.31, 1.18, age);
  g.lamp(x / v.W, 0.046, main, 0.47 * power);
  g.smoke(x, y - r * 0.22, r * 1.37, main, 0.095 * power + 0.16 * flash, id);
  for (let j = 0; j < 39; j++) {
    const [a, b, c, d, e, f, h, i] = seedAt(127 * id + j);
    const t = age - 0.017 * b;
    if (t < 0) continue;
    const theta = (j / 38 - 0.5) * (split ? 3.91 : 2.73) + 0.19 * dir + (a - 0.5) * 0.12;
    const vx = sin(theta) * r * (0.88 + 0.46 * b);
    const vy = -cos(theta) * r * (0.74 + 0.61 * c);
    const X = (t) => x + vx * rangeAt(4.74, t) + 5 * t;
    const Y = (t) => y + vy * rangeAt(4.74, t) + 38 * t * t;
    const amp = (0.53 + 0.72 * e) * (1 - smooth(0.21, 0.54 + 0.5 * f, t));
    const hue = t < 0.095 || i < 0.17 ? hotGold : main;
    const width = 0.77 + 0.95 * a;
    const tail = min(t, 0.13 + 0.26 * h);
    let last = t;
    for (let k = 1; k <= 6; k++) {
      const u = t - (tail * k) / 6;
      g.line(X(u), Y(u), X(last), Y(last), width, hue, amp * (1 - k / 6.65), 0.4);
      last = u;
    }
    g.dot(X(t), Y(t), width * 1.53, hue, amp * 1.66);
    g.glow(X(t), Y(t), 10.2, hue, amp * 0.111);
    const pop = 0.13 + 0.12 * d;
    if (!split || j % 4 || t < pop) continue;
    const lag = t - pop;
    for (let k = 0; k < 4; k++) {
      const angle = 0.5 * k * PI + f * TAU;
      const dist = 0.41 * r * rangeAt(5.0, lag);
      const tx = X(pop + lag * 0.33) + cos(angle) * dist;
      const ty = Y(pop + lag * 0.33) + sin(angle) * dist + lag * lag * 32;
      const gain = 1 - smooth(0.07, 0.38 + 0.31 * i, lag);
      g.line(
        tx - cos(angle) * dist * 0.42,
        ty - sin(angle) * dist * 0.42,
        tx,
        ty,
        0.97,
        silk,
        gain,
        0.92
      );
      g.dot(tx, ty, 1.53, white, gain * (0.69 + 0.67 * b));
    }
  }
}

// A large multi-break shell. The daughter shells leave the same centre as
// the first stars, split after coasting, then drift with their own momentum.
function satellites(g, v, s, x, y, t, crown) {
  const n = crown ? 11 : 13;
  const sideSpan = v.portrait ? 0.357 : 0.324;
  const radius = min((crown ? sideSpan : 0.425) * v.W, 0.577 * v.H) * v.zoom;
  for (let j = 0; j < n; j++) {
    const [a, b, c, d, e, f, h, l] = seedAt(271 * s.id + j);
    const angle = ((j + 0.12 * (e - 0.5)) / n) * TAU + 0.21;
    const leave = 0.78 + 0.24 * a + 0.064 * sin(6 * j);
    const lag = t - leave;
    if (lag > 2.56) continue;
    const tint = crown ? [rose, pink, hotGold, pink][j % 4] : [pink, silk, violet, rose][j % 4];
    const reach = 0.82 + 0.15 * c;
    const vx = crown ? radius * (j / (n - 1) - 0.5) * 1.84 : cos(angle) * radius * 0.63 * reach;
    const vy = crown
      ? v.H * (0.014 + 0.087 * cos(0.68 * j) + 0.056 * (b - 0.5))
      : sin(angle) * v.H * 0.153 * reach;
    // The two outer breaks frame the blessing. Keep their small sisters
    // low on the water side of the letters until the last syllable.
    const sideLift = crown && v.wishes && !v.portrait
      ? v.H * (.067 - .197 * smooth(.09, .32, abs(vx) / v.W)) : 0;
    const ratio = (u) => rangeAt(1.61, u) / rangeAt(1.61, leave);
    const X = (u) => x + vx * ratio(u);
    const Y = (u) => y + (vy + sideLift) * ratio(u) + 17 * u * u - 9 * u;
    const head = min(t, leave);
    if (lag < 0.41) {
      const glow = 1 - smooth(0.0, 0.41, lag);
      for (let i = 0; i < 12; i++) {
        const u = head - i * 0.033;
        if (u <= 0) break;
        const from = max(0, u - 0.033);
        g.line(X(from), Y(from), X(u), Y(u), 1.25, silk, glow * (1 - i / 12) * 0.7, 0.22);
      }
      g.glow(X(head), Y(head), 20, silk, 0.23 * glow);
      g.dot(X(head), Y(head), 2.0, hotGold, 1.87 * glow);
    }
    if (lag < 0) continue;
    const coast = 0.36 * rangeAt(2.42, lag);
    const cx = X(leave + coast) + 6 * lag,
      cy = Y(leave + coast) + fallAt(1.3, lag, 32);
    const extent = (crown ? 0.083 : 0.071) * min(v.H, 1.3 * v.W) * (0.73 + 0.38 * d);
    g.star(cx, cy, 34, hotGold, exp(-12 * lag) * 1.52);
    g.glow(cx, cy, extent * 1.37, tint, 0.19 * exp(-lag * 2.81));
    g.lamp(cx / v.W, 0.052, tint, 0.27 * (1 - smooth(0.24, 1.83, lag)));
    g.smoke(
      cx,
      cy,
      extent * 1.33,
      tint,
      0.064 * smooth(0, 0.23, lag) * (1 - smooth(0.62, 2.45, lag)),
      14 * j
    );
    const count = crown ? 61 : 48;
    for (let i = 0; i < count; i++) {
      const [q, w, u, o, m, p] = seedAt(367 * j + 91 * i + 17 * s.id);
      const life = 1.03 + 0.98 * u;
      const shine = (1 - smooth(0.43 * life, life, lag)) * (0.57 + 0.62 * m);
      if (shine < 0.005) continue;
      const theta = i * 2.39996 + l * TAU;
      const z = (2 * i + 1) / count - 1;
      const reach = extent * sqrt(1 - z * z) * (0.87 + 0.22 * q);
      const rad = reach * spreadAt(2.11, lag);
      const tail = reach * spreadAt(2.11, max(0, lag - 0.18 - 0.14 * p));
      const tx = cx + cos(theta) * rad,
        ty = cy + sin(theta) * rad + 13 * lag * lag * w;
      const tone = lag < 0.072 || i % 9 === 0 ? silk : tint;
      g.line(
        cx + cos(theta) * tail,
        cy + sin(theta) * tail,
        tx,
        ty,
        0.71 + 0.44 * w,
        tone,
        0.62 * shine,
        0.92
      );
      g.dot(tx, ty, 1.12 + o, tone, 1.71 * shine);
      g.glow(tx, ty, 9.4, tone, 0.115 * shine);
    }
  }
}

// A single slow, large charcoal crown. Long streamers spread in a shallow
// dome. The denser golden tips shed fine embers well after the break.
function goldenRain(g, v, s, x, y, t) {
  const width = min(v.W * 0.469, v.H * 0.724);
  const lift = v.H * (v.portrait ? 0.242 : 0.327);
  const arcUnderWords = v.wishes && !v.portrait;
  const count = v.portrait ? 242 : 402;
  const light = 1 - smooth(1.74, 5.78, t);
  g.lamp(x / v.W, 0.028 + 0.31 * spreadAt(1.25, t), gold, 1.34 * light);
  for (let j = 0; j < count; j++) {
    const [a, b, c, d, e, f, h, l] = seedAt(71 * s.id + 11 * j);
    const u = t - 0.067 * b;
    const life = 3.96 + 2.22 * c;
    if (u <= 0 || u >= life) continue;
    // Each parent streak has its own azimuth and dip. Foreshortening
    // brings a few spokes toward the viewer and leaves irregular dark gaps.
    const angle = j * 2.39996 + a * 0.2;
    const radius = sqrt(1 - (1 - (2 * (j + 0.5)) / count) ** 2) * (0.84 + 0.19 * d);
    const vx = width * cos(angle) * radius;
    const rise = arcUnderWords && sin(angle) < 0
      ? mix(.455, 1.08, smooth(.21, .73, abs(vx) / width)) : 1;
    const vy = lift * sin(angle) * radius * rise;
    const gravity = (0.058 + 0.042 * f) * v.H;
    const X = (u) =>
      x +
      vx * spreadAt(1.18 + 0.45 * d, u, 0.22 + 0.15 * e) +
      u * (6 + 4 * b) +
      u * sin(1.92 * u + 22 * h) * 2.45;
    const Y = (u) =>
      y +
      vy * spreadAt(1.36, u, 0.19 + 0.15 * e) +
      fallAt(0.64, u, gravity) -
      0.014 * v.H * rangeAt(2, u);
    const hx = X(u),
      hy = Y(u);
    const clear = 1 - smooth(v.base / v.H - 0.14, v.base / v.H - 0.055, hy / v.H);
    const glow = (1 - smooth(0.54 * life, life, u)) * (0.59 + 0.71 * h) * clear;
    if (glow < 0.003) continue;
    const tint = j % 6 === 0 ? hotGold : j % 4 === 0 ? gold : s.main;
    const sparkle = 0.3 + 0.76 * (0.5 + 0.5 * sin(15 * u + 17 * f)) ** 3;
    const r = 0.74 + 0.91 * e;
    const gain = glow * (0.36 + 0.64 * smooth(0.014, 0.31, u));
    const tail = min(u, 1.34 + 0.92 * l);
    let bx = hx,
      by = hy;
    for (let k = 1; k <= 16; k++) {
      const p = k / 16,
        lag = tail * p;
      const tx = X(u - lag) + sin(u * 2 + 18 * f + 5 * lag) * lag;
      const ty = Y(u - lag) + lag * lag * 6.9;
      const intensity = gain * (1 - p) ** 1.61 * (0.55 + 0.24 * sin(23 * (u - lag) + 19 * b));
      g.line(tx, ty, bx, by, r * (1 - 0.42 * p), tint, intensity, 0.28);
      bx = tx;
      by = ty;
    }
    g.dot(hx, hy, 1.82 * r, hotGold, gain * (0.64 + sparkle));
    g.glow(hx, hy, 17, tint, 0.16 * gain * sparkle);
    if (e > 0.86) g.star(hx, hy, 23, hotGold, 0.73 * sparkle * gain);
    for (let k = max(0, floor(18 * (u - 1.78))); k < 18 * u; k++) {
      const [p, q, w, m, n, z] = seedAt(937 * j + k + 43);
      const release = (k + p) / 18;
      const age = u - release;
      if (age < 0) continue;
      const strength = (1 - smooth(0, 0.64 + 1.12 * w, age)) * gain;
      if (strength < 0.01) continue;
      const at = release + 0.13 * rangeAt(7, age);
      const tx = X(at) + age * (q - 0.35) * 20,
        ty = Y(at) + age * (13 * m + 12 * age);
      const shimmer = 0.14 + 1.8 * (0.5 + 0.5 * sin(16 * t + z * 32)) ** 5;
      g.line(
        tx,
        ty - age * 3,
        tx,
        ty,
        0.84 + 0.96 * n,
        k % 2 === 0 ? tint : silk,
        strength * shimmer * 1.1,
        0.73
      );
    }
    if (j % 9 === 0) g.smoke(hx, hy, 0.099 * v.H, tint, 0.022 * gain, 130 * l);
  }
}

function grandShell(g, v, s, x, y, t) {
  const crown = s.kind === 'crown';
  satellites(g, v, s, x, y, t, crown);
  if (crown) goldenRain(g, v, s, x, y, t);
  const radius = s.r * v.zoom;
  const light = 1 - smooth(0.77, 3.24, t);
  g.lamp(x / v.W, 0.19, rose, 0.66 * light);
  if (t >= 3.4) return;
  // Alternating concentric pistils. The hot core gives way to independent
  // coloured beads and a small delayed inner ring rather than one flat disk.
  for (let layer = 0; layer < 3; layer++) {
    const scale = [1, 0.705, 0.386][layer] * (crown ? 0.76 : 1);
    const count = [248, 153, 79][layer];
    const tint = (crown ? [rose, hotGold, pink] : [pink, violet, hotGold])[layer];
    const age = t - [0, 0.089, 0.208][layer];
    if (age <= 0) continue;
    const reach = radius * scale;
    for (let j = 0; j < count; j++) {
      const [a, b, c, d, e, f, h, l] = seedAt(131 * layer + s.id * 911 + j);
      const dt = age - a * 0.044;
      const life = 1.74 + 1.34 * b;
      if (dt <= 0 || dt > life) continue;
      const z = 1 - (2 * j + 1) / count;
      const r = reach * sqrt(1 - z * z) * (0.94 + 0.094 * c);
      const theta = j * 2.39996 + d * 0.069 + layer;
      const radial = (u) => r * spreadAt(1.71 + 0.48 * f, u, 0.37 + 0.11 * h);
      const X = (u) => x + cos(theta) * radial(u) + u * (5 * e + 2);
      const Y = (u) => y + sin(theta) * radial(u) + fallAt(1.04, u, (0.035 + 0.022 * l) * v.H);
      const hx = X(dt),
        hy = Y(dt);
      const gain =
        (1 - smooth(life * 0.48, life, dt)) *
        (0.54 + 0.69 * d) *
        (1 - smooth(v.base / v.H - 0.143, v.base / v.H - 0.059, hy / v.H));
      const hue = dt < 0.092 ? silk : j % 7 === 0 ? s.tip : tint;
      const lag = max(0, dt - 0.036 - 0.19 * (1 - smooth(0.08, 0.89, dt)));
      g.line(X(lag), Y(lag), hx, hy, 0.86 + 0.47 * h, hue, 0.64 * gain, 0.83);
      const twinkle = 0.56 + 0.42 * cos(dt * 8.1 + 23 * d) ** 2;
      g.dot(hx, hy, 1.27 + 0.98 * e, hue, gain * (0.71 + 1.16 * twinkle));
      g.glow(hx, hy, 12, hue, 0.097 * gain);
      if (j % 17 === 0) g.star(hx, hy, 22, white, 0.84 * gain * twinkle);
      if (j % 21 === 0) g.smoke(hx, hy, 0.38 * reach, hue, 0.037 * gain, l * 44);
    }
  }
}
