(() => {
  "use strict";

  const STORAGE_KEY = "lighthouse_boundary_wheel_best_v1";
  const TAU = Math.PI * 2;
  const MAX_INTEGRITY = 4;

  const WATCH_TITLES = [
    "DUSK CALM",
    "RISING TIDE",
    "CROSSWINDS",
    "SQUALL LINE",
    "GALE FORCE",
    "ABYSSAL FOG",
    "IRON TEMPEST",
    "MAELSTROM",
  ];

  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

  function formatRoman(num) {
    if (num <= 0) return "I";
    if (num <= ROMAN.length) return ROMAN[num - 1];
    return String(num);
  }

  function normalizeAngle(a) {
    let r = a % TAU;
    if (r < 0) r += TAU;
    return r;
  }

  function angleDiff(a, b) {
    let d = ((b - a + Math.PI) % TAU) - Math.PI;
    if (d < -Math.PI) d += TAU;
    return d;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  // Procedural Web Audio Synthesizer (zero external dependencies)
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.master = null;
      this.oceanGain = null;
      this.started = false;
    }

    ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.65;
      this.master.connect(this.ctx.destination);

      this.startOceanAmbience();
      this.started = true;
    }

    startOceanAmbience() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Soft brown-ish ocean noise
        data[i] = (last + 0.028 * white) / 1.028;
        last = data[i];
        data[i] *= 2.4;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 320;

      // Gentle swell LFO
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 135;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      this.oceanGain = this.ctx.createGain();
      this.oceanGain.gain.value = 0.14;

      noise.connect(filter);
      filter.connect(this.oceanGain);
      this.oceanGain.connect(this.master);
      noise.start();
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.04);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    playBell(combo = 1, isGold = false) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const baseFreq = (isGold ? 587.33 : 440) * Math.pow(1.06, Math.min(combo - 1, 7));

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = "triangle";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc2.frequency.setValueAtTime(baseFreq * 2.0, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(isGold ? 0.24 : 0.19, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.master);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.72);
      osc2.stop(now + 0.72);
    }

    playClang(heavy = false) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sawtooth";
      osc2.type = "square";
      const f = heavy ? 130 : 185;
      osc.frequency.setValueAtTime(f + rand(-12, 16), now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, now + 0.18);
      osc2.frequency.setValueAtTime(f * 2.38, now);
      osc2.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.12);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = heavy ? 520 : 880;
      filter.Q.value = 2.4;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(heavy ? 0.26 : 0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.24);
      osc2.stop(now + 0.24);
    }

    playDamage() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.42);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.42);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.32, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      osc.start(now);
      osc.stop(now + 0.48);
    }

    playFlare() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Deep resonant foghorn chord
      [98, 146.83, 196].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = idx === 0 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.95);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(480, now);
        filter.frequency.exponentialRampToValueAtTime(220, now + 0.95);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.16 : 0.1, now + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.98);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 1.02);
      });
    }

    playRepair() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + i * 0.065);
        gain.gain.setValueAtTime(0.001, now + i * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.065 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.36);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now + i * 0.065);
        osc.stop(now + i * 0.065 + 0.38);
      });
    }

    playWatchUp() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [293.66, 369.99, 440].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now + i * 0.09);
        gain.gain.setValueAtTime(0.001, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.09 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.55);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.58);
      });
    }

    playSnapTick() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.035);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.048);
    }
  }

  // DOM References
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const hudScore = document.getElementById("hud-score");
  const hudCombo = document.getElementById("hud-combo");
  const comboCard = document.getElementById("combo-card");
  const hudWatch = document.getElementById("hud-watch");
  const hudStatus = document.getElementById("hud-status");
  const hudTerritory = document.getElementById("hud-territory");
  const hudLevel = document.getElementById("hud-level");
  const hudTarget = document.getElementById("hud-target");
  const hudActual = document.getElementById("hud-actual");
  const hudIntegrity = document.getElementById("hud-integrity");
  const btnFlare = document.getElementById("btn-flare");
  const flareRing = document.getElementById("flare-ring");
  const flareText = document.getElementById("flare-text");
  const btnMute = document.getElementById("btn-mute");
  const btnPause = document.getElementById("btn-pause");
  const controlsHint = document.getElementById("controls-hint");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayGameOver = document.getElementById("overlay-gameover");
  const menuBest = document.getElementById("menu-best");

  const btnPlay = document.getElementById("btn-play");
  const btnMenuMute = document.getElementById("btn-menu-mute");
  const btnResume = document.getElementById("btn-resume");
  const btnRestartPause = document.getElementById("btn-restart-pause");
  const btnQuit = document.getElementById("btn-quit");
  const btnRetry = document.getElementById("btn-retry");
  const btnGameOverMenu = document.getElementById("btn-gameover-menu");

  const statScore = document.getElementById("stat-score");
  const statBest = document.getElementById("stat-best");
  const statWatch = document.getElementById("stat-watch");
  const statRescued = document.getElementById("stat-rescued");
  const statBlocked = document.getElementById("stat-blocked");
  const statChain = document.getElementById("stat-chain");
  const gameOverReason = document.getElementById("gameover-reason");

  const sound = new SoundEngine();

  // Configurable grid coordinate system (rows × cols of square cells)
  const GRID_CONFIG = {
    rows: 10,
    cols: 16,
    marginX: 52,
    marginY: 62,
  };

  const grid = {
    rows: GRID_CONFIG.rows,
    cols: GRID_CONFIG.cols,
    cellSize: 64,
    originX: 0,
    originY: 0,
    width: 1024,
    height: 640,
  };

  // Viewport geometry
  let width = 1280;
  let height = 720;
  let cx = 640;
  let cy = 360;
  let wheelRadius = 150;
  let lighthouseRadius = 42;
  let spawnRadius = 560;
  let gridCell = 64;
  let dpr = 1;

  // Game state
  let state = "menu"; // "menu" | "playing" | "paused" | "gameover"
  let time = 0;
  let lastFrame = performance.now();

  let score = 0;
  let bestScore = loadBestScore();
  let combo = 1;
  let maxCombo = 1;
  let integrity = MAX_INTEGRITY;
  let watch = 1;
  let elapsedPlay = 0;
  let rescuedCount = 0;
  let blockedCount = 0;
  let lastReason = "The storm breached the outer watch.";

  // Wheel & controls
  let wheelAngle = -Math.PI / 2;
  let wheelTargetAngle = -Math.PI / 2;
  let wheelAngularVel = 0;
  let gateHalfArc = 0.56; // ~64 deg total open Beacon Gate
  let usePointerAim = false;
  let pointerAngle = -Math.PI / 2;
  const keys = { left: false, right: false, up: false, down: false };

  // Movable Tracing Wheel sprite (smooth movement + grid-snapped boundary tracing)
  const tracer = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    snapGX: 2,
    snapGY: 0,
    snapX: 0,
    snapY: 0,
    pulse: 0,
    wakeTimer: 0,
    isTracing: false,
    initialized: false,
  };
  const LEVEL_TARGETS = [4, 6, 8, 9, 12, 15, 16, 20];
  let territoryLevel = 1;
  let targetArea = LEVEL_TARGETS[0];
  let lastActualArea = null;
  let territoryFeedback = ""; // "" | "match" | "miss"
  let territoryFeedbackTimer = 0;

  let tracePath = []; // array of { gx, gy } snapped grid intersections
  let visitedIntersections = new Set(); // unique "col,row" keys recorded during tracing
  let closedBoundaries = []; // valid closed polygons: { path, area, flash }
  let rejectedTrace = null; // { path, timer } crimson flash when an invalid path is rejected
  let beaconPrisms = []; // glowing prism obstacle assemblies on grid cells
  let prismHitCooldown = 0; // throttle audio/text spam when sliding along a prism
  let tracerCollisionFlash = 0; // brief crimson-gold ring around wheel on impact

  // Flare ability
  let flareCharge = 50; // 0..100
  let flareWave = null; // { r, maxR, alpha }

  // Entities & VFX
  let entities = [];
  let particles = [];
  let ripples = [];
  let floatingTexts = [];
  let seaStreaks = [];
  let oceanWaves = [];
  let coastalRocks = [];
  let islandRocks = [];
  let rainDrops = [];
  let spawnTimer = 0.9;
  let firstWaveStep = 0;
  let repairCooldown = 28;
  let watchBanner = { text: "", sub: "", timer: 0 };

  // Camera shake & hit flash
  let shakeMag = 0;
  let damageFlash = 0;
  let beamFlash = 0;

  function loadBestScore() {
    try {
      const v = parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10);
      return Number.isFinite(v) ? v : 0;
    } catch {
      return 0;
    }
  }

  function saveBestScore(val) {
    try {
      localStorage.setItem(STORAGE_KEY, String(val));
    } catch {
      // ignore storage errors
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cx = width * 0.5;
    cy = height * 0.5;
    const minDim = Math.min(width, height);
    wheelRadius = clamp(minDim * 0.225, 96, 175);
    lighthouseRadius = clamp(wheelRadius * 0.27, 28, 46);
    spawnRadius = Math.hypot(cx, cy) + 70;
    updateGridLayout();

    if (!tracer.initialized) {
      resetTracer();
    } else {
      tracer.x = clamp(tracer.x, grid.originX, grid.originX + grid.width);
      tracer.y = clamp(tracer.y, grid.originY, grid.originY + grid.height);
      const snapped = gridToNearestIntersection(tracer.x, tracer.y);
      tracer.snapGX = snapped.col;
      tracer.snapGY = snapped.row;
      tracer.snapX = snapped.x;
      tracer.snapY = snapped.y;
    }

    if (seaStreaks.length === 0) {
      initAtmosphere();
    }
    buildCoastalGeometry();
    buildBeaconPrisms();
  }

  function buildBeaconPrisms() {
    // Deterministic balanced placement inside interior grid cells,
    // safely away from the central lighthouse and the tracer spawn cell.
    const cCol = Math.floor(grid.cols * 0.5);
    const cRow = Math.floor(grid.rows * 0.5);
    const candidates = [
      { col: cCol - 4, row: cRow - 3, hue: "cyan" },
      { col: cCol + 3, row: cRow - 3, hue: "amber" },
      { col: cCol - 5, row: cRow + 2, hue: "violet" },
      { col: cCol + 4, row: cRow + 2, hue: "cyan" },
      { col: cCol - 1, row: cRow - 4, hue: "amber" },
      { col: cCol + 1, row: cRow + 3, hue: "violet" },
    ];

    const startCol = clamp(cCol + 2, 0, grid.cols);
    const startRow = clamp(cRow, 0, grid.rows);

    beaconPrisms = [];
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      const col = clamp(cand.col, 1, Math.max(1, grid.cols - 2));
      const row = clamp(cand.row, 1, Math.max(1, grid.rows - 2));
      const pos = gridToCanvas(col + 0.5, row + 0.5);
      const distLighthouse = Math.hypot(pos.x - cx, pos.y - cy);
      const startPos = gridToCanvas(startCol, startRow);
      const distStart = Math.hypot(pos.x - startPos.x, pos.y - startPos.y);

      if (distLighthouse < wheelRadius * 0.92 || distStart < grid.cellSize * 1.1) continue;
      if (beaconPrisms.some((p) => p.col === col && p.row === row)) continue;

      beaconPrisms.push({
        col,
        row,
        x: pos.x,
        y: pos.y,
        radius: clamp(grid.cellSize * 0.38, 16, 26),
        hue: cand.hue,
        phase: i * 1.15,
        hitFlash: 0,
      });
    }
  }

  function resolvePrismCollisions() {
    const wheelHitR = 17;
    let collided = false;

    for (const prism of beaconPrisms) {
      const dx = tracer.x - prism.x;
      const dy = tracer.y - prism.y;
      const dist = Math.hypot(dx, dy);
      const minDist = prism.radius + wheelHitR;

      if (dist < minDist) {
        collided = true;
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;

        // Push the tracing wheel cleanly outside the prism obstacle
        tracer.x = clamp(prism.x + nx * minDist, grid.originX, grid.originX + grid.width);
        tracer.y = clamp(prism.y + ny * minDist, grid.originY, grid.originY + grid.height);

        // Remove inward velocity component so the wheel slides instead of passing through
        const vn = tracer.vx * nx + tracer.vy * ny;
        if (vn < 0) {
          tracer.vx -= vn * nx * 1.18;
          tracer.vy -= vn * ny * 1.18;
        }

        // Visual & audio collision feedback (lightly throttled while sliding)
        prism.hitFlash = 1;
        tracerCollisionFlash = 1;
        if (prismHitCooldown <= 0) {
          prismHitCooldown = 0.24;
          const contactX = prism.x + nx * prism.radius;
          const contactY = prism.y + ny * prism.radius;
          shakeMag = Math.max(shakeMag, 4.8);
          sound.playClang(false);
          addRipple(contactX, contactY, 8, 1.15, "rgba(255, 118, 148, 0.88)");
          spawnParticles(contactX, contactY, 12, "#ffb3c6", 55, 180, 0.42, 2.8);
          spawnParticles(contactX, contactY, 6, "#fff1c2", 40, 120, 0.32, 2.2);
          addFloatingText(contactX, contactY - 18, "BLOCKED!", "#ff8fab");
        }
      }
    }
    return collided;
  }

  function updateGridLayout() {
    const availW = Math.max(240, width - GRID_CONFIG.marginX * 2);
    const availH = Math.max(200, height - GRID_CONFIG.marginY * 2);
    grid.cellSize = Math.max(24, Math.floor(Math.min(availW / grid.cols, availH / grid.rows)));
    grid.width = grid.cols * grid.cellSize;
    grid.height = grid.rows * grid.cellSize;
    grid.originX = Math.round(cx - grid.width * 0.5);
    grid.originY = Math.round(cy - grid.height * 0.5);
    gridCell = grid.cellSize;
  }

  function setGridDimensions(rows, cols) {
    const nextRows = clamp(Math.round(Number(rows) || GRID_CONFIG.rows), 2, 40);
    const nextCols = clamp(Math.round(Number(cols) || GRID_CONFIG.cols), 2, 60);
    grid.rows = nextRows;
    grid.cols = nextCols;
    updateGridLayout();

    // Clamp existing trace path nodes to new bounds
    tracePath = tracePath.filter((p) => isValidGridPos(p.gx, p.gy));
    if (tracePath.length === 0) {
      resetTracer();
    } else {
      const snapped = gridToNearestIntersection(tracer.x, tracer.y);
      tracer.snapGX = snapped.col;
      tracer.snapGY = snapped.row;
      tracer.snapX = snapped.x;
      tracer.snapY = snapped.y;
      tracer.x = clamp(tracer.x, grid.originX, grid.originX + grid.width);
      tracer.y = clamp(tracer.y, grid.originY, grid.originY + grid.height);
    }
    buildBeaconPrisms();
    return { rows: grid.rows, cols: grid.cols, cellSize: grid.cellSize };
  }

  function isValidGridPos(col, row) {
    return col >= 0 && col <= grid.cols && row >= 0 && row <= grid.rows;
  }

  function gridToCanvas(col, row) {
    return {
      x: grid.originX + col * grid.cellSize,
      y: grid.originY + row * grid.cellSize,
    };
  }

  function canvasToGrid(x, y, options = {}) {
    let col = (x - grid.originX) / grid.cellSize;
    let row = (y - grid.originY) / grid.cellSize;

    if (options.floor) {
      col = Math.floor(col);
      row = Math.floor(row);
      if (options.clamp) {
        col = clamp(col, 0, grid.cols - 1);
        row = clamp(row, 0, grid.rows - 1);
      }
    } else {
      if (options.round) {
        col = Math.round(col);
        row = Math.round(row);
      }
      if (options.clamp) {
        col = clamp(col, 0, grid.cols);
        row = clamp(row, 0, grid.rows);
      }
    }
    return { col, row };
  }

  function gridToNearestIntersection(x, y) {
    const g = canvasToGrid(x, y, { round: true, clamp: true });
    const pos = gridToCanvas(g.col, g.row);
    return { col: g.col, row: g.row, x: pos.x, y: pos.y };
  }

  function gridToWorld(gx, gy) {
    return gridToCanvas(gx, gy);
  }

  function worldToNearestGrid(x, y) {
    const g = canvasToGrid(x, y, { round: true, clamp: true });
    return { gx: g.col, gy: g.row };
  }

  function formatGridCoord(col, row) {
    return `${col}, ${row}`;
  }

  function resetTracer() {
    // Start resting cleanly on an intersection east of the central lighthouse
    const centerCol = Math.floor(grid.cols * 0.5);
    const centerRow = Math.floor(grid.rows * 0.5);
    const startGX = clamp(centerCol + 2, 0, grid.cols);
    const startGY = clamp(centerRow, 0, grid.rows);
    const pos = gridToCanvas(startGX, startGY);
    tracer.x = pos.x;
    tracer.y = pos.y;
    tracer.vx = 0;
    tracer.vy = 0;
    tracer.spin = 0;
    tracer.snapGX = startGX;
    tracer.snapGY = startGY;
    tracer.snapX = pos.x;
    tracer.snapY = pos.y;
    tracer.pulse = 0;
    tracer.wakeTimer = 0;
    tracer.isTracing = false;
    tracer.initialized = true;
    tracePath = [];
    visitedIntersections = new Set();
    closedBoundaries = [];
    rejectedTrace = null;
  }

  function isPointInGridPolygon(px, py, path) {
    // Even-odd ray-casting algorithm in grid-coordinate space.
    // Testing cell centers (col + 0.5, row + 0.5) avoids collinear edge ambiguity.
    let inside = false;
    for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
      const xi = path[i].gx;
      const yi = path[i].gy;
      const xj = path[j].gx;
      const yj = path[j].gy;
      const intersects =
        yi > py !== yj > py &&
        px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
      if (intersects) inside = !inside;
    }
    return inside;
  }

  function computeEnclosedCells(path) {
    if (path.length < 3) return { count: 0, cells: [] };
    let minCol = grid.cols;
    let maxCol = 0;
    let minRow = grid.rows;
    let maxRow = 0;
    for (const p of path) {
      if (p.gx < minCol) minCol = p.gx;
      if (p.gx > maxCol) maxCol = p.gx;
      if (p.gy < minRow) minRow = p.gy;
      if (p.gy > maxRow) maxRow = p.gy;
    }

    minCol = Math.max(0, minCol);
    maxCol = Math.min(grid.cols, maxCol);
    minRow = Math.max(0, minRow);
    maxRow = Math.min(grid.rows, maxRow);

    const cells = [];
    for (let col = minCol; col < maxCol; col++) {
      for (let row = minRow; row < maxRow; row++) {
        if (isPointInGridPolygon(col + 0.5, row + 0.5, path)) {
          cells.push({ col, row });
        }
      }
    }
    return { count: cells.length, cells };
  }

  function getPolygonCentroidCanvas(path, cells = null) {
    if (cells && cells.length > 0) {
      let sx = 0;
      let sy = 0;
      for (const c of cells) {
        const pt = gridToCanvas(c.col + 0.5, c.row + 0.5);
        sx += pt.x;
        sy += pt.y;
      }
      return { x: sx / cells.length, y: sy / cells.length };
    }
    if (path.length === 0) return { x: tracer.x, y: tracer.y };
    let sx = 0;
    let sy = 0;
    for (const p of path) {
      const c = gridToCanvas(p.gx, p.gy);
      sx += c.x;
      sy += c.y;
    }
    return { x: sx / path.length, y: sy / path.length };
  }

  function rejectTracePath(reason, gx, gy) {
    const pos = gridToCanvas(gx, gy);
    rejectedTrace = {
      path: tracePath.concat([{ gx, gy }]),
      timer: 0.72,
    };
    tracer.isTracing = false;
    tracePath = [];
    visitedIntersections = new Set();
    tracer.pulse = 1;
    shakeMag = Math.max(shakeMag, 4.5);
    sound.playClang(true);
    addRipple(pos.x, pos.y, 10, 1.25, "rgba(251, 113, 133, 0.85)");
    spawnParticles(pos.x, pos.y, 14, "#fb7185", 40, 150, 0.5, 2.8);
    addFloatingText(pos.x, pos.y - 22, reason, "#fb7185");
  }

  function getTargetAreaForLevel(lvl) {
    const maxSafe = Math.max(4, Math.floor(grid.rows * grid.cols * 0.45));
    const raw =
      lvl <= LEVEL_TARGETS.length
        ? LEVEL_TARGETS[lvl - 1]
        : LEVEL_TARGETS[LEVEL_TARGETS.length - 1] + (lvl - LEVEL_TARGETS.length) * 2;
    return clamp(raw, 4, maxSafe);
  }

  function resetTerritoryLevel() {
    territoryLevel = 1;
    targetArea = getTargetAreaForLevel(territoryLevel);
    lastActualArea = null;
    territoryFeedback = "";
    territoryFeedbackTimer = 0;
  }

  function finalizeClosedBoundary() {
    const closedPath = tracePath.slice();
    const enclosed = computeEnclosedCells(closedPath);
    const area = enclosed.count;
    const start = closedPath[0];
    const startPos = gridToCanvas(start.gx, start.gy);

    if (closedPath.length < 4) {
      rejectTracePath("INVALID: TOO SMALL", start.gx, start.gy);
      return false;
    }
    if (area < 1) {
      rejectTracePath("INVALID: NO AREA", start.gx, start.gy);
      return false;
    }

    // Always record and display the actual calculated enclosed area
    lastActualArea = area;
    const center = getPolygonCentroidCanvas(closedPath, enclosed.cells);
    const cellWord = area === 1 ? "CELL" : "CELLS";

    // Check exact match against the level's target territory area
    if (area !== targetArea) {
      const hint = area < targetArea ? "TOO SMALL" : "TOO BIG";
      territoryFeedback = "miss";
      territoryFeedbackTimer = 1.1;
      rejectTracePath(`${hint} (${area}/${targetArea})`, start.gx, start.gy);
      updateHUD();
      return false;
    }

    // Exact match! Save closed boundary and advance to the next level
    closedBoundaries.push({
      path: closedPath,
      cells: enclosed.cells,
      area,
      target: targetArea,
      level: territoryLevel,
      flash: 1,
    });
    if (closedBoundaries.length > 12) {
      closedBoundaries.shift();
    }

    const pts = area * 120 * combo;
    score += pts;
    combo = Math.min(8, combo + 1);
    maxCombo = Math.max(maxCombo, combo);
    popComboUI();
    addCharge(25);

    const completedLvl = territoryLevel;
    territoryLevel += 1;
    targetArea = getTargetAreaForLevel(territoryLevel);
    territoryFeedback = "match";
    territoryFeedbackTimer = 1.3;
    watchBanner = {
      text: `LEVEL ${territoryLevel}`,
      sub: `TARGET: ${targetArea} CELLS`,
      timer: 2.2,
    };
    updateHUD();

    tracer.isTracing = false;
    tracePath = [];
    visitedIntersections = new Set();
    tracer.pulse = 1;
    beamFlash = Math.min(1, beamFlash + 0.75);
    sound.playRepair();
    addRipple(startPos.x, startPos.y, 12, 1.85, "rgba(52, 211, 153, 0.95)");
    spawnParticles(startPos.x, startPos.y, 22, "#34d399", 60, 230, 0.7, 3.4);
    spawnParticles(center.x, center.y, 18, "#ffe296", 40, 150, 0.6, 3.0);
    addFloatingText(center.x, center.y - 12, `LVL ${completedLvl} MATCH! ${area} ${cellWord} (+${pts})`, "#34d399");
    return true;
  }

  function startTracing() {
    const snapped = gridToNearestIntersection(tracer.x, tracer.y);
    tracer.snapGX = snapped.col;
    tracer.snapGY = snapped.row;
    tracer.snapX = snapped.x;
    tracer.snapY = snapped.y;

    if (tracer.isTracing) {
      // Pressing Space mid-trace cancels/rejects an unclosed path
      rejectTracePath("UNCLOSED PATH", snapped.col, snapped.row);
      return;
    }

    // Begin a fresh tracing session anchored at the nearest grid intersection
    tracer.isTracing = true;
    tracePath = [];
    visitedIntersections = new Set();
    rejectedTrace = null;
    pushTraceNode(snapped.col, snapped.row);
    addRipple(snapped.x, snapped.y, 10, 1.35, "rgba(103, 232, 249, 0.85)");
    spawnParticles(snapped.x, snapped.y, 12, "#8ff5ff", 40, 130, 0.48, 2.8);
    addFloatingText(snapped.x, snapped.y - 22, "TRACING", "#8ff5ff");
  }

  function segmentIntersectsPrism(gx1, gy1, gx2, gy2) {
    const a = gridToCanvas(gx1, gy1);
    const b = gridToCanvas(gx2, gy2);
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    for (const prism of beaconPrisms) {
      let t = 0;
      if (lenSq > 0.0001) {
        t = clamp(((prism.x - a.x) * abx + (prism.y - a.y) * aby) / lenSq, 0, 1);
      }
      const cxp = a.x + abx * t;
      const cyp = a.y + aby * t;
      if (Math.hypot(prism.x - cxp, prism.y - cyp) < prism.radius - 2) {
        return prism;
      }
    }
    return null;
  }

  function segmentsProperlyCross(a, b, c, d) {
    const orient = (p, q, r) => (q.gx - p.gx) * (r.gy - p.gy) - (q.gy - p.gy) * (r.gx - p.gx);
    const o1 = orient(a, b, c);
    const o2 = orient(a, b, d);
    const o3 = orient(c, d, a);
    const o4 = orient(c, d, b);
    return o1 * o2 < 0 && o3 * o4 < 0;
  }

  function pushTraceNode(gx, gy) {
    if (!isValidGridPos(gx, gy)) return;
    const last = tracePath[tracePath.length - 1];
    if (last && last.gx === gx && last.gy === gy) return;

    // Build ordered steps (insert an orthogonal bridge if stepping diagonally)
    const steps = [];
    if (last && Math.abs(gx - last.gx) === 1 && Math.abs(gy - last.gy) === 1) {
      steps.push({ gx, gy: last.gy });
    }
    steps.push({ gx, gy });

    for (const step of steps) {
      const prev = tracePath[tracePath.length - 1];
      const key = `${step.gx},${step.gy}`;
      const start = tracePath[0];

      // Prevent any traced segment from cutting through a beacon-prism obstacle
      if (prev) {
        const hitPrism = segmentIntersectsPrism(prev.gx, prev.gy, step.gx, step.gy);
        if (hitPrism) {
          hitPrism.hitFlash = 1;
          tracerCollisionFlash = 1;
          rejectTracePath("BLOCKED BY PRISM", step.gx, step.gy);
          return;
        }
      }

      // Returning to the starting intersection attempts to close the boundary
      if (start && tracePath.length >= 2 && step.gx === start.gx && step.gy === start.gy) {
        finalizeClosedBoundary();
        return;
      }

      // Reject self-intersecting paths (revisiting any non-start intersection)
      if (visitedIntersections.has(key)) {
        rejectTracePath("INVALID: SELF-CROSS", step.gx, step.gy);
        return;
      }

      // Secondary segment-crossing guard for non-adjacent edges
      if (prev && tracePath.length >= 3) {
        for (let i = 0; i < tracePath.length - 2; i++) {
          if (segmentsProperlyCross(tracePath[i], tracePath[i + 1], prev, step)) {
            rejectTracePath("INVALID: SELF-CROSS", step.gx, step.gy);
            return;
          }
        }
      }

      tracePath.push({ gx: step.gx, gy: step.gy });
      visitedIntersections.add(key);

      const pos = gridToCanvas(step.gx, step.gy);
      tracer.pulse = 1;
      addRipple(pos.x, pos.y, 6, 0.82, "rgba(127, 245, 255, 0.78)");
      spawnParticles(pos.x, pos.y, 6, "#8ff5ff", 24, 90, 0.38, 2.4);
      sound.playSnapTick();
    }
  }

  function clearTracePath() {
    tracer.isTracing = false;
    tracePath = [];
    visitedIntersections = new Set();
    closedBoundaries = [];
    rejectedTrace = null;
    tracer.pulse = 0.85;
    addRipple(tracer.snapX, tracer.snapY, 8, 0.85, "rgba(103, 232, 249, 0.65)");
  }

  function updateTracer(dt) {
    const moveSpeed = 290;
    let ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let iy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (ix !== 0 && iy !== 0) {
      const inv = Math.SQRT1_2;
      ix *= inv;
      iy *= inv;
    }

    const targetVx = ix * moveSpeed;
    const targetVy = iy * moveSpeed;
    const accel = ix !== 0 || iy !== 0 ? 14 : 11;
    tracer.vx = lerp(tracer.vx, targetVx, clamp(dt * accel, 0, 1));
    tracer.vy = lerp(tracer.vy, targetVy, clamp(dt * accel, 0, 1));

    // Enforce strict outer grid boundary clamping & zero outward velocity on contact
    const minX = grid.originX;
    const maxX = grid.originX + grid.width;
    const minY = grid.originY;
    const maxY = grid.originY + grid.height;
    let nextX = tracer.x + tracer.vx * dt;
    let nextY = tracer.y + tracer.vy * dt;
    if (nextX <= minX) {
      nextX = minX;
      if (tracer.vx < 0) tracer.vx = 0;
    } else if (nextX >= maxX) {
      nextX = maxX;
      if (tracer.vx > 0) tracer.vx = 0;
    }
    if (nextY <= minY) {
      nextY = minY;
      if (tracer.vy < 0) tracer.vy = 0;
    } else if (nextY >= maxY) {
      nextY = maxY;
      if (tracer.vy > 0) tracer.vy = 0;
    }
    tracer.x = nextX;
    tracer.y = nextY;

    // Prevent the tracing wheel from passing through beacon-prism obstacles
    resolvePrismCollisions();

    const speed = Math.hypot(tracer.vx, tracer.vy);
    if (speed > 4) {
      tracer.spin += ((tracer.vx + tracer.vy * 0.6) * dt) / 20;
      tracer.wakeTimer -= dt;
      if (tracer.wakeTimer <= 0) {
        tracer.wakeTimer = 0.14;
        addRipple(tracer.x, tracer.y, 8, 0.45, "rgba(127, 245, 255, 0.28)");
      }
    } else {
      // Gentle magnetic settle toward the nearest valid grid intersection when idle
      const nearest = gridToNearestIntersection(tracer.x, tracer.y);
      const dist = Math.hypot(nearest.x - tracer.x, nearest.y - tracer.y);
      if (dist < grid.cellSize * 0.42) {
        tracer.x = lerp(tracer.x, nearest.x, clamp(dt * 3.8, 0, 1));
        tracer.y = lerp(tracer.y, nearest.y, clamp(dt * 3.8, 0, 1));
      }
    }

    // Snap boundary tracing to the nearest valid grid intersection
    const nearest = gridToNearestIntersection(tracer.x, tracer.y);
    const distToSnap = Math.hypot(nearest.x - tracer.x, nearest.y - tracer.y);

    tracer.snapGX = nearest.col;
    tracer.snapGY = nearest.row;
    tracer.snapX = nearest.x;
    tracer.snapY = nearest.y;

    if (tracer.isTracing && distToSnap <= grid.cellSize * 0.44) {
      pushTraceNode(nearest.col, nearest.row);
    }

    tracer.pulse = Math.max(0, tracer.pulse - dt * 3.2);
    prismHitCooldown = Math.max(0, prismHitCooldown - dt);
    tracerCollisionFlash = Math.max(0, tracerCollisionFlash - dt * 3.4);
    for (const prism of beaconPrisms) {
      prism.hitFlash = Math.max(0, prism.hitFlash - dt * 3.2);
    }

    // Decay visual flashes for closed boundaries & rejected paths
    for (const cb of closedBoundaries) {
      cb.flash = Math.max(0, cb.flash - dt * 1.4);
    }
    if (rejectedTrace) {
      rejectedTrace.timer -= dt;
      if (rejectedTrace.timer <= 0) {
        rejectedTrace = null;
      }
    }
    if (territoryFeedbackTimer > 0) {
      territoryFeedbackTimer = Math.max(0, territoryFeedbackTimer - dt);
      if (territoryFeedbackTimer === 0) {
        territoryFeedback = "";
        if (hudTerritory) {
          hudTerritory.classList.remove("match", "miss");
        }
      }
    }
  }

  function makeJaggedPoly(cx0, cy0, rx, ry, points, jitter, seed) {
    const verts = [];
    for (let i = 0; i < points; i++) {
      const a = (i / points) * TAU;
      const n =
        Math.sin(seed * 1.7 + i * 2.3) * 0.5 +
        Math.cos(seed * 3.1 - i * 1.9) * 0.5;
      const scale = 1 + n * jitter;
      verts.push({
        x: cx0 + Math.cos(a) * rx * scale,
        y: cy0 + Math.sin(a) * ry * scale,
      });
    }
    return verts;
  }

  function buildCoastalGeometry() {
    // Frame the four corners with jagged coastal headlands & sea stacks
    // Kept outside the core gameplay ring so the arena stays completely open.
    const cornerScale = clamp(Math.min(width, height) / 760, 0.72, 1.28);
    coastalRocks = [
      // North-West rocky headland
      {
        phase: 0.2,
        outer: makeJaggedPoly(width * 0.02, height * 0.03, 195 * cornerScale, 128 * cornerScale, 14, 0.22, 1.1),
        mid: makeJaggedPoly(width * 0.01, height * 0.01, 145 * cornerScale, 92 * cornerScale, 12, 0.2, 2.4),
        top: makeJaggedPoly(-10 * cornerScale, -8 * cornerScale, 96 * cornerScale, 60 * cornerScale, 10, 0.18, 3.7),
      },
      // North-East rocky outcrop + sea stack
      {
        phase: 1.5,
        outer: makeJaggedPoly(width * 0.99, height * 0.02, 180 * cornerScale, 120 * cornerScale, 13, 0.24, 4.9),
        mid: makeJaggedPoly(width * 1.0, height * 0.0, 126 * cornerScale, 82 * cornerScale, 11, 0.2, 6.2),
        top: makeJaggedPoly(width + 6, -6, 82 * cornerScale, 52 * cornerScale, 9, 0.16, 7.5),
      },
      {
        phase: 2.8,
        outer: makeJaggedPoly(width * 0.84, height * 0.11, 46 * cornerScale, 30 * cornerScale, 9, 0.24, 8.8),
        mid: makeJaggedPoly(width * 0.84, height * 0.105, 30 * cornerScale, 20 * cornerScale, 8, 0.18, 9.4),
        top: makeJaggedPoly(width * 0.836, height * 0.1, 16 * cornerScale, 11 * cornerScale, 7, 0.15, 10.1),
      },
      // South-West cliff & tidal boulder
      {
        phase: 3.9,
        outer: makeJaggedPoly(width * 0.01, height * 0.99, 210 * cornerScale, 132 * cornerScale, 14, 0.22, 11.3),
        mid: makeJaggedPoly(width * 0.0, height * 1.0, 152 * cornerScale, 94 * cornerScale, 12, 0.19, 12.6),
        top: makeJaggedPoly(-8, height + 6, 98 * cornerScale, 60 * cornerScale, 10, 0.16, 13.8),
      },
      {
        phase: 5.1,
        outer: makeJaggedPoly(width * 0.18, height * 0.9, 52 * cornerScale, 34 * cornerScale, 10, 0.25, 14.2),
        mid: makeJaggedPoly(width * 0.18, height * 0.896, 33 * cornerScale, 22 * cornerScale, 8, 0.19, 15.7),
        top: makeJaggedPoly(width * 0.176, height * 0.892, 17 * cornerScale, 12 * cornerScale, 7, 0.15, 16.4),
      },
      // South-East rocky shore & reef
      {
        phase: 0.9,
        outer: makeJaggedPoly(width * 0.98, height * 0.97, 205 * cornerScale, 136 * cornerScale, 15, 0.23, 17.9),
        mid: makeJaggedPoly(width * 0.99, height * 0.99, 148 * cornerScale, 96 * cornerScale, 12, 0.2, 18.6),
        top: makeJaggedPoly(width + 10, height + 8, 92 * cornerScale, 62 * cornerScale, 10, 0.18, 19.3),
      },
      // Mid-west sea stack
      {
        phase: 2.1,
        outer: makeJaggedPoly(width * 0.035, height * 0.48, 56 * cornerScale, 78 * cornerScale, 11, 0.24, 20.5),
        mid: makeJaggedPoly(width * 0.025, height * 0.48, 36 * cornerScale, 52 * cornerScale, 9, 0.2, 21.8),
        top: makeJaggedPoly(width * 0.018, height * 0.478, 19 * cornerScale, 28 * cornerScale, 7, 0.16, 22.9),
      },
      // Mid-east sea stack
      {
        phase: 4.3,
        outer: makeJaggedPoly(width * 0.965, height * 0.54, 54 * cornerScale, 72 * cornerScale, 11, 0.24, 23.4),
        mid: makeJaggedPoly(width * 0.975, height * 0.54, 34 * cornerScale, 48 * cornerScale, 9, 0.2, 24.7),
        top: makeJaggedPoly(width * 0.982, height * 0.538, 18 * cornerScale, 26 * cornerScale, 7, 0.16, 25.6),
      },
    ];

    // Jagged rocky shoal directly beneath the central lighthouse
    islandRocks = {
      outer: makeJaggedPoly(0, 0, lighthouseRadius * 1.48, lighthouseRadius * 1.38, 14, 0.16, 31.2),
      mid: makeJaggedPoly(0, 0, lighthouseRadius * 1.22, lighthouseRadius * 1.15, 12, 0.14, 32.7),
      boulders: [
        { a: 0.45, d: 1.18, r: 0.22 },
        { a: 1.45, d: 1.14, r: 0.18 },
        { a: 2.35, d: 1.24, r: 0.24 },
        { a: 3.4, d: 1.16, r: 0.19 },
        { a: 4.55, d: 1.2, r: 0.21 },
        { a: 5.55, d: 1.15, r: 0.17 },
      ],
    };
  }

  function tracePoly(verts, ox = 0, oy = 0, scale = 1) {
    if (!verts || verts.length === 0) return;
    ctx.beginPath();
    for (let i = 0; i < verts.length; i++) {
      const x = ox + verts[i].x * scale;
      const y = oy + verts[i].y * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function initAtmosphere() {
    seaStreaks = [];
    for (let i = 0; i < 42; i++) {
      seaStreaks.push({
        angle: rand(0, TAU),
        dist: rand(wheelRadius * 1.15, spawnRadius),
        len: rand(24, 68),
        speed: rand(0.015, 0.055) * (Math.random() < 0.5 ? 1 : -1),
        alpha: rand(0.05, 0.16),
      });
    }

    oceanWaves = [];
    for (let i = 0; i < 48; i++) {
      oceanWaves.push({
        x: rand(0, 1),
        y: rand(0, 1),
        w: rand(26, 62),
        speed: rand(0.008, 0.022),
        phase: rand(0, TAU),
        alpha: rand(0.08, 0.2),
      });
    }

    rainDrops = [];
    for (let i = 0; i < 75; i++) {
      rainDrops.push({
        x: rand(0, width),
        y: rand(0, height),
        len: rand(12, 24),
        speed: rand(420, 680),
        alpha: rand(0.08, 0.24),
      });
    }
  }

  function buildIntegrityPips() {
    hudIntegrity.innerHTML = "";
    for (let i = 0; i < MAX_INTEGRITY; i++) {
      const pip = document.createElement("span");
      pip.className = "integrity-pip" + (i >= integrity ? " lost" : "");
      hudIntegrity.appendChild(pip);
    }
  }

  function updateHUD() {
    hudScore.textContent = String(score);
    hudCombo.textContent = `×${combo}`;
    comboCard.classList.toggle("active", combo >= 2);

    hudWatch.textContent = `WATCH ${formatRoman(watch)}`;
    const statusIdx = Math.min(watch - 1, WATCH_TITLES.length - 1);
    hudStatus.textContent = WATCH_TITLES[statusIdx];

    if (hudLevel && hudTarget && hudActual && hudTerritory) {
      hudLevel.textContent = `LVL ${territoryLevel}`;
      hudTarget.textContent = String(targetArea);
      hudActual.textContent = lastActualArea === null ? "—" : String(lastActualArea);
      hudTerritory.classList.toggle("match", territoryFeedback === "match");
      hudTerritory.classList.toggle("miss", territoryFeedback === "miss");
    }

    const pips = hudIntegrity.children;
    for (let i = 0; i < pips.length; i++) {
      pips[i].classList.toggle("lost", i >= integrity);
    }

    const ready = flareCharge >= 100;
    btnFlare.classList.toggle("ready", ready);
    flareRing.style.background = `conic-gradient(#f7cf86 ${flareCharge}%, rgba(255,255,255,0.08) ${flareCharge}%)`;
    flareText.textContent = ready ? "FLARE READY" : `FLARE ${Math.floor(flareCharge)}%`;

    menuBest.textContent = `BEST SCORE: ${bestScore}`;
    const muteLabel = sound.muted ? "🔇" : "🔊";
    btnMute.textContent = muteLabel;
    btnMenuMute.textContent = `SOUND: ${sound.muted ? "OFF" : "ON"}`;
  }

  function popComboUI() {
    comboCard.classList.remove("pop");
    void comboCard.offsetWidth;
    comboCard.classList.add("pop");
    setTimeout(() => comboCard.classList.remove("pop"), 150);
  }

  function showOverlay(target) {
    overlayMenu.classList.toggle("hidden", target !== "menu");
    overlayPause.classList.toggle("hidden", target !== "pause");
    overlayGameOver.classList.toggle("hidden", target !== "gameover");
    const playing = target === "none";
    hud.classList.toggle("hidden", !playing);
    controlsHint.classList.toggle("hidden", !playing);
  }

  function startGame() {
    sound.ensureContext();
    score = 0;
    combo = 1;
    maxCombo = 1;
    integrity = MAX_INTEGRITY;
    watch = 1;
    elapsedPlay = 0;
    rescuedCount = 0;
    blockedCount = 0;
    flareCharge = 50;
    flareWave = null;
    entities = [];
    particles = [];
    ripples = [];
    floatingTexts = [];
    spawnTimer = 0.7;
    firstWaveStep = 0;
    repairCooldown = 26;
    shakeMag = 0;
    damageFlash = 0;
    beamFlash = 0;
    wheelAngle = -Math.PI / 2;
    wheelTargetAngle = wheelAngle;
    wheelAngularVel = 0;
    gateHalfArc = 0.56;
    usePointerAim = false;
    resetTerritoryLevel();
    resetTracer();
    watchBanner = {
      text: `LEVEL ${territoryLevel}`,
      sub: `TARGET: ${targetArea} CELLS`,
      timer: 2.3,
    };

    buildIntegrityPips();
    updateHUD();
    state = "playing";
    showOverlay("none");
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      showOverlay("pause");
    } else if (state === "paused") {
      state = "playing";
      lastFrame = performance.now();
      showOverlay("none");
    }
  }

  function returnToMenu() {
    state = "menu";
    entities = [];
    flareWave = null;
    updateHUD();
    showOverlay("menu");
  }

  function triggerGameOver(reason) {
    lastReason = reason;
    state = "gameover";
    if (score > bestScore) {
      bestScore = score;
      saveBestScore(bestScore);
    }

    statScore.textContent = String(score);
    statBest.textContent = String(bestScore);
    statWatch.textContent = formatRoman(watch);
    statRescued.textContent = String(rescuedCount);
    statBlocked.textContent = String(blockedCount);
    statChain.textContent = `×${maxCombo}`;
    gameOverReason.textContent = reason;

    updateHUD();
    showOverlay("gameover");
  }

  function addCharge(amount) {
    flareCharge = clamp(flareCharge + amount, 0, 100);
  }

  function triggerFlare() {
    if (state !== "playing" || flareCharge < 100 || flareWave) return;
    sound.ensureContext();
    sound.playFlare();

    flareCharge = 0;
    flareWave = {
      r: lighthouseRadius * 0.8,
      maxR: spawnRadius * 0.95,
      speed: 740,
      alpha: 1,
    };
    shakeMag = Math.max(shakeMag, 9);
    beamFlash = 1;
    addRipple(cx, cy, lighthouseRadius, 2.2, "rgba(255, 224, 140, 0.8)");
    spawnParticles(cx, cy, 28, "#ffe296", 120, 320, 0.75, 4);
    updateHUD();
  }

  function addRipple(x, y, startR, speedScale = 1, color = "rgba(180, 225, 245, 0.45)") {
    ripples.push({
      x,
      y,
      r: startR,
      maxR: startR + 58 * speedScale,
      alpha: 0.85,
      color,
    });
  }

  function spawnParticles(x, y, count, color, minSpeed, maxSpeed, life, size) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const spd = rand(minSpeed, maxSpeed);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: rand(life * 0.65, life * 1.15),
        maxLife: life * 1.15,
        size: rand(size * 0.55, size * 1.25),
        color,
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    floatingTexts.push({
      x,
      y,
      vy: -38,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  function isInGate(angle) {
    return Math.abs(angleDiff(wheelAngle, angle)) <= gateHalfArc;
  }

  function spawnEntity(forcedType = null, forcedAngle = null) {
    const angle = forcedAngle !== null ? forcedAngle : rand(0, TAU);
    let type = forcedType;

    if (!type) {
      const r = Math.random();
      if (repairCooldown <= 0 && integrity < MAX_INTEGRITY) {
        type = "repair";
        repairCooldown = rand(24, 34);
      } else if (watch >= 2 && r < 0.14) {
        type = "swiftBoat";
      } else if (watch >= 3 && r < 0.30) {
        type = "heavyMine";
      } else if (r < 0.62) {
        type = "mine";
      } else {
        type = "boat";
      }
    }

    const baseSpeed = 62 + (watch - 1) * 9.5;
    let speed = baseSpeed;
    let radius = 14;
    let hp = 1;

    switch (type) {
      case "boat":
        speed = baseSpeed * rand(0.86, 1.04);
        radius = 15;
        break;
      case "swiftBoat":
        speed = baseSpeed * rand(1.18, 1.32);
        radius = 14;
        break;
      case "repair":
        speed = baseSpeed * 0.88;
        radius = 15;
        break;
      case "mine":
        speed = baseSpeed * rand(0.92, 1.12);
        radius = 14;
        break;
      case "heavyMine":
        speed = baseSpeed * rand(0.82, 0.98);
        radius = 17;
        hp = 2;
        break;
    }

    const drift = watch >= 3 ? rand(-0.07, 0.07) : 0;

    entities.push({
      type,
      angle: normalizeAngle(angle),
      dist: spawnRadius,
      speed,
      baseSpeed: speed,
      drift,
      radius,
      hp,
      bobOffset: rand(0, TAU),
      state: "approaching", // "approaching" | "docking" | "rebound"
      passedWheel: false,
      lit: false,
      wakeTimer: 0,
      reboundTimer: 0,
    });
  }

  function applyDamage(x, y, reason) {
    integrity = Math.max(0, integrity - 1);
    combo = 1;
    damageFlash = 0.72;
    shakeMag = Math.max(shakeMag, 12);
    sound.playDamage();
    spawnParticles(x, y, 22, "#fb7185", 80, 260, 0.65, 4);
    addRipple(x, y, 10, 1.7, "rgba(251, 113, 133, 0.75)");
    addFloatingText(x, y - 16, "BREACH!", "#fb7185");

    if (integrity <= 0) {
      triggerGameOver(reason);
    } else {
      updateHUD();
    }
  }

  function handleEntityAtWheel(ent, x, y) {
    const inGate = isInGate(ent.angle);

    if (ent.type === "boat" || ent.type === "swiftBoat") {
      if (inGate) {
        // Safely passed through the Beacon Gate!
        ent.passedWheel = true;
        ent.state = "docking";
        ent.lit = true;
        ent.speed = Math.max(ent.speed, 135);
        addRipple(x, y, 12, 1.2, "rgba(103, 232, 249, 0.65)");
        spawnParticles(x, y, 8, "#8ff5ff", 40, 120, 0.45, 2.6);
      } else {
        // Hit the closed Breakwater Ring
        ent.state = "wreck";
        applyDamage(x, y, "A friendly lantern boat struck the closed breakwater.");
      }
      return;
    }

    if (ent.type === "repair") {
      if (inGate) {
        ent.passedWheel = true;
        ent.state = "docking";
        ent.lit = true;
        ent.speed = Math.max(ent.speed, 130);
        addRipple(x, y, 14, 1.3, "rgba(52, 211, 153, 0.75)");
      } else {
        // Repair buoy harmlessly splashes if blocked
        ent.state = "wreck";
        sound.playClang(false);
        spawnParticles(x, y, 14, "#34d399", 50, 150, 0.48, 3);
        addFloatingText(x, y - 12, "MISSED", "#9eb3c2");
      }
      return;
    }

    // Mines / Heavy Mines
    if (ent.type === "mine" || ent.type === "heavyMine") {
      if (inGate) {
        // Slipped through the open gate!
        ent.passedWheel = true;
        ent.state = "docking";
        ent.speed = Math.max(ent.speed, 155);
      } else {
        // Blocked by the Iron Breakwater Ring!
        ent.hp -= 1;
        sound.playClang(ent.type === "heavyMine");
        shakeMag = Math.max(shakeMag, ent.type === "heavyMine" ? 6.5 : 4.2);

        if (ent.hp > 0) {
          // Heavy ironclad mine rebounds outward once!
          ent.state = "rebound";
          ent.reboundTimer = 0.55;
          ent.speed = -165;
          spawnParticles(x, y, 16, "#ffb86b", 70, 210, 0.48, 3.2);
          addRipple(x, y, 10, 1.1, "rgba(255, 195, 110, 0.75)");
          addFloatingText(x, y - 12, "CRACKED!", "#ffd18a");
        } else {
          ent.state = "wreck";
          const pts = (ent.type === "heavyMine" ? 90 : 50) * combo;
          score += pts;
          blockedCount += 1;
          combo = Math.min(8, combo + 1);
          maxCombo = Math.max(maxCombo, combo);
          popComboUI();
          addCharge(ent.type === "heavyMine" ? 13 : 8);

          spawnParticles(x, y, 18, "#f7b249", 70, 230, 0.55, 3.3);
          addRipple(x, y, 12, 1.35, "rgba(247, 207, 134, 0.7)");
          addFloatingText(x, y - 14, `+${pts}`, "#ffd97d");
          updateHUD();
        }
      }
    }
  }

  function handleEntityAtLighthouse(ent, x, y) {
    if (ent.type === "boat" || ent.type === "swiftBoat") {
      const isGold = ent.type === "swiftBoat";
      const pts = (isGold ? 200 : 100) * combo;
      score += pts;
      rescuedCount += 1;
      combo = Math.min(8, combo + 1);
      maxCombo = Math.max(maxCombo, combo);
      popComboUI();
      addCharge(isGold ? 18 : 13);
      beamFlash = Math.min(1, beamFlash + 0.45);
      sound.playBell(combo, isGold);

      spawnParticles(x, y, 18, isGold ? "#ffe28a" : "#7ff5ff", 60, 190, 0.65, 3.2);
      addRipple(cx, cy, lighthouseRadius, 1.15, isGold ? "rgba(255, 224, 130, 0.7)" : "rgba(103, 232, 249, 0.6)");
      addFloatingText(x, y - 18, `+${pts}`, isGold ? "#ffe28a" : "#7ff5ff");
      updateHUD();
    } else if (ent.type === "repair") {
      if (integrity < MAX_INTEGRITY) {
        integrity += 1;
        addFloatingText(x, y - 18, "+1 LANTERN", "#34d399");
      } else {
        const bonus = 250 * combo;
        score += bonus;
        addFloatingText(x, y - 18, `+${bonus}`, "#34d399");
      }
      addCharge(15);
      sound.playRepair();
      spawnParticles(x, y, 22, "#34d399", 60, 210, 0.7, 3.5);
      addRipple(cx, cy, lighthouseRadius, 1.35, "rgba(52, 211, 153, 0.75)");
      updateHUD();
    } else {
      // Mine reached the lighthouse tower
      applyDamage(x, y, "A drifting sea mine breached the lighthouse tower.");
    }
    ent.state = "wreck";
  }

  function update(dt) {
    time += dt;

    // Atmosphere always moves smoothly
    for (const s of seaStreaks) {
      s.angle = normalizeAngle(s.angle + s.speed * dt);
    }
    for (const w of oceanWaves) {
      w.x += w.speed * dt;
      if (w.x > 1.08) w.x = -0.08;
    }

    if (state === "menu") {
      // Gentle scenic lighthouse sweep
      wheelAngle = normalizeAngle(wheelAngle + dt * 0.32);
      return;
    }

    if (state !== "playing") return;

    elapsedPlay += dt;
    repairCooldown -= dt;

    // Watch progression every 22 seconds
    const nextWatch = Math.min(12, 1 + Math.floor(elapsedPlay / 22));
    if (nextWatch > watch) {
      watch = nextWatch;
      gateHalfArc = clamp(0.56 - (watch - 1) * 0.015, 0.44, 0.56);
      watchBanner = {
        text: `WATCH ${formatRoman(watch)}`,
        sub: WATCH_TITLES[Math.min(watch - 1, WATCH_TITLES.length - 1)],
        timer: 2.3,
      };
      sound.playWatchUp();
      updateHUD();
    }

    if (watchBanner.timer > 0) {
      watchBanner.timer = Math.max(0, watchBanner.timer - dt);
    }

    // Rain speeds up in higher watches
    if (watch >= 2) {
      const rainSpeedMult = 1 + Math.min(0.65, (watch - 2) * 0.14);
      for (const r of rainDrops) {
        r.x -= r.speed * 0.24 * rainSpeedMult * dt;
        r.y += r.speed * rainSpeedMult * dt;
        if (r.y > height + 30 || r.x < -30) {
          r.x = rand(0, width + 180);
          r.y = rand(-80, -10);
        }
      }
    }

    // Wheel rotation controls (mouse/touch rotates the lighthouse Beacon Gate)
    if (usePointerAim) {
      const diff = angleDiff(wheelAngle, pointerAngle);
      const step = diff * clamp(dt * 12.5, 0, 1);
      wheelAngle = normalizeAngle(wheelAngle + step);
      wheelAngularVel = step / Math.max(dt, 0.001);
    } else {
      wheelAngularVel = lerp(wheelAngularVel, 0, clamp(dt * 10, 0, 1));
      wheelAngle = normalizeAngle(wheelAngle + wheelAngularVel * dt);
    }

    // Movable Tracing Wheel sprite (WASD / Arrow keys with grid-snapped boundary tracing)
    updateTracer(dt);

    // Spawner (first 3 spawns are curated for instant clarity!)
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      if (firstWaveStep === 0) {
        spawnEntity("boat", -Math.PI / 2 + 0.18);
        spawnTimer = 2.1;
      } else if (firstWaveStep === 1) {
        spawnEntity("mine", Math.PI / 2 - 0.3);
        spawnTimer = 2.0;
      } else if (firstWaveStep === 2) {
        spawnEntity("boat", -0.25);
        spawnTimer = 1.9;
      } else {
        spawnEntity();
        // Occasional paired spawn in Watch 3+
        if (watch >= 3 && Math.random() < 0.28) {
          const offset = rand(0.9, 2.2) * (Math.random() < 0.5 ? 1 : -1);
          spawnEntity(Math.random() < 0.5 ? "mine" : "boat", rand(0, TAU) + offset);
        }
        const baseInterval = Math.max(0.72, 1.88 - (watch - 1) * 0.14);
        spawnTimer = rand(baseInterval * 0.78, baseInterval * 1.18);
      }
      firstWaveStep += 1;
    }

    // Flare shockwave update
    if (flareWave) {
      flareWave.r += flareWave.speed * dt;
      flareWave.alpha = 1 - flareWave.r / flareWave.maxR;

      for (const ent of entities) {
        if (ent.state === "wreck") continue;
        if (Math.abs(ent.dist - flareWave.r) < 34) {
          const ex = cx + Math.cos(ent.angle) * ent.dist;
          const ey = cy + Math.sin(ent.angle) * ent.dist;
          if (ent.type === "mine" || ent.type === "heavyMine") {
            ent.state = "wreck";
            const pts = 75 * combo;
            score += pts;
            blockedCount += 1;
            spawnParticles(ex, ey, 16, "#ffe08a", 80, 240, 0.55, 3.2);
            addFloatingText(ex, ey - 10, `+${pts}`, "#ffe08a");
            updateHUD();
          } else if (!ent.lit) {
            ent.lit = true;
            ent.speed = Math.max(ent.speed, 130);
            addRipple(ex, ey, 10, 1.1, "rgba(255, 232, 150, 0.75)");
          }
        }
      }

      if (flareWave.r >= flareWave.maxR) {
        flareWave = null;
      }
    }

    // Update entities
    for (const ent of entities) {
      if (ent.state === "wreck") continue;

      if (ent.state === "rebound") {
        ent.reboundTimer -= dt;
        ent.dist -= ent.speed * dt;
        ent.speed = lerp(ent.speed, 0, clamp(dt * 4.5, 0, 1));
        if (ent.reboundTimer <= 0) {
          ent.state = "approaching";
          ent.speed = ent.baseSpeed * 1.08;
        }
      } else {
        ent.dist -= ent.speed * dt;
        if (!ent.passedWheel) {
          ent.angle = normalizeAngle(ent.angle + ent.drift * dt);
        }
      }

      // Highlight boats inside golden beam cone
      if ((ent.type === "boat" || ent.type === "swiftBoat" || ent.type === "repair") && isInGate(ent.angle)) {
        ent.lit = true;
      } else if (!ent.passedWheel && ent.type !== "repair") {
        ent.lit = false;
      }

      const ex = cx + Math.cos(ent.angle) * ent.dist;
      const ey = cy + Math.sin(ent.angle) * ent.dist;

      // Subtle trailing wake ripple
      ent.wakeTimer -= dt;
      if (ent.wakeTimer <= 0 && ent.dist < spawnRadius - 40) {
        ent.wakeTimer = 0.24;
        addRipple(
          ex,
          ey,
          4,
          0.38,
          ent.type === "mine" || ent.type === "heavyMine"
            ? "rgba(251, 113, 133, 0.28)"
            : "rgba(120, 235, 255, 0.28)"
        );
      }

      // Check wheel crossing
      if (!ent.passedWheel && ent.state === "approaching" && ent.dist <= wheelRadius + ent.radius * 0.45) {
        handleEntityAtWheel(ent, ex, ey);
      }

      // Check lighthouse docking/impact
      if (ent.state !== "wreck" && ent.dist <= lighthouseRadius + ent.radius * 0.55) {
        handleEntityAtLighthouse(ent, ex, ey);
      }
    }

    entities = entities.filter((e) => e.state !== "wreck");

    // Particles
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
    particles = particles.filter((p) => p.life > 0);

    // Ripples
    for (const r of ripples) {
      r.r += (r.maxR - r.r) * clamp(dt * 4.2, 0, 1);
      r.alpha -= dt * 1.15;
    }
    ripples = ripples.filter((r) => r.alpha > 0.02);

    // Floating score texts
    for (const ft of floatingTexts) {
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
    }
    floatingTexts = floatingTexts.filter((ft) => ft.life > 0);

    // Camera effects decay
    shakeMag = Math.max(0, shakeMag - dt * 28);
    damageFlash = Math.max(0, damageFlash - dt * 2.2);
    beamFlash = Math.max(0, beamFlash - dt * 2.4);
  }

  function drawOcean() {
    // Deep dark coastal ocean water gradient
    const grad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.5, cx, cy, Math.max(width, height) * 0.78);
    grad.addColorStop(0, "#12344a");
    grad.addColorStop(0.24, "#0b2233");
    grad.addColorStop(0.58, "#061521");
    grad.addColorStop(1, "#030910");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    // Subtle dark rolling swell bands
    for (let i = 0; i < 6; i++) {
      const yBase = ((i + 0.5) / 6) * height;
      ctx.strokeStyle = `rgba(38, 92, 122, ${0.14 - i * 0.01})`;
      ctx.lineWidth = 22;
      ctx.beginPath();
      for (let x = -20; x <= width + 20; x += 48) {
        const y = yBase + Math.sin(x * 0.008 + time * 0.7 + i * 1.4) * 14;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Animated moonlit wave crests across the dark ocean
    ctx.lineCap = "round";
    for (const w of oceanWaves) {
      const wx = w.x * width;
      const wy = w.y * height + Math.sin(time * 1.8 + w.phase) * 3;
      const shimmer = 0.55 + Math.sin(time * 2.4 + w.phase) * 0.45;
      ctx.strokeStyle = `rgba(148, 212, 238, ${w.alpha * shimmer})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(wx - w.w * 0.5, wy);
      ctx.quadraticCurveTo(wx, wy - 4.5, wx + w.w * 0.5, wy);
      ctx.stroke();
    }

    // Concentric tide rings radiating from the island
    ctx.strokeStyle = "rgba(130, 195, 220, 0.075)";
    ctx.lineWidth = 1.2;
    const wavePulse = (time * 16) % 68;
    for (let r = wheelRadius + 56 + wavePulse; r < spawnRadius; r += 68) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.stroke();
    }

    // Drifting current arcs
    for (const s of seaStreaks) {
      ctx.strokeStyle = `rgba(170, 225, 245, ${s.alpha})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, s.dist, s.angle, s.angle + s.len / Math.max(s.dist, 1));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawChartGrid() {
    // Configurable rows × cols coordinate grid anchored at (originX, originY)
    const { rows, cols, originX, originY, width: gW, height: gH } = grid;
    const centerCol = cols * 0.5;
    const centerRow = rows * 0.5;
    ctx.save();

    // Subtle bounded chart backdrop tint
    ctx.fillStyle = "rgba(8, 28, 44, 0.16)";
    ctx.fillRect(originX, originY, gW, gH);

    // Vertical grid lines (col 0..cols)
    for (let col = 0; col <= cols; col++) {
      const p = gridToCanvas(col, 0);
      const x = Math.round(p.x) + 0.5;
      const isBorder = col === 0 || col === cols;
      const isCenter = Math.abs(col - centerCol) < 0.01;
      const isMajor = col % 2 === 0;
      ctx.strokeStyle = isBorder
        ? "rgba(217, 167, 90, 0.48)"
        : isCenter
        ? "rgba(217, 167, 90, 0.28)"
        : isMajor
        ? "rgba(120, 198, 226, 0.24)"
        : "rgba(95, 168, 198, 0.12)";
      ctx.lineWidth = isBorder ? 1.8 : isMajor || isCenter ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, originY);
      ctx.lineTo(x, originY + gH);
      ctx.stroke();
    }

    // Horizontal grid lines (row 0..rows)
    for (let row = 0; row <= rows; row++) {
      const p = gridToCanvas(0, row);
      const y = Math.round(p.y) + 0.5;
      const isBorder = row === 0 || row === rows;
      const isCenter = Math.abs(row - centerRow) < 0.01;
      const isMajor = row % 2 === 0;
      ctx.strokeStyle = isBorder
        ? "rgba(217, 167, 90, 0.48)"
        : isCenter
        ? "rgba(217, 167, 90, 0.28)"
        : isMajor
        ? "rgba(120, 198, 226, 0.24)"
        : "rgba(95, 168, 198, 0.12)";
      ctx.lineWidth = isBorder ? 1.8 : isMajor || isCenter ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(originX, y);
      ctx.lineTo(originX + gW, y);
      ctx.stroke();
    }

    // Crisp brass crosshair ticks at major intersections
    ctx.strokeStyle = "rgba(217, 167, 90, 0.36)";
    ctx.lineWidth = 1.25;
    for (let col = 0; col <= cols; col += 2) {
      for (let row = 0; row <= rows; row += 2) {
        const pt = gridToCanvas(col, row);
        if (Math.hypot(pt.x - cx, pt.y - cy) < wheelRadius * 0.9) continue;
        ctx.beginPath();
        ctx.moveTo(pt.x - 4.5, pt.y);
        ctx.lineTo(pt.x + 4.5, pt.y);
        ctx.moveTo(pt.x, pt.y - 4.5);
        ctx.lineTo(pt.x, pt.y + 4.5);
        ctx.stroke();
      }
    }

    // Radial compass bearing lines
    ctx.strokeStyle = "rgba(217, 167, 90, 0.1)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (wheelRadius + 14), cy + Math.sin(a) * (wheelRadius + 14));
      ctx.lineTo(cx + Math.cos(a) * spawnRadius, cy + Math.sin(a) * spawnRadius);
      ctx.stroke();
    }

    // Column index labels along bottom border
    const colStep = cols > 20 ? 2 : 1;
    ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(172, 218, 236, 0.56)";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let col = 0; col <= cols; col += colStep) {
      const pt = gridToCanvas(col, rows);
      ctx.fillText(String(col), pt.x, pt.y + 6);
    }

    // Row index labels along left border
    const rowStep = rows > 16 ? 2 : 1;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let row = 0; row <= rows; row += rowStep) {
      const pt = gridToCanvas(0, row);
      ctx.fillText(String(row), pt.x - 8, pt.y);
    }

    // Cardinal compass labels around the outer wheel range ring
    const ringR = wheelRadius + 28;
    ctx.font = "700 11px Georgia, serif";
    ctx.fillStyle = "rgba(247, 207, 134, 0.55)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const cardinals = [
      { label: "N", a: -Math.PI / 2 },
      { label: "E", a: 0 },
      { label: "S", a: Math.PI / 2 },
      { label: "W", a: Math.PI },
    ];
    for (const c of cardinals) {
      ctx.fillText(c.label, cx + Math.cos(c.a) * ringR, cy + Math.sin(c.a) * ringR);
    }

    ctx.restore();
  }

  function drawRockyShores() {
    ctx.save();
    for (const rock of coastalRocks) {
      const foamBreath = 1 + Math.sin(time * 2.1 + rock.phase) * 0.032;

      // Submerged shallow reef aura
      ctx.save();
      ctx.fillStyle = "rgba(18, 62, 82, 0.34)";
      tracePoly(rock.outer, 0, 0, 1);
      ctx.lineWidth = 22 * foamBreath;
      ctx.strokeStyle = "rgba(24, 78, 102, 0.28)";
      ctx.stroke();
      ctx.restore();

      // Animated white sea-foam surf edge
      ctx.strokeStyle = `rgba(218, 242, 255, ${0.28 + Math.sin(time * 2.6 + rock.phase) * 0.1})`;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = "round";
      tracePoly(rock.outer, 0, 0, 1);
      ctx.stroke();

      // Outer wet basalt shelf
      ctx.fillStyle = "#16212a";
      ctx.strokeStyle = "#2b3d4b";
      ctx.lineWidth = 2;
      tracePoly(rock.outer);
      ctx.fill();
      ctx.stroke();

      // Mid granite rock face
      ctx.fillStyle = "#26333e";
      ctx.strokeStyle = "#3f5260";
      ctx.lineWidth = 1.6;
      tracePoly(rock.mid);
      ctx.fill();
      ctx.stroke();

      // High cliff ridge lit softly by moonlight
      ctx.fillStyle = "#384854";
      ctx.strokeStyle = "#5c707e";
      ctx.lineWidth = 1.2;
      tracePoly(rock.top);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBeaconBeam() {
    ctx.save();
    const beamLen = spawnRadius * 0.96;
    const startA = wheelAngle - gateHalfArc;
    const endA = wheelAngle + gateHalfArc;

    const beamGrad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.4, cx, cy, beamLen);
    const boost = 0.08 * beamFlash;
    beamGrad.addColorStop(0, `rgba(255, 232, 150, ${0.42 + boost})`);
    beamGrad.addColorStop(0.24, `rgba(247, 207, 120, ${0.24 + boost})`);
    beamGrad.addColorStop(0.62, `rgba(120, 220, 240, ${0.08 + boost * 0.5})`);
    beamGrad.addColorStop(1, "rgba(120, 220, 240, 0)");

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, beamLen, startA, endA);
    ctx.closePath();
    ctx.fill();

    // Inner gate lane guide edges
    ctx.strokeStyle = "rgba(127, 245, 255, 0.34)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 9]);
    [startA, endA].forEach((a) => {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (wheelRadius + 8), cy + Math.sin(a) * (wheelRadius + 8));
      ctx.lineTo(cx + Math.cos(a) * (wheelRadius + 160), cy + Math.sin(a) * (wheelRadius + 160));
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawBoundaryWheel() {
    const startSolid = wheelAngle + gateHalfArc;
    const endSolid = wheelAngle + TAU - gateHalfArc;
    const gateStart = wheelAngle - gateHalfArc;
    const gateEnd = wheelAngle + gateHalfArc;

    ctx.save();

    // Inner harbor safe water ring
    const harborGrad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.5, cx, cy, wheelRadius);
    harborGrad.addColorStop(0, "rgba(255, 210, 120, 0.14)");
    harborGrad.addColorStop(0.85, "rgba(28, 86, 112, 0.12)");
    harborGrad.addColorStop(1, "rgba(12, 34, 48, 0.25)");
    ctx.fillStyle = harborGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius, 0, TAU);
    ctx.fill();

    // Faint glowing guide arc across open Beacon Gate
    ctx.strokeStyle = "rgba(103, 232, 249, 0.62)";
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius, gateStart, gateEnd);
    ctx.stroke();
    ctx.setLineDash([]);

    // Drop shadow under solid Breakwater Ring
    ctx.strokeStyle = "rgba(0, 0, 0, 0.48)";
    ctx.lineWidth = 22;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius + 2, startSolid, endSolid);
    ctx.stroke();

    // Base iron breakwater ring
    ctx.strokeStyle = "#3a4b57";
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius, startSolid, endSolid);
    ctx.stroke();

    // Brass outer armor trim
    ctx.strokeStyle = "#d9a75a";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius + 7, startSolid, endSolid);
    ctx.stroke();

    // Inner dark bronze trim
    ctx.strokeStyle = "#8a6229";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius - 7, startSolid, endSolid);
    ctx.stroke();

    // Rivets & wheel spokes along the Breakwater Ring
    const solidSpan = endSolid - startSolid;
    const rivets = 16;
    for (let i = 0; i <= rivets; i++) {
      const a = startSolid + (solidSpan * i) / rivets;
      const rx = cx + Math.cos(a) * wheelRadius;
      const ry = cy + Math.sin(a) * wheelRadius;
      ctx.fillStyle = i % 2 === 0 ? "#f7cf86" : "#6f7f8c";
      ctx.beginPath();
      ctx.arc(rx, ry, i % 2 === 0 ? 3.2 : 2.1, 0, TAU);
      ctx.fill();
    }

    // Channel Gate Buoys flanking the open Beacon Gate
    [gateStart, gateEnd].forEach((a) => {
      const bx = cx + Math.cos(a) * wheelRadius;
      const by = cy + Math.sin(a) * wheelRadius;

      // Buoy glow
      const glow = ctx.createRadialGradient(bx, by, 2, bx, by, 22);
      glow.addColorStop(0, "rgba(103, 232, 249, 0.92)");
      glow.addColorStop(1, "rgba(103, 232, 249, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bx, by, 22, 0, TAU);
      ctx.fill();

      // Buoy cap
      ctx.fillStyle = "#163547";
      ctx.strokeStyle = "#f7cf86";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, TAU);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#8ff5ff";
      ctx.beginPath();
      ctx.arc(bx, by, 3.8, 0, TAU);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawLighthouse() {
    ctx.save();
    const lanternRatio = integrity / MAX_INTEGRITY;
    const flicker = 0.94 + Math.sin(time * 7.2) * 0.04 + Math.cos(time * 11.5) * 0.02;

    // Rocky central island shoal with animated surf collar
    if (islandRocks && islandRocks.outer) {
      const foamScale = 1 + Math.sin(time * 2.5) * 0.045;
      ctx.strokeStyle = "rgba(210, 240, 255, 0.34)";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      tracePoly(islandRocks.outer, cx, cy, foamScale);
      ctx.stroke();

      // Dark wet shoal base
      ctx.fillStyle = "#1d2730";
      ctx.strokeStyle = "#364654";
      ctx.lineWidth = 2;
      tracePoly(islandRocks.outer, cx, cy, 1);
      ctx.fill();
      ctx.stroke();

      // Raised rocky crag
      ctx.fillStyle = "#303d48";
      ctx.strokeStyle = "#526473";
      ctx.lineWidth = 1.5;
      tracePoly(islandRocks.mid, cx, cy, 1);
      ctx.fill();
      ctx.stroke();

      // Scattered shore boulders
      for (const b of islandRocks.boulders) {
        const bx = cx + Math.cos(b.a) * lighthouseRadius * b.d;
        const by = cy + Math.sin(b.a) * lighthouseRadius * b.d;
        ctx.fillStyle = "#28343f";
        ctx.strokeStyle = "#4d5e6c";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, by, lighthouseRadius * b.r, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Small weathered wooden pier stub toward bottom-right
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.78);
    ctx.fillStyle = "#593e24";
    ctx.strokeStyle = "#2b1c0f";
    ctx.lineWidth = 1.2;
    ctx.fillRect(lighthouseRadius * 0.85, -6, lighthouseRadius * 0.56, 12);
    ctx.strokeRect(lighthouseRadius * 0.85, -6, lighthouseRadius * 0.56, 12);
    ctx.fillStyle = "#7a5837";
    for (let px = lighthouseRadius * 0.94; px < lighthouseRadius * 1.38; px += 5) {
      ctx.fillRect(px, -5, 2.5, 10);
    }
    ctx.restore();

    // Warm light halo spilled onto the rocky island from the windows
    const spillGrad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.3, cx, cy, lighthouseRadius * 1.85);
    spillGrad.addColorStop(0, `rgba(255, 238, 175, ${(0.58 + lanternRatio * 0.35) * flicker})`);
    spillGrad.addColorStop(0.42, `rgba(247, 192, 82, ${(0.24 + lanternRatio * 0.22) * flicker})`);
    spillGrad.addColorStop(1, "rgba(247, 192, 82, 0)");
    ctx.fillStyle = spillGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, lighthouseRadius * 1.85, 0, TAU);
    ctx.fill();

    // Tower outer stone ring
    ctx.fillStyle = "#ece3d5";
    ctx.strokeStyle = "#6e5633";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, lighthouseRadius * 0.88, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Iconic crimson stripes around the lighthouse tower
    ctx.strokeStyle = "#c9424b";
    ctx.lineWidth = 6.5;
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.16;
      ctx.beginPath();
      ctx.arc(cx, cy, lighthouseRadius * 0.72, a, a + Math.PI / 3);
      ctx.stroke();
    }

    // Glowing lighthouse windows around the tower wall (6 warm recessed panes)
    const winCount = 6;
    for (let i = 0; i < winCount; i++) {
      const a = (i * TAU) / winCount + 0.26;
      const wx = cx + Math.cos(a) * lighthouseRadius * 0.62;
      const wy = cy + Math.sin(a) * lighthouseRadius * 0.62;

      // Soft warm amber window glow
      const wg = ctx.createRadialGradient(wx, wy, 1, wx, wy, 13);
      wg.addColorStop(0, `rgba(255, 244, 184, ${0.95 * flicker})`);
      wg.addColorStop(0.5, `rgba(247, 184, 68, ${0.5 * flicker})`);
      wg.addColorStop(1, "rgba(247, 184, 68, 0)");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, 13, 0, TAU);
      ctx.fill();

      // Framed arched window pane
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = "#fff1b8";
      ctx.strokeStyle = "#3f2e17";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.rect(-3.6, -4.4, 7.2, 8.8);
      ctx.fill();
      ctx.stroke();

      // Window mullion crossbars
      ctx.strokeStyle = "#7a5321";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -4.4);
      ctx.lineTo(0, 4.4);
      ctx.moveTo(-3.6, 0);
      ctx.lineTo(3.6, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Iron gallery deck & brass railing ring
    ctx.fillStyle = "#26333d";
    ctx.strokeStyle = "#f7cf86";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, lighthouseRadius * 0.46, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Glowing lantern glass room windows (8 bright panes encircling the dome)
    const glassCount = 8;
    for (let i = 0; i < glassCount; i++) {
      const a = (i * TAU) / glassCount + wheelAngle * 0.2;
      const gx = cx + Math.cos(a) * lighthouseRadius * 0.36;
      const gy = cy + Math.sin(a) * lighthouseRadius * 0.36;
      ctx.fillStyle = lanternRatio > 0 ? "#fff6c8" : "#6e5534";
      ctx.beginPath();
      ctx.arc(gx, gy, 2.8, 0, TAU);
      ctx.fill();
    }

    // Copper dome & glowing Fresnel lens directional glint
    ctx.fillStyle = "#1f2f38";
    ctx.strokeStyle = "#d9a75a";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, lighthouseRadius * 0.29, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff7d2";
    ctx.beginPath();
    ctx.arc(cx, cy, lighthouseRadius * 0.19, 0, TAU);
    ctx.fill();

    const lx = cx + Math.cos(wheelAngle) * lighthouseRadius * 0.16;
    const ly = cy + Math.sin(wheelAngle) * lighthouseRadius * 0.16;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(lx, ly, lighthouseRadius * 0.09, 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  function drawEntities() {
    for (const ent of entities) {
      const bob = Math.sin(time * 4 + ent.bobOffset) * 2.2;
      const r = ent.dist + bob;
      const x = cx + Math.cos(ent.angle) * r;
      const y = cy + Math.sin(ent.angle) * r;
      const heading = ent.angle + Math.PI; // Facing inward toward lighthouse

      ctx.save();
      ctx.translate(x, y);

      if (ent.type === "boat" || ent.type === "swiftBoat") {
        const isGold = ent.type === "swiftBoat";
        const glowColor = isGold ? "rgba(255, 218, 110, 0.65)" : "rgba(103, 232, 249, 0.58)";

        // Warm lantern halo (brighter when illuminated by beam)
        const haloR = ent.lit ? 32 : 20;
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, haloR);
        g.addColorStop(0, glowColor);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, haloR, 0, TAU);
        ctx.fill();

        ctx.rotate(heading);

        // Boat hull
        ctx.fillStyle = isGold ? "#f4c96b" : "#dceef7";
        ctx.strokeStyle = isGold ? "#8a5a18" : "#1c4961";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.quadraticCurveTo(6, -10, -13, -7);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-13, 7);
        ctx.quadraticCurveTo(6, 10, 15, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sail / cabin deck
        ctx.fillStyle = ent.lit ? "#fff9e2" : isGold ? "#ffe49e" : "#7ff5ff";
        ctx.beginPath();
        ctx.arc(1, 0, 4.4, 0, TAU);
        ctx.fill();

        // Bow lantern
        ctx.fillStyle = "#fff6cf";
        ctx.beginPath();
        ctx.arc(11, 0, 2.2, 0, TAU);
        ctx.fill();
      } else if (ent.type === "repair") {
        // Emerald Repair Buoy
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
        g.addColorStop(0, "rgba(52, 211, 153, 0.75)");
        g.addColorStop(1, "rgba(52, 211, 153, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, TAU);
        ctx.fill();

        ctx.fillStyle = "#10352c";
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, TAU);
        ctx.fill();
        ctx.stroke();

        // Plus cross
        ctx.fillStyle = "#d1fae5";
        ctx.fillRect(-2.5, -7, 5, 14);
        ctx.fillRect(-7, -2.5, 14, 5);
      } else {
        // Sea Mine / Heavy Ironclad Mine
        const isHeavy = ent.type === "heavyMine";
        const pulse = 0.72 + Math.sin(time * (isHeavy ? 9 : 6) + ent.bobOffset) * 0.28;

        // Threat aura
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, isHeavy ? 32 : 24);
        g.addColorStop(0, isHeavy ? `rgba(255, 140, 66, ${0.55 * pulse})` : `rgba(251, 113, 133, ${0.48 * pulse})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, isHeavy ? 32 : 24, 0, TAU);
        ctx.fill();

        ctx.rotate(time * (isHeavy ? 0.65 : 1.05) + ent.bobOffset);

        // Spikes
        const spikes = isHeavy ? 8 : 6;
        ctx.strokeStyle = isHeavy ? "#ff9f54" : "#f43f5e";
        ctx.lineWidth = 3;
        for (let i = 0; i < spikes; i++) {
          const a = (i * TAU) / spikes;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
          ctx.lineTo(Math.cos(a) * (isHeavy ? 18 : 14), Math.sin(a) * (isHeavy ? 18 : 14));
          ctx.stroke();
        }

        // Iron shell
        ctx.fillStyle = isHeavy ? "#3b231c" : "#2d1d28";
        ctx.strokeStyle = isHeavy && ent.hp === 1 ? "#ffd085" : isHeavy ? "#ff9f54" : "#fb7185";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, isHeavy ? 12 : 9.5, 0, TAU);
        ctx.fill();
        ctx.stroke();

        // Blinking core
        ctx.fillStyle = isHeavy ? `rgba(255, 190, 90, ${pulse})` : `rgba(255, 115, 138, ${pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, isHeavy ? 4.5 : 3.6, 0, TAU);
        ctx.fill();
      }

      ctx.restore();

      // Outer edge telegraph pip for incoming entities near screen edge
      const maxVisible = Math.min(cx, cy) - 24;
      if (ent.dist > maxVisible) {
        const px = cx + Math.cos(ent.angle) * maxVisible;
        const py = cy + Math.sin(ent.angle) * maxVisible;
        ctx.save();
        ctx.fillStyle =
          ent.type === "mine" || ent.type === "heavyMine"
            ? "#fb7185"
            : ent.type === "repair"
            ? "#34d399"
            : ent.type === "swiftBoat"
            ? "#ffe28a"
            : "#67e8f9";
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawVFX() {
    // Ripples
    ctx.save();
    for (const r of ripples) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    // Flare shockwave
    if (flareWave) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 226, 138, ${Math.max(0, flareWave.alpha * 0.92)})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, flareWave.r, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 252, 232, ${Math.max(0, flareWave.alpha)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, flareWave.r, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    ctx.save();
    for (const p of particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Rain in higher watches
    if (state === "playing" && watch >= 2) {
      ctx.save();
      const intensity = Math.min(1, (watch - 1) * 0.25);
      ctx.lineWidth = 1.1;
      for (const r of rainDrops) {
        ctx.strokeStyle = `rgba(195, 225, 245, ${r.alpha * intensity})`;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.len * 0.24, r.y + r.len);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Floating score texts
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 16px Georgia, serif";
    for (const ft of floatingTexts) {
      const a = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();

    // Watch transition banner
    if (watchBanner.timer > 0 && state === "playing") {
      const alpha = Math.min(1, watchBanner.timer * 1.4, (2.3 - watchBanner.timer + 0.1) * 3.5);
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f7cf86";
      ctx.font = "bold 13px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(watchBanner.sub, cx, cy - wheelRadius - 42);
      ctx.fillStyle = "#f2eadc";
      ctx.font = "bold 28px Georgia, serif";
      ctx.fillText(watchBanner.text, cx, cy - wheelRadius - 14);
      ctx.restore();
    }

    // Red damage vignette flash
    if (damageFlash > 0) {
      ctx.save();
      const dmg = ctx.createRadialGradient(cx, cy, wheelRadius * 0.7, cx, cy, Math.max(width, height) * 0.7);
      dmg.addColorStop(0, "rgba(251, 113, 133, 0)");
      dmg.addColorStop(1, `rgba(251, 113, 133, ${damageFlash * 0.42})`);
      ctx.fillStyle = dmg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  function drawBeaconPrisms() {
    ctx.save();
    for (const p of beaconPrisms) {
      const pulse = 0.78 + Math.sin(time * 3.2 + p.phase) * 0.22;
      const hit = p.hitFlash;

      // Color palette per prism assembly
      const pal =
        p.hue === "amber"
          ? { glow: "255, 204, 102", fill: "#ffcf70", edge: "#fff2c2", dark: "#4a2c0b" }
          : p.hue === "violet"
          ? { glow: "192, 132, 252", fill: "#c084fc", edge: "#f3e8ff", dark: "#2b1644" }
          : { glow: "103, 232, 249", fill: "#67e8f9", edge: "#e0fbff", dark: "#0b3544" };

      ctx.save();
      ctx.translate(p.x, p.y);

      // Subtle glowing cell footprint frame
      const halfCell = grid.cellSize * 0.44;
      ctx.strokeStyle =
        hit > 0.1
          ? `rgba(255, 115, 148, ${0.55 + hit * 0.4})`
          : `rgba(${pal.glow}, ${0.18 * pulse})`;
      ctx.lineWidth = hit > 0.1 ? 2 : 1;
      ctx.strokeRect(-halfCell, -halfCell, halfCell * 2, halfCell * 2);

      // Outer radiant refraction glow (flares bright crimson-white on collision)
      const glowR = p.radius * (2.25 + hit * 0.75);
      const rg = ctx.createRadialGradient(0, 0, p.radius * 0.18, 0, 0, glowR);
      if (hit > 0.05) {
        rg.addColorStop(0, `rgba(255, 140, 165, ${0.72 * hit + 0.25})`);
        rg.addColorStop(0.5, `rgba(255, 90, 130, ${0.35 * hit})`);
        rg.addColorStop(1, "rgba(255, 90, 130, 0)");
      } else {
        rg.addColorStop(0, `rgba(${pal.glow}, ${0.52 * pulse})`);
        rg.addColorStop(0.5, `rgba(${pal.glow}, ${0.18 * pulse})`);
        rg.addColorStop(1, `rgba(${pal.glow}, 0)`);
      }
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, TAU);
      ctx.fill();

      // Expanding collision warning ring
      if (hit > 0.05) {
        ctx.strokeStyle = `rgba(255, 120, 150, ${hit * 0.9})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 6 + (1 - hit) * 18, 0, TAU);
        ctx.stroke();
      }

      // Rotating thin light caustics radiating from prism facets
      ctx.save();
      ctx.rotate(time * 0.45 + p.phase);
      ctx.strokeStyle = hit > 0.1 ? "rgba(255, 220, 230, 0.45)" : `rgba(${pal.glow}, ${0.22 * pulse})`;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * p.radius * 0.65, Math.sin(a) * p.radius * 0.65);
        ctx.lineTo(Math.cos(a) * p.radius * 1.48, Math.sin(a) * p.radius * 1.48);
        ctx.stroke();
      }
      ctx.restore();

      // Heavy bolted brass-and-iron octagonal base assembly
      ctx.fillStyle = "#172531";
      ctx.strokeStyle = hit > 0.1 ? "#ff8fab" : "#d9a75a";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + Math.PI / 8;
        const bx = Math.cos(a) * p.radius;
        const by = Math.sin(a) * p.radius;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing multi-faceted beacon crystal prism inside the cage
      ctx.save();
      ctx.rotate(-time * 0.55 + p.phase);
      const pr = p.radius * 0.68;
      ctx.fillStyle = hit > 0.2 ? "#ffe3ea" : pal.fill;
      ctx.strokeStyle = hit > 0.2 ? "#ff4d79" : pal.edge;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        const px = Math.cos(a) * pr;
        const py = Math.sin(a) * pr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner crystal facet highlight star
      ctx.strokeStyle = pal.dark;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * pr, Math.sin(a) * pr);
        ctx.lineTo(Math.cos(a + Math.PI) * pr, Math.sin(a + Math.PI) * pr);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Bright core specular glint
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3, pr * 0.28), 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }
    ctx.restore();
  }

  function drawTracingWheel() {
    if (!tracer.initialized) return;
    ctx.save();

    // 0. Render validated closed boundaries with individually highlighted enclosed grid cells
    for (const cb of closedBoundaries) {
      if (cb.path.length < 3) continue;
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // Highlight every exact enclosed grid cell
      if (cb.cells && cb.cells.length > 0) {
        const inset = 3;
        for (const c of cb.cells) {
          const tl = gridToCanvas(c.col, c.row);
          ctx.fillStyle = `rgba(52, 211, 153, ${0.13 + cb.flash * 0.22})`;
          ctx.strokeStyle = `rgba(110, 245, 200, ${0.26 + cb.flash * 0.3})`;
          ctx.lineWidth = 1;
          ctx.fillRect(tl.x + inset, tl.y + inset, grid.cellSize - inset * 2, grid.cellSize - inset * 2);
          ctx.strokeRect(tl.x + inset, tl.y + inset, grid.cellSize - inset * 2, grid.cellSize - inset * 2);
        }
      }

      // Outer glowing closed perimeter
      ctx.beginPath();
      for (let i = 0; i < cb.path.length; i++) {
        const pt = gridToCanvas(cb.path[i].gx, cb.path[i].gy);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();

      ctx.strokeStyle = `rgba(52, 211, 153, ${0.28 + cb.flash * 0.35})`;
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.strokeStyle = cb.flash > 0.2 ? "#d1fae5" : "rgba(110, 245, 200, 0.92)";
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Persistent calculated area readout badge at the enclosed region center
      const center = getPolygonCentroidCanvas(cb.path, cb.cells);
      const areaLabel = `${cb.area} ${cb.area === 1 ? "CELL" : "CELLS"}`;
      ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
      const tw = ctx.measureText(areaLabel).width;
      const bw = tw + 14;
      const bh = 20;
      ctx.fillStyle = "rgba(6, 22, 30, 0.86)";
      ctx.strokeStyle = "rgba(110, 245, 200, 0.72)";
      ctx.lineWidth = 1.25;
      ctx.fillRect(center.x - bw * 0.5, center.y - bh * 0.5, bw, bh);
      ctx.strokeRect(center.x - bw * 0.5, center.y - bh * 0.5, bw, bh);
      ctx.fillStyle = "#d1fae5";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(areaLabel, center.x, center.y + 0.5);

      ctx.restore();
    }

    // 0b. Brief crimson flash for rejected invalid paths
    if (rejectedTrace && rejectedTrace.path.length >= 2) {
      const ra = clamp(rejectedTrace.timer / 0.72, 0, 1);
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = `rgba(251, 113, 133, ${ra * 0.92})`;
      ctx.lineWidth = 5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      for (let i = 0; i < rejectedTrace.path.length; i++) {
        const pt = gridToCanvas(rejectedTrace.path[i].gx, rejectedTrace.path[i].gy);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 1. Glowing boundary trail behind the wheel (recorded grid intersections)
    const hasPath = tracePath.length > 0;
    const drawTrailStroke = () => {
      ctx.beginPath();
      for (let i = 0; i < tracePath.length; i++) {
        const pt = gridToCanvas(tracePath[i].gx, tracePath[i].gy);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      // Smooth live tail connecting the last snapped node to the moving wheel
      if (tracer.isTracing && hasPath) {
        ctx.lineTo(tracer.x, tracer.y);
      }
    };

    if (hasPath && (tracePath.length >= 2 || tracer.isTracing)) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Wide outer luminescent aura
      const auraPulse = 0.2 + Math.sin(time * 5.2) * 0.06;
      ctx.strokeStyle = tracer.isTracing
        ? `rgba(103, 232, 249, ${auraPulse + 0.1})`
        : `rgba(103, 232, 249, ${auraPulse})`;
      ctx.lineWidth = 14;
      drawTrailStroke();
      ctx.stroke();

      // Vibrant cyan mid-glow ribbon
      ctx.strokeStyle = tracer.isTracing
        ? "rgba(110, 242, 255, 0.68)"
        : "rgba(110, 242, 255, 0.48)";
      ctx.lineWidth = 5.5;
      drawTrailStroke();
      ctx.stroke();

      // Bright golden-white glowing core
      ctx.strokeStyle = tracer.isTracing
        ? "rgba(255, 242, 190, 0.96)"
        : "rgba(247, 207, 134, 0.88)";
      ctx.lineWidth = 2.4;
      drawTrailStroke();
      ctx.stroke();

      ctx.restore();
    }

    // Glowing beacons at each recorded grid intersection
    for (let i = 0; i < tracePath.length; i++) {
      const pt = gridToCanvas(tracePath[i].gx, tracePath[i].gy);
      const isStart = i === 0;
      const isLatest = i === tracePath.length - 1;
      const haloR = isStart ? 18 + Math.sin(time * 6) * 3 : isLatest ? 14 + tracer.pulse * 6 : 9;

      const ng = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, haloR);
      ng.addColorStop(
        0,
        isStart
          ? "rgba(52, 211, 153, 0.95)"
          : isLatest
          ? "rgba(190, 252, 255, 0.9)"
          : "rgba(103, 232, 249, 0.62)"
      );
      ng.addColorStop(1, "rgba(103, 232, 249, 0)");
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, haloR, 0, TAU);
      ctx.fill();

      // Distinct pulsing target ring around the starting intersection so players know where to close
      if (isStart && tracer.isTracing) {
        ctx.strokeStyle = "rgba(52, 211, 153, 0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 10 + Math.sin(time * 6) * 2.5, 0, TAU);
        ctx.stroke();
      }

      ctx.fillStyle = isStart ? "#6ee7b7" : isLatest ? "#e0fbff" : "#ffd97d";
      ctx.strokeStyle = "rgba(8, 22, 34, 0.9)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isStart ? 5.2 : isLatest ? 4.6 : 3.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Magnetic snap tether + active target intersection diamond
    const tetherDist = Math.hypot(tracer.snapX - tracer.x, tracer.snapY - tracer.y);
    if (tetherDist > 3) {
      ctx.strokeStyle = "rgba(127, 245, 255, 0.55)";
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(tracer.x, tracer.y);
      ctx.lineTo(tracer.snapX, tracer.snapY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const snapGlowR = 14 + tracer.pulse * 10;
    const sg = ctx.createRadialGradient(tracer.snapX, tracer.snapY, 2, tracer.snapX, tracer.snapY, snapGlowR);
    sg.addColorStop(0, `rgba(127, 245, 255, ${0.55 + tracer.pulse * 0.35})`);
    sg.addColorStop(1, "rgba(127, 245, 255, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(tracer.snapX, tracer.snapY, snapGlowR, 0, TAU);
    ctx.fill();

    // Diamond reticle snapped to the exact grid intersection
    ctx.save();
    ctx.translate(tracer.snapX, tracer.snapY);
    ctx.rotate(Math.PI / 4);
    const dSize = 6.5 + tracer.pulse * 2.5;
    ctx.strokeStyle = "#f7cf86";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-dSize, -dSize, dSize * 2, dSize * 2);
    ctx.restore();

    // Subtle live grid coordinate tag next to the snapped intersection
    if (state === "playing") {
      const coordText = `(${formatGridCoord(tracer.snapGX, tracer.snapGY)})`;
      const label = tracer.isTracing
        ? `${coordText} • ${visitedIntersections.size} PTS`
        : `${coordText} • SPACE: TRACE`;
      ctx.save();
      ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
      const tw = ctx.measureText(label).width;
      const lx = tracer.snapX + (tracer.snapX > grid.originX + grid.width - (tw + 24) ? -tw - 14 : 14);
      const ly = tracer.snapY + (tracer.snapY < grid.originY + 26 ? 16 : -14);
      ctx.fillStyle = tracer.isTracing ? "rgba(8, 34, 48, 0.88)" : "rgba(6, 18, 28, 0.78)";
      ctx.strokeStyle = tracer.isTracing ? "rgba(103, 232, 249, 0.78)" : "rgba(217, 167, 90, 0.45)";
      ctx.lineWidth = 1;
      ctx.fillRect(lx - 5, ly - 8, tw + 10, 16);
      ctx.strokeRect(lx - 5, ly - 8, tw + 10, 16);
      ctx.fillStyle = tracer.isTracing ? "#a6f6ff" : "#f7cf86";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, lx, ly);
      ctx.restore();
    }

    // 3. Movable brass Tracing Wheel sprite (helm compass)
    ctx.save();
    ctx.translate(tracer.x, tracer.y);

    // Subtle ground halo (brighter cyan-gold when actively tracing)
    const haloRadius = tracer.isTracing ? 38 : 30;
    const wh = ctx.createRadialGradient(0, 0, 4, 0, 0, haloRadius);
    wh.addColorStop(0, tracer.isTracing ? "rgba(127, 245, 255, 0.72)" : "rgba(255, 224, 140, 0.42)");
    wh.addColorStop(0.5, tracer.isTracing ? "rgba(247, 207, 134, 0.28)" : "rgba(103, 232, 249, 0.16)");
    wh.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = wh;
    ctx.beginPath();
    ctx.arc(0, 0, haloRadius, 0, TAU);
    ctx.fill();

    // Water shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.arc(2, 4, 17, 0, TAU);
    ctx.fill();

    // Rotating ship's wheel spokes & brass handles
    ctx.save();
    ctx.rotate(tracer.spin);
    const spokes = 8;
    for (let i = 0; i < spokes; i++) {
      const a = (i * TAU) / spokes;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      ctx.strokeStyle = i % 2 === 0 ? "#f7cf86" : "#c79144";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cos * 6, sin * 6);
      ctx.lineTo(cos * 21, sin * 21);
      ctx.stroke();

      // Turned handle knob
      ctx.fillStyle = "#ffe6a8";
      ctx.beginPath();
      ctx.arc(cos * 21, sin * 21, 2.2, 0, TAU);
      ctx.fill();
    }

    // Outer wooden/brass wheel rim
    ctx.strokeStyle = "#3b2814";
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = tracerCollisionFlash > 0.1 ? "#ff7597" : "#e8bc6e";
    ctx.lineWidth = tracerCollisionFlash > 0.1 ? 3.8 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // Brief crimson warning ring around wheel on prism collision
    if (tracerCollisionFlash > 0.05) {
      ctx.strokeStyle = `rgba(255, 117, 151, ${tracerCollisionFlash * 0.9})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 21 + (1 - tracerCollisionFlash) * 8, 0, TAU);
      ctx.stroke();
    }

    // Precision inner hub & glowing cyan jewel center
    ctx.fillStyle = "#162d3d";
    ctx.strokeStyle = "#f7cf86";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#8ff5ff";
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, TAU);
    ctx.fill();

    // Tiny subtle velocity indicator pip when moving
    const spd = Math.hypot(tracer.vx, tracer.vy);
    if (spd > 15) {
      const dirA = Math.atan2(tracer.vy, tracer.vx);
      ctx.fillStyle = "#fff6cf";
      ctx.beginPath();
      ctx.arc(Math.cos(dirA) * 24, Math.sin(dirA) * 24, 2.4, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shakeMag > 0.1) {
      const sx = rand(-shakeMag, shakeMag);
      const sy = rand(-shakeMag, shakeMag);
      ctx.translate(sx, sy);
    }

    drawOcean();
    drawChartGrid();
    drawBeaconBeam();
    drawRockyShores();
    drawBoundaryWheel();
    drawBeaconPrisms();
    drawTracingWheel();
    drawEntities();
    drawLighthouse();
    drawVFX();

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Input listeners
  function updatePointerAngle(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    pointerAngle = Math.atan2(py - cy, px - cx);
    usePointerAim = true;
  }

  window.addEventListener("resize", resize);

  canvas.addEventListener("pointermove", (e) => {
    if (state === "playing") {
      updatePointerAngle(e.clientX, e.clientY);
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "playing") return;
    sound.ensureContext();
    updatePointerAngle(e.clientX, e.clientY);
    if (flareCharge >= 100) {
      triggerFlare();
    }
  });

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") {
      keys.left = true;
      if (state === "playing") e.preventDefault();
    } else if (code === "ArrowRight" || code === "KeyD") {
      keys.right = true;
      if (state === "playing") e.preventDefault();
    } else if (code === "ArrowUp" || code === "KeyW") {
      keys.up = true;
      if (state === "playing") e.preventDefault();
    } else if (code === "ArrowDown" || code === "KeyS") {
      keys.down = true;
      if (state === "playing") e.preventDefault();
    } else if (code === "KeyC" && state === "playing") {
      clearTracePath();
    } else if (code === "Space") {
      if (state === "playing") {
        e.preventDefault();
        sound.ensureContext();
        startTracing();
      } else if (state === "menu" || state === "gameover") {
        e.preventDefault();
        startGame();
      }
    } else if (code === "KeyF" && state === "playing") {
      triggerFlare();
    } else if (code === "Enter") {
      if (state === "menu" || state === "gameover") {
        startGame();
      } else if (state === "paused") {
        togglePause();
      }
    } else if (code === "KeyP" || code === "Escape") {
      if (state === "playing" || state === "paused") {
        togglePause();
      }
    } else if (code === "KeyM") {
      sound.ensureContext();
      sound.toggleMute();
      updateHUD();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    if (e.code === "ArrowUp" || e.code === "KeyW") keys.up = false;
    if (e.code === "ArrowDown" || e.code === "KeyS") keys.down = false;
  });

  // UI Buttons
  btnPlay.addEventListener("click", startGame);
  btnRetry.addEventListener("click", startGame);
  btnRestartPause.addEventListener("click", startGame);
  btnResume.addEventListener("click", togglePause);
  btnQuit.addEventListener("click", returnToMenu);
  btnGameOverMenu.addEventListener("click", returnToMenu);
  btnPause.addEventListener("click", togglePause);
  btnFlare.addEventListener("click", triggerFlare);

  btnMute.addEventListener("click", () => {
    sound.ensureContext();
    sound.toggleMute();
    updateHUD();
  });

  btnMenuMute.addEventListener("click", () => {
    sound.ensureContext();
    sound.toggleMute();
    updateHUD();
  });

  // Expose grid API for runtime inspection & reconfiguration
  window.LighthouseGrid = {
    getConfig: () => ({
      rows: grid.rows,
      cols: grid.cols,
      cellSize: grid.cellSize,
      originX: grid.originX,
      originY: grid.originY,
      width: grid.width,
      height: grid.height,
    }),
    setDimensions: setGridDimensions,
    gridToCanvas,
    canvasToGrid,
    gridToNearestIntersection,
    isValidGridPos,
    getTrace: () => ({
      isTracing: tracer.isTracing,
      level: territoryLevel,
      targetArea,
      lastActualArea,
      path: tracePath.map((p) => ({ col: p.gx, row: p.gy })),
      visited: Array.from(visitedIntersections),
      closedCount: closedBoundaries.length,
      closedBoundaries: closedBoundaries.map((cb) => ({
        area: cb.area,
        target: cb.target,
        level: cb.level,
        cells: cb.cells.map((c) => ({ col: c.col, row: c.row })),
        path: cb.path.map((p) => ({ col: p.gx, row: p.gy })),
      })),
    }),
    getPrisms: () =>
      beaconPrisms.map((p) => ({ col: p.col, row: p.row, x: p.x, y: p.y, radius: p.radius, hue: p.hue })),
  };

  // Boot
  resize();
  buildIntegrityPips();
  updateHUD();
  showOverlay("menu");
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
