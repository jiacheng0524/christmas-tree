// The high shells, middle bouquets and fountains have different ranges.
// The vertical view puts the two high shells BELOW the figures. The wide
// view leaves them either side of the year, with space between the layers.
const lilac = color(0x9f65ff),
  coral = color(0xff4666),
  orchid = color(0xee73ff),
  aqua = color(0x57b9ff);
function midnightScore(add, v) {
  const P = v.portrait;
  const k = min(1, v.W / 1710);
  function side(at, dir, wide, tall, style, body, tips, flight) {
    const [margin, y, r] = P ? tall : wide;
    const x = dir < 0 ? margin : 1 - margin;
    return add(at, x, y, P ? r : r * k, style, body, tips, flight);
  }
  side(19, -1, [0.149, 0.182, 244], [0.202, 0.306, 198], 'willow', rose, silk, 2.83);
  side(19.03, 1, [0.153, 0.177, 232], [0.201, 0.294, 192], 'blossom', lilac, pink, 2.91);
  side(19.34, 1, [0.082, 0.355, 95], [0.079, 0.226, 74], 'peony', aqua, ice, 1.76);
  side(19.52, -1, [0.243, 0.302, 112], [0.347, 0.272, 86], 'blossom', lilac, pearlGold, 1.98);
  side(19.69, 1, [0.241, 0.305, 102], [0.341, 0.277, 74], 'willow', coral, silk, 2.06);
  side(19.86, -1, [0.088, 0.366, 104], [0.082, 0.226, 69], 'peony', gold, pearlGold, 1.51);
  side(21.42, 1, [0.108, 0.344, 117], [0.10, 0.374, 92], 'wisteria', orchid, ice, 2.04);
  side(21.63, -1, [0.112, 0.345, 112], [0.104, 0.369, 91], 'wisteria', pink, lilac, 2.26);
  side(22.14, -1, [0.073, 0.375, 102], [0.127, 0.395, 104], 'blossom', blue, orchid, 1.72);
  side(22.43, 1, [0.077, 0.379, 95], [0.123, 0.382, 114], 'peony', rose, gold, 1.91);
  for (const dir of [-1, 1]) {
    const origin = dir < 0 ? 0.338 : 0.642;
    for (let i = 0; i < 11; i++) {
      const u = i / 10;
      const foot = dir < 0 ? origin : 1 - origin;
      const px = foot - (P ? 0.279 : 0.231) * u + (P ? 0.01 : -0.014);
      const py = (P ? 0.293 : 0.158) + (0.116 + 0.043 * (1 - P)) * u * u + 0.014 * sin(i * 1.87);
      const flight = 1.52 - 0.47 * u + 0.14 * cos(2.2 * i);
      add(
        19.17 - 0.39 * u + 0.074 * sin(i * 3.4 + dir),
        dir < 0 ? px : 1 - px,
        py,
        21,
        'gate',
        i % 3 === 0 ? pink : i % 4 === 0 ? orchid : honey,
        silk,
        flight,
        origin
      );
    }
  }
}

// Each stream is a launched star, so the foot of the fan stays on the
// skyline. Sparks are shed onto shorter ballistic paths along the way up.
function gateFan(g, v, s, t, x, y) {
  const { flight, at, id, main } = s;
  const age = t - at + flight;
  if (age < 0 || age > flight + 1.92) return;
  const x0 = projectX(v, s.origin),
    y0 = projectY(v, launchRidge(v, s.origin) + 0.002);
  const X = (u) => mix(x0, x, rangeAt(0.68, u) / rangeAt(0.68, flight));
  const Y = (u) => y + (y0 - y) * (1 - u / flight) ** 2;
  const speed = ((x - x0) * 0.68) / (exp(0.68 * flight) - 1);
  const r = (0.95 + 0.24 * cos(id * 5)) * (s.fan ? 1.27 : 1);
  const amp = 1 - smooth(0.06, 1.18, age - flight);
  const hx = X(age),
    hy = Y(age);
  if (amp > 0.01) {
    g.glow(hx, hy, 21, main, 0.21 * amp);
    g.dot(hx, hy, 2.57, silk, 1.54 * amp);
    g.star(hx, hy, 22, pearlGold, 0.74 * amp);
    g.lamp(hx / v.W, 0.027, main, 0.047 * amp);
  }
  for (let i = 0; i < 27; i++) {
    const lag = 0.025 * i,
      u = age - lag;
    if (u < 0) break;
    const prev = max(0, u - 0.025);
    const v1 = (1 - smooth(-0.23, 0.72, u - flight)) * (1 - i / 27) ** 2;
    g.line(X(prev), Y(prev), X(u), Y(u), r, main, v1 * 0.75, 0.33);
    if (i % 4 === 0) g.smoke(X(u), Y(u), 14 + 12 * lag, main, 0.018 * v1, id + i);
  }
  // The final low mines are white-hot at their feet. Split a few of
  // the climbing stars early, so small flecks fall through the longer
  // arcs. Stay above the ridge, preserving the silhouettes of the hills.
  if (s.fan) {
    const kick = smooth(0, 0.026, age) * (1 - smooth(0.05, 0.38, age));
    g.glow(x0, y0 - 5, 39, main, 0.095 * kick);
    g.smoke(x0 + age * 5, y0 - 12 * age, 28, hotGold, 0.042 * kick, id);
    for (let i = 0; i < 52; i++) {
      const [a, b, c, d, e, f] = seedAt(229 * id + i);
      const u = age - a * 0.125;
      const life = (0.58 + 0.83 * d) * flight;
      if (u <= 0 || u > life) continue;
      const reach = (0.22 + 0.69 * b) * (y0 - y);
      const drift = (0.51 + 0.53 * b) * speed + 73 * (e - 0.5);
      const px = t => x0 + drift * rangeAt(1.26, t);
      const py = t => y0 - reach * rangeAt(3.83, t) + 83 * t * t;
      const prev = max(0, u - 0.042 - 0.058 * c);
      const fire = (1 - smooth(0.13, life, u)) * (0.27 + 1.06 * cos(e + u * (8 + 15 * f)) ** 4);
      if (py(u) > y0) continue;
      g.line(px(prev), py(prev), px(u), py(u), 0.46 + c * 0.4, main, fire * 0.65, 0.85);
      g.dot(px(u), py(u), 0.71 + f, i % 3 ? pearlGold : main, fire * 1.51);
    }
  }
  for (let i = 0; i < 131; i++) {
    const [a, b, c, d, e, f] = seedAt(172 * id + i);
    const when = ((i + d) * (flight + 0.39)) / 131;
    const lag = age - when;
    if (lag < 0) break;
    const life = 0.36 + 0.96 * a;
    if (lag > life) continue;
    const dx = (speed * 0.16 + (b - 0.46) * 21) * rangeAt(2.5, lag);
    const dy = lag * (c * 9 + 29 * lag);
    const gain = (1 - smooth(0.04, life, lag)) * (1 - smooth(-0.04, 0.44, when - flight));
    const twinkle = (0.5 + 0.5 * sin(f * 40 + lag * 19)) ** 4;
    g.dot(
      X(when) + dx,
      Y(when) + dy,
      0.65 + e * 1.18,
      i % 7 ? main : pearlGold,
      gain * (0.34 + 1.41 * twinkle)
    );
  }
}

// A violet raceme. Separate stars fan out first. Their tips release
// individual capsules, each retaining a fraction of its parent's speed.
function wisteria(g, v, s, x, y, age) {
  if (age > 4.27) return;
  const { r, id, main, tip } = s;
  const k = v.portrait ? 1.34 : 1;
  const light = 1 - smooth(0.95, 3.96, age);
  g.lamp(x / v.W, (0.69 * r) / v.W, main, 0.57 * light);
  g.smoke(x + age * 11, y + r * 0.27, 1.21 * r, main, 0.099 * light * smooth(0, 0.39, age), id);
  for (let i = 0; i < 61; i++) {
    const [a, b, c, d, e, f, h, l] = seedAt(id * 137 + i);
    const angle = (i / 60 - 0.5) * PI * 1.22 + (a - 0.5) * 0.13;
    const reach = r * (0.58 + 0.46 * d);
    const vx = sin(angle) * reach,
      vy = -cos(angle) * reach * 0.76;
    const top = 0.75 + 0.27 * a + 0.25 * c;
    const u = age - b * 0.04;
    if (u < 0) continue;
    const X = (q) => x + vx * spreadAt(1.62, q, 0.21) + 5 * q;
    const Y = (q) => y + vy * spreadAt(1.61, q, 0.18) + k * 32 * q * q;
    const fade = 1 - smooth(top - 0.07, top + 0.85, u);
    const tone = i % 3 === 0 ? tip : main;
    const lag = min(u, 0.33 + 0.24 * c);
    for (let j = 0; j < 12; j++) {
      const t = u - (j * lag) / 12;
      g.line(
        X(t - lag / 12),
        Y(t - lag / 12),
        X(t),
        Y(t),
        0.66 + 0.57 * f,
        j % 7 ? main : silk,
        fade * (1 - j / 12) * (0.36 + 0.25 * c),
        0.14
      );
    }
    g.dot(X(u), Y(u), 2.27, pearlGold, 1.62 * fade);
    g.glow(X(u), Y(u), 17, main, 0.26 * fade);
    for (let j = 0; j < 24; j++) {
      const [m, n, p, z, q, w] = seedAt(i * 176 + id * 711 + 19 * j);
      const birth = top * (0.33 + 0.68 * pow((j + n) / 24, 0.54));
      const fall = u - birth;
      if (fall < 0) break;
      const life = 1.17 + 1.37 * l + 0.39 * z;
      if (fall > life) continue;
      const push = rangeAt(2.2, fall);
      const xx =
        X(birth) +
        push * (0.26 * vx * exp(-birth) + 18 * (q - 0.42)) +
        fall * (6 + 5 * e) +
        sin(fall * 6 + z * 87) * 3 * fall;
      const yy =
        Y(birth) +
        k *
          (0.23 * (Y(birth + 0.3) - Y(birth)) * push +
            fall * (8 + 19 * n) +
            fall * fall * (29 + 14 * m));
      const gain =
        smooth(0, 0.089, fall) *
        (1 - smooth(0.51 * life, life, fall)) *
        (1 - smooth(0.401, 0.49, yy / v.H));
      const shine = (0.5 + 0.5 * cos(12 * fall + 70 * w)) ** 5;
      const power = gain * (0.19 + 1.13 * shine) * (0.49 + 0.57 * h);
      const hue = j % 8 === 0 ? silk : j % 3 === 0 ? tone : main;
      g.line(xx, yy - 1.5 - 5 * fall, xx, yy, 0.74 + p * 0.82, hue, power * 0.67, 0.96);
      g.dot(xx, yy, 1.19 + p, hue, 1.29 * power);
      if (z > 0.7) g.glow(xx, yy, 14, hue, 0.19 * power);
      if (m > 0.944) g.star(xx, yy, 17, white, 0.92 * power);
    }
  }
}
