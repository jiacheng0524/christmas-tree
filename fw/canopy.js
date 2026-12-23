// Adapted locally from the user's 银河漫游, src/stories/galaxy-skyshow.js,
// drawing.js, galaxy-lake.js and stardust.js (MIT, see LICENSE).
// The original eight waves, seeded bundles, smoke tiles, rising fibres and
// silver drops use their own drawing order. No artwork is baked into frames.
const galaxyVeils = (() => {
  const sm = smooth,
    cap = clamp;
  function rng(seed = 0) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function create(w, h = w) {
    const ca = document.createElement('canvas');
    ca.width = w;
    ca.height = h;
    return ca;
  }
  function tint(gr, ...colors) {
    colors.forEach((col, i) => gr.addColorStop(i / (colors.length - 1), col));
    return gr;
  }
  function beam(c, x, y, r, co, a = 1, flat = 1) {
    if (r <= 0 || a <= 0) return;
    c.save();
    c.globalAlpha *= cap(a);
    c.translate(x, y);
    c.scale(1, flat);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, co);
    g.addColorStop(0.13, co + '80');
    g.addColorStop(0.46, co + '23');
    g.addColorStop(1, co + '00');
    c.fillStyle = g;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  }
  function radial(c, im, x, y, r, a = 1) {
    if (a <= 0.002 || r < 0.19) return;
    c.globalAlpha = cap(a);
    c.drawImage(im, x - r, y - r, 2 * r, 2 * r);
  }
  // A small bright centre sits in a much wider translucent skirt. Both lobes
  // reach zero before the edge of the tile. Only the palette is cached, never
  // positions, so projected stars continue to move by fractions of a pixel.
  const lights = new Map();
  const side = 40;
  function makeLight(colour) {
    const tile = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(side, side) : null;
    const c = tile?.getContext('2d') ?? create(side).getContext('2d');
    const pixels = c.createImageData(side, side);
    const rgb = parseInt(colour.slice(1), 16);
    for (let y = 0, index = 0; y < side; y++) {
      for (let x = 0; x < side; x++, index += 4) {
        const dx = (2 * x + 1) / side - 1;
        const dy = (2 * y + 1) / side - 1;
        const f = Math.max(0, 1 - dx * dx - dy * dy);
        const core = f ** 30;
        const skirt = f ** 5;
        const alpha = 0.8 * core + 0.18 * skirt + 0.02 * f * f;
        for (let channel = 0; channel < 3; channel++) {
          const value = (rgb >> (16 - 8 * channel)) & 255;
          pixels.data[index + channel] = value + (255 - value) * 0.16 * core;
        }
        pixels.data[index + 3] = 255 * alpha;
      }
    }
    c.putImageData(pixels, 0, 0);
    const image = c.canvas.transferToImageBitmap?.() ?? c.canvas;
    lights.set(colour, image);
    return image;
  }

  // width and height are the nominal size of the light, not its halo.
  // The caller controls opacity and blending. No gradients in the draw loop.
  function stardust(c, x, y, width, colour, height = width) {
    const tile = lights.get(colour) || makeLight(colour);
    const rx = width * 1.97,
      ry = height * 1.97;
    c.drawImage(tile, x - rx, y - ry, 2 * rx, 2 * ry);
  }

  const glints = ['#ffaa35', '#33aaff', '#ff3888', '#9560ff', '#fff4d5'].map((col) => {
    const sprite = create(160);
    const c = sprite.getContext('2d');
    c.translate(80, 80);
    beam(c, 0, 0, 79, col, 0.77);
    beam(c, 0, 0, 34, col, 0.86);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 31 : i % 4 ? 59 : 80;
      const g = tint(c.createLinearGradient(0, 0, r, 0), '#fffffa', col + 'b8', col + '00');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -5.7);
      c.quadraticCurveTo(7, -0.93, r, 0);
      c.quadraticCurveTo(7, 0.93, 0, 5.7);
      c.fill();
      c.rotate(Math.PI / 4);
    }
    beam(c, 0, 0, 24, '#ffffff', 1);
    beam(c, 0, 0, 8, '#ffffff', 1);
    return sprite;
  });
  function star(c, x, y, r, i, opacity = 1) {
    radial(c, glints[i % 5], x, y, r, opacity);
    c.globalAlpha = 1;
  }

  const roll = rng(8425);
  const seeds = Array.from({ length: 2304 }, () => [roll(), roll(), roll(), roll()]);
  const tiles = new Map();
  const grid = Float32Array.from({ length: 256 * 256 }, () => roll() - 0.5);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = sm(0, 1, x - i),
      v = sm(0, 1, y - j);
    const p = j * 256 + i;
    return mix(
      mix(grid[p & 65535], grid[(p + 1) & 65535], u),
      mix(grid[(p + 256) & 65535], grid[(p + 257) & 65535], u),
      v
    );
  }
  // Isolated, transparent puffs. Sample the same fractal density at several
  // scales, then light it from below. The same tile follows each arc.
  function smoke(color) {
    if (tiles.has(color)) return tiles.get(color);
    const n = 128,
      canvas = create(n),
      ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(n, n);
    const rgb = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
    const offset = rgb[2] * 0.37;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const X = x / 64 - 1,
          Y = y / 64 - 1;
        const radius = Math.sqrt(X * X + Y * Y);
        if (radius >= 1) continue;
        let density = 0;
        for (let freq = 3; freq <= 96; freq *= 2)
          density += noise(33 + X * freq, offset + Y * freq) * (3 / freq) ** 0.74;
        const depth = cap(0.82 - radius + 0.54 * density);
        const light = cap(0.51 + 0.2 * Y + 0.37 * density + 0.28 * depth);
        const i = (y * n + x) * 4;
        for (let k = 0; k < 3; k++)
          pixels.data[i + k] = rgb[k] * (0.44 + 0.67 * light) + 38 * light ** 5;
        pixels.data[i + 3] = 255 * sm(0, 0.8, depth) * (1 - sm(0.65, 1, radius));
      }
    ctx.putImageData(pixels, 0, 0);
    tiles.set(color, canvas);
    return canvas;
  }
  // A streak has a tight silver core with a broken tail fading to white dust.
  // Cache the glow and taper so hundreds of moving drops need only a blit.
  function makeRaindrop() {
    const sprite = create(48, 96);
    const c = sprite.getContext('2d');
    beam(c, 24, 72, 24, '#cce2ff', 0.71);
    beam(c, 24, 72, 10, '#fffefd', 0.96);
    c.fillStyle = '#fffefa';
    for (let i = 0; i < 8; i++) {
      c.globalAlpha = (1 - i / 8) ** 1.55;
      c.beginPath();
      c.ellipse(24 - i * 0.47, 72 - i * 8.3, 3.3 - i * 0.33, 5.6 - i * 0.52, 0, 0, TAU);
      c.fill();
    }
    return sprite;
  }
  const silver = makeRaindrop();

  // The upper flights leave small constellations at their tips. Lower ones
  // open out into coloured silk. Each bundle points in just one direction.
  const colours = [
    '#ff4855',
    '#ffc073',
    '#ffe590',
    '#77e8a6',
    '#7faeff',
    '#bc96ff',
    '#fa7cb8',
    '#ff596a',
    '#ffe79e',
  ];
  const pearl = '#fff2d6';
  const upperSparks = 42;
  const bundleLifetime = 3.26;
  const waves = [
    // time, roots, height of roots, upper tier
    [16.08, 11, 0.178, true],
    [16.15, 16, 0.219, false],
    [16.49, 17, 0.263, false],
    [16.92, 11, 0.177, true],
    [17.11, 19, 0.192, false],
    [17.79, 15, 0.261, false],
    [18.02, 10, 0.171, true],
    [18.33, 10, 0.201, false],
  ];
  function makeBundles() {
    const random = rng(7606);
    const result = [];

    for (const [wave, [start, count, level, upper]] of waves.entries()) {
      for (let j = 0; j < count; j++) {
        const n = result.length;
        const side = (2 * (j + 0.59 * (random() - 0.5))) / (count - 1) - 1;
        const edge = Math.abs(side);
        const colour = upper ? pearl : colours[(n * 3 + Math.floor(random() * 3)) % colours.length];
        const turn = side * 0.81 + (random() - 0.5) * 0.81;
        const angle = Math.sign(turn) * (0.097 + 0.91 * Math.abs(turn));
        const reach = (upper ? 0.184 : 0.106) * angle;
        result.push({
          x: 0.5 + side * (upper ? 0.307 : 0.325),
          y: level + edge * edge * 0.044 + (random() - 0.5) * 0.048,
          wave,
          start: 20.75 + (start - 16.08) + random() * 0.57,
          height: ((upper ? 0.103 : 0.079) + 0.034 * (random() - 0.5)) * (1 - 0.23 * edge),
          reach,
          colour,
          upper,
          peak: 0.36 + random() * 0.18,
          offset: (n * 67) % (seeds.length - upperSparks),
          phase: random() * TAU,
        });
      }
    }
    // Keep the start times of the eight original volleys. Stagger the
    // breaks in depth, with individual crests above a lower bank of smoke.
    const rngDepth = rng(438509);
    const coral = ['#ff735e', '#ff9295', '#ffc28e', '#e89add'];
    for (const b of result) {
      const z = rngDepth(),
        u = rngDepth(),
        q = rngDepth(),
        f = rngDepth();
      const side = (b.x - 0.5) / 0.325;
      const edge = abs(side);
      // A few red and apricot plumes fly higher. The whole envelope
      // slopes down at the edges but individual bouquets may lean in.
      const high =
        !b.upper && (b.wave === 7 || (b.wave === 4 && u < 0.38) || (b.wave === 1 && f > 0.79));
      const front = b.wave === 5 || b.wave === 2;
      const level = high ? 0.077 + 0.087 * z : front ? 0.237 + 0.104 * z : 0.148 + 0.134 * z;
      b.y = level + (0.153 - 0.081 * Number(front)) * side * side + 0.022 * (q - 0.5);
      b.x += 0.051 * (u - 0.5) + 0.013 * side;
      const dir = u - 0.5 + side * 0.43 > 0 ? 1 : -1;
      b.reach = dir * (0.027 + 0.076 * f) * (b.upper ? 1.12 : 0.96);
      b.height = (0.012 + 0.04 * q) * (high ? 0.78 : 1);
      b.scale = (high ? 1.17 : front ? 0.82 : 1) * (0.84 + 0.38 * rngDepth());
      b.drop = (high ? 0.072 : b.upper ? 0.033 : 0.042) + 0.04 * rngDepth();
      if (high && z < 0.66) b.colour = coral[floor(rngDepth() * coral.length)];
    }
    return result.sort((a, b) => a.start - b.start);
  }
  const bundles = makeBundles();
  // The tallest hanging willows rise at the wings of the proscenium on
  // wide screens. The portrait sky has room above the central bouquets.
  const wings = bundles.map((b) => {
    if (b.y >= 0.165 || abs(b.x - 0.5) > 0.17) return b;
    const side = b.x > 0.5 ? 1 : -1;
    return {
      ...b,
      x: 0.5 + side * (0.242 + 0.072 * cos(2 * b.phase) ** 2),
      y: b.y + 0.021,
      reach: side * abs(b.reach),
    };
  });

  // A lower opening wave uses the same fibres, smoke and falling silver as
  // the high canopy. Its three staggered rows open from the middle outwards.
  // Keep this score separate so the original eight waves retain their seed,
  // timing and parent-shell assignment.
  const petalLifetime = 2.35;
  function makePetals() {
    const random = rng(912027);
    const result = [];
    for (let column = 0; column < 16; column++) {
      const side = (column - 7.5) / 7.5;
      const edge = Math.abs(side);
      const distance = (edge - 1 / 15) / (14 / 15);
      for (let row = 0; row < 3; row++) {
        const n = result.length;
        const upper = row === 2 && column % 2 === 0;
        const jitter = random() - 0.5;
        const x = 0.5 + 0.3 * side + 0.006 * jitter + 0.008 * (row - 1);
        const level = 0.438 - row * 0.024 + edge * 0.019 + (random() - 0.5) * 0.033;
        const portraitLevel = 0.417 - row * 0.025 + edge * 0.013 + (random() - 0.5) * 0.039;
        const turn = side * 0.72 + (random() - 0.5) * 0.6;
        const angle = Math.sign(turn) * (0.12 + 0.78 * Math.abs(turn));
        result.push({
          x,
          y: level - 0.022,
          // rootY applies the same original adjustment to either orientation.
          portraitY: (portraitLevel - 0.043) / 1.08,
          column,
          start: 19.1 + 1.12 * distance + row * 0.1 + random() * 0.035,
          height: (upper ? 0.055 : 0.047) + 0.014 * random(),
          reach: (upper ? 0.115 : 0.1) * angle,
          colour: upper
            ? pearl
            : colours[(column * 2 + row * 3 + Math.floor(random() * 3)) % colours.length],
          upper,
          peak: 0.39 + random() * 0.16,
          offset: (411 + n * 67) % (seeds.length - upperSparks),
          phase: random() * TAU,
        });
      }
    }
    return result.sort((a, b) => a.start - b.start);
  }
  const petals = makePetals();
  function rootY(y, portrait) {
    return y * (1 + 0.08 * portrait) + 0.022 + 0.021 * portrait;
  }
  function bundleY(bundle, portrait) {
    const root = rootY(
      portrait && bundle.portraitY !== undefined ? bundle.portraitY : bundle.y,
      portrait
    );
    if (bundle.column !== undefined) return min(0.454, root);
    // Keep the coloured silks on the lower storey with the same projected
    // root for each carrier and its smoke. Preserve the uneven distances.
    const side = smooth(0.095, 0.255, abs(bundle.x - 0.5));
    const low = (portrait ? 0.285 : 0.301) + 0.034 * side;
    return min(0.454, low + max(0, root - 0.104) * (portrait ? 0.51 : 0.46)
      + 0.015 * sin(2 * bundle.phase));
  }
  function ageClock(t) {
    // Slow only the hanging veils after the last roots have been reached.
    // Their tails keep drifting right through the final fade.
    const age = max(0, t - 23.6);
    return t - 0.34 * (age - 1 + exp(-age));
  }
  // Cache the halo just like the smoke tiles. A fresh gradient on every
  // individual glint is expensive when several waves overlap.
  const glows = new Map();
  function halo(c, x, y, r, colour, strength) {
    if (strength < 0.004) return;
    if (!glows.has(colour)) {
      const image = create(96);
      beam(image.getContext('2d'), 48, 48, 48, colour);
      glows.set(colour, image);
    }
    c.globalAlpha = strength;
    c.drawImage(glows.get(colour), x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1;
  }
  // Sample horizontal reach once for all the fibres. Progress is 1 at
  // the crest and capped below 4 even for the fastest outer filaments.
  const distances = Float32Array.from({ length: 257 }, (_, i) => 1 - Math.exp(-0.55 * (i / 64) ** 1.19));
  function travel(z) {
    const pos = z * 64;
    const i = Math.floor(pos);
    return mix(distances[i], distances[i + 1], pos - i);
  }

  function arcHeight(z, dy, drop) {
    return z < 1 ? dy * z * (z - 2) : drop * (z - 1) ** 2 - dy;
  }

  function cloudCanopy(c, S, activeBundles = bundles, lifetime = bundleLifetime) {
    const { t, w, h, s } = S;
    if (t < activeBundles[0].start || t >= activeBundles[activeBundles.length - 1].start + lifetime)
      return;
    const portrait = S.portrait;
    const unit = Math.min(h, 1.34 * w, 1180);
    const width = Math.min(w, 1800);
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const bundle of activeBundles) {
      const { x, y, reach, height, peak, start, upper, colour } = bundle;
      const age = t - start;
      if (age < 0) break;
      if (age >= lifetime) continue;
      const fade = 1 - sm(1.66, lifetime, age);
      const X = x * w,
        Y = bundleY(bundle, portrait) * h;
      const dx = reach * width * (1 + 0.22 * portrait),
        dy = height * unit;
      const low = activeBundles === petals;
      const flight = age / (low ? peak : peak * 1.16);
      const u = flight < 1 ? flight : 1 + (flight - 1) / (1 + 0.46 * (flight - 1));
      const dissolve = sm(low ? 1.08 : 1.21, lifetime, age);
      const wind = unit * 0.011 * age;
      const spread = (upper ? 0.021 : 0.031) * unit * (1 - 0.25 * portrait) * (bundle.scale || 1);
      const open = sm(0, 0.14, age);
      const hit = Math.exp(-8 * age);
      c.save();
      c.translate(X, Y);
      // Keep adjacent roots distinct, especially in the narrower portrait.
      if (low) c.scale(portrait ? 0.76 : 0.87, portrait ? 0.8 : 0.87);
      halo(c, 0, 0, 0.069 * unit, colour, 0.56 * hit);
      star(c, 0, 0, s * 0.029, 4, hit * 0.72);
      const path = {
        age,
        fade,
        open,
        unit,
        dx,
        dy,
        u,
        wind,
        dissolve,
        spread,
        drop: low ? 0.035 * unit : bundle.drop * unit * (1 + 0.19 * portrait),
        low,
      };
      plume(c, s, bundle, path);
      glintCluster(c, S, bundle, path);
      c.restore();
    }
    c.restore();
  }

  // A tight luminous root, followed by a one-sided spray. Each fibre is
  // traced from its own launch direction. Drag kills the sideways motion
  // well before the glowing fragments finish falling.
  function plume(
    c,
    s,
    { offset, phase, colour, upper },
    { age, fade, open, unit, dx, dy, u, wind, dissolve, spread, drop, low }
  ) {
    const mist = smoke(colour),
      puff = smoke('#ffe9cf');
    const energy = fade * open;
    const release = sm(0.28, 1.33, age);
    const drift = wind * (0.32 + 0.47 * release);
    const sink = unit * 0.034 * dissolve;
    c.globalCompositeOperation = 'source-over';
    for (let j = 0; j < 5; j++) {
      const [a, b, d] = seeds[offset + j];
      const r = unit * (0.007 + 0.006 * d + 0.012 * age);
      c.globalAlpha = energy * (0.17 + 0.12 * d) * (1 - sm(0.14, 1.62, age));
      c.drawImage(
        puff,
        drift + s * 0.017 * (a - 0.46) - r,
        s * 0.019 * (b - 0.51) + sink - r,
        2 * r,
        2 * r
      );
    }
    // Smoke fills the short part of the plume close to the burst. The
    // hanging ends are transparent so that individual strands remain legible.
    for (let j = 0; j < 12; j++) {
      const [a, b, d] = seeds[offset + j];
      const z = (min(1.93, u) * (j + 0.5)) / 12;
      const p = travel(z);
      const x = dx * p + drift + spread * (a - 0.5) * 0.57 * p;
      const y = arcHeight(z, dy, drop) + sink + spread * (b - 0.53) * p;
      const r = spread * (0.37 + 0.87 * p + 0.57 * dissolve + 0.21 * d);
      c.globalAlpha = energy * (0.085 + 0.11 * d) * (1 - sm(1, 2.14, z)) * (1 - 0.75 * dissolve);
      c.drawImage(mist, x - r, y - r, r * 2, r * 2);
    }
    const from = sm(0.55, 2.58, age) * u * 0.61;
    const fibers = upper ? 18 : low ? 31 : 48;
    c.strokeStyle = colour;
    for (let k = 0; k < fibers; k++) {
      // A wide fan can have more fibres than the original 42-star seed window.
      const [a, b, d, e] = seeds[(offset + k) % seeds.length];
      const end = min(3.65, u * (0.82 + 0.3 * b + 0.046 * e));
      if (end <= from) continue;
      const flareX = (a - 0.5) * spread * (1.76 + 0.91 * d);
      const flareY = (d - 0.5) * spread * 1.08;
      const length = drop * (0.79 + 0.36 * e);
      const alive = energy * (1 - sm(1.79, 3.75, end) * 0.73) * (1 - 0.79 * dissolve);
      const strength = alive * (0.245 + 0.48 * e);
      c.lineWidth = max(0.32, s * (0.00037 + 0.00082 * b)) * (upper ? 0.85 : 1);
      c.globalAlpha = strength;
      c.beginPath();
      let xx, yy;
      for (let i = 0; i <= 14; i++) {
        const z = mix(from, end, i / 14);
        const p = travel(z);
        const flutter = sin(4.69 * z + phase + age * 0.93) + 0.43 * sin(13.38 * z + 17 * d + 1.45 * age);
        const curl = z * s * 0.00251 * flutter;
        xx = dx * p * (0.91 + 0.14 * e) + flareX * p * (0.92 + 0.35 * z) + drift + curl;
        yy = arcHeight(z, dy * (0.84 + 0.27 * d), length) + flareY * p + curl * 0.39 + sink;
        c.lineTo(xx, yy);
      }
      c.stroke();
      if (!upper && (k % 3 === 0 || age < 0.47)) {
        const sparkle = (0.5 + 0.5 * cos(age * 14 + e * 14 + phase)) ** 4;
        c.globalAlpha = alive * (0.26 + 0.74 * sparkle);
        stardust(c, xx, yy, s * (0.0013 + 0.001 * b), b > 0.81 ? '#fffacd' : colour);
      }
    }
  }
  function glintCluster(
    c,
    { s, q },
    { offset, phase, colour, upper },
    { age, fade, unit, dx, dy, u, wind, dissolve, drop, low }
  ) {
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = 1;
    const p = travel(u);
    const tipX = dx * p + wind * (0.32 + 0.47 * sm(0.28, 1.33, age));

    const tipY = arcHeight(u, dy, drop) + unit * 0.034 * dissolve;
    const power = fade * sm(0, 0.21, age) * (1 - sm(2.31, 3.26, u));
    const light = upper ? 0.82 : 0.29;
    halo(c, tipX, tipY, s * 0.092, upper ? '#ffdecf' : colour, power * light * 0.54);
    // Reflected light reveals the curls in each veil, local to this group.
    if (!upper) halo(c, dx * 0.45, dy * (-0.72 + 0.38 * dissolve), s * 0.121, colour, power * 0.102);
    // Points fan out at the moving tip. Short, dimmer tails grow as
    // the cloud lets go of them, leaving dark space between groups.
    c.globalCompositeOperation = 'source-over';
    const density = upper ? upperSparks : low ? 12 : 9;
    const sparkle = power * (upper ? 1 : sm(0.27, 1.05, age) * 0.72);
    if (sparkle < 0.008) return;
    const scatter = unit * (upper ? 0.031 : 0.017) * (0.05 + 0.34 * p + 0.76 * sm(0.4, 2.18, u));
    for (let k = 0; k < density; k++) {
      const [a, b, d, e] = seeds[offset + k];
      const theta = a * TAU;
      const fall = Math.max(0, age - 0.61 - 0.55 * d);
      const xx = tipX + scatter * Math.sqrt(b) * cos(theta) + s * fall * 0.01 * (e - 0.5);
      const yy =
        tipY + scatter * Math.sqrt(b) * sin(theta) * 0.76 + unit * fall * fall * (0.003 + 0.021 * e);
      const flicker = (0.5 + 0.5 * cos(phase + 37 * d + q * (10 + e * 8))) ** 4;
      const glow = sparkle * (upper ? 0.83 + 0.17 * flicker : 0.48 + 0.52 * flicker);
      const r = s * (0.00114 + 0.002 * e + 0.00063 * flicker) * (upper ? 1.37 : 1);
      const tone = upper ? (k % 3 ? '#fffdee' : '#daeeff') : k % 5 ? colour : '#fff1b4';
      c.globalAlpha = glow;
      stardust(c, xx, yy, r, tone, r * (1 + 0.82 * fall));
      if (fall > 0.08 && k % 4 === 0) {
        for (let j = 1; j <= 4; j++) {
          c.globalAlpha = glow * (1 - j / 5) * 0.7;
          stardust(
            c,
            xx - j * s * 0.00032,
            yy - j * s * (0.0015 + 0.0057 * fall),
            r * (1 - j * 0.13),
            tone,
            r * (1 + fall)
          );
        }
      }
      if (k % 19 === 0) star(c, xx, yy, s * (0.005 + 0.012 * flicker), 4, glow);
      if (upper && k % 6 === 1 && age > 0.56) {
        const f = age - 0.56 - d * 0.48;
        if (f <= 0) continue;
        const y = tipY + unit * (f * f * (0.08 + 0.035 * e) + 0.027 * (b - 0.5));
        const intensity = fade * sm(0, 0.27, f) * (1 - sm(0.78, 1.32, f)) * (0.29 + 0.69 * flicker);
        c.globalAlpha = intensity;
        c.drawImage(silver, xx - s * 0.009, y - s * 0.027, s * 0.018, s * 0.036);
        if (k % 2 === 1) star(c, xx, y, s * (0.008 + 0.015 * flicker), 4, intensity * 0.84);
      }
    }
  }

  let layer;
  function paint(g, V, t, strength = 1) {
    const clock = ageClock(t);
    const petalsActive = t >= petals[0].start && t < petals.at(-1).start + petalLifetime;
    const canopyActive = clock >= bundles[0].start && clock < bundles.at(-1).start + bundleLifetime;
    if (!petalsActive && !canopyActive) return;
    const ratio = min(V.scale, 4608 / max(V.W, V.H));
    const width = Math.round(V.W * ratio),
      height = Math.round(V.H * ratio);
    if (!layer || layer.width !== width || layer.height !== height) layer = create(width, height);
    const c = layer.getContext('2d');
    // Map world y (fractions of sky height) with the same transform as
    // projectY so silk roots, flashes and carriers stay aligned.
    c.setTransform(
      width / V.W,
      0,
      0,
      (height * V.skyScale) / V.H,
      0,
      (height * (V.base - 0.51 * V.H * V.skyScale)) / V.H
    );
    c.clearRect(0, -V.H, V.W, 3 * V.H);
    c.globalCompositeOperation = 'lighter';
    if (petalsActive)
      cloudCanopy(
        c,
        { w: V.W, h: V.H * V.skyScale, s: min(V.W, V.H), portrait: V.portrait, t, q: t },
        petals,
        petalLifetime
      );
    if (canopyActive)
      cloudCanopy(
        c,
        {
          w: V.W,
          h: V.H * V.skyScale,
          s: min(V.W, V.H),
          portrait: V.portrait,
          t: clock,
          q: t,
        },
        V.portrait ? bundles : wings
      );
    g.silk(layer, strength);
  }
  return { bundles, wings, petals, paint, rootY, bundleY, ageClock, bundleLifetime };
})();

// Three rows of aerial shells carry the eight original waves. Each shell
// releases a handful of points that actually travel to the roots of the silk.
function canopyScore(add, V) {
  const carriers = new Map();
  for (const bundle of V.portrait ? galaxyVeils.bundles : galaxyVeils.wings) {
    const row = bundle.wave < 3 ? 0 : bundle.wave < 5 ? 1 : 2;
    const col = Math.round(clamp((bundle.x - 0.17) / 0.66) * 6);
    const key = row * 7 + col;
    if (!carriers.has(key)) {
      const px = 0.17 + col * 0.11 + 0.012 * sin(key * 4.4);
      const at = [20.34, 21.2, 22.14][row] + 0.093 * sin(col * 2.9 + row) ** 2;
      const py = 0.375 + 0.046 * cos(col * 2.22 + row * 3.2) ** 2;
      const flight = 2 - 0.26 * sin(key * 2.16) ** 2;
      const carrier = add(at, px, py, 46, 'cloud', silk, ice, flight);
      carrier.bundles = [];
      carriers.set(key, carrier);
    }
    const parent = carriers.get(key);
    parent.bundles.push({ ...bundle, tint: color(parseInt(bundle.colour.slice(1), 16)) });
  }
  // Waterfalls are the outer two branches of the final release.
  carriers.get(14).waterfall = -1;
  carriers.get(20).waterfall = 1;

  // Each of the eight lower shells splits into six timed colour bundles.
  // The tracers use cloudBreak too, so their tips meet the new silk roots.
  for (let group = 0; group < 8; group++) {
    const children = galaxyVeils.petals.filter((bundle) => Math.floor(bundle.column / 2) === group);
    const first = Math.min(...children.map((bundle) => bundle.start));
    const px = children.reduce((sum, bundle) => sum + bundle.x, 0) / children.length;
    const at = first - 0.55 - 0.035 * sin(group * 2.4) ** 2;
    const py = V.portrait ? 0.455 : 0.458;
    const flight = 1.3 + 0.17 * sin(group * 1.78) ** 2;
    const carrier = add(at, px, py, 37, 'petal', silk, ice, flight);
    carrier.bundles = children.map((bundle) => ({
      ...bundle,
      tint: color(parseInt(bundle.colour.slice(1), 16)),
    }));
  }
}

// Each carrier illuminates surrounding smoke over a much larger area
// than the burning stars. Evaluate these pulses in world coordinates, so
// tilting the camera and scrubbing the player never change their timing.
function flashField(v, score, t) {
  v.flares = [];
  for (const s of score) {
    if (s.kind !== 'cloud' && s.kind !== 'petal') continue;
    const a = t - s.at;
    if (a < 0 || a > 2.45) continue;
    if (a < 0.86)
      v.flares.push([s.px, s.py, (s.kind === 'cloud' ? 1 : 0.52) * exp(-5.4 * a), 1 / 34000]);
    for (const b of s.bundles) {
      const dt = t - b.start;
      if (dt < 0 || dt > 0.68) continue;
      v.flares.push([
        b.x,
        galaxyVeils.bundleY(b, v.portrait),
        (0.4 + 0.5 * Number(b.upper)) * exp(-6.35 * dt),
        1 / 15400,
      ]);
    }
  }
}
function insideLight(v, x, y) {
  let light = 0;
  for (const [px, py, p, k] of v.flares || []) {
    const r = ((x - px) * v.W) ** 2 + ((y - py) * v.H) ** 2;
    if (r * k < 6) light += p * exp(-k * r);
  }
  return 1 - exp(-1.55 * light);
}

function cloudBreak(g, v, s, x, y, age) {
  const { portrait } = v;
  const showTime = s.at + age;
  const clock = galaxyVeils.ageClock(showTime);
  for (const b of s.bundles) {
    const tx = projectX(v, b.x),
      ty = projectY(v, galaxyVeils.bundleY(b, portrait));
    const flight = b.start - s.at,
      dt = clock - b.start;
    if (dt < 0.48) {
      const X = (t) => mix(x, tx, clamp(t / flight));
      const Y = (t) => mix(y, ty, clamp(t / flight) * (1.48 - 0.48 * clamp(t / flight)));
      const now = min(flight, age);
      const strength = (b.upper ? 0.96 : 0.62) * (1 - smooth(0, 0.26, dt));
      for (let i = 0; i < 9; i++) {
        const lag = 0.028 * i + max(dt, 0);
        const t = now - lag;
        if (t < 0) break;
        g.line(
          X(max(0, t - 0.028)),
          Y(max(0, t - 0.028)),
          X(t),
          Y(t),
          0.91,
          silk,
          strength * exp(-lag * 15) * 0.88,
          0.18
        );
        g.dot(X(t), Y(t) + lag * 8, 1.25, i % 2 ? b.tint : silk, strength * exp(-lag * 12));
      }
      g.dot(X(now), Y(now), 1.98, silk, 1.49 * strength);
      g.glow(X(now), Y(now), 15, b.tint, 0.16 * strength);
    }
    const lifetime = s.kind === 'petal' ? 2.35 : galaxyVeils.bundleLifetime;
    if (dt >= 0 && dt < lifetime) {
      // The carrier leaves a hot knot of smoke. Its sparks move away
      // quickly; the smoke keeps drifting and catches the next flashes.
      const low = s.kind === 'petal';
      const w = low ? 0.57 : 1;
      const strength = w * (1 - smooth(0.15, 1.76, dt));
      const tint = lerpColor(b.tint, hotGold, 0.56 * exp(-dt * 4));
      const r = (15 + 14 * dt) * w;
      g.dot(tx, ty, 2.24 * w, pearlGold, 1.81 * strength * exp(-dt * 6));
      g.glow(tx, ty, r * 2.4, tint, 0.13 * strength);
      // The smoke and spent casings stay near the burst. Successive
      // plumes along the path are shed at the time the leading star passes.
      const unit = min(v.H * v.skyScale, 1.34 * v.W, 1180);
      const spread = min(v.W, 1800) * (1 + 0.22 * portrait);
      const size = (low ? 0.65 : b.upper ? 0.95 : 1.28) * (portrait ? 0.86 : 1) * (b.scale || 1);
      const lift = b.height * unit * (low ? 0.82 : 1);
      const side = b.reach * spread * (low ? 0.83 : 1);
      const pigment = b.upper ? lerpColor(b.tint, ice, 0.32) : b.tint;
      const bounce = insideLight(v, b.x, galaxyVeils.bundleY(b, portrait));
      const blast = exp(-dt * 5.2);
      g.glow(tx, ty, 52 * size, tint, blast * 0.62);
      for (let j = 0; j < 6; j++) {
        const [a, c, d, e, f, h] = seedAt(b.offset + 23 * j);
        const pathTime = j === 0 ? 0 : (j - 0.68 + 0.66 * f) / 3.25;
        const elapsed = dt - pathTime * b.peak * (low ? 1 : 1.16);
        if (elapsed < 0) continue;
        const reach = 1 - exp(-0.55 * pathTime ** 1.19);
        const extent = size * (5 + 20 * rangeAt(2.3, elapsed));
        const X = tx + side * reach + elapsed * (7 + 7 * a) + extent * (d - 0.46);
        const Y =
          ty -
          lift * (1 - (pathTime - 1) ** 2) +
          extent * (f - 0.5) -
          elapsed * (2 + 6 * c) +
          Math.max(0, pathTime - 1) ** 2 * unit * 0.061;
        const radius = size * (10 + 13 * d + rangeAt(2.25, elapsed) * (15 + 12 * c) + 5 * elapsed);
        const opacity =
          (0.63 + 0.7 * e) * smooth(0, 0.1, elapsed) * (1 - smooth(0.42, lifetime - 0.14, dt));
        const hot = 1.55 * blast + 0.88 * exp(-elapsed * 1.36) + 0.14 * exp(-dt * 0.7) + 0.84 * bounce;
        const density = opacity * (low ? 0.69 : 1) * (b.upper ? 0.71 : 1);
        g.mist(
          X,
          Y,
          radius * (0.88 + 0.37 * h),
          radius * (0.68 + 0.43 * f),
          pigment,
          density,
          hot,
          97 * e
        );
        if (j === 0 || j === 3) {
          g.smoke(X, Y, radius * 0.64, tint, (0.04 + 0.11 * blast) * opacity, 45 * e + 0.007 * dt);
        }
      }
      g.lamp(
        b.x,
        0.039,
        b.tint,
        (b.upper ? 0.043 : 0.125) * smooth(0, 0.36, dt) * (1 - smooth(1.36, lifetime - 0.09, dt))
      );
    }
  }
  if (s.waterfall) blueFall(g, v, x, y, age, s.waterfall, s.id);
  if (s.kind === 'cloud') {
    // A larger, cooler charge drifting behind the individual bouquets.
    const bounced = insideLight(v, s.px, s.py);
    for (let j = 0; j < 4; j++) {
      const [a, b, c, d, e] = seedAt(s.id * 27 + j * 111);
      const r = (23 + age * 17 + 22 * rangeAt(3, age)) * (0.7 + 0.38 * a);
      const envelope = smooth(0.01, 0.39, age) * (1 - smooth(1.01, 3.7, age));
      const tint = s.bundles[j % s.bundles.length].tint;
      g.mist(
        x + r * (b - 0.42) + 9 * age,
        y + r * (c - 0.79) - age * 7,
        r * 1.27,
        r,
        tint,
        0.64 * envelope,
        0.26 * exp(-age * 0.79) + 0.71 * bounced,
        e * 113
      );
    }
    bankGlitter(g, v, s, x, y, age);
  }
}

// Let the blue outer stars keep falling while the centre almost hangs still.
// All drops are attached to the two flanking tracer fans, not a floating row.
function blueFall(g, v, x, y, age, side, id) {
  const { W, portrait: P } = v;
  const apex = 1.22 + (side > 0 ? 0.19 : 0);
  if (age > apex + 3.78) return;
  const unit = P ? 1.26 : 1;
  for (let i = 0; i < 184; i++) {
    const [a, b, c, d, e, f, h] = seedAt(id * 317 + i);
    const peak = apex + 0.69 * a;
    const tx = W * (0.5 + side * (0.342 + 0.126 * b));
    const ty = projectY(v, 0.113 + 0.097 * c + 0.041 * sin(6 * b + side) + 0.043 * P);
    const life = 1.62 + 0.72 * e;
    const fall = age - peak;
    if (fall > life + 0.63) continue;
    const arc = side * (0.51 - a) * W * 0.046;
    const X = (t) =>
      t < peak
        ? mix(x, tx, rangeAt(1.88, t) / rangeAt(1.88, peak))
        : tx + arc * rangeAt(2.25, t - peak) + 5 * sin(4 * (t - peak) + 9 * f) - 5 * sin(9 * f);
    const Y = (t) =>
      t < peak
        ? mix(y, ty, 1 - (1 - t / peak) ** 2)
        : ty + (v.base - ty) * (0.68 + 0.27 * d) * ((t - peak) / life) ** 2;
    const tint = i % 6 === 0 ? ice : i % 3 === 0 ? color(0x79d6ff) : color(0x287fff);
    const amp = (1 - smooth(life * 0.62, life + 0.36, fall)) * (0.64 + 0.56 * d);
    if (fall < 0 && i % 11 !== 0) continue;
    const head = amp * (i % 11 === 0 ? 0.83 : smooth(0, 0.24, fall));
    const length = min(age, 0.24 + 0.53 * smooth(-0.31, 1.05, fall));
    for (let k = 0; k < 15; k++) {
      const t = age - (k * length) / 15,
        prev = max(0, t - length / 15);
      const shimmer = 0.42 + 0.58 * (0.5 + 0.5 * cos(t * 11 + 17 * f + 2.85 * k)) ** 3;
      g.line(
        X(prev),
        Y(prev),
        X(t),
        Y(t),
        (0.55 + 0.72 * h) * unit,
        tint,
        head * (1 - k / 15) * shimmer,
        0.32
      );
    }
    const gain = head * (0.26 + 1.4 * (0.5 + 0.5 * sin(13 * age + 17 * e)) ** 4);
    g.glow(X(age), Y(age), 18 * unit, tint, 0.17 * gain);
    g.dot(X(age), Y(age), unit * (0.91 + 0.66 * f), ice, gain * 1.86);
    if (i % 6 === 0) g.star(X(age), Y(age), unit * (28 + 16 * b), white, gain * 1.56);
  }
  g.lamp(
    0.5 + side * 0.413,
    0.084,
    blue,
    0.65 * smooth(0.3, 1.84, age) * (1 - smooth(2.11, apex + 3.3, age))
  );
}
