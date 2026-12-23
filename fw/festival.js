// Positions use fractions of the whole screen. The horizon remains at
// v.shore; all aerials start at the individual shore sites in cues.json.
// Rows contain [wide x/y/radius, portrait x/y/radius, effect, core, tip].
const openingFlowers = [
  [[0.435, 0.301, 0.244], [0.424, 0.288, 0.345], 'gilt', honey, pearlGold],
  [[0.208, 0.32, 0.164], [0.205, 0.461, 0.183], 'peony', rose, pink],
  [[0.772, 0.276, 0.188], [0.747, 0.397, 0.221], 'blossom', lilac, ice],
  [[0.531, 0.314, 0.305], [0.53, 0.292, 0.393], 'fountain', pink, pearlGold],
  [[0.844, 0.389, 0.122], [0.795, 0.485, 0.173], 'willow', orchid, pink],
  [[0.161, 0.4, 0.132], [0.192, 0.468, 0.166], 'willow', rose, pearlGold],
];
const closingFlowers = [
  [[0.091, 0.486, 0.082], [0.109, 0.527, 0.115], 'peony', aqua, ice],
  [[0.899, 0.439, 0.1], [0.88, 0.527, 0.117], 'peony', coral, silk],
  [[0.187, 0.247, 0.219], [0.206, 0.27, 0.211], 'willow', rose, pink],
  [[0.812, 0.233, 0.217], [0.794, 0.208, 0.212], 'blossom', lilac, ice],
  [[0.49, 0.301, 0.306], [0.473, 0.275, 0.397], 'gilt', pearlGold, honey],
  [[0.334, 0.345, 0.153], [0.222, 0.448, 0.234], 'blossom', orchid, ice],
  [[0.658, 0.299, 0.159], [0.771, 0.419, 0.198], 'peony', coral, pink],
  [[0.936, 0.293, 0.083], [0.9, 0.549, 0.107], 'peony', aqua, ice],
  [[0.065, 0.279, 0.091], [0.092, 0.573, 0.113], 'peony', lilac, white],
  [[0.573, 0.48, 0.123], [0.617, 0.571, 0.132], 'peony', pink, rose],
  [[0.402, 0.462, 0.116], [0.386, 0.527, 0.143], 'peony', aqua, ice],
  [[0.225, 0.507, 0.126], [0.189, 0.322, 0.143], 'fountain', lilac, silk],
  [[0.77, 0.475, 0.132], [0.818, 0.346, 0.159], 'fountain', rose, honey],
  [[0.52, 0.367, 0.161], [0.499, 0.344, 0.205], 'blossom', rose, pink],
  [[0.72, 0.141, 0.111], [0.668, 0.131, 0.151], 'gilt', pearlGold, gold],
  [[0.308, 0.142, 0.116], [0.333, 0.145, 0.146], 'gilt', pearlGold, gold],
];
function festivalScore(v, cues) {
  const fromLayout = (schedule, layout, id, ending) =>
    schedule.map((shot, index) => {
      const [wide, tall, kind, main, tip] = layout[index];
      const [px, y, r] = v.portrait ? tall : wide;
      const radius = min(r * min(v.H, v.W), v.H * (y - 0.009) * 1.1, v.W * (min(px, 1 - px) + 0.029));
      const py = 0.51 + (y - v.shore) / v.skyScale;
      return { ...shot, id: id + index, px, py, r: radius, kind, main, tip, ending };
    });
  const prelude = fromLayout(cues.prelude, openingFlowers, 2730, false);
  const encore = fromLayout(cues.finale, closingFlowers, 4830, true);
  const fans = [];
  for (const site of [1, 3, 6, 8, 10]) {
    const origin = sites[site];
    for (let arm = -4; arm <= 4; ++arm) {
      const a = arm / 4;
      const flight = 0.81 - 0.15 * a * a + 0.053 * cos(2.57 * arm + site);
      const px = origin + a * (v.portrait ? 0.105 : 0.075);
      const py = 0.51 - (0.167 - 0.059 * a * a + 0.012 * sin(arm * 3.4 + site)) / v.skyScale;
      const at = 30.76 + 0.47 * abs(origin - 0.5) + 0.144 * abs(a) + 0.049 * sin(site + arm);
      fans.push({
        origin,
        px,
        py,
        flight,
        at,
        id: 5150 + fans.length,
        kind: 'gate',
        r: 15,
        fan: true,
        main: arm % 2 === 0 ? pearlGold : site === 6 ? honey : site < 6 ? pink : lilac,
        tip: gold,
      });
    }
  }
  return { prelude, encore, fans };
}

// Preserve the colour of a cooling ember: change its emitted energy before
// the shared bloom and water passes, so the real sky is visible in the gaps.
function dimFire(g, amount) {
  if (amount >= 1) return g;
  const sprite = (fn) => (x, y, r, c, p, extra) => fn(x, y, r, c, p * amount, extra);
  return {
    dot: sprite(g.dot),
    star: sprite(g.star),
    glow: sprite(g.glow),
    smoke: sprite(g.smoke),
    lamp: (x, r, c, p) => g.lamp(x, r, c, p * amount),
    radiate: sprite(g.radiate),
    line: (x, y, u, z, r, c, p, k) => g.line(x, y, u, z, r, c, p * amount, k),
    mist: (x, y, a, b, c, p, l, s) => g.mist(x, y, a, b, c, p * amount, l, s),
  };
}

function festivalFlower(g, v, s, seconds) {
  const age = seconds - s.at;
  if (age < -s.flight || age > 4.25) return;
  const x = projectX(v, s.px),
    y = projectY(v, s.py);
  const large = s.kind === 'gilt' || s.kind === 'fountain';
  if (large) {
    // A high gold break is a spherical cluster, with a slower interior and
    // a variable number of bright, long-lived comets in the outer shell.
    const scale = s.r > 185 ? 1 : 0.74;
    lift(g, v, s, x, y, age, scale);
    if (age < 0) return;
    const cam = v.camera,
      depth = 1.48 + 0.12 * cos(s.id),
      sky = [(x - cam.cx) * depth, (y - cam.cy) * depth, cam.f * depth];
    const radius = s.r * depth;
    const hot = s.kind === 'gilt';
    const energy = (s.ending ? 0.86 : 1.11) * scale;
    const life = s.ending ? 2.04 : hot ? 3.78 : 2.47;
    const tips = hot ? [pearlGold, silk, honey, white, marigold] : [s.tip, s.main, white, coral, pearlGold];
    fireGlobe(g, cam, sky, radius, age, s.id, tips, Math.round(216 * scale), life, energy, 3);
    fireGlobe(
      g,
      cam,
      sky,
      radius * 0.84,
      age - 0.046,
      s.id + 359,
      hot ? emberTones : peonyTones,
      Math.round(161 * scale),
      life * 0.91,
      energy * 0.84,
      1
    );
    if (s.r > 185)
      fireGlobe(
        g,
        cam,
        sky,
        radius * 0.55,
        age - 0.129,
        s.id + 738,
        hot ? peonyTones : wisteriaTones,
        132,
        life * 0.74,
        energy * 0.77
      );
    g.lamp(
      s.px,
      0.055 + (0.1 * s.r) / 300,
      s.tip,
      energy * (0.29 * exp(-age * 0.78) + 0.35 * exp(-age * 4.77))
    );
  } else {
    shell(g, v, s, seconds);
  }
  if (age < 0 || age > 2.1) return;
  const spill = (large ? 0.212 : 0.116) * exp(-5.1 * age) + 0.064 * exp(-2.1 * age);
  g.radiate(
    x / v.W,
    y / v.H,
    large ? 0.158 : 0.094,
    lerpColor(white, s.main, smooth(0.02, 0.35, age)),
    spill
  );
}

function festivalAerials(g, v, seconds, loop) {
  const { prelude, encore, fans } = v.festival;
  if (seconds >= 16.03 && seconds < 21.94) {
    // After the last chord the high stars are still descending while the
    // digit shell is already climbing out of the bay.
    const low = dimFire(g, 1 - smooth(20.18, 21.91, seconds));
    for (const s of prelude) festivalFlower(low, v, s, seconds);
  }
  if (seconds < 28.54) return;
  const ending = loop ? 1 - smooth(31.085, 31.76, seconds) : 1 - smooth(31.25, 31.99, seconds);
  if (ending <= 0) return;
  const sky = dimFire(g, ending);
  for (const s of encore) festivalFlower(sky, v, s, seconds);
  for (const s of fans) shell(sky, v, s, seconds);
}
