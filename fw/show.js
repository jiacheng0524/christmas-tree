// Positions are along the distant coast, in the coordinates of the
// wide establishing shot. All aerial effects use exactly the same projection.
const DURATION = 32;
let showCues; // Loaded once by the local player. The same table drives foley.py.
const sites = [0.122, 0.193, 0.267, 0.338, 0.397, 0.456, 0.508, 0.574, 0.642, 0.712, 0.793, 0.878];
function nearestSite(x) {
  return sites.reduce((best, p) => (abs(x - p) < abs(x - best) ? p : best));
}
function projectX(v, x) {
  return (0.5 + (x - 0.5) * v.zoom) * v.W;
}
function projectY(v, y) {
  return v.base + (y - 0.51) * v.zoom * v.H * v.skyScale;
}
// 老版对齐：烟花爆发区整体下移（老版屏幕 y≈0.19-0.56），
// 发射源放在画面底部（launchRidge），烟花从底部打上来。
function launchRidge(v, x) {
  return (
    0.51 +
    (0.985 - v.shore) / v.skyScale -
    (0.004 + 0.002 * sin(37 * x)) / v.skyScale
  );
}
function choreography(V) {
  const cues = [],
    P = V.portrait;
  // Maintain the particle seeds for the two main flowers, upper rainbow
  // and closing crown, regardless of the number of shots in the new acts.
  let original = 72,
    additions = 120;
  function add(at, px, py, r, kind, main, tip, flight, origin = nearestSite(px)) {
    const added =
      kind === 'petal' ||
      kind === 'gate' ||
      (at > 19.25 && at < 22.65 && kind !== 'salute' && kind !== 'cloud');
    const cue = { at, px, py, r, kind, main, tip, flight, origin, id: added ? additions++ : original++ };
    cues.push(cue);
    return cue;
  }
  // Silver crossettes and quick low fans have their own flight and afterlife.
  function volley(times, positions, base, palette, direction) {
    times.forEach((at, j) => {
      const px = positions[j],
        py = base + 0.032 * cos(2.36 * j + at);
      const hue = palette[j % palette.length];
      const flight = 0.54 + 0.24 * sin(2.08 * j + at) ** 2;
      const shot = add(
        at,
        px,
        py,
        (P ? 44 : 66) * (0.86 + 0.21 * cos(4 * j)),
        'salute',
        hue,
        silk,
        flight,
        nearestSite(px - direction * 0.04)
      );
      shot.dir = direction;
      shot.split = j % 3 === 2;
    });
  }
  // The sky ladder and the shore relay are removed in the overlay edition.
  // Two low calls flank the opening seconds before the great bouquet.
  volley([8.55, 8.68, 8.83], [0.21, 0.28, 0.35], 0.39, [pink, rose, gold], 1);
  volley([9.38, 9.5, 9.65], [0.79, 0.72, 0.65], 0.385, [violet, blue, silk], -1);
  add(12.05, 0.503, P ? 0.251 : 0.253, P ? 393 : 242, 'brocade', rose, pink, 4.1, 0.456);
  midnightScore(add, V);
  volley(
    [19.07, 19.17, 19.27, 19.37, 19.47],
    [0.27, 0.385, 0.5, 0.615, 0.73],
    0.448,
    [rose, pink, silk],
    1
  );
  volley(
    [22.65, 22.75, 22.85, 22.95, 23.05],
    [0.801, 0.655, 0.506, 0.356, 0.205],
    0.43,
    [violet, ice, gold],
    -1
  );
  canopyScore(add, V);
  // The long ascent begins before the countdown. One downbeat opens all three.
  add(19, 0.5, P ? 0.298 : 0.266, P ? 394 : 289, 'crown', color(0xffb662), pink, 4.4, 0.508);
  // A low, symmetrical line of fountains chases the first flash across
  // the shoreline. Their feet stay fixed and their peaks clear the high shells.
  for (const site of [1, 3, 6, 8, 10]) {
    const foot = sites[site];
    for (let i = -4; i <= 4; i++) {
      const fan = i / 4;
      const flight = 0.84 - 0.24 * fan * fan + 0.055 * sin(3 * i + site);
      const start = 18.98 + 0.28 * abs(foot - 0.5) + 0.065 * abs(fan);
      add(
        start + flight,
        foot + 0.064 * fan,
        0.394 + 0.055 * fan * fan,
        16,
        'gate',
        i % 2 ? silk : site === 6 ? rose : orchid,
        pearlGold,
        flight,
        foot
      );
    }
  }
  return cues;
}
// The optional 32-second music cut has a single source of time for all
// moving layers. Its sound is sampled from the same curve by sync.py.
function sampleEdit(edit, seconds) {
  if (!edit) return seconds;
  // The circular cut runs the end of the display first. Interpolate in
  // performance order so seeking across midnight never rewinds the stars.
  const position = Math.round(((seconds + edit.rotate) % DURATION) * edit.fps * 1e8) / 1e8;
  if (!edit.rotate && seconds >= DURATION) return DURATION;
  if (position >= edit.fps * DURATION) return DURATION;
  const index = floor(position);
  return mix(edit.times[index], edit.times[index + 1], position - index);
}

function fireworksShow(canvas, panorama, edit = null) {
  const g = makeRenderer(canvas, panorama);
  let V,
    score,
    encore = [],
    serial = 0;
  // Overlay edition: fixed wide shot, performance seconds equal the clock.
  // The bouquet's eight-second slow passage still applies to the air only.
  function frameCamera(seconds) {
    const t =
      seconds <= 12.05 ? seconds : seconds >= 20.05 ? seconds - 6 : 12.05 + (seconds - 12.05) * 0.25;
    V.zoom = 1;
    V.time = seconds;
    V.base = V.H * V.shore;
    V.camera = shoreCamera(V, seconds, score[0]);
    return t;
  }
  return {
    resize(w, h) {
      V = g.resize(w, h);
      // 老版对齐的全局投影：发射源贴画面底部（launch≈0.985），shore 只留
      // 最底部一线作为水面遮罩；天空纵向拉伸使主爆发带落在老版高度约0.19-0.56。
      V.shore = V.portrait ? 0.99 : 0.995;
      V.skyScale = V.portrait ? 2.3 : 2.35;
      V.base = V.H * V.shore;
      score = choreography(V);
      V.festival = festivalScore(V, showCues);
      V.crown = score.find((s) => s.kind === 'crown');
      V.wishes = wishShots.map((shot) => ({ ...shot }));
    },
    clear() {
      encore = [];
      g.clearScreen();
    },
    burst(x, y, t) {
      frameCamera(t);
      if (t < 0.55 || t >= 20 || y > V.base / V.H - 0.055) return;
      encore = encore.filter((s) => t < s.at + 5.4);
      if (encore.length >= 5 || (encore.length && t - encore.at(-1).start < 0.43)) return;
      const j = ++serial;
      const px = min(0.921, max(0.08, x));
      const py = min(0.406, max(0.083, 0.51 + (y - V.base / V.H) / V.skyScale));
      const flight = 1.72 + (0.42 - py) * 3.8;
      encore.push({
        px,
        py,
        r: min(118 + (j % 3) * 15, 0.81 * V.W * min(px, 1 - px), (0.504 - py) * V.H * 0.86),
        start: t,
        kind: j % 2 ? 'blossom' : 'peony',
        at: t + flight,
        main: [pink, violet, rose, blue, gold][j % 5],
        tip: j % 2 ? silk : ice,
        flight,
        origin: nearestSite(px),
        id: j + 925,
      });
    },
    paint(playhead) {
      const seconds = playhead;
      const t = frameCamera(seconds);
      if (t > 18) flashField(V, score, t);
      const layer = g;
      const bank = 1 - smooth(30.9, 31.85, seconds);
      if (bank > 0) {
        const older = dimFire(layer, bank);
        const silk = bank * (1 - 0.43 * smooth(26.85, 28.17, seconds));
        const clouds = dimFire(layer, silk);
        const wings = dimFire(layer, bank * (1 - 0.57 * smooth(26.87, 27.59, seconds)));
        afterglow(older, V, score, t);
        for (const s of score) {
          if (s.kind === 'brocade') continue;
          const side = s.at >= 19 && s.at < 19.90 && s.kind !== 'crown' && s.kind !== 'petal';
          shell(s.kind === 'cloud' ? clouds : side ? wings : older, V, s, t);
        }
        bouquet3(g, V, seconds);
        sparkRain(g, V, seconds);
        galaxyVeils.paint(g, V, t, silk);
        skywriting(older, V, t);
      }
      festivalAerials(layer, V, seconds, false);
      for (const s of encore) shell(layer, V, s, seconds);
      const gate = smooth(0.55, 0.64, t) * (1 - smooth(25.12, 25.99, t));
      g.draw(t, 1, gate);
    },
  };
}
