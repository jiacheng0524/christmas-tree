// Silver and gold daughters from the existing cloud carriers. Their centres
// follow a visible descending branch before the little stars separate.
const bankGlitterTones = [
  color(0xffedc8),
  color(0xfff4e9),
  color(0xff7470),
  color(0xffba72),
  color(0xff9591),
  color(0x93ffd0),
  color(0xff88b0),
  color(0xffc0a4),
  color(0xc7b4ff),
];
function bankGlitter(g, v, s, x, y, age) {
  const time = s.at + age;
  if (age < 0.22 || time >= 26.35) return;
  const { W, H, zoom } = v;
  // In the portrait framing the same 21 shells share a narrower horizon.
  const finalFade = (1 - smooth(25.3, 26.35, time)) * (v.portrait ? 0.62 : 0.88);
  const count = 5 + (s.id % 3 === 0 ? 1 : 0);

  for (let j = 0; j < count; j++) {
    const [a, b, c, d, e, f, h, k] = seedAt(s.id * 173 + 71 * j + 2261);
    const start = 0.24 + 0.24 * a + 0.042 * j;
    const flight = 0.75 + 0.31 * b;
    const elapsed = age - start;
    if (elapsed < 0) continue;

    const target = max(0.038, min(0.962, s.px + (c - 0.5) * 0.137));
    const height = 0.026 + 0.037 * d;
    const targetX = projectX(v, target);
    const targetY = projectY(v, launchRidge(v, target) - height);
    // An initially brisk outward glide slows while gravity draws the
    // fragment toward the lower band. Both ends remain on their parents.
    const traceX = (u) =>
      mix(x, targetX, rangeAt(1.5, u) / rangeAt(1.5, 1)) + (e - 0.5) * 0.012 * W * sin(PI * u);
    const traceY = (u) => mix(y, targetY, u * (0.54 + 0.46 * u));
    const current = min(1, elapsed / flight);
    const since = elapsed - flight;
    const tracerFade = finalFade * (1 - smooth(-0.06, 0.2, since));
    if (tracerFade > 0.004) {
      for (let n = 0; n < 7; n++) {
        const u1 = max(0, current - (0.028 * n) / flight);
        const u0 = max(0, u1 - 0.027 / flight);
        const strength = tracerFade * (1 - n / 7) ** 1.7;
        g.line(
          traceX(u0),
          traceY(u0),
          traceX(u1),
          traceY(u1),
          (0.46 + 0.25 * f) * zoom,
          bankGlitterTones[j % 2],
          0.48 * strength,
          0.3
        );
      }
      g.dot(
        traceX(current),
        traceY(current),
        (1.08 + 0.4 * h) * zoom,
        bankGlitterTones[0],
        0.69 * tracerFade
      );
    }
    if (since < 0 || since > 2.3) continue;

    const envelope = finalFade * smooth(0, 0.12, since) * (1 - smooth(1.12, 2.25, since));
    if (envelope <= 0.003) continue;
    const unit = min(H, 1350) * zoom;
    const rx = (0.027 + 0.026 * e) * unit * (v.portrait ? 0.68 : 1);
    const ry = (0.016 + 0.019 * f) * unit;
    const stars = 61 + floor(39 * h);
    const direction = TAU * k;
    const drift = (2 + 4 * c) * zoom;
    const softTint = bankGlitterTones[2 + ((s.id + j) % (bankGlitterTones.length - 2))];
    g.lamp(targetX / W, (1.3 * rx) / W, softTint, 0.032 * envelope);
    g.glow(targetX, targetY, 1.55 * rx, softTint, 0.12 * envelope);

    // Small, uneven puffs catch the colour of their own stars and are
    // clipped by the common skyline mask in the renderer.
    for (let n = 0; n < 4; n++) {
      const [p, q, r, z] = seedAt(s.id * 191 + 31 * j + n + 303);
      const smokeAge = max(0, since - 0.22 * p);
      const plume = envelope * (0.014 + 0.023 * z);
      if (n < 2) {
        const r0 = (22 + 19 * r + smokeAge * 8) * zoom;
        g.mist(
          targetX + rx * (p - 0.5) * 1.45 + smokeAge * drift,
          targetY + ry * (q - 0.66) - smokeAge * 6 * zoom,
          r0 * 1.4,
          r0,
          softTint,
          0.73 * envelope,
          0.32 + 0.82 * exp(-2.5 * smokeAge),
          59 * z
        );
      }
      g.smoke(
        targetX + rx * (p - 0.5) * 1.6 + smokeAge * drift,
        targetY + ry * (q - 0.5) + smokeAge * 4 * zoom,
        (20 + 16 * r + smokeAge * 5) * zoom,
        softTint,
        plume,
        z * 61 + smokeAge * 0.08
      );
    }

    for (let i = 0; i < stars; i++) {
      const [p, q, r, z, m, n, u, w] = seedAt(s.id * 947 + 149 * j + 17 * i + 831);
      const t = since - 0.14 * p;
      const life = 0.82 + 0.77 * q + 0.28 * n;
      if (t <= 0 || t >= life) continue;
      const angle = i * 2.399963 + direction + 0.18 * (r - 0.5);
      const depth = 1 - (2 * i + 1) / stars;
      const projection = sqrt(max(0, 1 - depth * depth)) * (0.41 + 0.94 * z);
      const vx = cos(angle) * rx * projection;
      const vy = sin(angle) * ry * projection * (0.66 + 0.34 * m);
      const scatter = (u) => rangeAt(3.05 + 0.8 * r, u);
      const px = (u) => targetX + vx * scatter(u) + u * drift;
      const py = (u) => targetY + vy * scatter(u) + unit * (0.005 + 0.005 * w) * u * u;
      const lifeFade = 1 - smooth(0.52 * life, life, t);
      const flicker = (0.5 + 0.5 * sin(t * (12.6 + 6 * m) + 30 * u)) ** 6;
      const brightness = finalFade * smooth(0, 0.09, t) * lifeFade * (0.3 + 0.7 * flicker);
      if (brightness < 0.006) continue;
      const tint = m > 0.83 ? softTint : bankGlitterTones[(i + j) % 5 < 3 ? 1 : 0];
      const headX = px(t);
      const headY = py(t);
      const previous = max(0, t - (0.055 + 0.09 * w));
      g.line(
        px(previous),
        py(previous),
        headX,
        headY,
        (0.36 + 0.34 * n) * zoom,
        tint,
        brightness * (0.29 + 0.34 * z),
        0.7
      );
      g.dot(headX, headY, (1.06 + 1.13 * r) * zoom, tint, brightness * (1.39 + 0.66 * z));
    }
  }
}
