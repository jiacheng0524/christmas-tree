// Perspective still matters for shells at different distances. After the
// opening pull-back the view stays level on the opposite shore.
function shoreCamera(v, t, cue) {
  const { W, H, base } = v;
  const f = min(1.16 * H, 1.45 * W);
  const cam = {
    W,
    H,
    f,
    cx: 0.5 * W,
    cy: base,
    heart: [0, -(v.portrait ? 0.56 : 0.63) * H, f],
    mag: 1,
    dx: 0,
    dy: 0,
  };
  const { start, apex, wide } = ladderTiming;
  if (t >= wide) return cam;
  // Track the fire up the cable, then take a last step back once the
  // tip has caught. The water, the city and the sparks share this view.
  const rise = smooth(start, apex, t);
  const pull = smooth(apex, wide, t);
  const horizon = mix(0.62, v.portrait ? 0.855 : 0.829, smooth(start, apex - 0.78, t));
  const focus = mix(cue.origin, 0.5, smooth(start, apex - 1.15, t));
  cam.mag = 1 + (0.2 + 0.7 * (1 - rise)) * (1 - pull);
  cam.dx = W * (0.5 - focus * cam.mag);
  cam.dy = H * (mix(horizon, v.shore, pull) - v.shore * cam.mag);
  return cam;
}

function locate(cam, x, y, z, margin = 56) {
  if (z < 10) return null;
  const size = cam.f / z;
  const px = cam.cx + size * x,
    py = cam.cy + size * y;
  return px < -margin || px > cam.W + margin || py < -margin || py > cam.H + margin
    ? null
    : [px, py, size, z];
}

function distantStage(g, v) {
  const { mag, dx, dy } = v.camera;
  if (mag === 1) return g;
  const sprite =
    (fn) =>
    (x, y, r, ...rest) =>
      fn(x * mag + dx, y * mag + dy, r * mag, ...rest);
  return {
    dot: sprite(g.dot),
    star: sprite(g.star),
    glow: sprite(g.glow),
    smoke: sprite(g.smoke),
    line(x, y, u, w, r, ...rest) {
      g.line(x * mag + dx, y * mag + dy, u * mag + dx, w * mag + dy, r * mag, ...rest);
    },
    lamp(x, width, ...rest) {
      g.lamp(x * mag + dx / v.W, mag * width, ...rest);
    },
    // Air and water are evaluated in world space. A click during the
    // opening camera move has already been unprojected by burst().
    radiate: g.radiate,
    plume(x, y, rx, ry, sx, sy, ...rest) {
      g.plume(x * mag + dx, y * mag + dy, rx * mag, ry * mag, sx * mag + dx, sy * mag + dy, ...rest);
    },
    mist: g.mist,
  };
}
const peonyTones = [color(0xff3179), color(0xff72ba), color(0xbf65ff), color(0xffc0cd), color(0xff9557)];
const emberTones = [color(0xff8943), color(0xffbf6d), color(0xffde8d), color(0xffead0)];
const wisteriaTones = [color(0x7672ff), color(0xaa6dff), color(0xff6fd0), color(0xffabc4)];
function ignite3(g, cam, x, y, z, r, age, tint, seed, energy) {
  const p = locate(cam, x, y, z, 410);
  if (!p || age < 0 || age > 3.42) return;
  const [sx, sy, k] = p,
    spread = min(2.7, k) * r;
  const hot = energy * exp(-17 * age) * smooth(14, 160, p[3]);
  // The first split is a jagged, short-lived spray. A broad, even
  // disk of bloom otherwise hides the start of the individual trajectories.
  if (seed === 401 && age < 0.22) {
    for (let j = 0; j < 56; j++) {
      const [a, b, c, d, e] = seedAt(7086 + j);
      const dir = TAU * a;
      const speed = spread * (0.037 + 0.117 * b * b);
      const radius = speed * (0.26 + 0.98 * rangeAt(20, age));
      const dx = radius * cos(dir),
        dy = radius * sin(dir);
      const energy = 2.6 * (0.38 + c) * hot;
      g.line(sx + dx, sy + dy, sx + dx * 0.08, sy + dy * 0.08, 0.73 + 1.7 * d, silk, energy);
      g.dot(sx + dx, sy + dy, 1.13 + e, white, energy);
    }
    g.star(sx, sy, spread * 0.32, silk, hot * 3.4);
  } else {
    g.star(sx, sy, min(132, spread * 0.6), white, hot * 3);
  }
  const primary = seed >= 401 && seed <= 403;
  g.glow(sx, sy, min(160, spread * (primary ? 0.21 : 0.42)), silk, hot * (primary ? 0.91 : 1.67));
  g.dot(sx, sy, min(7, spread * 0.086), white, hot * 4.6);
  g.lamp(sx / cam.W, 0.14, tint, 0.42 * energy * exp(-1.96 * age));
  const power = energy * (0.083 * exp(-age * 0.94) + 0.28 * exp(-6 * age));
  for (let i = 0; i < 6; i++) {
    const [a, b, d, q] = seedAt(733 * seed + i);
    const reach = min(330, spread * (0.17 + 0.38 * rangeAt(2.1, age)));
    g.smoke(
      sx + reach * (a - 0.48) + 6 * age,
      sy + reach * (b - 0.52),
      reach * (0.49 + 0.96 * q),
      tint,
      power * (0.3 + 0.65 * d),
      i * 17 + seed + age * 0.04
    );
  }
}

// Fibonacci directions cover a sphere instead of stacked disks. Paths are
// evaluated at the current time and at earlier emission times for the trails.
function fireGlobe(g, cam, origin, r, age, key, palette, count, life, strength, style = 0) {
  if (age < 0 || age > life + 0.34) return;
  const [cx, cy, cz] = origin;
  const goldRain = style === 1;
  const silver = style === 3;
  const little = style === 2;
  const depthScale = cam.f / 1040;
  ignite3(g, cam, cx, cy, cz, r, age, palette[0], key, strength * (little ? 0.65 : 1));
  for (let j = 0; j < count; j++) {
    const [a, b, c, d, e, q, h, k] = seedAt(key * 543 + j);
    const u = age - 0.055 * a;
    const lifetime = life * (0.66 + 0.34 * e);
    if (u <= 0 || u > lifetime) continue;
    const z = 1 - (2 * (j + 0.5)) / count,
      lat = sqrt(1 - z * z),
      angle = j * 2.39996323 + 0.46 * c + key;
    const dist = r * (silver ? 0.839 + 0.239 * b : 0.835 + 0.224 * b);
    const vx = cos(angle) * lat * dist * (silver ? 1.043 : 1),
      vy = sin(angle) * lat * dist * (goldRain ? 0.75 : 1);
    const vz = z * dist;
    const drag = (goldRain ? 1.16 : little ? 2.48 : 1.6) + 0.37 * k;
    const speed = silver
      ? (0.31 + 0.12 * d) * r
      : (little ? 17 : goldRain ? 66 : 37) * (0.71 + 0.49 * d) * depthScale;
    const rad = silver
      ? (t) => 0.395 * rangeAt(10.6, t) + 0.605 * rangeAt(0.89 * drag, t)
      : (t) => 0.23 * rangeAt(8.1, t) + 0.77 * rangeAt(drag, t);
    const drift = (t) =>
      t * (3.1 + 3.9 * q) +
      1.9 * t * sin(1.6 * t + h * 15) +
      (silver ? rangeAt(3.7, t) * (1.03 * sin(7 * t + 42 * q) + 0.41 * sin(19 * t + 22 * h)) : 0);
    const track = (t, m = 138) => {
      const rr = rad(t);
      return locate(cam, cx + rr * vx + drift(t), cy + rr * vy + fallAt(0.96, t, speed), cz + rr * vz, m);
    };
    const head = track(u);
    if (!head) continue;
    const [x, y, s, depth] = head;
    const near = smooth(13, 118, depth);
    if (!near) continue;
    const tone = palette[j % palette.length];
    const tint = u < 0.102 ? hotGold : tone;
    const glow = (1 - smooth(0.47 * lifetime, lifetime, u)) * strength * near;
    const width = (little ? 0.58 : silver ? 1.01 : 0.78) * (0.86 + 0.68 * d) * min(3.06, Math.pow(s, 0.52));
    const twinkle = 0.56 + 0.82 * (0.5 + 0.5 * sin(14 * u + 117 * a)) ** 4;
    const flare = glow * twinkle;
    const blur = 1 - smooth(40, 202, depth);
    g.dot(x, y, width * (1.85 + 2.9 * blur), tint, flare * (1.45 - 0.71 * blur));
    g.glow(x, y, 6 + width * (6 + 9 * blur), tone, glow * (0.125 + 0.11 * blur));
    if (j % 10 === 0) g.star(x, y, 28 * width, pearlGold, 0.77 * flare);
    const trail = min(
      u,
      silver ? 0.88 + 0.55 * h : goldRain ? 1.35 + 0.65 * h : little ? 0.21 + 0.27 * h : 0.28 + 0.42 * h
    );
    const steps = silver ? 23 : goldRain ? 11 : little ? 4 : 6;
    let prev = head;
    for (let n = 1; n <= steps; n++) {
      const f = (n + (silver && n < steps ? 0.61 * (seedAt(j * 23 + n)[0] - 0.5) : 0)) / steps;
      const p = track(u - trail * f, 228);
      if (!p) break;
      const length = Math.hypot(prev[0] - p[0], prev[1] - p[1]);
      if (length > 510) break;
      const brightness = silver
        ? (0.68 + 0.83 * q) * (0.85 + 0.25 * sin(37 * (u - trail * f) + 51 * c))
        : 0.22 + 0.35 * q;
      const intensity = glow * (1 - 0.93 * f) * brightness * (1 - 0.31 * blur);
      g.line(p[0], p[1], prev[0], prev[1], width * (1 - 0.44 * f), tint, intensity, 0.32);
      prev = p;
    }
    // Each charcoal streamer sheds independently falling grains.
    const rate = silver ? 73 : goldRain ? 37 : little ? 9 : 15;
    for (let n = max(0, floor(rate * (u - 1.26))); n < rate * u; n++) {
      const [p, l, m, o, w] = seedAt(j * 129 + key * 31 + n);
      const born = (n + p) / rate,
        lag = u - born;
      if (lag < 0 || lag > 0.47 + 0.72 * m) continue;
      const v = born + 0.099 * rangeAt(7, lag),
        rr = rad(v);
      const mote = locate(
        cam,
        cx + rr * vx + drift(v) + lag * (l - 0.36) * (silver ? 10 : 16),
        cy + rr * vy + fallAt(0.96, v, speed) + lag * (7 + 8 * o + 21 * lag),
        cz + rr * vz + (p - 0.5) * 14 * lag
      );
      if (!mote) continue;
      const shimmer = 0.18 + 1.49 * (0.5 + 0.5 * sin(21 * lag + 92 * o)) ** 4;
      const alpha = glow * (1 - smooth(0.02, 0.47 + 0.72 * m, lag)) * shimmer * (silver ? 0.84 : 1);
      g.dot(mote[0], mote[1], width * (0.46 + 0.77 * w), goldRain || j % 6 === 0 ? pearlGold : tint, alpha);
    }
  }
}

function carrierPoint(cam, from, to, u, key) {
  const p = clamp(u);
  return locate(
    cam,
    mix(from[0], to[0], p) + sin(p * PI) * 9 * sin(key),
    mix(from[1], to[1], p * (1.97 - 0.97 * p)),
    mix(from[2], to[2], p)
  );
}

// Smoke is deposited at the time and place the carrier passed. Wind
// stretches the older exhaust into a bank in front of the foothills.
// Light reaches that bank at the flash, well before the distant report.
function launchMist(g, v, from, age) {
  const { camera: cam, H } = v;
  const carrierAge = age + 4.1;
  // A short hot break rides on top of the longer burn of the stars.
  // Evaluate at show time, including the very first frame of the break.
  const wash =
    age < 0 ? 0 : 0.31 * exp(-5.9 * age) + 0.85 * exp(-0.635 * age) * (1 - smooth(2.34, 4.6, age));
  const silver = lerpColor(color(0xffcf9c), color(0x80bdff), smooth(0.2, 1.38, age));
  const light = lerpColor(silver, color(0xf49bdf), smooth(1.35, 2.46, age));
  if (wash > 0.0001) {
    const [x, y] = locate(cam, ...cam.heart);
    const descent = 0.076 * smooth(0.46, 2.88, age);
    const breadth = 0.198 + 0.047 * rangeAt(1.58, age);
    g.radiate(x / v.W, y / H + descent, breadth, light, wash);
    g.lamp(x / v.W, v.portrait ? 0.28 : 0.15, light, 0.72 * wash);
  }
  if (age > 5.8) return;
  for (let j = 0; j < 83; j++) {
    const [a, b, c, d, e, h, k, q] = seedAt(3872 + j);
    const ground = j < 38;
    const u = ground ? a * 0.05 : (j - 38 + a) / 45;
    const lag = carrierAge - u * 4.1;
    if (lag <= 0) continue;
    const p = carrierPoint(cam, from, cam.heart, u, 304);
    if (!p) continue;
    const spread = rangeAt(0.52, lag);
    const length = H * (0.006 + 0.012 * b + (ground ? 0.031 : 0.057) * spread + 0.008 * lag);
    const x =
      p[0] +
      length * (c - 0.48) * (ground ? 2.85 : 1.08) +
      H * (-0.006 + 0.006 * d - 0.013 * sin(9 * u - 0.44) + 0.006 * cos(27 * u)) * lag;
    const y = p[1] + length * (e - 0.54) * 0.68 - H * (0.004 + 0.006 * a) * lag;
    const density = smooth(0, 0.19, lag) * (1 - smooth(3.7, 9.9, lag)) * (1 - smooth(2.3, 5.8, age));
    const heat = 0.045 + 0.21 * exp(-lag * 3.1) + wash * (0.91 + 0.89 * u + 1.05 * c);
    const pigment = lerpColor(ice, light, 0.72 + 0.28 * h);
    g.mist(
      x,
      y,
      length * (0.6 + 0.46 * k),
      length * (0.48 + 0.43 * d),
      pigment,
      density * (ground ? 0.32 : 0.265) * (0.61 + q),
      heat,
      132 * b + 0.04 * lag
    );
  }
}

function tracer3(g, cam, from, to, f, amount, key) {
  if (f <= 0 || f > 1.33) return;
  const point = (u) => carrierPoint(cam, from, to, u, key);
  const head = point(f),
    amp = amount * (1 - smooth(0.93, 1.14, f));
  if (head) {
    const r = min(3, head[2]);
    if (key === 304) {
      const trail = amp * (1 - smooth(0.84, 1, f));
      g.smoke(head[0], head[1], 43 * r, honey, 0.093 * trail, 4 * f);
      g.glow(head[0], head[1], 32 * r, hotGold, 0.24 * trail);
    }
    g.star(head[0], head[1], r * 43, silk, amp * 0.95);
    g.dot(head[0], head[1], r * 2.9, white, amp * 2.44);
    g.glow(head[0], head[1], r * 21, honey, amp * 0.26);
  }
  let prev = head;
  for (let i = 1; i < 38; i++) {
    const p = f - i * 0.0035;
    if (p < 0) break;
    const now = point(p);
    if (now && prev)
      g.line(now[0], now[1], prev[0], prev[1], 1.13, honey, (1 - i / 38) ** 2 * amp * 0.94, 0.17);
    prev = now;
  }
  for (let i = 0; i < 400; i++) {
    const [a, b, d, e, q] = seedAt(key * 30 + i);
    const p = (i + a) / 400,
      lag = f - p;
    if (lag < 0 || lag > 0.27) continue;
    const here = point(p);
    if (!here) continue;
    const light = amount * (1 - smooth(0.01, 0.25, lag)) * (1 - smooth(0.93, 1, p));
    const x = here[0] + lag * 93 * (b - 0.34),
      y = here[1] + lag * lag * 201;
    g.line(x, y + 3.6, x, y, 0.79 + d, honey, light * e * 1.67, 0.85);
    if (i % 12 === 0) g.smoke(x, y, 20 + 55 * lag, gold, light * 0.055, 71 * q);
  }
}

// As in a multibreak display, each daughter coasts from its parent before
// scattering into a smaller sphere. The outer stars lead the inner ones.
function bouquet3(g, v, t) {
  const cam = v.camera,
    [cx, cy, cz] = cam.heart;
  const r = v.portrait ? 394 : 267;
  const age = t - 12.05;
  if (t < 7.95 || t > 21.98) return;
  const launch = [
    (sites[5] - 0.5) * v.W * 1.34,
    (launchRidge(v, sites[5]) - 0.51) * v.skyScale * v.H * 1.34,
    cz * 1.34,
  ];
  launchMist(g, v, launch, age);
  tracer3(g, cam, launch, cam.heart, 1 + age / 4.1, 1.43 * (1 - 0.67 * smooth(-0.51, -0.1, age)), 304);
  // The first relay has already left shore when the main shell opens.
  // Its ascent must keep running on both sides of that flash.
  relay3(g, v, t, r);
  if (age < 0) return;
  // A shell of long silver comets opens over the peony. A smaller
  // core and the daughter shells come through the gaps a beat later.
  fireGlobe(g, cam, cam.heart, r, age, 401, [white, pearlGold, silk, ice, silk], 231, 3.61, 1.18, 3);
  fireGlobe(g, cam, cam.heart, r * 0.78, age - 0.077, 402, emberTones, 148, 5.8, 0.84, 1);
  fireGlobe(g, cam, cam.heart, r * 0.46, age - 0.18, 403, wisteriaTones, 184, 3.82, 0.93);
  // The central smoke changes colour as the violet stars ignite.
  if (age < 3.84) {
    for (let i = 0; i < 38; i++) {
      const [a, b, c, d, e, h] = seedAt(4537 + i);
      const reach = r * rangeAt(1.33, age) * (0.45 + 0.48 * c);
      const point = locate(
        cam,
        cx + reach * cos(a * TAU) * sqrt(b),
        cy + reach * sin(a * TAU) * sqrt(b) + 10 * age * age,
        cz + (d - 0.48) * reach,
        410
      );
      if (!point) continue;
      const [x, y, mag, depth] = point;
      const tone = lerpColor(honey, i % 2 ? rose : violet, smooth(0.84, 1.9, age));
      const alpha = 0.073 * smooth(0.12, 0.91, age) * (1 - smooth(1.32, 3.82, age)) * smooth(43, 260, depth);
      g.smoke(
        x,
        y,
        min(434, mag * reach * (0.43 + 0.32 * e)),
        tone,
        alpha * (0.64 + 0.36 * h),
        213 * d + 0.039 * age
      );
    }
  }
  for (let j = 0; j < 34; j++) {
    const [a, b, c, d, e, h] = seedAt(3421 + j);
    const outer = j < 18;
    const z = 1 - (2 * ((outer ? j : j - 18) + 0.5)) / (outer ? 18 : 16),
      lat = sqrt(1 - z * z);
    const turn = j * 2.39996 + 0.23 * d;
    const spread = (outer ? 0.88 : 0.72) * r * (0.81 + 0.23 * b);
    const vx = spread * lat * cos(turn),
      vy = spread * lat * sin(turn);
    const life = outer ? 1.14 + 0.76 * a : 1.61 + 1.18 * a;
    const proj = (u) => {
      const q = rangeAt(1.52, u) / rangeAt(1.52, life);
      return [cx + vx * q, cy + vy * q + 6 * u * u, cz + z * spread * q];
    };
    const dt = age - life;
    if (dt < 0.32) {
      const p = locate(cam, ...proj(min(age, life)));
      const before = locate(cam, ...proj(min(max(0, age - 0.093), life)));
      if (p && before) {
        g.line(before[0], before[1], p[0], p[1], 1.21, silk, 0.9 * (1 - smooth(0, 0.32, dt)), 0.92);
        g.dot(p[0], p[1], 2.45, silk, 1.56 * (1 - smooth(0, 0.32, dt)));
      }
    }
    fireGlobe(
      g,
      cam,
      proj(life),
      r * (0.138 + 0.136 * h),
      dt,
      280 + j,
      outer ? (j % 3 === 0 ? peonyTones : wisteriaTones) : j % 2 ? emberTones : peonyTones,
      55,
      2.5 + 0.63 * c,
      0.94,
      2
    );
  }
}

// Each relay begins on land. All seven follow the same perspective
// projection as the launch mist, even on the very first frame of flight.
function relay3(g, v, t, r) {
  const cam = v.camera,
    cz = cam.heart[2],
    flight = 2.65;
  for (let j = 0; j < 7; j++) {
    const lag = t - (14.21 + j * 0.55);
    if (lag < -flight || lag > 4.46) continue;
    const off = [0, -0.78, 0.84, -0.48, 0.43, -0.72, 0.74][j];
    const z = cz * (1.05 + 0.145 * (j % 3));
    const center = [
      (off * v.W * (v.portrait ? 0.368 : 0.42) * z) / cz,
      (-v.H * [0.68, 0.47, 0.52, 0.62, 0.66, 0.45, 0.47][j] * z) / cz,
      z,
    ];
    if (lag >= 0 && lag < 2.68) {
      const [x, y] = locate(cam, ...center);
      const tint = lerpColor(white, j % 2 ? violet : pink, smooth(0, 0.34, lag));
      const spill = (0.088 * exp(-6 * lag) + 0.186 * exp(-1.28 * lag)) * (1 - smooth(1.5, 2.68, lag));
      g.radiate(x / v.W, y / v.H, 0.138, tint, spill);
    }
    if (j >= 5) necklace(g, cam, ...center, r * 0.64, lag, 6107 + j * 42);
    const site = j === 0 ? sites[7] : nearestSite(0.5 + (center[0] / z) * (cz / v.W));
    const launchZ = z + 94;
    const foot = [
      ((site - 0.5) * v.W * launchZ) / cz,
      ((launchRidge(v, site) - 0.51) * v.skyScale * v.H * launchZ) / cz,
      launchZ,
    ];
    tracer3(g, cam, foot, center, 1 + lag / flight, 0.71, 105 + j);
    fireGlobe(
      g,
      cam,
      center,
      r * (j === 0 ? 0.66 : (v.portrait ? 0.46 : 0.74) + 0.11 * (j % 2)),
      lag,
      702 + j,
      j % 2 ? wisteriaTones : peonyTones,
      151,
      3.21,
      0.88
    );
    fireGlobe(
      g,
      cam,
      center,
      r * (j === 0 ? 0.87 : 0.63),
      lag - 0.064,
      102 + j,
      emberTones,
      89,
      4.05,
      0.74,
      1
    );
  }
}

// Short shutter integration resolves individual falling grains between the
// main trails without painting a solid gold surface.
function sparkRain(g, v, seconds) {
  const age = seconds - 12.05;
  if (age <= 0.35 || age > 9.6) return;
  const cam = v.camera;
  const shutter = 0.011;
  const prior = cam;
  const [cx, cy, cz] = cam.heart;
  const scale = v.portrait ? 1.14 : 1;
  for (let i = 0; i < 5900; i++) {
    const [a, b, c, d, e, h, q, k] = seedAt(61 + i);
    const inner = i < 3000;
    const u = age - (inner ? 0 : 2.16 + 0.55 * (i % 5));
    const life = inner ? 4.15 + 3.05 * h : 3.5 + 1.6 * h;
    if (u <= 0.14 || u > life) continue;
    const theta = a * TAU;
    const depth = inner ? b * 1.54 - 0.49 : b * 1.86 - 0.93;
    const reach = (inner ? 287 : 173) * scale * (0.21 + 0.92 * sqrt(c));
    const radius = sqrt(max(0, 1 - depth * depth)) * reach;
    const group = i % 5;
    const z = inner ? cz : cz * (1.05 + 0.145 * (group % 3));
    const x = inner
      ? cx
      : ([0, -0.78, 0.84, -0.48, 0.43][group] * v.W * (v.portrait ? 0.368 : 0.42) * z) / cz;
    const y = inner ? cy : (-v.H * [0.68, 0.47, 0.52, 0.62, 0.66][group] * z) / cz;
    const vx = cos(theta) * radius,
      vy = sin(theta) * radius,
      vz = reach * depth;
    const drag = inner ? 1.38 : 1.46;
    const lift = 15 + 26 * q;
    const gust = 3.9 + 5.6 * d;
    function position(t, eye) {
      const phase = rangeAt(drag, t);
      return locate(
        eye,
        x + vx * phase + t * gust + 2.7 * sin(1.4 * t + 41 * h),
        y + vy * phase + fallAt(0.83, t, lift),
        z + vz * phase,
        70
      );
    }
    const p = position(u, cam);
    if (!p) continue;
    const [px, py, mag, dist] = p;
    const near = 1 - smooth(29, 220, dist);
    const twinkle = 0.15 + 0.83 * (0.5 + 0.5 * sin((10 + 8 * d) * u + 163 * q)) ** 4;
    const intensity =
      smooth(11, 61, dist) * smooth(0.21, inner ? 1.4 : 0.98, u) * (1 - smooth(life * 0.62, life, u));
    const power = intensity * twinkle * (0.38 + 1.34 * e ** 2) * (0.72 + 0.6 * near);
    if (power < 0.007) continue;
    const tone = inner && i % 4 === 0 ? peonyTones[floor(k * 4)] : emberTones[i % 4];
    const width = (0.48 + 0.95 * k) * min(3.82, Math.pow(mag, 0.59));
    const r = width * (1 + near * near * 3.86);
    g.dot(px, py, r * 1.46, tone, power * (1.26 - 0.58 * near));
    const prev = position(u - shutter, prior);
    if (prev) {
      const ds = Math.hypot(px - prev[0], py - prev[1]);
      if (ds > 1.2 && ds < 145) g.line(prev[0], prev[1], px, py, 0.66 * r, tone, power * 0.61, 0.76);
    }
    if (k > 0.69 || near > 0.1) g.glow(px, py, r * 7.21, tone, 0.105 * power);
    if (k > 0.977) g.star(px, py, 19 * r, silk, power * 0.8);
  }
}
// A ring of small brocade waterfalls rides on the expanding shell. Each
// stream has a shared outward impulse before gravity bends its tail.
function necklace(g, cam, cx, cy, cz, r, age, id) {
  if (age < 0.07 || age > 4.4) return;
  const count = 17;
  for (let j = 0; j < count; j++) {
    const [a, b, c, d, e, h, q, k] = seedAt(id + j);
    const angle = (TAU * (j + 0.11 * b)) / count;
    const dx = cos(angle),
      dy = sin(angle);
    const gap = 0.71 + 0.23 * a + 0.14 * dy;
    const u = age - gap;
    const radius = (0.86 + 0.073 * b) * r;
    const speed = radius / rangeAt(1.45, gap);
    const center = [cx + radius * dx, cy + radius * dy + 6 * gap * gap, cz + r * (c - 0.5) * 0.32];
    const track = (t) =>
      locate(
        cam,
        cx + dx * speed * rangeAt(1.45, t),
        cy + dy * speed * rangeAt(1.45, t) + 6 * t * t,
        center[2]
      );
    if (u <= 0) {
      const p = track(age),
        q = track(max(0, age - 0.17));
      if (p && q) g.line(q[0], q[1], p[0], p[1], 1.53, silk, 0.64, 0.94);
      continue;
    }
    if (u > 2.7) continue;
    const skin = pearlGold;
    const centerScreen = locate(cam, ...center, 350);
    const opacity = (1 - smooth(0.32, 1.96, u)) * 0.75;
    if (centerScreen) {
      const [x, y, mag] = centerScreen;
      const scale = min(2.94, mag) * r;
      g.glow(x, y, 0.198 * scale, honey, 0.54 * exp(-4 * u));
      g.star(x, y, 0.114 * scale, silk, 0.91 * exp(-7 * u));
      g.smoke(x + 3.6 * u, y + 0.08 * scale * u, 0.22 * scale, skin, 0.125 * opacity, 13 * q + 0.026 * u);
    }
    const strands = 37;
    for (let i = 0; i < strands; i++) {
      const [p, l, m, o, w, f] = seedAt(id + 797 * j + i);
      const life = 1.37 + 1.23 * w;
      if (u > life) continue;
      const strength = (1 - smooth(0.37 * life, life, u)) * (0.32 + 0.41 * m);
      const theta = i * 2.4 + p * 0.28;
      const len = r * (0.073 + 0.077 * l),
        rim = sqrt(1 - (o * 2 - 1) ** 2);
      const vx = cos(theta) * rim * len,
        vy = sin(theta) * rim * len * 0.82 - len * 0.38,
        vz = len * (o * 2 - 1);
      function pos(t) {
        const travel = rangeAt(2.97, t);
        const outward = r * 0.077 * rangeAt(1.84, t);
        return locate(
          cam,
          center[0] + travel * vx + outward * dx + 3.62 * t,
          center[1] + travel * vy + outward * dy + fallAt(1.65, t, (0.29 + 0.12 * f) * r),
          center[2] + travel * vz
        );
      }
      const head = pos(u);
      if (!head) continue;
      const tone = i % 6 === 0 ? skin : silk;
      const width = min(1.92, sqrt(head[2])) * (0.52 + 0.33 * p);
      const flicker = 0.46 + 1.42 * (0.5 + 0.5 * sin(16 * u + i)) ** 4;
      g.dot(head[0], head[1], width * 1.91, tone, flicker * strength);
      let last = head;
      const trail = min(u, 0.26 + 0.52 * f);
      for (let n = 1; n <= 5; n++) {
        const now = pos(u - trail * n * 0.2);
        if (!now) break;
        g.line(now[0], now[1], last[0], last[1], width, tone, strength * (1.03 - 0.186 * n), 0.39);
        last = now;
      }
    }
  }
}
