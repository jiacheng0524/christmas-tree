const ladderTiming = { start: 0.55, apex: 3.9, wide: 4.7, release: 6.3, end: 8.45 };
const ladderLean = 0.405;
const burnTime = (u) =>
  (ladderTiming.apex - ladderTiming.start) * (u + 0.017 * sin(TAU * u) - 0.008 * sin(TAU * 2 * u));
// The cable starts nearly horizontal and straightens as the tension rises.
// Measure the run in units of height to keep its shape across aspect ratios.
const ladderCurve = (h) => 0.27 * h + (0.73 * Math.acosh(1 + 11.2 * h)) / Math.acosh(12.2);

// Lay out the rungs and the fuse along arc length. Sampling more densely
// at the foot keeps the first few rungs on the bend, perpendicular to it.
const ladderHeightAt = (() => {
  const n = 768,
    lengths = new Float64Array(n + 1),
    heights = new Float64Array(n + 1);
  let x = 0,
    y = 0;
  for (let i = 1; i <= n; i++) {
    const h = (i / n) ** 2,
      next = ladderLean * ladderCurve(h);
    lengths[i] = lengths[i - 1] + Math.hypot(next - x, h - y);
    x = next;
    y = h;
  }
  for (let i = 1, j = 1; i <= n; i++) {
    const d = lengths[n] * (i / n);
    while (lengths[j] < d) j++;
    const f = (d - lengths[j - 1]) / (lengths[j] - lengths[j - 1]);
    heights[i] = ((j - 1 + f) / n) ** 2;
  }
  return (u) => {
    const index = n * u * (1.115 - 0.115 * u);
    const i = min(n - 1, floor(index));
    return mix(heights[i], heights[i + 1], index - i);
  };
})();
// Screen-space placement is shared with the brightness probes. Revisit
// the cord at the instant a spark detached to recover its launch point.
function ladderPath(ax, ay, x, height, width, t) {
  const lean = (x - ax) / height;
  return function path(u, side, clock = t) {
    const h = ladderHeightAt(u),
      gust = sin(h * PI);
    const sway = gust * (0.0045 * sin(5.9 * h - clock * 0.78) + 0.0013 * sin(19.3 * h - clock * 0.83));
    const center = mix(ax, x, ladderCurve(h)) + sway * height;
    const radius =
      width * (1 - 0.411 * h) * (0.925 + 0.085 * cos(6 * h - clock * 0.78) + 0.021 * sin(h * 31 + clock));
    const lower = max(0, h - 0.001),
      upper = min(1, h + 0.001);
    const angle =
      Math.atan2(lean * (ladderCurve(upper) - ladderCurve(lower)), upper - lower) +
      0.041 * sin(8 * h - 0.51 * clock);
    // The foot lies along the shore. Rungs seen edge-on are foreshortened
    // there, so both rails meet the same bank above the waterline.
    const tilt = 0.19 + 0.81 * smooth(0, 0.055, h);
    return [center + side * radius * cos(angle), ay - height * h + side * radius * sin(angle) * tilt];
  };
}
function skyLadder(g, v, s, x, y, age) {
  const t = age + s.flight;
  const held = ladderTiming.release - ladderTiming.start;
  const coolingTime = t - held;
  const fallTime = ladderTiming.end - ladderTiming.release;
  if (t <= 0 || coolingTime >= fallTime) return;
  const ax = projectX(v, s.origin),
    ay = min(projectY(v, launchRidge(v, s.origin) + 0.003), v.base - v.H * 0.0138);
  const height = ay - y;
  const scale = height / 610;
  const heat = color(0xff9a3a),
    coal = color(0xff5c26),
    golden = color(0xffce78);
  const power = smooth(0, 0.068, t) * (1 - smooth(fallTime - 0.75, fallTime, coolingTime));
  const width = height * 0.0158;
  const path = ladderPath(ax, ay, x, height, width, t);
  const time = (u, side) =>
    burnTime(u) + side * sin(u * PI) * (0.013 * sin(21 * u) + 0.007 * cos(49 * u) + 0.016);
  // Rungs cool in place. Clusters of still-hot grains detach as each
  // section goes out. They inherit the position at release, not the sway.
  const release = (u) => 0.41 + 0.052 * u + 0.085 * sin(22 * u) + 0.05 * sin(49 * u);
  const envelope = (u, lag) =>
    power *
    (1 - smooth(release(u) - 0.28, release(u) + 0.47, coolingTime)) *
    (0.64 + 0.27 * exp(-lag * 0.93) + 0.51 * exp(-lag * 9.3));
  // The same moving front controls direct radiance, smoke and the gritty
  // white combustion tips. No bright outline is ever drawn ahead of it.
  const ground = power * (0.18 + 0.72 * exp(-t * 1.59)) * (1 - smooth(0, 0.62, coolingTime));
  g.lamp(ax / v.W, 0.051, heat, ground);
  const frontX = path(clamp(t / s.flight), 0)[0];
  g.lamp(
    frontX / v.W,
    0.111,
    heat,
    power * (0.09 + 0.21 * smooth(0.28, 2.46, t)) * (1 - smooth(0, 1.46, coolingTime))
  );
  g.glow(ax, ay - 9, 84 * scale, heat, 0.43 * ground);
  g.smoke(ax, ay - 7, 74 * scale, coal, 0.19 * ground, 62 + t * 0.11);
  // Each side of the fuse releases hot gas into the crosswind. At first it
  // bubbles up around the wire. Over time the cooler column pulls clear.
  const embers = 1 - smooth(0.08, 1.48, coolingTime);
  const frontAge = t - s.flight;
  const flareLight = 1 - smooth(0, 0.54, frontAge);
  for (let i = 0; i < 53; i++) {
    const [a, b, c, d, e, f, h, k] = seedAt(1587 + i);
    const u = (i + 0.84 * a) / 53;
    const birth = burnTime(u);
    const age = t - birth;
    if (age <= 0) continue;
    const [px, py] = path(u, 0, birth);
    const swell = rangeAt(2.1, age);
    const gust = sin(u * 17.4 + 1.2) + 0.57 * cos(u * 41.1);
    const cluster = 0.5 + 0.5 * sin(22 * u + 1.62 * cos(14 * u));
    const turbulence = sin(12 * u + age * 1.8) * 4 + cos(42 * u + age * 1.7) * 2;
    const spread = 0.89 + 0.3 * cluster + 0.18 * gust;
    const radius = scale * spread * (10 + 11 * d + 26 * swell + (7 + 5 * b) * age);
    // A short lateral push carries the first hot curl off the rails.
    // The older wake keeps moving at the gentler speed of the onshore breeze.
    const sweep = rangeAt(2.25, age) ** 2;
    const wind = (19 + 6 * b + 3 * gust) * sweep + (16 + 4 * gust + 8 * h + 7 * u) * age * rangeAt(1.14, age);
    const rise = (6 + 10 * c) * age + 5 * swell;
    const cx = px + scale * (wind + (k - 0.49) * (9 + 17 * swell) + swell * turbulence);
    const cy = py - scale * (rise + 9 * (a - 0.5) + swell * turbulence * 0.6);
    // Thin the smoke according to the ignition time of this particular
    // rung. It stays luminous at the moving tip, even near the summit.
    const thick = power * smooth(0, 0.099, age) * (0.57 + 0.4 * cluster + 0.27 * e);
    const density =
      thick *
      (0.36 + 0.59 * cluster) *
      (1 - 0.39 * smooth(0.15, 1.13, age)) *
      (1 - 0.84 * smooth(0.68, 4.9, age)) *
      (1 - 0.66 * smooth(0.02, 1.85, coolingTime));
    const light =
      embers *
      (0.144 + 1.43 * exp(-2.25 * age) + 0.32 * exp(-0.56 * age)) *
      (0.63 + 0.51 * f + 0.33 * cluster);
    g.plume(
      cx,
      cy,
      radius * (0.9 + 0.32 * b),
      radius * (0.72 + 0.26 * f),
      px,
      py,
      age,
      density * 0.79,
      light,
      132 * k
    );
    // Small, fast rolls on the windward edge catch a last flash of light.
    // They move independently of the older, grey volume behind them.
    const rim = radius * (0.35 + 0.19 * a);
    const ex = cx + radius * (b - 0.48) * 1.45;
    const ey = cy - radius * (0.17 + 0.44 * d);
    g.plume(ex, ey, rim, rim * (0.73 + 0.48 * e), px, py, age, density * 0.53, light * 0.81, 89 * e);
    // The bright front sheds a denser curl just behind the two hot tips.
    const front = thick * (1 - smooth(0.095, 0.55, age));
    if (front > 0.005) {
      const r = scale * (9 + 16 * sqrt(age) + 10 * c);
      g.plume(
        px + scale * ((a - 0.45) * 12 + wind * 0.64),
        py - scale * age * 9,
        r * 0.97,
        r * 1.13,
        px,
        py,
        age,
        front * (0.33 + 0.32 * cluster),
        light * 1.11,
        39 * h
      );
      g.glow(px, py, r * 1.6, heat, front * (0.13 + 0.24 * f) * exp(-age * 2.25));
    }
  }
  // Unlike the solid core, a shed star continues to drift, cool and
  // accelerate downward. Its short streak follows the actual trajectory.
  function shed(u, side, lag, key, initial, gain = 1) {
    if (lag < 0 || lag > 2.2) return;
    const [a, b, c, d, e, f, q, k] = seedAt(key);
    const life = (initial ? 0.74 : 0.86) + 1.32 * a;
    if (lag > life) return;
    const born = t - lag;
    const [sx, sy] = path(u, side, born);
    // Cinders come off the line in little showers. Vary the number of
    // bright grains at birth, leaving their subsequent flight continuous.
    const rush = sin(81 * u - 3.1 * born + side + 1.7 * sin(33 * u - born));
    if (!initial) gain *= 0.37 + 1.13 * smooth(-0.77, 0.94, rush);
    const vx = side * scale * (15 + 68 * c * c) * (initial ? 1.32 : 1);
    const vy = scale * (d - 0.62) * (initial ? 84 : 48);
    const gx = (dt) =>
      sx +
      vx * rangeAt(2.38, dt) * 0.66 +
      scale *
        ((9 + 12 * f) * (dt - rangeAt(1.54, dt) / 1.54) +
          dt * 2.5 * sin(4.7 * dt + 21 * k) +
          (side > 0 ? 1 : 0.21) * (8 + 28 * d * d) * rangeAt(2.25, dt));
    const gy = (dt) =>
      sy + vy * rangeAt(1.66, dt) * 0.64 + scale * (99 + 109 * b) * (dt - rangeAt(1.72, dt) / 1.72);
    const flicker = 0.65 + 1.05 * (0.5 + 0.5 * sin((12 + 6 * b) * lag + 91 * f)) ** 4;
    const energy =
      gain * power * (1 - smooth(0.16, life, lag)) * (0.28 + 1.32 * e * e) * (initial ? 1.24 : 1.05);
    const hue = lerpColor(lag < 0.27 ? silk : golden, coal, smooth(0.31, life, lag));
    const r = (0.235 + 0.43 * k) * sqrt(scale);
    let xx = gx(lag),
      yy = gy(lag);
    g.dot(xx, yy, r * 1.14, hue, energy * flicker * 1.97);
    const tail = (0.019 + 0.07 * q) * (initial ? 1.07 : 0.94);
    for (let j = 1; j <= 3; j++) {
      const prev = max(0, lag - (j * tail) / 3);
      const nx = gx(prev),
        ny = gy(prev);
      g.line(nx, ny, xx, yy, r * (1 - 0.09 * j), hue, energy * (1.13 - 0.29 * j), 0.54);
      xx = nx;
      yy = ny;
      if (!prev) break;
    }
    if (k > 0.93) g.glow(gx(lag), gy(lag), 7.5 * r, heat, energy * flicker * 0.28);
  }

  // Some cinders persist after the wire has gone dark. Air resistance
  // slows their crosswind travel. Downward speed approaches a terminal
  // value so the embers fall visibly through the vacated silhouette.
  if (coolingTime > 0) {
    for (let i = 0; i < 3180; i++) {
      const [a, b, c, d, e, f, h, k] = seedAt(3254 + i);
      const u = (i + a) / 3180;
      const side = i % 2 ? 1 : -1;
      const dropAt = release(u) + 0.46 * (b - 0.5);
      const elapsed = coolingTime - dropAt;
      const life = 1.23 + 1.31 * e + 0.13 * u;
      if (elapsed < 0 || elapsed >= life) continue;
      const [x0, y0] = path(u, side, held + dropAt);
      const wind = (5 + 8 * u + 4 * sin(19 * u)) * scale;
      const outward = scale * (side * (19 + 15 * f) + 32 * (c - 0.5));
      const X = (dt) => x0 + wind * dt + outward * (1 - exp(-2 * dt)) + 2 * scale * dt * sin(6 * dt + 42 * d);
      const Y = (dt) => y0 + scale * (12 * f * dt + (84 + 113 * h) * (dt - rangeAt(1.56, dt) / 1.56));
      const spark = 0.62 + 0.78 * sin(11 * elapsed + 52 * k) ** 4;
      const fade = smooth(0, 0.165, elapsed) * (1 - smooth(0.01, life, elapsed));
      // The growing trails must share the available light with their heads.
      const cooling = 1 - 0.38 * smooth(0.22, 0.9, coolingTime);
      const strength = power * cooling * fade * (0.15 + 0.92 * d ** 2);
      const tint = lerpColor(golden, coal, smooth(0.07, 1.57, elapsed));
      const r = sqrt(scale) * (0.29 + 0.46 * k);
      const xx = X(elapsed),
        yy = Y(elapsed);
      const before = max(0, elapsed - 0.023 - 0.084 * f);
      g.dot(xx, yy, r * 1.4, tint, strength * spark * 1.79);
      g.line(X(before), Y(before), xx, yy, r * 0.82, tint, 1.26 * strength, 0.91);
      if (k > 0.75) g.glow(xx, yy, 8 * r, heat, strength * spark * 0.18);
    }
  }
  for (const side of [-1, 1]) {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 14; i++) {
      const mid = 0.5 * (lo + hi);
      if (time(mid, side) > t) hi = mid;
      else lo = mid;
    }
    const head = t >= s.flight ? 1 : lo;
    const tip = path(head, side);
    const flare = power * flareLight * (0.86 + 0.14 * sin(28 * t + side));
    g.star(...tip, 17 * scale, silk, flare * 1.26);
    g.glow(...tip, (23 + 8 * sin(17 * t + side)) * scale, heat, 0.35 * flare);
    // Each strand visibly sears for a moment as the flame climbs past it.
    for (let i = 0; i < 19; i++) {
      const [a, b, c, d, f] = seedAt(862 + i + side * 411);
      const u = head - 0.019 * a;
      if (u <= 0) continue;
      const [px, py] = path(u, side);
      const flicker = 0.6 + 0.37 * sin(32 * t + 108 * b + side);
      const dx = scale * (c - 0.51) * 4.3;
      g.dot(px + dx, py + scale * (d - 0.4) * 3, scale * (0.54 + f * 0.83), silk, flare * flicker * 1.72);
      g.glow(px + dx, py, scale * (3 + f * 8), heat, flare * flicker * 0.32);
    }
    g.dot(...tip, 1.45 * sqrt(scale), white, 2.67 * flare);
    // Short, uneven strings of hot granules, with dim patches left in
    // cooling sections. Count is independent of the output frame rate.
    const total = 811;
    for (let i = 0; i < total; i++) {
      const u = i / total;
      if (u >= head) break;
      const [a, b, c, d, e, f, h, k] = seedAt(3962 + side * 1371 + i);
      const lag = max(0, t - time(u, side));
      const p = path(u, side),
        q = path(min(head, (i + 1) / total), side);
      const amp = envelope(u, lag);
      // Each short piece of rail holds a different amount of material.
      // Let it cool unevenly while keeping the climbing tips intact.
      const grain = seedAt(1702 + side * 1921 + floor(i / 9));
      const knot = 0.5 + 0.5 * sin(58 * u + side * 2.1 + 0.68 * lag + 0.74 * sin(123 * u + 2.1 * lag));
      const char =
        0.07 +
        (0.21 + 0.97 * smooth(0.03, 0.91, knot)) *
          (0.32 + 0.74 * grain[1] + 0.22 * sin(4.8 * t + 42 * grain[6]));
      const flicker = (0.33 + 1.18 * a) * (0.76 + 0.39 * sin(21 * t + 71 * b));
      const intensity = amp * flicker * mix(1, char, smooth(0.15, 1.35, lag));
      const r = (0.3 + 0.47 * d) * sqrt(scale);
      const hue = lag < 0.18 ? silk : lag < 1.46 ? golden : heat;
      const dx = ((b - 0.5) * 1.95 + 0.42 * sin(133 * u + 4.88 * t)) * scale;
      g.line(p[0] + dx, p[1], q[0] + dx * 0.71, q[1], r, hue, 1.63 * intensity, 0.25);
      g.dot(
        p[0] + scale * (c - 0.5) * 2.13,
        p[1] + scale * (e - 0.5) * 2.3,
        r * 1.24,
        golden,
        1.42 * intensity
      );
      g.dot(
        p[0] + side * (0.16 + k * k * 4.16) * scale,
        p[1] + (h - 0.64) * 5.34 * scale,
        r * 0.8,
        heat,
        intensity * 0.9
      );
      if (i % 6 === 0) g.glow(...p, 7 * scale, heat, intensity * 0.37);
      if (i % 11 === 0) g.glow(...p, 19 * scale, heat, intensity * 0.135);
      if (i % 3 === 0)
        g.line(
          p[0] + side * (1 + 3.5 * f) * scale,
          p[1] + 6.3 * scale * h,
          ...q,
          r * 0.64,
          heat,
          intensity * 0.6,
          0.82
        );
      shed(u, side, lag - 0.103 * k, i + side * 1672 + 2723, true);
      for (let j = 0; j < 3; j++) {
        const key = i + 2207 * j + side * 831;
        const delay = (j + seedAt(key)[3]) * (1.16 - 0.63 * u);
        shed(u, side, lag - delay, key + 4033, false);
      }
      // Keep throwing small independent sparks while the wide shot holds.
      // A spark carries its birth position with it even as the cable moves.
      const span = held - time(u, side);
      for (let j = 0; j < 6; j++) {
        const key = i + 1753 * j + side * 910 + 7123;
        const delay = 0.6 + ((j + seedAt(key)[2]) * (span - 0.6)) / 6;
        shed(u, side, lag - delay, key + 227, false, 0.76 + 0.31 * sin(20 * u + delay * 3 + side));
      }
    }
  }

  // A crosspiece burns inward from its two knots. The cord carries patches
  // of unequal fuel. Once a patch breaks away it cannot relight on the cord.
  for (let j = 0; j < 40; j++) {
    const [a, b, c, d, e, f, h, k] = seedAt(1187 + j);
    const u = clamp((j + 0.16 * (a - 0.5)) / 39);
    const left = time(u, -1);
    const right = time(u, 1);
    if (t <= min(left, right)) continue;
    const patches = 3 + floor(3 * k);
    const slope = (e - 0.5) * 0.38 * width;
    const bow = (0.21 + 1.27 * f) * scale;
    // All grains stay attached to the same curved thread until release.
    const sag = (s) => slope * s + (1 - s * s) * (bow + 0.56 * scale * sin(4 * s + j));
    const litAt = (s) =>
      min(
        left + 0.034 * d + (1 + s) * (0.058 + 0.121 * c),
        right + 0.047 * h + (1 - s) * (0.045 + 0.123 * a)
      );
    const bed = (0.28 + 1.04 * b) * power;
    const end = held + release(u) + 0.49 * (h - 0.56);
    const seam = (i) => {
      const shift = 0.55 * (seedAt(j * 109 + i * 17 + 358)[0] - 0.5);
      return (2 * (i + (i === 0 || i === patches ? 0 : shift))) / patches - 1;
    };
    for (let m = 0; m < patches; m++) {
      const key = j * 109 + m * 17;
      const [size, depth, delay, phase, speed, rush, lean, grain] = seedAt(key + 358);
      const lo = seam(m);
      const hi = seam(m + 1);
      const center = mix(lo, hi, 0.53);
      const struck = litAt(center);
      const lag = t - struck;
      const span = end - struck;
      // Thin patches split while other parts are still catching. A slowly
      // burning knot may outlast the neighbouring rail by a few tenths.
      const split =
        struck + (depth < 0.52 ? mix(0.36, span - 0.18, delay ** 1.42) : span + 0.52 * (delay - 0.56));
      const secondsLeft = split - t;
      const flutter = sin(lag * (7 + speed * 6) + 93 * phase);
      const hot = (0.5 + 0.5 * flutter) ** 2;
      const flare = smooth(-0.38, -0.08, t - split) * (1 - smooth(-0.08, 0.06, t - split));
      const fuel = (0.23 + depth) * (0.16 + 0.97 * hot + 0.58 * rush);
      const grains = 4 + floor(4 * size);
      for (let i = 0; i < grains; i++) {
        const [p, q, r, ash, spin, tone, toss, glow] = seedAt(key + i + 4367);
        const s = mix(lo, hi, (i + 0.14 + 0.72 * p) / grains);
        const elapsed = t - litAt(s) - 0.016 * q;
        if (elapsed < 0) continue;
        const drop = split + 0.19 * (r - 0.48) + (s - center) * (lean - 0.5) * 0.49;
        const dt = max(0, t - drop);
        if (dt > 1.18) continue;
        let [px, py] = path(u, s, t - dt);
        px += 0.94 * (p - 0.5) * scale;
        py += sag(s) + (q - 0.5) * 1.5 * scale;
        const flash = exp(-8.1 * elapsed);
        const flicker = 0.76 + 0.24 * sin(19 * elapsed + 21 * spin);
        const radius = (0.27 + 0.38 * ash) * sqrt(scale);
        if (!dt) {
          const burning = smooth(-0.08, 0.34, drop - t);
          const ignition = smooth(0, 0.021, elapsed);
          const ember = (0.14 + 0.89 * burning) * fuel + (0.63 + 0.33 * tone) * flare + 1.38 * flash;
          const light = bed * ignition * ember * flicker * (0.48 + 1.04 * glow);
          const color = lerpColor(coal, silk, smooth(0.06, 1.17, ember));
          // A tiny luminous core and a tongue of flame pointing into the
          // breeze. Do not connect the grains with a continuous stroke.
          const tongue = (0.34 + 3.3 * toss) * (0.54 + 0.81 * hot + flash) * scale;
          const gust = 0.26 + 0.27 * sin(13 * lag + 2 * s + phase * 31);
          g.dot(px, py, radius * 1.08, color, light * 1.6);
          g.line(
            px + tongue * (gust + 0.22 * spin),
            py - tongue,
            px,
            py,
            radius * 0.87,
            heat,
            light * 1.36,
            0.98
          );
          g.line(
            px - (0.35 + 1.21 * tone) * scale,
            py + (0.83 - p) * scale,
            px,
            py,
            radius,
            color,
            light * 1.41,
            0.71
          );
          if (i % 2 === 0) g.glow(px, py, scale * (3.6 + 3.8 * tone), heat, light * 0.19);
        } else {
          // Same grain, same initial position, now subject to gravity
          // and a shared sideways impulse from the crumbling patch.
          const life = 0.46 + 0.72 * glow;
          if (dt >= life) continue;
          const travelX = (v) =>
            px + scale * ((lean * 39 - 17 + 12 * (spin - 0.5)) * rangeAt(1.83, v) + 9 * v);
          const travelY = (v) =>
            py + scale * ((15 * toss - 7) * rangeAt(2, v) + fallAt(1.93, v, 85 + 81 * ash));
          const ember = bed * (0.39 + 0.98 * tone) * (1 - smooth(0, life, dt)) * flicker;
          const tint = lerpColor(golden, coal, smooth(0.11, life, dt));
          const before = max(0, dt - 0.022 - 0.051 * spin);
          const xx = travelX(dt),
            yy = travelY(dt);
          g.dot(xx, yy, radius * 1.35, tint, ember * 1.63);
          g.line(travelX(before), travelY(before), xx, yy, radius * 0.75, tint, ember, 0.78);
        }
      }
      if (lag <= 0 || secondsLeft < -0.09) continue;
      const [x, y] = path(u, center);
      const flicker = (0.53 + 0.47 * sin(11 * lag + 24 * grain)) ** 2;
      const light = bed * (0.31 * exp(-lag * 9) + 0.11 * fuel * flicker + 0.18 * flare);
      g.glow(x, y + sag(center), scale * (8 + 12 * rush), heat, light * smooth(-0.09, 0.12, secondsLeft));
      // A flare on an active knot lights just its own wisp of smoke.
      // Older, broader smoke is already being carried away by the wind.
      const flame = bed * (smooth(0.43, 1.51, fuel) * flicker + 0.91 * flare);
      if (flame > 0.03) {
        g.smoke(
          x + 1.6 * scale,
          y + sag(center) - 2.8 * scale,
          (6 + 10 * rush) * scale,
          heat,
          flame * 0.32,
          grain * 73 + lag * 0.18
        );
        g.glow(x, y + sag(center), scale * (4 + 6 * speed), golden, flame * 0.35);
      }
    }
  }
}
