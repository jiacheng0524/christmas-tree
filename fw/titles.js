// The marks describe *directions of travel*. Nothing here is drawn as a
// filled glyph. All stars share the shell renderer, haze and exposure curve.
const honey = color(0xffaa4f),
  pearlGold = color(0xffedb9),
  marigold = color(0xffb546),
  amber = color(0xff8222);
const figures = {
  3: [
    [
      [-31, -30],
      [-23, -53, 25, -61, 30, -32],
      [34, -14, 16, -3, -5, -3],
    ],
    [
      [-5, -3],
      [24, -6, 35, 10, 25, 30],
      [14, 55, -29, 57, -35, 33],
    ],
  ],
  2: [
    [
      [-30, -25],
      [-24, -59, 31, -60, 30, -29],
      [30, -9, 6, 5, -9, 19],
      [-17, 26, -25, 35, -34, 46],
    ],
    [
      [-34, 46],
      [-13, 41, 9, 49, 29, 44],
    ],
  ],
  1: [
    [
      [-24, -26],
      [-13, -30, -3, -39, 6, -47],
    ],
    [
      [6, -47],
      [6, -19, 0, 22, -1, 46],
    ],
    [
      [-25, 46],
      [-10, 44, 8, 45, 23, 46],
    ],
  ],
  0: [
    [
      [5, -48],
      [-35, -51, -49, 44, -6, 48],
      [34, 52, 49, -45, 5, -48],
    ],
  ],
  7: [
    [
      [-28, -32],
      [-27, -35, -26, -42, -25, -46],
      [-7, -46, 12, -43, 36, -46],
    ],
    [
      [36, -46],
      [14, -20, -5, 7, -17, 47],
    ],
  ],
};

// Equal-length samples avoid hot spots where two arcs meet or a pen turns.
function measureCurves(curves) {
  const segments = [];
  let distance = 0;
  for (const path of curves) {
    let a = path[0];
    for (const controls of path.slice(1)) {
      let prev = a;
      for (let k = 1; k <= 64; k++) {
        const u = k / 64,
          v = 1 - u;
        const p = [0, 1].map(
          (i) =>
            v * v * v * a[i] +
            3 * v * v * u * controls[i] +
            3 * v * u * u * controls[2 + i] +
            u * u * u * controls[4 + i]
        );
        const dx = p[0] - prev[0],
          dy = p[1] - prev[1],
          len = Math.hypot(dx, dy);
        segments.push({ start: distance, prev, dx: dx / len, dy: dy / len });
        distance += len;
        prev = p;
      }
      a = prev;
    }
  }
  return { segments, distance };
}

// A dense inner stream has a broader layer of cooler, short-lived embers.
function digitStars(digit, count, seed) {
  const rnd = randomSource(seed);
  const { segments, distance } = measureCurves(figures[digit]);
  let segment = 0;
  return Array.from({ length: count }, (_, i) => {
    const d = (distance * (i + rnd())) / count;
    while (segment + 1 < segments.length && segments[segment + 1].start < d) segment++;
    const { start, prev, dx, dy } = segments[segment];
    const depth = (rnd() + rnd() + rnd() - 1.5) * (i % 6 ? 7.9 : 17.4);
    return [
      (prev[0] + dx * (d - start) - dy * depth) * 0.01,
      (prev[1] + dy * (d - start) + dx * depth) * 0.01,
      abs(depth) > 6.5,
    ];
  });
}
const countStars = [3, 2, 1].map((n) => digitStars(n, n === 1 ? 1050 : 1490, 77214 + n * 77));
// 开场 321 倒计时使用老版 nu 字体（Long Cang 手写楷体）采样星点，
// 不再使用海岸版 16-18 秒的 countStars 曲线倒计时。
const countShots = [0.397, 0.574, 0.456].map((origin, i) => ({
  id: 833 + i,
  origin,
  flight: 1.64 + i * 0.07,
  at: 16 + i,
}));
// The closing line is a personal signature instead of the year figures.
const nameShots = [0.338, 0.508, 0.642].map((origin, i) => ({
  id: 940 + i,
  origin,
  flight: 1.66 + 0.06 * cos(i * 2),
  at: 22.02 + 0.27 * i,
}));
const wishShots = [0.338, 0.456, 0.574, 0.642].map((origin, i) => ({
  id: 915 + i,
  origin,
  flight: 1.48 + 0.07 * cos(i * 2),
  at: [19.64, 19.92, 20.19, 20.45][i],
}));

// The loose stars of the bursting charge overshoot the figure, tumble out
// of focus and fall. The same point of ignition drives the shaped charge.
function shellDust(g, v, s, x, y, r, age, power) {
  if (age < 0 || age > 1.78) return;
  ignition(g, v, s, x, y, r, age, power);
  const n = r > 100 ? 320 : 92;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d, e, f, k, p] = seedAt(i + s.id * 317);
    const t = age - 0.029 * a;
    const life = 0.45 + 0.95 * b + 0.29 * k;
    if (t < 0 || t > life) continue;
    const theta = i * 2.39996 + 0.1 * p;
    const length = r * (0.46 + 0.83 * e);
    const dx = cos(theta) * length,
      dy = sin(theta) * length;
    const drag = 2 + 2.4 * c;
    const q = rangeAt(drag, t),
      last = rangeAt(drag, max(0, t - 0.09 - 0.13 * f));
    const fx = x + q * dx + t * 6,
      fy = y + q * dy + t * t * (25 + 12 * d);
    const amp = (1 - smooth(0.16, life, t)) * power;
    const tint = i % 4 === 0 ? pearlGold : marigold;
    g.line(
      fx - dx * (q - last),
      fy - dy * (q - last) - 4 * t,
      fx,
      fy,
      0.59 + 0.46 * a,
      tint,
      amp * 0.39,
      0.92
    );
    g.dot(fx, fy, 1.14 + 1.1 * f, tint, amp * (0.26 + 1.3 * p));
    if (i % 9 === 0) g.glow(fx, fy, 13, tint, amp * 0.115);
  }
}

// The long aerial burns keep shedding smaller short-lived stars. Different
// drag and lift times make distant tips arrive a little later than the core.
function starCloud(g, points, seed, mode, age, ox, oy, tx, ty, size, hold = 0) {
  const year = mode === 'year',
    wish = mode === 'wish';
  const pace = year ? 6.52 : wish ? 11.0 : 13.2;
  const burn = year ? 2.395 : wish ? 0.99 + hold : 0.83;
  const drift = year ? 5.95 : wish ? 4.6 : 0.5;
  const onset = year ? 0.217 : wish ? 0.14 : 0.093;
  const scale = wish ? 0.82 : year ? 1.02 : 1.13;
  const gain = wish ? 1.15 : year ? 1.08 : 1.12;
  const [dx, dy] = [tx - ox, ty - oy];
  const splay = smooth(burn - 0.12, burn + (year || wish ? 0.435 : 0.34), age);
  const wind = 1.4 * age;
  for (let i = 0; i < points.length; i++) {
    const [px, py, fringe] = points[i];
    const [a, b, c, d, e, f, h, k] = seedAt(i + seed * 461);
    const t = age - a * (year ? 0.08 : 0.036);
    if (t <= 0) continue;
    const life = burn + (k - 0.45) * (wish || year ? 0.32 : 0.24);
    const fade =
      1 - smooth(life - (year || wish ? 0.08 : 0.035), life + (wish || year ? 0.36 : 0.32), t);
    if (fade <= 0) continue;
    const resistance = pace * (0.71 + 0.64 * b);
    const spread = rangeAt(resistance, t);
    const vx = dx + px * size,
      vy = dy + py * size;
    const twinkle = 0.5 + 0.5 * sin(33 * h + t * (6 + 8 * k));
    const flutter = sin(t * 7 + 54 * k);
    const arc = size * (year ? 0.32 : 0.064) * spread * (1 - spread);
    const linger = max(0, t - 0.26);
    const drop = linger * (drift * (0.62 + 0.68 * d) + (fringe ? 2.75 : 0));
    const x =
      ox +
      vx * spread +
      (d - 0.48) * arc * 1.55 +
      wind +
      (0.7 + 1.37 * c) * flutter * spread +
      splay * (e - 0.5) * size * 0.33;
    const y =
      oy +
      vy * spread -
      arc * (0.55 + 0.48 * e) +
      drop +
      0.92 * twinkle * spread +
      splay * size * (0.09 + 0.46 * d);
    const light = fade * smooth(0.007 + c * onset * 0.71, onset + c * 0.13, t);
    const glow = (0.455 + 0.52 * f + 0.91 * twinkle ** 3) * (fringe ? 0.58 : 1);
    const pulse = 0.4 + 0.6 * (0.5 + 0.5 * sin(75 * d + t * (3.1 + 1.4 * e)));
    const tint = fringe
      ? amber
      : wish
        ? e > 0.39
          ? pearlGold
          : silk
        : e > 0.72
          ? pearlGold
          : e > 0.25
            ? marigold
            : honey;
    const power = gain * light * glow * pulse;
    const radius = scale * (1.01 + 1.47 * h + twinkle * 0.33);
    // Fast stars draw luminous radial traces. Slow ones leave broken,
    // short streaks below their tips rather than a solid luminous stroke.
    if (i % 11 === 0 && spread < 0.999) {
      const tail = spread - rangeAt(resistance, max(0, t - (year ? 0.089 : 0.055)));
      g.line(
        x - vx * tail,
        y - vy * tail,
        x,
        y,
        0.82,
        honey,
        fade * (1 - spread) * smooth(0, 0.064, t) * 0.92,
        0.96
      );
    }
    g.dot(x, y, radius, tint, power * 1.62);
    if (i % 5 === 1) g.glow(x, y, radius * 4.3, honey, 0.125 * power);
    if (i % 31 === 0) {
      const bright = power * twinkle ** 7;
      g.star(x, y, (23 + 33 * c) * scale, pearlGold, bright * 1.46);
      g.glow(x, y, 22 * scale, honey, 0.21 * bright);
    }
    if (i % 3 === 0 && t > 0.25) {
      const u = (t * (0.79 + 0.42 * f) + a) % 1;
      const heat = smooth(0.25, 0.5, t) * (1 - u) ** 1.12 * fade;
      const ex = x + u * (12 * b - 4),
        ey = y + u * u * (wish ? 26 : 52) * (1 + k);
      g.line(
        ex - 0.7,
        ey - 1.1 - 5 * u,
        ex,
        ey,
        0.61 + 0.64 * h,
        amber,
        heat * (wish ? 0.57 : 0.91),
        0.71
      );
      if (!wish && i % 9 === 0) g.dot(ex, ey, 0.95 + 0.6 * b, marigold, heat * 2.13);
    }
  }
}

// The unshaped stars keep their momentum. A wide, thin spray above the
// crown makes the split from a single shell to four figures visible.
function goldSpray(g, ox, oy, high, h, age) {
  if (age > 2.64) return;
  for (let i = 0; i < 655; i++) {
    const [a, b, c, d, e, f, k, p] = seedAt(5604 + i);
    const t = age - a * 0.108;
    const life = 0.56 + 1.96 * k * k;
    if (t < 0 || t > life) continue;
    const dx = (2 * b - 1) * h * (1.82 + 0.77 * p);
    const dy = -high + h * (1.38 * e - 0.79 + 0.25 * b);
    const resistance = 2.5 + c * 4.6;
    const q = rangeAt(resistance, t);
    const fall = fallAt(1.5, t, 62 + 54 * p);
    const x = ox + dx * q + t * 5,
      y = oy + dy * q + fall;
    const amp = smooth(0, 0.14, t) * (1 - smooth(0.17, life, t)) * (0.43 + 0.67 * f);
    const flash = (0.5 + 0.5 * sin(d * 80 + t * 14)) ** 5;
    const tail = q - rangeAt(resistance, max(0, t - 0.038 - 0.077 * f));
    g.dot(x, y, 0.72 + 1.52 * d, f > 0.78 ? pearlGold : honey, amp * (0.66 + flash * 1.51));
    if (i % 3 === 0)
      g.line(x - tail * dx, y - tail * dy - min(7, t * 6), x, y, 0.79, marigold, amp * 0.48, 0.89);
    if (i % 13 === 0) g.star(x, y, 13 + p * 24, pearlGold, flash * amp * 0.95);
  }
}

function skywriting(g, v, t) {
  if (t < 14.32 || t >= 24.9) return;
  const { W, H, portrait } = v;
  const sx = W * 0.5;
  // 海岸版自带 countStars 倒计时已移除：321 由开场独立倒计时呈现。
  // 圣诞快乐 — one shaped charge per character, held until the last burns out.
  if (t >= 17.35 && t < 22.4) {
    const h = min(0.15 * H, 0.16 * W);
    for (let i = 0; i < 4; i++) {
      const cue = wishShots[i],
        age = t - cue.at;
      const x = W * 0.5 + (i - 1.5) * h * 1.25;
      const y = H * (portrait ? 0.46 : 0.49);
      lift(g, v, cue, x, y, age, 0.81);
      if (age < 0) continue;
      const hold = 20.45 - cue.at;
      shellDust(g, v, cue, x, y, h * 0.59, age, 0.44);
      starCloud(g, wishStars[i], cue.id, 'wish', age, x, y, x, y, h, hold);
      g.lamp(x / W, 0.049, honey, 0.087 * (1 - smooth(21.6, 22.3, t)));
    }
  }
  const age = t - v.crown.at;
  if (age < 0) return;
  const ox = projectX(v, v.crown.px),
    oy = projectY(v, v.crown.py);
  const h = min(0.126 * H, 0.158 * W);
  const y = H * (portrait ? 0.31 : 0.33);
  goldSpray(g, ox, oy, oy - y, h, age);
  // 谢彬彬 — the signature blooms under the golden crown.
  const fade = 1 - smooth(24.2, 24.85, t);
  if (fade > 0) {
    const sign = fade >= 1 ? g : dimFire(g, fade);
    const hn = h * 0.82;
    for (let i = 0; i < 3; i++) {
      const cue = nameShots[i],
        sage = t - cue.at;
      if (sage < -cue.flight) continue;
      const x = sx + (i - 1) * hn * 1.3;
      lift(sign, v, cue, x, y, sage, 0.62);
      if (sage < 0) continue;
      const hold = max(0, 22.56 - cue.at);
      shellDust(sign, v, cue, x, y, hn * 0.5, sage, 0.36);
      starCloud(sign, nameStars[i], cue.id, 'wish', sage, x, y, x, y, hn, hold);
      sign.lamp(x / W, 0.05, honey, 0.1 * smooth(0, 0.3, sage) * (1 - smooth(1.9, 2.6, sage)));
    }
  }
}
