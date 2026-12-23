// Transparent coast fireworks overlay for the Christmas tree page.
// Sequence: 烟花秀 → 原生 WebGL 树粒子 3→2→1 倒计时（bundle 自带，见 index.html）
// → 圣诞树散成星云 → 32 秒海岸烟花（从画面底部升空）→ 放完树聚合。
'use strict';
(function () {
  const SCRIPTS = [
    'light.js',
    'vapor.js',
    'fireworks.js',
    'finale.js',
    'midnight.js',
    'bank.js',
    'canopy.js',
    'wishes.js',
    'titles.js',
    'ladder.js',
    'voyage.js',
    'festival.js',
    'show.js',
  ];
  const COUNTDOWN = 0; // 321 倒计时由树粒子原生完成，overlay 直接从烟花开始
  const state = {
    loaded: false,
    loading: null,
    show: null,
    canvas: null,
    running: false,
    t0: 0,
    raf: 0,
    done: null,
    cues: null,
    sound: true,
    audio: [],
    scatteredByUs: false,
  };

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = resolve;
      el.onerror = () => reject(new Error('无法加载 ' + src));
      document.head.appendChild(el);
    });
  }

  async function ensureLoaded() {
    if (state.loaded) return;
    if (!state.loading) {
      state.loading = (async () => {
        const base = new URL('fw/', document.baseURI).href;
        state.cues = await (await fetch(base + 'cues.json')).json();
        for (const name of SCRIPTS) await loadScript(base + name);
        // show.js declares its own top-level `let showCues`, which shadows any
        // window property. Inject the loaded cue table right after the declaration.
        await loadScript(
          'data:text/javascript,' + encodeURIComponent('showCues = ' + JSON.stringify(state.cues) + ';')
        );
        const canvas = document.createElement('canvas');
        canvas.id = 'coast-fw-layer';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.cssText =
          'position:fixed;inset:0;width:100%;height:100%;z-index:2;' +
          'pointer-events:none;mix-blend-mode:screen;display:none;';
        document.body.appendChild(canvas);
        state.canvas = canvas;
        const dummy = new Image();
        dummy.src =
          'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        await dummy.decode();
        state.show = window.fireworksShow(canvas, dummy);
        window.addEventListener('resize', () => {
          if (state.running) resize();
        });
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          stop();
        });
        state.loaded = true;
      })();
    }
    await state.loading;
  }

  function resize() {
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      Math.sqrt((2560 * 1440) / Math.max(1, innerWidth * innerHeight)),
      2
    );
    state.show.resize(
      Math.max(1, Math.round(innerWidth * dpr)),
      Math.max(1, Math.round(innerHeight * dpr))
    );
  }

  // ---- 树 → 星云：走圣诞树 bundle 自己的模式按钮，保持 UI 同步 ----
  function treeMode() {
    const label = document.getElementById('mode-label');
    if (!label) return null;
    return label.textContent.indexOf('聚合成树') >= 0 ? 'SCATTER' : 'TREE';
  }
  function scatterTree() {
    const btn = document.getElementById('btn-mode');
    if (btn && treeMode() === 'TREE') {
      state.scatteredByUs = true;
      btn.click();
    }
  }
  function restoreTree() {
    const btn = document.getElementById('btn-mode');
    if (btn && state.scatteredByUs && treeMode() === 'SCATTER') btn.click();
    state.scatteredByUs = false;
  }

  const sfx = {
    lift: ['lift1.mp3', 'lift2.mp3', 'lift3.mp3'],
    burst: ['burst1.mp3', 'burst2.mp3'],
    crackle: ['crackle1.mp3'],
    small: ['burst-sm-1.mp3', 'burst-sm-2.mp3', 'crackle-sm-1.mp3'],
  };
  function playSfx(kind, volume) {
    if (!state.sound || !state.running) return;
    const btn = document.getElementById('btn-sound');
    if (btn && !btn.classList.contains('active') && !btn.classList.contains('pending')) return;
    const list = sfx[kind];
    const a = new Audio(new URL('audio/fireworks/' + list[Math.floor(Math.random() * list.length)], document.baseURI).href);
    a.volume = volume;
    a.play().catch(() => {});
    state.audio.push(a);
    if (state.audio.length > 14) state.audio.shift();
  }

  // Sparse sound cues on the wall clock, matched to the visible launches
  // and breaks (the middle movement slows the atmospheric clock only).
  const soundCues = [
    [8.0, 'lift', 0.35], [8.6, 'small', 0.3], [9.4, 'small', 0.3],
    [12.05, 'burst', 0.6],
    [14.3, 'burst', 0.4], [15.4, 'burst', 0.35], [16.5, 'burst', 0.35],
    [17.5, 'burst', 0.45], [18.3, 'burst', 0.4], [19.4, 'burst', 0.5],
    [19.7, 'crackle', 0.35],
    [22.0, 'burst', 0.55], [23.0, 'burst', 0.55], [24.0, 'burst', 0.6],
    [25.0, 'burst', 0.6], [25.7, 'small', 0.35], [26.4, 'small', 0.35],
    [26.9, 'crackle', 0.35], [27.6, 'burst', 0.4],
    [28.1, 'small', 0.35], [28.6, 'small', 0.3],
    [29.6, 'burst', 0.55], [30.2, 'burst', 0.6],
    [30.6, 'crackle', 0.5], [31.0, 'burst', 0.5],
  ];
  let cueIndex = 0;
  let scattered = false;

  function frame() {
    if (!state.running) return;
    const elapsed =
      state.seek != null ? state.seek : (performance.now() - state.t0) / 1000;
    if (!scattered) {
      scattered = true;
      scatterTree();
    }
    if (state.canvas) state.canvas.style.display = 'block';
    const t = elapsed - COUNTDOWN;
    if (t >= DURATION) {
      stop();
      return;
    }
    while (cueIndex < soundCues.length && soundCues[cueIndex][0] <= t) {
      const [, kind, vol] = soundCues[cueIndex++];
      playSfx(kind, vol);
    }
    state.show.paint(t);
    state.raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (!state.running) return;
    state.running = false;
    state.seek = null;
    cancelAnimationFrame(state.raf);
    for (const a of state.audio) a.pause();
    state.audio.length = 0;
    if (state.show) state.show.clear();
    if (state.canvas) state.canvas.style.display = 'none';
    restoreTree();
    const done = state.done;
    state.done = null;
    if (done) done();
  }

  async function start(done) {
    await ensureLoaded();
    stop();
    state.done = done || null;
    resize();
    state.show.clear();
    state.canvas.style.display = 'block';
    // 尽量等 Long Cang 就绪（离线时立刻用楷体回退）。
    try {
      if (document.fonts && document.fonts.load) {
        await Promise.race([
          document.fonts.load('400 220px "Long Cang"', '圣诞快乐谢彬彬'),
          new Promise((r) => setTimeout(r, 1200)),
        ]);
      }
    } catch (e) {}
    if (typeof ensureNuGlyphs === 'function') ensureNuGlyphs();
    state.running = true;
    state.t0 = performance.now();
    cueIndex = 0;
    scattered = false;
    state.raf = requestAnimationFrame(frame);
  }

  window.CoastFireworks = {
    start,
    stop,
    // Freeze the playhead at a given second of the coast timeline.
    // null resumes live playback.
    seek(seconds) {
      if (seconds == null) {
        if (state.seek != null) state.t0 = performance.now() - state.seek * 1000;
        state.seek = null;
      } else {
        state.seek = Math.max(0, seconds);
      }
    },
    get running() {
      return state.running;
    },
    get ready() {
      return state.loaded;
    },
    get time() {
      return state.seek != null ? state.seek : (performance.now() - state.t0) / 1000;
    },
    get showTime() {
      return Math.max(0, this.time - COUNTDOWN);
    },
    COUNTDOWN,
  };
})();