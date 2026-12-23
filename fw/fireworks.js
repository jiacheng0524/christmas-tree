// All particles can be evaluated from time since ignition. Seeking and
// exporting evaluate the same trajectories without recycling frame history.
const rand = randomSource(9435043);
const seeds = Array.from({ length: 8192 }, () => Array.from({ length: 8 }, rand));
const seedAt = (i) => seeds[i & 8191];

function lift(g, v, s, x, y, age, power) {
  const { flight, origin, id } = s;
  if (age < -flight || age > 1.48) return;
  const ax = projectX(v, origin),
    ay = projectY(v, launchRidge(v, origin) + 0.002);
  const phase = clamp(1 + age / flight);
  const slow = s.kind === 'crown' || s.kind === 'brocade';
  const fast = s.kind === 'salute';
  const shaped = s.kind === 'lamb';
  // Fast mines punch through the low layer at speed. The high shells
  // hang at the top briefly and leave a fading tail before breaking.
  const climb = fast ? 0.44 : slow ? 0.995 : 0.9;
  const tailStrength = slow ? 1 - smooth(-0.49, -0.13, age) * 0.93 : fast ? 1 - smooth(0, 0.16, age) : 1;
  const bend = sin(id * 3) * v.zoom * 5;
  // Velocity decreases up to the break. The launch, the final coasting
  // ember and the break have exactly the same end point on every frame.
  const X = (u) => mix(ax, x, u * (1.21 - 0.21 * u)) + bend * sin(PI * u);
  const Y = (u) => mix(ay, y, u * (1 + climb - climb * u));
  const hx = X(phase),
    hy = Y(phase);
  const liftoff = exp(-max(0, flight + age) * 4.7) * power;
  g.glow(ax, ay, 67, gold, liftoff * 0.5);
  g.smoke(ax, ay, 45, silk, 0.18 * liftoff, id);
  let prevX = hx,
    prevY = hy;
  for (let i = 0; i < 13; i++) {
    const lag = 0.036 * i,
      u = phase - lag / flight;
    if (u < 0) break;
    const px = X(u),
      py = Y(u);
    const gain = (1 - i / 13) ** 1.95 * power * tailStrength * (1 - smooth(0.01, 0.61, age));
    g.line(px, py, prevX, prevY, 1.04, gold, 0.94 * gain, 0.12);
    prevX = px;
    prevY = py;
  }
  // Carry the same colour all the way from a shore mortar into its
  // shaped break. The bright moving head crosses the older, low willows.
  // Each spark inherits a little of the shell's tangential velocity.
  if (shaped) {
    const heat = power * (1 - smooth(-0.042, 0.125, age));
    if (age < 0) {
      g.star(hx, hy, 42, pearlGold, heat);
      g.glow(hx, hy, 40, s.tint, 0.22 * heat);
    }
    for (let i = 0; i < 175; i++) {
      const [a, b, c, d, e] = seedAt(id * 751 + i);
      const u = (i + a) / 175;
      if (u > phase) break;
      const dt = age + (1 - u) * flight;
      const life = 0.27 + 0.29 * b;
      if (dt >= life) continue;
      const speed = (1.21 - 0.42 * u) * (x - ax) / flight;
      const drift = (0.12 * speed + 73 * (c - 0.5)) * rangeAt(3.8, dt) / 3.8;
      const v = (1 + climb - 2 * climb * u) * (y - ay) / flight;
      const tx = X(u) + drift;
      const ty = Y(u) + 0.065 * v * rangeAt(6.8, dt) / 6.8 + fallAt(2.8, dt, 96);
      const brightness = power * (1 - smooth(0.03, life, dt)) * (0.39 + 1.41 * e * e);
      g.line(tx + d - 0.5, ty + 3 + 7 * b, tx, ty, 0.7 + c, i % 3 ? s.tint : honey, brightness, 0.92);
      g.dot(tx, ty, 0.8 + d, pearlGold, brightness * 1.8);
    }
  }
  const pieces = floor(flight * (slow ? 136 : 71));
  for (let j = 0; j < pieces; j++) {
    const [a, b, c, d, e, h] = seedAt(id * 139 + j);
    const u = (j + a) / pieces;
    if (u > phase) break;
    const lag = age + (1 - u) * flight;
    const tail =
      (1 - smooth(0.04, fast ? 0.25 + 0.15 * h : 0.49 + 0.92 * h, lag)) *
      (slow ? 1 - smooth(0.87, 0.966, u) : 1);
    if (!tail) continue;
    const tx = X(u) + lag * (13 * a - 4),
      ty = Y(u) + lag * (11 * b + lag * 14);
    if (j % 7 === 0) g.smoke(tx, ty, 9 + lag * 17, gold, 0.064 * tail * power, j * 0.118);
    g.line(tx, ty + 2 + 4 * e, tx, ty, 0.44 + c, gold, tail * power * (0.29 + 1.55 * d ** 3), 0.86);
  }
  if (age < 0) {
    const flame = power * (0.85 + 0.15 * sin(age * 20 + id)) * (1 - 0.78 * smooth(0.76, 0.994, phase));
    if (slow) {
      g.star(hx, hy, 56, silk, flame * 1.21 * tailStrength);
      g.glow(hx, hy, 46, gold, flame * 0.23 * tailStrength);
    }
    g.glow(hx, hy, 29, silk, 0.41 * flame);
    g.star(hx, hy, 26, silk, flame * 0.74);
    g.dot(hx, hy, 2.86, silk, 2.09 * flame);
    g.dot(hx, hy, 1.72, white, 1.8 * flame);
    g.lamp(hx / v.W, 0.018, silk, 0.126 * flame + 0.055 * liftoff);
  }
}

// Separate the early loss of radial speed from the downward acceleration.
// A rapidly braking component and a slower coast keep the break punchy
// without speeding up the descent. Both start at the exact same position.
const rangeAt = (drag, t) => 1 - exp(-drag * t);
const fallAt = (drag, t, speed) => speed * (t - rangeAt(drag, t) / drag);
const spreadAt = (drag, t, impulse = 0.34) => impulse * rangeAt(6.8, t) + (1 - impulse) * rangeAt(drag, t);
const hotGold = color(0xffe5b7);
const copper = color(0xff8843);

// The first few frames illuminate the gas at the point of ignition.
// This light is small and warm even when the stars burn pink or violet.
function ignition(g, v, s, x, y, R, age, power) {
  if (age > 0.45) return;
  const flash = power * exp(-25 * age);
  const warmth = power * exp(-10 * age);
  const burst = R * (0.048 + 0.22 * rangeAt(11, age));
  g.lamp(x / v.W, 0.025 + (0.43 * R) / v.W, hotGold, 1.52 * flash + 0.28 * warmth);
  g.star(x, y, 0.24 * R + 8, white, flash * 2.2);
  g.glow(x, y, 0.48 * R, hotGold, flash * 0.54);
  g.glow(x, y, burst, white, flash * 2.7);
  g.dot(x, y, 3 + 0.011 * R, white, 4 * flash + 0.93 * warmth);
  for (let i = 0; i < 11; i++) {
    const [a, b, c, d] = seedAt(1283 * s.id + i);
    const radius = R * (0.063 + 0.083 * c + age * 0.3);
    const shift = burst * 1.6;
    g.smoke(
      x + (a - 0.5) * shift,
      y + (b - 0.5) * shift,
      radius,
      hotGold,
      warmth * (0.09 + 0.21 * d),
      d * 83 + 0.39 * age
    );
  }
  // Short-lived case sparks have different speeds and stop well inside
  // the luminous stars. They do not leave a second expanding ring.
  for (let i = 0; i < 31; i++) {
    const [a, b, c, d, e] = seedAt(911 * s.id + i);
    const t = age - b * 0.023;
    if (t <= 0 || t > 0.09 + 0.32 * d) continue;
    const theta = TAU * a;
    const r = R * (0.065 + 0.28 * c);
    const vx = r * cos(theta),
      vy = r * sin(theta);
    const tail = rangeAt(10, max(0, t - 0.06));
    const head = rangeAt(10, t);
    const glow = power * (1 - smooth(0.047, 0.09 + 0.32 * d, t));
    g.line(
      x + vx * tail,
      y + vy * tail,
      x + vx * head,
      y + vy * head,
      0.62 + e * 0.81,
      t < 0.096 ? hotGold : copper,
      1.45 * glow,
      0.83
    );
  }
}

function shell(g, v, s, t) {
  const { at, py, px, id, flight, main, tip, kind } = s;
  const age = t - at;
  const tiny = kind === 'salute',
    crown = kind === 'crown',
    blossom = kind === 'blossom';
  const willow = kind === 'willow';
  const duration = crown ? 6.38 : tiny ? 2.36 : willow ? 5.1 : blossom ? 3.86 : 3.41;
  if (age < -flight || age > duration + 2.6) return;
  const x = projectX(v, px),
    y = projectY(v, py),
    R = s.r * v.zoom;
  if (kind === 'gate') return gateFan(g, v, s, t, x, y);
  const power = min(1, 0.47 + s.r / 224);
  lift(g, v, s, x, y, age, power);
  if (age < 0) return;
  const carrier = kind === 'cloud' || kind === 'petal';
  ignition(g, v, s, x, y, R, age, power * (tiny ? 0.44 : carrier ? 0.5 : 1));
  // Discrete flashes at the left and right of the bay. At midnight the
  // high crown and its two neighbours each illuminate their own waterline.
  // Reserve the darker pocket above the crown for the golden figures.
  const interactive = s.start != null;
  const wing = !interactive && (willow || blossom) && at >= 19 && at < 19.1;
  if (age < 3.4 && (crown || wing || (tiny && at < 10) || interactive)) {
    let strength = 0.08 * exp(-7 * age);
    if (interactive) strength = 0.17 * exp(-1.93 * age);
    if (wing) strength = 0.26 * exp(-4 * age) + 0.13 * exp(-1.28 * age);
    if (crown) strength = 0.38 * exp(-5.1 * age) + 0.18 * exp(-1.62 * age);
    const hue = lerpColor(white, main, smooth(0, 0.33, age));
    g.radiate(x / v.W, y / v.H, crown ? 0.175 : wing ? 0.145 : 0.087, hue, strength);
  }
  if (tiny) return salute(g, v, s, x, y, R, age);
  if (crown || kind === 'brocade') return grandShell(g, v, s, x, y, age);
  if (kind === 'wisteria') return wisteria(g, v, s, x, y, age);
  if (carrier) {
    cloudBreak(g, v, s, x, y, age);
    return;
  }
  const burning = power * (1 - smooth(0.31, 0.95, age / duration));
  const light = burning * (0.52 + 0.48 * smooth(0, 0.19, age)) * (1 - 0.29 * smooth(0.44, 1.87, age));
  const width = 0.018 + (R / v.W) * (0.19 + 0.43 * spreadAt(1.2, age));
  g.lamp(x / v.W, width, main, 1.02 * light);
  g.lamp(x / v.W, width * 0.51, tip, 0.18 * light);
  const wind = 7 * v.zoom;
  // The trail of the rising comet continues into the centre of the break.
  // Retain its residual momentum for the whole cloud of stars.
  const ax = projectX(v, s.origin),
    ay = projectY(v, launchRidge(v, s.origin) + 0.002);
  const travelX = (0.79 * (x - ax) - PI * sin(id * 3) * v.zoom * 5) / flight;
  const travelY = ((y - ay) * 0.1) / flight;
  const coast = rangeAt(1.85, age) / 1.85;
  const smoke = smooth(0, 0.2, age) * (1 - smooth(1.1, duration + 2.6, age));
  const cloudRadius = R * spreadAt(1.12, age);
  for (let n = 0; n < 24; n++) {
    const [a, b, c, d, e] = seedAt(id * 489 + n);
    const sx = x + travelX * coast + cloudRadius * (a - 0.48) * 1.53 + wind * age * (1.15 + 0.63 * d);
    const sy = y + travelY * coast + cloudRadius * (b - 0.5) * 1.41 + age * 4;
    const lum = smoke * (0.009 + 0.041 * burning) * (0.24 + d);
    g.smoke(sx, sy, R * (0.14 + 0.28 * c + age * 0.068), n % 4 ? main : tip, lum, e * 17 + age * 0.018);
  }
  if (age >= duration) return;
  const count = willow ? 168 : floor(102 + s.r * 0.455);
  for (let i = 0; i < count; i++) {
    const [a, b, c, d, e, f, h, l] = seedAt(id * 437 + i);
    const z = 1 - (2 * (i + 0.5)) / count;
    const inner = !willow && i % 5 === 0;
    const radial = (sqrt(1 - z * z) * (0.919 + b * 0.119)) / (1 - 0.045 * z);
    const angle = i * 2.399963 + id + 0.17 * (c - 0.5);
    const strands = willow && h > 0.68 ? 2 : 1;
    for (let j = 0; j < strands; j++) {
      const [q, w, u, o, m, n, p, k] = seedAt(id * 47 + i * 91 + j + 350);
      const dt = age - q * 0.018 - (inner ? 0.048 : 0);
      if (dt <= 0) continue;
      const span = duration * (0.69 + 0.21 * d + 0.1 * n) * (inner ? 0.72 : 1);
      if (dt >= span) continue;
      const fade = 1 - smooth(willow ? 0.53 : 0.61, 1, dt / span);
      const dir = angle + (j ? 0.092 * (m - 0.5) : 0);
      const radius = R * radial * (0.95 + 0.091 * o) * (inner ? 0.49 : j ? 0.94 : 1);
      const vx = cos(dir) * radius,
        vy = sin(dir) * radius;
      const drift = wind * (0.6 + 0.8 * p);
      const drag = (willow ? 1.19 : 1.59) * (0.9 + 0.2 * l);
      const impulse = 0.205 + 0.272 * a;
      const terminal = (willow ? 54 : 35) * (0.78 + 0.42 * f) * v.zoom;
      // A weak crosswind affects slow, separated stars more than the initial break.
      const X = (t) =>
        x +
        vx * spreadAt(drag, t, impulse) +
        (travelX * rangeAt(1.85, t)) / 1.85 +
        drift * fallAt(1.8, t, 1) +
        t * (1.1 + 1.5 * p) * sin(1.7 * t + 5 * f);
      const Y = (t) =>
        y + vy * spreadAt(drag, t, impulse) + (travelY * rangeAt(1.85, t)) / 1.85 + fallAt(0.94, t, terminal);
      const hx = X(dt),
        hy = Y(dt);
      const edge = 1 - smooth(v.base - 0.134 * v.H, v.base - 0.045 * v.H, hy);
      const ignitionGain = mix(0.12 + 1.05 * u ** 2, 1, smooth(0.035, 0.165, dt));
      const amp = power * fade * edge * (0.71 + 0.55 * u) * (j ? 0.63 : 1) * ignitionGain;
      if (amp < 0.004) continue;

      // The firing charge is warm. The coloured surface of each star
      // becomes visible a few frames later, with a small spread in timing.
      const colourTime = smooth(0.026 + 0.04 * e, 0.129 + 0.093 * b, dt);
      const tint = inner || k > 0.89 ? tip : main;
      const mature =
        willow && dt > 1.46 ? lerpColor(tint, copper, (0.09 + 0.44 * k) * smooth(1.46, span, dt)) : tint;
      const burningColor = colourTime < 1 ? lerpColor(hotGold, mature, colourTime) : mature;
      const weight = 0.91 + 0.47 * h + 0.25 * q;
      const shimmer = 0.37 + 0.86 * (0.5 + 0.5 * sin(dt * (10 + w * 11) + a * 39)) ** 3;
      const gain = amp * mix(1.08, shimmer, smooth(0.38, willow ? 1.87 : 1.29, dt));
      // Integrate a short camera exposure along the actual curved path.
      const last = max(0, dt - 0.02);
      g.line(X(last), Y(last), hx, hy, weight * 1.09, burningColor, gain * 1.41, 0.32);
      const trail = willow ? mature : burningColor;
      const longTail = willow || blossom;
      const exhaust = amp * (willow ? 1.02 + 0.3 * smooth(0.35, 1.28, dt) : blossom ? 0.86 : 0.37);
      const steps = willow ? 15 : blossom ? 9 : 4;
      const history = min(dt, (willow ? 2.15 : blossom ? 0.96 : 0.31) * (0.67 + 0.33 * e));
      let ex = hx,
        ey = hy;
      for (let m = 1; m <= steps; m++) {
        const frac = m / steps,
          lag = history * frac,
          at = dt - lag;
        const tx = X(at) + sin(4 * at + 9 * q) * lag * 1.25;
        const ty = Y(at) + lag * lag * 4.47;
        const strength =
          exhaust * (1 - frac + 0.012) ** 1.41 * (0.54 + 0.16 * exp(-dt * 3) + 0.12 * cos(24 * at + h * 10));
        const tintAtBirth = at < 0.16 ? lerpColor(hotGold, trail, smooth(0.035, 0.16, at)) : trail;
        g.line(tx, ty, ex, ey, weight * (1 - 0.5 * frac), tintAtBirth, strength, 0.16);
        ex = tx;
        ey = ty;
      }
      if (longTail) {
        const embers = willow ? 107 : 46;
        const life = willow ? 1.72 : 0.74;
        for (let l = max(0, floor(((dt - life) * embers) / span)); l < embers; l++) {
          const [aa, bb, cc, dd, ee, ff] = seedAt(853 * i + id * 124 + j * 89 + l);
          const birth = ((l + aa) * span) / embers;
          const lag = dt - birth;
          if (lag < 0) break;
          const left = 1 - smooth(0.03, life * (0.29 + 0.71 * cc), lag);
          if (left <= 0) continue;
          const flicker = 0.21 + 1.63 * (0.5 + 0.5 * cos(13 * lag + ff * 52)) ** 5;
          const at = birth + 0.12 * rangeAt(7.3, lag);
          const tx = X(at) + lag * (14 * bb - 3),
            ty = Y(at) + lag * (10 * ee + 9 * lag);
          g.dot(tx, ty, 0.58 + dd * 1.47, l % 3 ? trail : hotGold, left * exhaust * flicker * 1.8);
        }
      }
      const vanish = willow ? 1 - 0.28 * smooth(0.83, 2.18, dt) : 1.19;
      g.glow(hx, hy, 12 + weight * 1.8, burningColor, gain * 0.135 * vanish);
      g.dot(hx, hy, weight * (willow ? 1.37 : 1.94), burningColor, gain * 1.58 * vanish);
      g.dot(hx, hy, weight * 0.72, white, gain * 0.74 * vanish);
      if (p > 0.94) g.star(hx, hy, 18, white, gain * 0.72);
      // Only the flower shells have small secondary breaks. Start each
      // group where its own moving parent was at the moment of separation.
      if (blossom && i % 3 === 0) {
        const lag = dt - (0.84 + 0.53 * c);
        if (lag > 0 && lag < 1.34) {
          const bx = X(dt - lag * 0.8) + lag * drift * 0.42,
            by = Y(dt - lag * 0.68) + lag * lag * 12;
          for (let k = 0; k < 14; k++) {
            const [aa, bb, cc, dd] = seedAt(id * 168 + i * 43 + k);
            const rad = R * 0.1 * sqrt(aa) * spreadAt(2.74, lag);
            const strength = smooth(0, 0.048, lag) * (1 - smooth(0.13, 0.31 + 0.92 * dd, lag));
            g.dot(
              bx + rad * cos(bb * TAU),
              by + rad * sin(bb * TAU),
              0.9 + cc,
              tip,
              1.54 * amp * strength * shimmer
            );
          }
        }
      }
    }
  }
}

// Hot gases left by recent breaks drift downwind. Later flashes can light
// them again even when the original shell has gone dark. Work in world
// space so the smoke stays with the original firing position as we tilt.
function afterglow(g, v, score, t) {
  const dark = smooth(8.1, 9.25, t);
  if (!dark) return;
  const { W, H } = v;
  // A small population of fixed, distant lights is visible only against
  // the darker parts of the sky once the first flash has revealed the city.
  for (let i = 0; i < 765; i++) {
    const [a, b, c, d, e, f, h] = seedAt(i + 253);
    const x = projectX(v, a),
      y = projectY(v, 0.39 * b - 0.16);
    if (y < 0 || x < 0 || x > W) continue;
    const twinkle = 0.73 + 0.24 * sin(t * (1 + f) + e * 42);
    const power = dark * twinkle * (0.028 + 0.44 * d ** 7);
    g.dot(x, y, 0.7 + 1.11 * h, c < 0.24 ? silk : ice, power);
    if (d > 0.974) g.glow(x, y, 10, ice, 0.061 * power);
  }
  const sources = score.filter((s) => s.at <= t && t - s.at < 1.65 && s.r >= 39);
  for (const s of score) {
    const age = t - s.at;
    if (age <= 0 || age >= 8.6 || s.r < 72) continue;
    let fill = 0.007 + 0.052 * exp(-age * 1.28);
    let hue = s.main;
    for (const next of sources) {
      if (s === next) continue;
      const dx = (next.px - s.px) * W - 9 * age,
        dy = (next.py - s.py) * H;
      const near = exp(-(dx * dx + dy * dy) / (2.38 * s.r * s.r));
      const power = near * (next.r / 196) * exp(-3.18 * (t - next.at));
      fill += 0.042 * power;
      hue = lerpColor(hue, next.main, min(0.84, power));
    }
    const lit = fill * smooth(0.01, 0.69, age) * (1 - smooth(3.35, 8.6, age));
    const swell = s.r * spreadAt(0.97, age);
    const originX = projectX(v, s.px),
      originY = projectY(v, s.py);
    for (let j = 0; j < 18; j++) {
      const [a, b, c, d, e, f, h] = seedAt(43 * s.id + 127 * j);
      const dx = (a - 0.44) * swell + age * (8 + 7 * e);
      const dy = (b - 0.5) * swell + age * (7 * d - 5);
      const extent = (0.118 + 0.36 * c) * s.r + age * (9 + 8 * f);
      g.smoke(
        originX + dx * v.zoom,
        originY + dy * v.zoom,
        extent * v.zoom,
        hue,
        lit * (0.2 + 0.55 * h),
        e * 274 + age * 0.026
      );
    }
  }
}
