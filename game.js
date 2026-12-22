(() => {
  "use strict";

  const STORAGE_KEY = "lighthouse_boundary_wheel_best_v2";
  const MOTION_KEY = "lighthouse_boundary_wheel_reduced_motion_v1";
  const TAU = Math.PI * 2;
  const MAX_INTEGRITY = 4;

  // Phase 15: Five handcrafted, verified solvable levels (16×10 default grid)
  // Offsets are relative to (centerCol, centerRow), leaving generous open space
  // around the lighthouse and spawn point to trace exact target territories.
  const LEVELS = [
    {
      num: 1,
      name: "HARBOR SHOAL",
      targetArea: 4,
      timeLimit: 75,
      fogSpeed: 18,
      fogDensity: 0.28,
      refractionAlpha: 0.08,
      spawnBaseInterval: 2.3,
      prisms: [
        { dc: -4, dr: -3, hue: "cyan" },
        { dc: 4, dr: 2, hue: "amber" },
      ],
    },
    {
      num: 2,
      name: "LANTERN REEF",
      targetArea: 6,
      timeLimit: 70,
      fogSpeed: 28,
      fogDensity: 0.4,
      refractionAlpha: 0.11,
      spawnBaseInterval: 2.05,
      prisms: [
        { dc: -4, dr: -3, hue: "cyan" },
        { dc: 3, dr: -3, hue: "amber" },
        { dc: -5, dr: 2, hue: "violet" },
      ],
    },
    {
      num: 3,
      name: "BRASS CHANNEL",
      targetArea: 8,
      timeLimit: 68,
      fogSpeed: 38,
      fogDensity: 0.52,
      refractionAlpha: 0.14,
      spawnBaseInterval: 1.82,
      prisms: [
        { dc: -4, dr: -3, hue: "cyan" },
        { dc: 3, dr: -3, hue: "amber" },
        { dc: -5, dr: 2, hue: "violet" },
        { dc: 4, dr: 2, hue: "cyan" },
      ],
    },
    {
      num: 4,
      name: "FOGBOUND STACK",
      targetArea: 9,
      timeLimit: 65,
      fogSpeed: 48,
      fogDensity: 0.64,
      refractionAlpha: 0.17,
      spawnBaseInterval: 1.65,
      prisms: [
        { dc: -4, dr: -3, hue: "cyan" },
        { dc: 3, dr: -3, hue: "amber" },
        { dc: -5, dr: 2, hue: "violet" },
        { dc: 4, dr: 2, hue: "cyan" },
        { dc: -1, dr: -4, hue: "amber" },
      ],
    },
    {
      num: 5,
      name: "TEMPEST WATCH",
      targetArea: 12,
      timeLimit: 60,
      fogSpeed: 62,
      fogDensity: 0.74,
      refractionAlpha: 0.2,
      spawnBaseInterval: 1.48,
      prisms: [
        { dc: -4, dr: -3, hue: "cyan" },
        { dc: 3, dr: -3, hue: "amber" },
        { dc: -5, dr: 2, hue: "violet" },
        { dc: 4, dr: 2, hue: "cyan" },
        { dc: -1, dr: -4, hue: "amber" },
        { dc: 1, dr: 3, hue: "violet" },
      ],
    },
  ];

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

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  // Phase 19: Procedural Web Audio Synthesizer (zero external dependencies)
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.master = null;
      this.oceanGain = null;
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
      this.master.gain.value = this.muted ? 0 : 0.62;
      this.master.connect(this.ctx.destination);
      this.startOceanAmbience();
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
        data[i] = (last + 0.028 * white) / 1.028;
        last = data[i];
        data[i] *= 2.3;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 300;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 120;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      this.oceanGain = this.ctx.createGain();
      this.oceanGain.gain.value = 0.13;

      noise.connect(filter);
      filter.connect(this.oceanGain);
      this.oceanGain.connect(this.master);
      noise.start();
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.62, this.ctx.currentTime, 0.04);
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
      gain.gain.exponentialRampToValueAtTime(isGold ? 0.22 : 0.17, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.master);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.66);
      osc2.stop(now + 0.66);
    }

    playClang(heavy = false) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sawtooth";
      osc2.type = "square";
      const f = heavy ? 132 : 185;
      osc.frequency.setValueAtTime(f + rand(-10, 14), now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.46, now + 0.18);
      osc2.frequency.setValueAtTime(f * 2.35, now);
      osc2.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.12);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = heavy ? 520 : 880;
      filter.Q.value = 2.4;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(heavy ? 0.24 : 0.17, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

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
      gain.gain.exponentialRampToValueAtTime(0.3, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.48);
    }

    playFlare() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [98, 146.83, 196].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        osc.type = idx === 0 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.92);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(480, now);
        filter.frequency.exponentialRampToValueAtTime(220, now + 0.92);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.15 : 0.09, now + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.96);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 1.0);
      });
    }

    playRepair() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [392, 493.88, 587.33, 783.99].forEach((f, i) => {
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

    playVictory() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now + i * 0.085);
        gain.gain.setValueAtTime(0.001, now + i * 0.085);
        gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.085 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.65);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now + i * 0.085);
        osc.stop(now + i * 0.085 + 0.7);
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

    playTimerTick(critical = false) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(critical ? 880 : 620, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(critical ? 0.09 : 0.05, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.085);
    }
  }

  // DOM References
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const hudScore = document.getElementById("hud-score");
  const hudCombo = document.getElementById("hud-combo");
  const comboCard = document.getElementById("combo-card");
  const timerCard = document.getElementById("timer-card");
  const hudTimer = document.getElementById("hud-timer");
  const hudWatch = document.getElementById("hud-watch");
  const hudStatus = document.getElementById("hud-status");
  const hudTerritory = document.getElementById("hud-territory");
  const hudLevel = document.getElementById("hud-level");
  const hudTarget = document.getElementById("hud-target");
  const hudActual = document.getElementById("hud-actual");
  const hudMessage = document.getElementById("hud-message");
  const hudIntegrity = document.getElementById("hud-integrity");

  const btnFlare = document.getElementById("btn-flare");
  const flareRing = document.getElementById("flare-ring");
  const flareText = document.getElementById("flare-text");
  const btnMotion = document.getElementById("btn-motion");
  const btnHelp = document.getElementById("btn-help");
  const btnMute = document.getElementById("btn-mute");
  const btnRestartHud = document.getElementById("btn-restart-hud");
  const btnPause = document.getElementById("btn-pause");
  const controlsHint = document.getElementById("controls-hint");
  const touchControls = document.getElementById("touch-controls");
  const btnTouchTrace = document.getElementById("btn-touch-trace");
  const btnTouchClear = document.getElementById("btn-touch-clear");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayInstructions = document.getElementById("overlay-instructions");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayLevelComplete = document.getElementById("overlay-level-complete");
  const overlayVictory = document.getElementById("overlay-victory");
  const overlayGameOver = document.getElementById("overlay-gameover");
  const menuBest = document.getElementById("menu-best");

  const btnPlay = document.getElementById("btn-play");
  const btnInstructions = document.getElementById("btn-instructions");
  const btnMenuMute = document.getElementById("btn-menu-mute");
  const btnMenuMotion = document.getElementById("btn-menu-motion");
  const btnInstructionsClose = document.getElementById("btn-instructions-close");

  const btnResume = document.getElementById("btn-resume");
  const btnPauseHelp = document.getElementById("btn-pause-help");
  const btnRestartLevelPause = document.getElementById("btn-restart-level-pause");
  const btnRestartPause = document.getElementById("btn-restart-pause");
  const btnQuit = document.getElementById("btn-quit");

  const lcTitle = document.getElementById("lc-title");
  const lcSubtitle = document.getElementById("lc-subtitle");
  const lcTarget = document.getElementById("lc-target");
  const lcActual = document.getElementById("lc-actual");
  const lcTimeBonus = document.getElementById("lc-time-bonus");
  const lcScore = document.getElementById("lc-score");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnLcRestart = document.getElementById("btn-lc-restart");

  const vicScore = document.getElementById("vic-score");
  const vicBest = document.getElementById("vic-best");
  const vicLevels = document.getElementById("vic-levels");
  const vicCells = document.getElementById("vic-cells");
  const vicRescued = document.getElementById("vic-rescued");
  const vicBlocked = document.getElementById("vic-blocked");
  const btnVictoryReplay = document.getElementById("btn-victory-replay");
  const btnVictoryMenu = document.getElementById("btn-victory-menu");

  const statScore = document.getElementById("stat-score");
  const statBest = document.getElementById("stat-best");
  const statWatch = document.getElementById("stat-watch");
  const statTarget = document.getElementById("stat-target");
  const statRescued = document.getElementById("stat-rescued");
  const statBlocked = document.getElementById("stat-blocked");
  const gameOverReason = document.getElementById("gameover-reason");
  const btnRetryLevel = document.getElementById("btn-retry-level");
  const btnRetry = document.getElementById("btn-retry");
  const btnGameOverMenu = document.getElementById("btn-gameover-menu");

  const sound = new SoundEngine();

  // Configurable grid coordinate system (rows × cols of square cells)
  const GRID_CONFIG = {
    rows: 10,
    cols: 16,
    marginX: 52,
    marginY: 96,
  };

  const grid = {
    rows: GRID_CONFIG.rows,
    cols: GRID_CONFIG.cols,
    cellSize: 60,
    originX: 0,
    originY: 0,
    width: 960,
    height: 600,
  };

  // Viewport geometry
  let width = 1280;
  let height = 720;
  let cx = 640;
  let cy = 360;
  let wheelRadius = 148;
  let lighthouseRadius = 40;
  let spawnRadius = 560;
  let gridCell = 60;
  let dpr = 1;

  // Phase 19: Reduced motion support
  let reducedMotion = loadReducedMotion();
  function loadReducedMotion() {
    try {
      const saved = localStorage.getItem(MOTION_KEY);
      if (saved === "true") return true;
      if (saved === "false") return false;
    } catch {
      // ignore storage errors
    }
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function applyReducedMotionClass() {
    document.body.classList.toggle("reduced-motion", reducedMotion);
    if (btnMotion) {
      btnMotion.classList.toggle("active", reducedMotion);
      btnMotion.setAttribute("aria-pressed", String(reducedMotion));
    }
    if (btnMenuMotion) {
      btnMenuMotion.textContent = `REDUCED MOTION: ${reducedMotion ? "ON" : "OFF"}`;
    }
  }

  function toggleReducedMotion() {
    reducedMotion = !reducedMotion;
    try {
      localStorage.setItem(MOTION_KEY, String(reducedMotion));
    } catch {
      // ignore
    }
    applyReducedMotionClass();
    setMessage(reducedMotion ? "Reduced motion enabled." : "Full motion effects enabled.", "good");
  }

  // Game state
  // "menu" | "instructions" | "playing" | "paused" | "levelcomplete" | "victory" | "gameover"
  let state = "menu";
  let returnStateFromHelp = "menu";
  let time = 0;
  let lastFrame = performance.now();

  let score = 0;
  let bestScore = loadBestScore();
  let combo = 1;
  let maxCombo = 1;
  let integrity = MAX_INTEGRITY;
  let levelIndex = 0; // 0..4 (LEVELS)
  let territoryLevel = 1;
  let targetArea = LEVELS[0].targetArea;
  let lastActualArea = null;
  let totalCellsSealed = 0;
  let timeRemaining = LEVELS[0].timeLimit;
  let lastWholeSecond = Math.ceil(timeRemaining);
  let rescuedCount = 0;
  let blockedCount = 0;

  let territoryFeedback = ""; // "" | "match" | "miss"
  let territoryFeedbackTimer = 0;
  let hudMessageText = "Move to an intersection and press Space to begin tracing.";
  let hudMessageTone = ""; // "" | "good" | "warn"

  // Rotating Lighthouse Boundary Wheel controls
  let wheelAngle = -Math.PI / 2;
  let wheelAngularVel = 0;
  let gateHalfArc = 0.56;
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

  let tracePath = [];
  let visitedIntersections = new Set();
  let closedBoundaries = [];
  let rejectedTrace = null;
  let beaconPrisms = [];
  let prismHitCooldown = 0;
  let tracerCollisionFlash = 0;

  // Flare ability
  let flareCharge = 50;
  let flareWave = null;

  // Entities & VFX
  let entities = [];
  let particles = [];
  let ripples = [];
  let floatingTexts = [];
  let seaStreaks = [];
  let oceanWaves = [];
  let fogBanks = [];
  let refractionBands = [];
  let coastalRocks = [];
  let islandRocks = [];
  let rainDrops = [];
  let beamMotes = [];
  let spawnTimer = 0.9;
  let firstWaveStep = 0;
  let repairCooldown = 28;
  let watchBanner = { text: "", sub: "", timer: 0 };

  // Camera shake & flashes
  let shakeMag = 0;
  let damageFlash = 0;
  let beamFlash = 0;

  function currentLevelDef() {
    return LEVELS[clamp(levelIndex, 0, LEVELS.length - 1)];
  }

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
      // ignore
    }
  }

  function setMessage(text, tone = "") {
    hudMessageText = text;
    hudMessageTone = tone;
    if (hudMessage) {
      hudMessage.textContent = text;
      hudMessage.classList.toggle("good", tone === "good");
      hudMessage.classList.toggle("warn", tone === "warn");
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
    wheelRadius = clamp(minDim * 0.215, 88, 165);
    lighthouseRadius = clamp(wheelRadius * 0.27, 26, 44);
    spawnRadius = Math.hypot(cx, cy) + 70;

    GRID_CONFIG.marginY = width < 720 ? 112 : 102;
    GRID_CONFIG.marginX = width < 720 ? 28 : 52;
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

  function updateGridLayout() {
    const availW = Math.max(220, width - GRID_CONFIG.marginX * 2);
    const availH = Math.max(180, height - GRID_CONFIG.marginY * 2);
    grid.cellSize = Math.max(22, Math.floor(Math.min(availW / grid.cols, availH / grid.rows)));
    grid.width = grid.cols * grid.cellSize;
    grid.height = grid.rows * grid.cellSize;
    grid.originX = Math.round(cx - grid.width * 0.5);
    grid.originY = Math.round(cy - grid.height * 0.5 + 14);
    gridCell = grid.cellSize;
  }

  function setGridDimensions(rows, cols) {
    const nextRows = clamp(Math.round(Number(rows) || GRID_CONFIG.rows), 4, 40);
    const nextCols = clamp(Math.round(Number(cols) || GRID_CONFIG.cols), 6, 60);
    grid.rows = nextRows;
    grid.cols = nextCols;
    updateGridLayout();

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

  function formatGridCoord(col, row) {
    return `${col}, ${row}`;
  }

  function getGridCenterCanvas() {
    return gridToCanvas(grid.cols * 0.5, grid.rows * 0.5);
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
    for (let i = 0; i < 52; i++) {
      oceanWaves.push({
        x: rand(0, 1),
        y: rand(0, 1),
        w: rand(28, 66),
        speed: rand(0.008, 0.024),
        phase: rand(0, TAU),
        alpha: rand(0.09, 0.22),
      });
    }

    // Phase 11: Drifting Sea Fog banks
    fogBanks = [];
    for (let i = 0; i < 14; i++) {
      fogBanks.push({
        x: rand(-0.2, 1.2),
        y: rand(0.05, 0.95),
        rx: rand(140, 300),
        ry: rand(64, 132),
        speed: rand(0.55, 1.25),
        driftY: rand(-0.005, 0.005),
        phase: rand(0, TAU),
        alpha: rand(0.14, 0.3),
      });
    }

    // Phase 12: Animated Refraction Bands
    refractionBands = [];
    for (let i = 0; i < 7; i++) {
      refractionBands.push({
        yNorm: (i + 0.5) / 7,
        amp: rand(6, 15),
        freq: rand(0.006, 0.012),
        thickness: rand(22, 46),
        speed: rand(0.45, 0.95) * (i % 2 === 0 ? 1 : -1),
        phase: rand(0, TAU),
      });
    }

    // Phase 18: Light dust motes inside the lighthouse beam
    beamMotes = [];
    for (let i = 0; i < 24; i++) {
      beamMotes.push({
        dist: rand(0.18, 0.92),
        offset: rand(-0.85, 0.85),
        size: rand(1.3, 2.8),
        speed: rand(0.03, 0.09),
        phase: rand(0, TAU),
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

  function makeJaggedPoly(cx0, cy0, rx, ry, points, jitter, seed) {
    const verts = [];
    for (let i = 0; i < points; i++) {
      const a = (i / points) * TAU;
      const n = Math.sin(seed * 1.7 + i * 2.3) * 0.5 + Math.cos(seed * 3.1 - i * 1.9) * 0.5;
      const scale = 1 + n * jitter;
      verts.push({
        x: cx0 + Math.cos(a) * rx * scale,
        y: cy0 + Math.sin(a) * ry * scale,
      });
    }
    return verts;
  }

  function buildCoastalGeometry() {
    const cornerScale = clamp(Math.min(width, height) / 760, 0.72, 1.25);
    coastalRocks = [
      {
        phase: 0.2,
        outer: makeJaggedPoly(width * 0.02, height * 0.03, 185 * cornerScale, 120 * cornerScale, 14, 0.22, 1.1),
        mid: makeJaggedPoly(width * 0.01, height * 0.01, 136 * cornerScale, 86 * cornerScale, 12, 0.2, 2.4),
        top: makeJaggedPoly(-10 * cornerScale, -8 * cornerScale, 90 * cornerScale, 56 * cornerScale, 10, 0.18, 3.7),
      },
      {
        phase: 1.5,
        outer: makeJaggedPoly(width * 0.99, height * 0.02, 175 * cornerScale, 114 * cornerScale, 13, 0.24, 4.9),
        mid: makeJaggedPoly(width * 1.0, height * 0.0, 122 * cornerScale, 78 * cornerScale, 11, 0.2, 6.2),
        top: makeJaggedPoly(width + 6, -6, 78 * cornerScale, 48 * cornerScale, 9, 0.16, 7.5),
      },
      {
        phase: 3.9,
        outer: makeJaggedPoly(width * 0.01, height * 0.99, 196 * cornerScale, 124 * cornerScale, 14, 0.22, 11.3),
        mid: makeJaggedPoly(width * 0.0, height * 1.0, 144 * cornerScale, 88 * cornerScale, 12, 0.19, 12.6),
        top: makeJaggedPoly(-8, height + 6, 92 * cornerScale, 56 * cornerScale, 10, 0.16, 13.8),
      },
      {
        phase: 0.9,
        outer: makeJaggedPoly(width * 0.98, height * 0.97, 192 * cornerScale, 128 * cornerScale, 15, 0.23, 17.9),
        mid: makeJaggedPoly(width * 0.99, height * 0.99, 138 * cornerScale, 90 * cornerScale, 12, 0.2, 18.6),
        top: makeJaggedPoly(width + 10, height + 8, 86 * cornerScale, 58 * cornerScale, 10, 0.18, 19.3),
      },
      {
        phase: 2.1,
        outer: makeJaggedPoly(width * 0.025, height * 0.49, 48 * cornerScale, 70 * cornerScale, 11, 0.24, 20.5),
        mid: makeJaggedPoly(width * 0.018, height * 0.49, 30 * cornerScale, 46 * cornerScale, 9, 0.2, 21.8),
        top: makeJaggedPoly(width * 0.012, height * 0.488, 16 * cornerScale, 24 * cornerScale, 7, 0.16, 22.9),
      },
      {
        phase: 4.3,
        outer: makeJaggedPoly(width * 0.975, height * 0.54, 48 * cornerScale, 68 * cornerScale, 11, 0.24, 23.4),
        mid: makeJaggedPoly(width * 0.982, height * 0.54, 30 * cornerScale, 44 * cornerScale, 9, 0.2, 24.7),
        top: makeJaggedPoly(width * 0.988, height * 0.538, 16 * cornerScale, 22 * cornerScale, 7, 0.16, 25.6),
      },
    ];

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

  function buildBeaconPrisms() {
    const def = currentLevelDef();
    const cCol = Math.floor(grid.cols * 0.5);
    const cRow = Math.floor(grid.rows * 0.5);
    const startCol = clamp(cCol + 2, 0, grid.cols);
    const startRow = clamp(cRow, 0, grid.rows);
    const startPos = gridToCanvas(startCol, startRow);
    const gc = getGridCenterCanvas();

    beaconPrisms = [];
    for (let i = 0; i < def.prisms.length; i++) {
      const cand = def.prisms[i];
      const col = clamp(cCol + cand.dc, 1, Math.max(1, grid.cols - 2));
      const row = clamp(cRow + cand.dr, 1, Math.max(1, grid.rows - 2));
      const pos = gridToCanvas(col + 0.5, row + 0.5);
      const distCenter = Math.hypot(pos.x - gc.x, pos.y - gc.y);
      const distStart = Math.hypot(pos.x - startPos.x, pos.y - startPos.y);

      if (distCenter < lighthouseRadius * 1.4 || distStart < grid.cellSize * 0.85) continue;
      if (beaconPrisms.some((p) => p.col === col && p.row === row)) continue;

      beaconPrisms.push({
        col,
        row,
        x: pos.x,
        y: pos.y,
        radius: clamp(grid.cellSize * 0.36, 15, 24),
        hue: cand.hue,
        phase: i * 1.15,
        hitFlash: 0,
      });
    }
  }

  function resetTracer() {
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
    prismHitCooldown = 0;
    tracerCollisionFlash = 0;
    updateTouchTraceButton();
  }

  function updateTouchTraceButton() {
    if (!btnTouchTrace) return;
    btnTouchTrace.classList.toggle("tracing", tracer.isTracing);
    btnTouchTrace.textContent = tracer.isTracing ? "LOCK" : "TRACE";
  }

  function isPointInGridPolygon(px, py, path) {
    let inside = false;
    for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
      const xi = path[i].gx;
      const yi = path[i].gy;
      const xj = path[j].gx;
      const yj = path[j].gy;
      const intersects = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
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
    if (!reducedMotion) shakeMag = Math.max(shakeMag, 4.5);
    sound.playClang(true);
    addRipple(pos.x, pos.y, 10, 1.25, "rgba(251, 113, 133, 0.85)");
    spawnParticles(pos.x, pos.y, 12, "#fb7185", 40, 140, 0.48, 2.8);
    addFloatingText(pos.x, pos.y - 22, reason, "#fb7185");
    setMessage(reason + " — press Space to start a new loop.", "warn");
    updateTouchTraceButton();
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

    lastActualArea = area;
    const center = getPolygonCentroidCanvas(closedPath, enclosed.cells);

    if (area !== targetArea) {
      const hint = area < targetArea ? "TOO SMALL" : "TOO BIG";
      territoryFeedback = "miss";
      territoryFeedbackTimer = 1.2;
      rejectTracePath(`${hint} (${area}/${targetArea})`, start.gx, start.gy);
      updateHUD();
      return false;
    }

    // Exact match! Save boundary and advance level or trigger Victory
    closedBoundaries.push({
      path: closedPath,
      cells: enclosed.cells,
      area,
      target: targetArea,
      level: territoryLevel,
      flash: 1,
    });
    totalCellsSealed += area;

    const areaBonus = area * 120 * combo;
    const timeBonus = Math.ceil(timeRemaining) * 15;
    score += areaBonus + timeBonus;
    if (score > bestScore) {
      bestScore = score;
      saveBestScore(bestScore);
    }
    combo = Math.min(8, combo + 1);
    maxCombo = Math.max(maxCombo, combo);
    popComboUI();
    addCharge(25);

    territoryFeedback = "match";
    territoryFeedbackTimer = 1.4;
    tracer.isTracing = false;
    tracePath = [];
    visitedIntersections = new Set();
    tracer.pulse = 1;
    beamFlash = Math.min(1, beamFlash + 0.8);
    updateTouchTraceButton();
    addRipple(startPos.x, startPos.y, 12, 1.85, "rgba(52, 211, 153, 0.95)");
    spawnParticles(startPos.x, startPos.y, 24, "#34d399", 60, 230, 0.72, 3.4);
    spawnParticles(center.x, center.y, 18, "#ffe296", 40, 150, 0.62, 3.0);
    setMessage(`Exact match! ${area} cells sealed.`, "good");
    updateHUD();

    if (levelIndex + 1 >= LEVELS.length) {
      sound.playVictory();
      showVictory();
    } else {
      sound.playRepair();
      showLevelComplete(area, areaBonus, timeBonus);
    }
    return true;
  }

  function startTracing() {
    const snapped = gridToNearestIntersection(tracer.x, tracer.y);
    tracer.snapGX = snapped.col;
    tracer.snapGY = snapped.row;
    tracer.snapX = snapped.x;
    tracer.snapY = snapped.y;

    if (tracer.isTracing) {
      rejectTracePath("UNCLOSED PATH", snapped.col, snapped.row);
      return;
    }

    tracer.isTracing = true;
    tracePath = [];
    visitedIntersections = new Set();
    rejectedTrace = null;
    pushTraceNode(snapped.col, snapped.row);
    addRipple(snapped.x, snapped.y, 10, 1.35, "rgba(103, 232, 249, 0.85)");
    spawnParticles(snapped.x, snapped.y, 12, "#8ff5ff", 40, 130, 0.48, 2.8);
    addFloatingText(snapped.x, snapped.y - 22, "TRACING", "#8ff5ff");
    setMessage(`Tracing started at (${snapped.col}, ${snapped.row}) — enclose ${targetArea} cells.`, "good");
    updateTouchTraceButton();
  }

  function pushTraceNode(gx, gy) {
    if (!isValidGridPos(gx, gy)) return;
    const last = tracePath[tracePath.length - 1];
    if (last && last.gx === gx && last.gy === gy) return;

    const steps = [];
    if (last && Math.abs(gx - last.gx) === 1 && Math.abs(gy - last.gy) === 1) {
      steps.push({ gx, gy: last.gy });
    }
    steps.push({ gx, gy });

    for (const step of steps) {
      const prev = tracePath[tracePath.length - 1];
      const key = `${step.gx},${step.gy}`;
      const start = tracePath[0];

      if (prev) {
        const hitPrism = segmentIntersectsPrism(prev.gx, prev.gy, step.gx, step.gy);
        if (hitPrism) {
          hitPrism.hitFlash = 1;
          tracerCollisionFlash = 1;
          rejectTracePath("BLOCKED BY PRISM", step.gx, step.gy);
          return;
        }
      }

      if (start && tracePath.length >= 2 && step.gx === start.gx && step.gy === start.gy) {
        finalizeClosedBoundary();
        return;
      }

      if (visitedIntersections.has(key)) {
        rejectTracePath("INVALID: SELF-CROSS", step.gx, step.gy);
        return;
      }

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
      if (tracePath.length >= 3) {
        updateHUD();
      }
    }
  }

  function clearTracePath() {
    tracer.isTracing = false;
    tracePath = [];
    visitedIntersections = new Set();
    rejectedTrace = null;
    tracer.pulse = 0.85;
    addRipple(tracer.snapX, tracer.snapY, 8, 0.85, "rgba(103, 232, 249, 0.65)");
    setMessage("Active trail cleared. Press Space to start tracing.");
    updateTouchTraceButton();
    updateHUD();
  }

  function resolvePrismCollisions() {
    const wheelHitR = 17;
    for (const prism of beaconPrisms) {
      const dx = tracer.x - prism.x;
      const dy = tracer.y - prism.y;
      const dist = Math.hypot(dx, dy);
      const minDist = prism.radius + wheelHitR;

      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;

        tracer.x = clamp(prism.x + nx * minDist, grid.originX, grid.originX + grid.width);
        tracer.y = clamp(prism.y + ny * minDist, grid.originY, grid.originY + grid.height);

        const vn = tracer.vx * nx + tracer.vy * ny;
        if (vn < 0) {
          tracer.vx -= vn * nx * 1.18;
          tracer.vy -= vn * ny * 1.18;
        }

        prism.hitFlash = 1;
        tracerCollisionFlash = 1;
        if (prismHitCooldown <= 0) {
          prismHitCooldown = 0.28;
          const contactX = prism.x + nx * prism.radius;
          const contactY = prism.y + ny * prism.radius;
          if (!reducedMotion) shakeMag = Math.max(shakeMag, 4.6);
          sound.playClang(false);
          addRipple(contactX, contactY, 8, 1.15, "rgba(255, 118, 148, 0.88)");
          spawnParticles(contactX, contactY, 10, "#ffb3c6", 55, 170, 0.42, 2.8);
          addFloatingText(contactX, contactY - 18, "BLOCKED!", "#ff8fab");
          setMessage("Blocked by a beacon-prism obstacle!", "warn");
        }
      }
    }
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
      const nearest = gridToNearestIntersection(tracer.x, tracer.y);
      const dist = Math.hypot(nearest.x - tracer.x, nearest.y - tracer.y);
      if (dist < grid.cellSize * 0.42) {
        tracer.x = lerp(tracer.x, nearest.x, clamp(dt * 3.8, 0, 1));
        tracer.y = lerp(tracer.y, nearest.y, clamp(dt * 3.8, 0, 1));
      }
    }

    const nearest = gridToNearestIntersection(tracer.x, tracer.y);
    const distToSnap = Math.hypot(nearest.x - tracer.x, nearest.y - tracer.y);

    tracer.snapGX = nearest.col;
    tracer.snapGY = nearest.row;
    tracer.snapX = nearest.x;
    tracer.snapY = nearest.y;

    if (tracer.isTracing && distToSnap <= grid.cellSize * 0.45) {
      pushTraceNode(nearest.col, nearest.row);
    }

    tracer.pulse = Math.max(0, tracer.pulse - dt * 3.2);
    prismHitCooldown = Math.max(0, prismHitCooldown - dt);
    tracerCollisionFlash = Math.max(0, tracerCollisionFlash - dt * 3.4);
    for (const prism of beaconPrisms) {
      prism.hitFlash = Math.max(0, prism.hitFlash - dt * 3.2);
    }
    for (const cb of closedBoundaries) {
      cb.flash = Math.max(0, cb.flash - dt * 1.4);
    }
    if (rejectedTrace) {
      rejectedTrace.timer -= dt;
      if (rejectedTrace.timer <= 0) rejectedTrace = null;
    }
    if (territoryFeedbackTimer > 0) {
      territoryFeedbackTimer = Math.max(0, territoryFeedbackTimer - dt);
      if (territoryFeedbackTimer === 0) {
        territoryFeedback = "";
        hudTerritory.classList.remove("match", "miss");
      }
    }
  }

  function clearKeys() {
    keys.left = false;
    keys.right = false;
    keys.up = false;
    keys.down = false;
    document.querySelectorAll(".dpad .touch-btn.pressed").forEach((b) => b.classList.remove("pressed"));
  }

  // Screen & State Management (Phase 16)
  function showOverlay(target) {
    clearKeys();
    overlayMenu.classList.toggle("hidden", target !== "menu");
    overlayInstructions.classList.toggle("hidden", target !== "instructions");
    overlayPause.classList.toggle("hidden", target !== "pause");
    overlayLevelComplete.classList.toggle("hidden", target !== "levelcomplete");
    overlayVictory.classList.toggle("hidden", target !== "victory");
    overlayGameOver.classList.toggle("hidden", target !== "gameover");

    const playing = target === "none";
    hud.classList.toggle("hidden", !playing);
    controlsHint.classList.toggle("hidden", !playing);
    touchControls.classList.toggle("hidden", !playing);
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
    const def = currentLevelDef();
    hudScore.textContent = String(score);
    hudCombo.textContent = `×${combo}`;
    comboCard.classList.toggle("active", combo >= 2);

    hudTimer.textContent = formatTime(timeRemaining);
    timerCard.classList.toggle("low", timeRemaining <= 15 && timeRemaining > 8);
    timerCard.classList.toggle("critical", timeRemaining <= 8);

    hudWatch.textContent = `LEVEL ${def.num} / ${LEVELS.length}`;
    hudStatus.textContent = def.name;
    hudLevel.textContent = `LVL ${def.num}`;
    hudTarget.textContent = String(targetArea);
    const previewArea =
      tracer.isTracing && tracePath.length >= 3
        ? computeEnclosedCells(tracePath).count
        : lastActualArea;
    hudActual.textContent = previewArea === null ? "—" : String(previewArea);
    hudActual.classList.toggle("emerald", previewArea !== null && previewArea === targetArea);
    hudActual.classList.toggle("cyan", previewArea === null || previewArea !== targetArea);
    hudTerritory.classList.toggle(
      "match",
      territoryFeedback === "match" || (tracer.isTracing && previewArea === targetArea)
    );
    hudTerritory.classList.toggle("miss", territoryFeedback === "miss");

    const pips = hudIntegrity.children;
    for (let i = 0; i < pips.length; i++) {
      pips[i].classList.toggle("lost", i >= integrity);
    }

    const ready = flareCharge >= 100;
    btnFlare.classList.toggle("ready", ready);
    flareRing.style.background = `conic-gradient(#f7cf86 ${flareCharge}%, rgba(255,255,255,0.08) ${flareCharge}%)`;
    flareText.textContent = ready ? "FLARE" : `${Math.floor(flareCharge)}%`;

    menuBest.textContent = `BEST SCORE: ${bestScore}`;
    btnMute.textContent = sound.muted ? "🔇" : "🔊";
    btnMute.setAttribute("aria-pressed", String(sound.muted));
    btnMenuMute.textContent = `SOUND: ${sound.muted ? "OFF" : "ON"}`;
    applyReducedMotionClass();
  }

  function popComboUI() {
    comboCard.classList.remove("pop");
    void comboCard.offsetWidth;
    comboCard.classList.add("pop");
    setTimeout(() => comboCard.classList.remove("pop"), 150);
  }

  function loadLevel(idx, keepScore = true) {
    levelIndex = clamp(idx, 0, LEVELS.length - 1);
    const def = currentLevelDef();
    territoryLevel = def.num;
    targetArea = def.targetArea;
    lastActualArea = null;
    timeRemaining = def.timeLimit;
    lastWholeSecond = Math.ceil(timeRemaining);
    territoryFeedback = "";
    territoryFeedbackTimer = 0;
    integrity = MAX_INTEGRITY;
    entities = [];
    particles = [];
    ripples = [];
    floatingTexts = [];
    flareWave = null;
    spawnTimer = 1.0;
    firstWaveStep = 0;
    repairCooldown = 26;
    shakeMag = 0;
    damageFlash = 0;
    beamFlash = 0;
    wheelAngle = -Math.PI / 2;
    wheelAngularVel = 0;
    gateHalfArc = clamp(0.56 - levelIndex * 0.02, 0.46, 0.56);
    usePointerAim = false;

    if (!keepScore) {
      score = 0;
      combo = 1;
      maxCombo = 1;
      totalCellsSealed = 0;
      rescuedCount = 0;
      blockedCount = 0;
      flareCharge = 50;
    }

    buildBeaconPrisms();
    resetTracer();
    buildIntegrityPips();
    setMessage(`Level ${def.num}: enclose exactly ${def.targetArea} cells before time expires.`);
    watchBanner = {
      text: `LEVEL ${def.num}: ${def.name}`,
      sub: `TARGET: ${def.targetArea} CELLS • ${formatTime(def.timeLimit)}`,
      timer: 2.4,
    };
    updateHUD();
    state = "playing";
    lastFrame = performance.now();
    showOverlay("none");
  }

  function startGame() {
    sound.ensureContext();
    loadLevel(0, false);
  }

  function restartCurrentLevel() {
    sound.ensureContext();
    loadLevel(levelIndex, true);
  }

  function showInstructions(fromState) {
    returnStateFromHelp = fromState || state;
    state = "instructions";
    showOverlay("instructions");
  }

  function closeInstructions() {
    state = returnStateFromHelp;
    if (state === "playing") {
      lastFrame = performance.now();
      showOverlay("none");
    } else if (state === "paused") {
      showOverlay("pause");
    } else {
      showOverlay("menu");
    }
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

  function showLevelComplete(area, areaBonus, timeBonus) {
    const def = currentLevelDef();
    state = "levelcomplete";
    lcTitle.textContent = `LEVEL ${def.num} COMPLETE`;
    lcSubtitle.textContent = `${def.name} charted with exact precision.`;
    lcTarget.textContent = String(def.targetArea);
    lcActual.textContent = String(area);
    lcTimeBonus.textContent = `+${timeBonus}`;
    lcScore.textContent = String(score);
    showOverlay("levelcomplete");
  }

  function showVictory() {
    state = "victory";
    vicScore.textContent = String(score);
    vicBest.textContent = String(bestScore);
    vicLevels.textContent = `${LEVELS.length} / ${LEVELS.length}`;
    vicCells.textContent = String(totalCellsSealed);
    vicRescued.textContent = String(rescuedCount);
    vicBlocked.textContent = String(blockedCount);
    showOverlay("victory");
  }

  function triggerGameOver(reason) {
    state = "gameover";
    if (score > bestScore) {
      bestScore = score;
      saveBestScore(bestScore);
    }
    statScore.textContent = String(score);
    statBest.textContent = String(bestScore);
    statWatch.textContent = `${territoryLevel} / ${LEVELS.length}`;
    statTarget.textContent = String(targetArea);
    statRescued.textContent = String(rescuedCount);
    statBlocked.textContent = String(blockedCount);
    gameOverReason.textContent = reason;
    updateHUD();
    showOverlay("gameover");
  }

  // Flare & VFX helpers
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
    if (!reducedMotion) shakeMag = Math.max(shakeMag, 8);
    beamFlash = 1;
    addRipple(cx, cy, lighthouseRadius, 2.2, "rgba(255, 224, 140, 0.8)");
    spawnParticles(cx, cy, 24, "#ffe296", 120, 300, 0.72, 3.8);
    setMessage("Foghorn Flare released — mines cleared!", "good");
    updateHUD();
  }

  function addRipple(x, y, startR, speedScale = 1, color = "rgba(180, 225, 245, 0.45)") {
    ripples.push({ x, y, r: startR, maxR: startR + 58 * speedScale, alpha: 0.85, color });
  }

  function spawnParticles(x, y, count, color, minSpeed, maxSpeed, life, size) {
    const n = reducedMotion ? Math.max(3, Math.floor(count * 0.4)) : count;
    for (let i = 0; i < n; i++) {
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
    floatingTexts.push({ x, y, vy: -36, text, color, life: 1.0, maxLife: 1.0 });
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
      } else if (levelIndex >= 1 && r < 0.14) {
        type = "swiftBoat";
      } else if (levelIndex >= 2 && r < 0.28) {
        type = "heavyMine";
      } else if (r < 0.6) {
        type = "mine";
      } else {
        type = "boat";
      }
    }

    const baseSpeed = 54 + levelIndex * 8;
    let speed = baseSpeed;
    let radius = 14;
    let hp = 1;
    if (type === "boat") {
      speed = baseSpeed * rand(0.86, 1.04);
      radius = 15;
    } else if (type === "swiftBoat") {
      speed = baseSpeed * rand(1.16, 1.3);
    } else if (type === "repair") {
      speed = baseSpeed * 0.88;
      radius = 15;
    } else if (type === "heavyMine") {
      speed = baseSpeed * rand(0.82, 0.98);
      radius = 17;
      hp = 2;
    }

    entities.push({
      type,
      angle: normalizeAngle(angle),
      dist: spawnRadius,
      speed,
      baseSpeed: speed,
      drift: levelIndex >= 2 ? rand(-0.06, 0.06) : 0,
      radius,
      hp,
      bobOffset: rand(0, TAU),
      state: "approaching",
      passedWheel: false,
      lit: false,
      wakeTimer: 0,
      reboundTimer: 0,
    });
  }

  function applyDamage(x, y, reason) {
    integrity = Math.max(0, integrity - 1);
    combo = 1;
    if (!reducedMotion) {
      damageFlash = 0.72;
      shakeMag = Math.max(shakeMag, 10);
    }
    sound.playDamage();
    spawnParticles(x, y, 20, "#fb7185", 80, 240, 0.65, 3.8);
    addRipple(x, y, 10, 1.6, "rgba(251, 113, 133, 0.75)");
    addFloatingText(x, y - 16, "BREACH!", "#fb7185");
    setMessage("Hull breach! Rotate the Beacon Gate with mouse.", "warn");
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
        ent.passedWheel = true;
        ent.state = "docking";
        ent.lit = true;
        ent.speed = Math.max(ent.speed, 130);
        addRipple(x, y, 12, 1.2, "rgba(103, 232, 249, 0.65)");
      } else {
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
        ent.speed = Math.max(ent.speed, 125);
      } else {
        ent.state = "wreck";
        sound.playClang(false);
        addFloatingText(x, y - 12, "MISSED", "#9eb3c2");
      }
      return;
    }
    if (inGate) {
      ent.passedWheel = true;
      ent.state = "docking";
      ent.speed = Math.max(ent.speed, 150);
    } else {
      ent.hp -= 1;
      sound.playClang(ent.type === "heavyMine");
      if (!reducedMotion) shakeMag = Math.max(shakeMag, ent.type === "heavyMine" ? 6 : 3.8);
      if (ent.hp > 0) {
        ent.state = "rebound";
        ent.reboundTimer = 0.55;
        ent.speed = -160;
        spawnParticles(x, y, 14, "#ffb86b", 70, 200, 0.45, 3);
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
        spawnParticles(x, y, 16, "#f7b249", 70, 220, 0.52, 3.2);
        addFloatingText(x, y - 14, `+${pts}`, "#ffd97d");
        updateHUD();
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
      spawnParticles(x, y, 16, isGold ? "#ffe28a" : "#7ff5ff", 60, 180, 0.6, 3.0);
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
      updateHUD();
    } else {
      applyDamage(x, y, "A drifting sea mine breached the lighthouse tower.");
    }
    ent.state = "wreck";
  }

  function update(dt) {
    const def = currentLevelDef();
    const motionScale = reducedMotion ? 0.25 : 1;
    time += dt;

    for (const s of seaStreaks) {
      s.angle = normalizeAngle(s.angle + s.speed * motionScale * dt);
    }
    for (const w of oceanWaves) {
      w.x += w.speed * motionScale * dt;
      if (w.x > 1.08) w.x = -0.08;
    }

    // Phase 11: Update drifting sea fog banks
    const fogFactor = (def.fogSpeed / Math.max(width, 900)) * motionScale;
    for (const f of fogBanks) {
      f.x += fogFactor * f.speed * dt;
      f.y += f.driftY * motionScale * dt;
      if (f.x > 1.32) f.x = -0.32;
      if (f.y < 0.02 || f.y > 0.98) f.driftY *= -1;
    }

    for (const m of beamMotes) {
      m.dist += m.speed * motionScale * dt;
      if (m.dist > 0.96) m.dist = 0.14;
    }

    if (state === "menu" || state === "instructions") {
      wheelAngle = normalizeAngle(wheelAngle + dt * (reducedMotion ? 0.08 : 0.3));
      return;
    }

    if (state !== "playing") return;

    // Phase 13: Countdown Timer & Low-Time Warnings
    timeRemaining = Math.max(0, timeRemaining - dt);
    const wholeSec = Math.ceil(timeRemaining);
    if (wholeSec !== lastWholeSecond) {
      lastWholeSecond = wholeSec;
      if (wholeSec <= 15 && wholeSec > 0) {
        sound.playTimerTick(wholeSec <= 8);
        if (wholeSec === 15) setMessage("15 seconds left! Close your boundary soon.", "warn");
        else if (wholeSec === 8) setMessage("Low time! Hurry to the start ring.", "warn");
      }
      updateHUD();
    }
    if (timeRemaining <= 0) {
      sound.playDamage();
      triggerGameOver("The coastal timer expired before the territory was sealed.");
      return;
    }

    repairCooldown -= dt;
    if (watchBanner.timer > 0) {
      watchBanner.timer = Math.max(0, watchBanner.timer - dt);
    }

    if (levelIndex >= 1 && !reducedMotion) {
      const rainSpeedMult = 1 + Math.min(0.65, levelIndex * 0.14);
      for (const r of rainDrops) {
        r.x -= r.speed * 0.24 * rainSpeedMult * dt;
        r.y += r.speed * rainSpeedMult * dt;
        if (r.y > height + 30 || r.x < -30) {
          r.x = rand(0, width + 180);
          r.y = rand(-80, -10);
        }
      }
    }

    // Mouse/touch rotates central lighthouse Beacon Gate
    if (usePointerAim) {
      const diff = angleDiff(wheelAngle, pointerAngle);
      const step = diff * clamp(dt * 12.5, 0, 1);
      wheelAngle = normalizeAngle(wheelAngle + step);
      wheelAngularVel = step / Math.max(dt, 0.001);
    } else {
      wheelAngularVel = lerp(wheelAngularVel, 0, clamp(dt * 10, 0, 1));
      wheelAngle = normalizeAngle(wheelAngle + wheelAngularVel * dt);
    }

    // Move tracing wheel & check grid/prism/self-intersection/closure
    updateTracer(dt);

    // Spawner
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      if (firstWaveStep === 0) {
        spawnEntity("boat", -Math.PI / 2 + 0.18);
        spawnTimer = 2.2;
      } else if (firstWaveStep === 1) {
        spawnEntity("mine", Math.PI / 2 - 0.3);
        spawnTimer = 2.1;
      } else {
        spawnEntity();
        const base = def.spawnBaseInterval;
        spawnTimer = rand(base * 0.82, base * 1.2);
      }
      firstWaveStep += 1;
    }

    // Flare shockwave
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
            spawnParticles(ex, ey, 14, "#ffe08a", 80, 220, 0.5, 3);
            addFloatingText(ex, ey - 10, `+${pts}`, "#ffe08a");
            updateHUD();
          } else if (!ent.lit) {
            ent.lit = true;
            ent.speed = Math.max(ent.speed, 130);
          }
        }
      }
      if (flareWave.r >= flareWave.maxR) flareWave = null;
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
        if (!ent.passedWheel) ent.angle = normalizeAngle(ent.angle + ent.drift * dt);
      }

      if ((ent.type === "boat" || ent.type === "swiftBoat" || ent.type === "repair") && isInGate(ent.angle)) {
        ent.lit = true;
      } else if (!ent.passedWheel && ent.type !== "repair") {
        ent.lit = false;
      }

      const ex = cx + Math.cos(ent.angle) * ent.dist;
      const ey = cy + Math.sin(ent.angle) * ent.dist;

      ent.wakeTimer -= dt;
      if (ent.wakeTimer <= 0 && ent.dist < spawnRadius - 40) {
        ent.wakeTimer = 0.25;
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

      if (!ent.passedWheel && ent.state === "approaching" && ent.dist <= wheelRadius + ent.radius * 0.45) {
        handleEntityAtWheel(ent, ex, ey);
      }
      if (ent.state !== "wreck" && ent.dist <= lighthouseRadius + ent.radius * 0.55) {
        handleEntityAtLighthouse(ent, ex, ey);
      }
    }
    entities = entities.filter((e) => e.state !== "wreck");

    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
    particles = particles.filter((p) => p.life > 0);

    for (const r of ripples) {
      r.r += (r.maxR - r.r) * clamp(dt * 4.2, 0, 1);
      r.alpha -= dt * 1.15;
    }
    ripples = ripples.filter((r) => r.alpha > 0.02);

    for (const ft of floatingTexts) {
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
    }
    floatingTexts = floatingTexts.filter((ft) => ft.life > 0);

    shakeMag = Math.max(0, shakeMag - dt * 28);
    damageFlash = Math.max(0, damageFlash - dt * 2.2);
    beamFlash = Math.max(0, beamFlash - dt * 2.4);
  }

  // Rendering helpers
  function drawOcean() {
    const grad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.5, cx, cy, Math.max(width, height) * 0.78);
    grad.addColorStop(0, "#12344a");
    grad.addColorStop(0.24, "#0b2233");
    grad.addColorStop(0.58, "#061521");
    grad.addColorStop(1, "#030910");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    for (let i = 0; i < 6; i++) {
      const yBase = ((i + 0.5) / 6) * height;
      ctx.strokeStyle = `rgba(38, 92, 122, ${0.14 - i * 0.01})`;
      ctx.lineWidth = 22;
      ctx.beginPath();
      for (let x = -20; x <= width + 20; x += 48) {
        const y = yBase + Math.sin(x * 0.008 + time * (reducedMotion ? 0.15 : 0.7) + i * 1.4) * 14;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.lineCap = "round";
    for (const w of oceanWaves) {
      const wx = w.x * width;
      const wy = w.y * height + Math.sin(time * (reducedMotion ? 0.3 : 1.8) + w.phase) * 3;
      const shimmer = 0.55 + Math.sin(time * (reducedMotion ? 0.4 : 2.4) + w.phase) * 0.45;
      ctx.strokeStyle = `rgba(148, 212, 238, ${w.alpha * shimmer})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(wx - w.w * 0.5, wy);
      ctx.quadraticCurveTo(wx, wy - 4.5, wx + w.w * 0.5, wy);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(130, 195, 220, 0.075)";
    ctx.lineWidth = 1.2;
    const wavePulse = reducedMotion ? 0 : (time * 16) % 68;
    for (let r = wheelRadius + 56 + wavePulse; r < spawnRadius; r += 68) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.stroke();
    }

    for (const s of seaStreaks) {
      ctx.strokeStyle = `rgba(170, 225, 245, ${s.alpha})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, s.dist, s.angle, s.angle + s.len / Math.max(s.dist, 1));
      ctx.stroke();
    }

    // Subtle moonlit water glints twinkling across the dark sea
    if (!reducedMotion) {
      for (let i = 0; i < 18; i++) {
        const w = oceanWaves[i];
        if (!w) continue;
        const glint = Math.max(0, Math.sin(time * 3.1 + w.phase * 2.3));
        if (glint < 0.65) continue;
        const gx = w.x * width;
        const gy = w.y * height;
        const ga = (glint - 0.65) * 0.9;
        ctx.fillStyle = `rgba(215, 244, 255, ${ga})`;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.4 + (glint - 0.65) * 2.2, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawChartGrid() {
    const { rows, cols, originX, originY, width: gW, height: gH } = grid;
    const centerCol = cols * 0.5;
    const centerRow = rows * 0.5;
    ctx.save();

    ctx.fillStyle = "rgba(8, 28, 44, 0.16)";
    ctx.fillRect(originX, originY, gW, gH);

    for (let col = 0; col <= cols; col++) {
      const p = gridToCanvas(col, 0);
      const x = Math.round(p.x) + 0.5;
      const isBorder = col === 0 || col === cols;
      const isCenter = Math.abs(col - centerCol) < 0.01;
      const isMajor = col % 2 === 0;
      ctx.strokeStyle = isBorder
        ? "rgba(217, 167, 90, 0.52)"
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

    for (let row = 0; row <= rows; row++) {
      const p = gridToCanvas(0, row);
      const y = Math.round(p.y) + 0.5;
      const isBorder = row === 0 || row === rows;
      const isCenter = Math.abs(row - centerRow) < 0.01;
      const isMajor = row % 2 === 0;
      ctx.strokeStyle = isBorder
        ? "rgba(217, 167, 90, 0.52)"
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

    ctx.strokeStyle = "rgba(217, 167, 90, 0.34)";
    ctx.lineWidth = 1.2;
    for (let col = 0; col <= cols; col += 2) {
      for (let row = 0; row <= rows; row += 2) {
        const pt = gridToCanvas(col, row);
        if (Math.hypot(pt.x - cx, pt.y - cy) < wheelRadius * 0.9) continue;
        ctx.beginPath();
        ctx.moveTo(pt.x - 4, pt.y);
        ctx.lineTo(pt.x + 4, pt.y);
        ctx.moveTo(pt.x, pt.y - 4);
        ctx.lineTo(pt.x, pt.y + 4);
        ctx.stroke();
      }
    }

    const colStep = cols > 20 ? 2 : 1;
    ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(172, 218, 236, 0.56)";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let col = 0; col <= cols; col += colStep) {
      const pt = gridToCanvas(col, rows);
      ctx.fillText(String(col), pt.x, pt.y + 5);
    }

    const rowStep = rows > 16 ? 2 : 1;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let row = 0; row <= rows; row += rowStep) {
      const pt = gridToCanvas(0, row);
      ctx.fillText(String(row), pt.x - 7, pt.y);
    }

    const ringR = wheelRadius + 24;
    ctx.font = "700 11px Georgia, serif";
    ctx.fillStyle = "rgba(247, 207, 134, 0.58)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    [
      { label: "N", a: -Math.PI / 2 },
      { label: "E", a: 0 },
      { label: "S", a: Math.PI / 2 },
      { label: "W", a: Math.PI },
    ].forEach((c) => ctx.fillText(c.label, cx + Math.cos(c.a) * ringR, cy + Math.sin(c.a) * ringR));

    ctx.restore();
  }

  function drawBeaconBeam() {
    ctx.save();
    const beamLen = spawnRadius * 0.96;
    const startA = wheelAngle - gateHalfArc;
    const endA = wheelAngle + gateHalfArc;
    const boost = 0.08 * beamFlash;
    const shimmer = reducedMotion ? 1 : 0.96 + Math.sin(time * 5.2) * 0.04;

    const beamGrad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.4, cx, cy, beamLen);
    beamGrad.addColorStop(0, `rgba(255, 236, 160, ${(0.44 + boost) * shimmer})`);
    beamGrad.addColorStop(0.24, `rgba(247, 207, 120, ${(0.25 + boost) * shimmer})`);
    beamGrad.addColorStop(0.62, `rgba(120, 220, 240, ${0.09 + boost * 0.5})`);
    beamGrad.addColorStop(1, "rgba(120, 220, 240, 0)");

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, beamLen, startA, endA);
    ctx.closePath();
    ctx.fill();

    // Subtle rear Fresnel back-scatter fan for extra optical depth
    const backHalf = gateHalfArc * 0.42;
    const backA = wheelAngle + Math.PI;
    const backGrad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.4, cx, cy, beamLen * 0.42);
    backGrad.addColorStop(0, `rgba(255, 232, 165, ${0.14 * shimmer})`);
    backGrad.addColorStop(1, "rgba(120, 220, 240, 0)");
    ctx.fillStyle = backGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, beamLen * 0.42, backA - backHalf, backA + backHalf);
    ctx.closePath();
    ctx.fill();

    // Inner bright Fresnel core beam
    const coreHalf = gateHalfArc * 0.34;
    const coreGrad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.3, cx, cy, beamLen * 0.72);
    coreGrad.addColorStop(0, `rgba(255, 250, 215, ${(0.34 + boost) * shimmer})`);
    coreGrad.addColorStop(1, "rgba(255, 240, 175, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, beamLen * 0.72, wheelAngle - coreHalf, wheelAngle + coreHalf);
    ctx.closePath();
    ctx.fill();

    // Drifting light motes illuminated inside the beam
    if (!reducedMotion) {
      for (const m of beamMotes) {
        const a = wheelAngle + m.offset * gateHalfArc * 0.9;
        const r = m.dist * Math.min(width, height) * 0.48;
        const mx = cx + Math.cos(a) * r;
        const my = cy + Math.sin(a) * r;
        const ma = (0.28 + Math.sin(time * 3 + m.phase) * 0.16) * (1 - m.dist * 0.6);
        ctx.fillStyle = `rgba(255, 246, 200, ${Math.max(0, ma)})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.size, 0, TAU);
        ctx.fill();
      }
    }

    ctx.strokeStyle = "rgba(127, 245, 255, 0.36)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 9]);
    [startA, endA].forEach((a) => {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (wheelRadius + 8), cy + Math.sin(a) * (wheelRadius + 8));
      ctx.lineTo(cx + Math.cos(a) * (wheelRadius + 150), cy + Math.sin(a) * (wheelRadius + 150));
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawRockyShores() {
    ctx.save();
    for (const rock of coastalRocks) {
      const foamBreath = reducedMotion ? 1 : 1 + Math.sin(time * 2.1 + rock.phase) * 0.03;
      ctx.strokeStyle = "rgba(24, 78, 102, 0.28)";
      ctx.lineWidth = 22 * foamBreath;
      tracePoly(rock.outer);
      ctx.stroke();

      ctx.strokeStyle = `rgba(218, 242, 255, ${0.28 + Math.sin(time * 2.5 + rock.phase) * 0.1})`;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = "round";
      tracePoly(rock.outer);
      ctx.stroke();

      ctx.fillStyle = "#16212a";
      ctx.strokeStyle = "#2b3d4b";
      ctx.lineWidth = 2;
      tracePoly(rock.outer);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#26333e";
      ctx.strokeStyle = "#3f5260";
      ctx.lineWidth = 1.6;
      tracePoly(rock.mid);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#384854";
      ctx.strokeStyle = "#5c707e";
      ctx.lineWidth = 1.2;
      tracePoly(rock.top);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoundaryWheel() {
    const startSolid = wheelAngle + gateHalfArc;
    const endSolid = wheelAngle + TAU - gateHalfArc;
    const gateStart = wheelAngle - gateHalfArc;
    const gateEnd = wheelAngle + gateHalfArc;
    ctx.save();

    const harborGrad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.5, cx, cy, wheelRadius);
    harborGrad.addColorStop(0, "rgba(255, 210, 120, 0.14)");
    harborGrad.addColorStop(0.85, "rgba(28, 86, 112, 0.12)");
    harborGrad.addColorStop(1, "rgba(12, 34, 48, 0.25)");
    ctx.fillStyle = harborGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = "rgba(103, 232, 249, 0.62)";
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius, gateStart, gateEnd);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = "rgba(0, 0, 0, 0.48)";
    ctx.lineWidth = 22;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius + 2, startSolid, endSolid);
    ctx.stroke();

    ctx.strokeStyle = "#3a4b57";
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius, startSolid, endSolid);
    ctx.stroke();

    ctx.strokeStyle = "#d9a75a";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius + 7, startSolid, endSolid);
    ctx.stroke();

    ctx.strokeStyle = "#8a6229";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, wheelRadius - 7, startSolid, endSolid);
    ctx.stroke();

    const solidSpan = endSolid - startSolid;
    for (let i = 0; i <= 16; i++) {
      const a = startSolid + (solidSpan * i) / 16;
      ctx.fillStyle = i % 2 === 0 ? "#f7cf86" : "#6f7f8c";
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * wheelRadius, cy + Math.sin(a) * wheelRadius, i % 2 === 0 ? 3.1 : 2.1, 0, TAU);
      ctx.fill();
    }

    [gateStart, gateEnd].forEach((a) => {
      const bx = cx + Math.cos(a) * wheelRadius;
      const by = cy + Math.sin(a) * wheelRadius;
      const glow = ctx.createRadialGradient(bx, by, 2, bx, by, 22);
      glow.addColorStop(0, "rgba(103, 232, 249, 0.92)");
      glow.addColorStop(1, "rgba(103, 232, 249, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bx, by, 22, 0, TAU);
      ctx.fill();

      ctx.fillStyle = "#163547";
      ctx.strokeStyle = "#f7cf86";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(bx, by, 8.5, 0, TAU);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#8ff5ff";
      ctx.beginPath();
      ctx.arc(bx, by, 3.6, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawBeaconPrisms() {
    ctx.save();
    for (const p of beaconPrisms) {
      const pulse = reducedMotion ? 0.9 : 0.78 + Math.sin(time * 3.2 + p.phase) * 0.22;
      const hit = p.hitFlash;
      const pal =
        p.hue === "amber"
          ? { glow: "255, 204, 102", fill: "#ffcf70", edge: "#fff2c2", dark: "#4a2c0b" }
          : p.hue === "violet"
          ? { glow: "192, 132, 252", fill: "#c084fc", edge: "#f3e8ff", dark: "#2b1644" }
          : { glow: "103, 232, 249", fill: "#67e8f9", edge: "#e0fbff", dark: "#0b3544" };

      ctx.save();
      ctx.translate(p.x, p.y);

      const halfCell = grid.cellSize * 0.44;
      ctx.strokeStyle =
        hit > 0.1 ? `rgba(255, 115, 148, ${0.55 + hit * 0.4})` : `rgba(${pal.glow}, ${0.2 * pulse})`;
      ctx.lineWidth = hit > 0.1 ? 2 : 1;
      ctx.strokeRect(-halfCell, -halfCell, halfCell * 2, halfCell * 2);

      const glowR = p.radius * (2.2 + hit * 0.75);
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

      if (hit > 0.05) {
        ctx.strokeStyle = `rgba(255, 120, 150, ${hit * 0.9})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 6 + (1 - hit) * 18, 0, TAU);
        ctx.stroke();
      }

      ctx.fillStyle = "#172531";
      ctx.strokeStyle = hit > 0.1 ? "#ff8fab" : "#d9a75a";
      ctx.lineWidth = 2.2;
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

      ctx.save();
      ctx.rotate(reducedMotion ? p.phase : -time * 0.55 + p.phase);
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

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2.8, pr * 0.28), 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }
    ctx.restore();
  }

  function drawTracingWheel() {
    if (!tracer.initialized) return;
    ctx.save();

    // Validated closed boundaries with individually highlighted enclosed grid cells
    for (const cb of closedBoundaries) {
      if (cb.path.length < 3) continue;
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      if (cb.cells && cb.cells.length > 0) {
        const inset = 3;
        for (const c of cb.cells) {
          const tl = gridToCanvas(c.col, c.row);
          ctx.fillStyle = `rgba(52, 211, 153, ${0.14 + cb.flash * 0.22})`;
          ctx.strokeStyle = `rgba(110, 245, 200, ${0.28 + cb.flash * 0.3})`;
          ctx.lineWidth = 1;
          ctx.fillRect(tl.x + inset, tl.y + inset, grid.cellSize - inset * 2, grid.cellSize - inset * 2);
          ctx.strokeRect(tl.x + inset, tl.y + inset, grid.cellSize - inset * 2, grid.cellSize - inset * 2);
        }
      }

      ctx.beginPath();
      for (let i = 0; i < cb.path.length; i++) {
        const pt = gridToCanvas(cb.path[i].gx, cb.path[i].gy);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.3 + cb.flash * 0.35})`;
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = cb.flash > 0.2 ? "#d1fae5" : "rgba(110, 245, 200, 0.94)";
      ctx.lineWidth = 2.6;
      ctx.stroke();

      const center = getPolygonCentroidCanvas(cb.path, cb.cells);
      const areaLabel = `${cb.area} ${cb.area === 1 ? "CELL" : "CELLS"}`;
      ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
      const tw = ctx.measureText(areaLabel).width;
      const bw = tw + 14;
      const bh = 20;
      ctx.fillStyle = "rgba(6, 22, 30, 0.88)";
      ctx.strokeStyle = "rgba(110, 245, 200, 0.78)";
      ctx.lineWidth = 1.25;
      ctx.fillRect(center.x - bw * 0.5, center.y - bh * 0.5, bw, bh);
      ctx.strokeRect(center.x - bw * 0.5, center.y - bh * 0.5, bw, bh);
      ctx.fillStyle = "#d1fae5";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(areaLabel, center.x, center.y + 0.5);
      ctx.restore();
    }

    // Rejected invalid path flash
    if (rejectedTrace && rejectedTrace.path.length >= 2) {
      const ra = clamp(rejectedTrace.timer / 0.72, 0, 1);
      ctx.save();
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

    // Active glowing trail behind the wheel
    const hasPath = tracePath.length > 0;
    const drawTrailStroke = () => {
      ctx.beginPath();
      for (let i = 0; i < tracePath.length; i++) {
        const pt = gridToCanvas(tracePath[i].gx, tracePath[i].gy);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      if (tracer.isTracing && hasPath) ctx.lineTo(tracer.x, tracer.y);
    };

    if (hasPath && (tracePath.length >= 2 || tracer.isTracing)) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const auraPulse = reducedMotion ? 0.25 : 0.2 + Math.sin(time * 5.2) * 0.06;
      ctx.strokeStyle = `rgba(103, 232, 249, ${auraPulse + 0.1})`;
      ctx.lineWidth = 14;
      drawTrailStroke();
      ctx.stroke();

      ctx.strokeStyle = "rgba(110, 242, 255, 0.7)";
      ctx.lineWidth = 5.5;
      drawTrailStroke();
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 242, 190, 0.96)";
      ctx.lineWidth = 2.4;
      drawTrailStroke();
      ctx.stroke();
      ctx.restore();
    }

    // Recorded intersection beacons (with pulsing emerald start ring)
    for (let i = 0; i < tracePath.length; i++) {
      const pt = gridToCanvas(tracePath[i].gx, tracePath[i].gy);
      const isStart = i === 0;
      const isLatest = i === tracePath.length - 1;
      const haloR = isStart ? 18 + (reducedMotion ? 0 : Math.sin(time * 6) * 3) : isLatest ? 14 + tracer.pulse * 6 : 9;
      const ng = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, haloR);
      ng.addColorStop(
        0,
        isStart ? "rgba(52, 211, 153, 0.95)" : isLatest ? "rgba(190, 252, 255, 0.9)" : "rgba(103, 232, 249, 0.62)"
      );
      ng.addColorStop(1, "rgba(103, 232, 249, 0)");
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, haloR, 0, TAU);
      ctx.fill();

      if (isStart && tracer.isTracing) {
        ctx.strokeStyle = "rgba(52, 211, 153, 0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 10 + (reducedMotion ? 0 : Math.sin(time * 6) * 2.5), 0, TAU);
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

    // Snap tether & diamond reticle
    if (Math.hypot(tracer.snapX - tracer.x, tracer.snapY - tracer.y) > 3) {
      ctx.strokeStyle = "rgba(127, 245, 255, 0.55)";
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(tracer.x, tracer.y);
      ctx.lineTo(tracer.snapX, tracer.snapY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.save();
    ctx.translate(tracer.snapX, tracer.snapY);
    ctx.rotate(Math.PI / 4);
    const dSize = 6.5 + tracer.pulse * 2.5;
    ctx.strokeStyle = "#f7cf86";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-dSize, -dSize, dSize * 2, dSize * 2);
    ctx.restore();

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
      ctx.fillStyle = tracer.isTracing ? "rgba(8, 34, 48, 0.9)" : "rgba(6, 18, 28, 0.82)";
      ctx.strokeStyle = tracer.isTracing ? "rgba(103, 232, 249, 0.8)" : "rgba(217, 167, 90, 0.48)";
      ctx.lineWidth = 1;
      ctx.fillRect(lx - 5, ly - 8, tw + 10, 16);
      ctx.strokeRect(lx - 5, ly - 8, tw + 10, 16);
      ctx.fillStyle = tracer.isTracing ? "#a6f6ff" : "#f7cf86";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, lx, ly);
      ctx.restore();
    }

    // Tracing wheel sprite (brass ship's helm compass)
    ctx.save();
    ctx.translate(tracer.x, tracer.y);
    const haloRadius = tracer.isTracing ? 38 : 30;
    const wh = ctx.createRadialGradient(0, 0, 4, 0, 0, haloRadius);
    wh.addColorStop(0, tracer.isTracing ? "rgba(127, 245, 255, 0.72)" : "rgba(255, 224, 140, 0.44)");
    wh.addColorStop(0.5, tracer.isTracing ? "rgba(247, 207, 134, 0.28)" : "rgba(103, 232, 249, 0.16)");
    wh.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = wh;
    ctx.beginPath();
    ctx.arc(0, 0, haloRadius, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.arc(2, 4, 17, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.rotate(tracer.spin);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      ctx.strokeStyle = i % 2 === 0 ? "#f7cf86" : "#c79144";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cos * 6, sin * 6);
      ctx.lineTo(cos * 21, sin * 21);
      ctx.stroke();

      ctx.fillStyle = "#ffe6a8";
      ctx.beginPath();
      ctx.arc(cos * 21, sin * 21, 2.2, 0, TAU);
      ctx.fill();
    }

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

    if (tracerCollisionFlash > 0.05) {
      ctx.strokeStyle = `rgba(255, 117, 151, ${tracerCollisionFlash * 0.9})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 21 + (1 - tracerCollisionFlash) * 8, 0, TAU);
      ctx.stroke();
    }

    ctx.fillStyle = "#162d3d";
    ctx.strokeStyle = "#f7cf86";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = tracer.isTracing ? "#a6f6ff" : "#8ff5ff";
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, TAU);
    ctx.fill();

    if (Math.hypot(tracer.vx, tracer.vy) > 15) {
      const dirA = Math.atan2(tracer.vy, tracer.vx);
      ctx.fillStyle = "#fff6cf";
      ctx.beginPath();
      ctx.arc(Math.cos(dirA) * 24, Math.sin(dirA) * 24, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawLighthouse() {
    ctx.save();
    const lanternRatio = integrity / MAX_INTEGRITY;
    const flicker = reducedMotion ? 1 : 0.94 + Math.sin(time * 7.2) * 0.04 + Math.cos(time * 11.5) * 0.02;

    if (islandRocks && islandRocks.outer) {
      const foamScale = reducedMotion ? 1 : 1 + Math.sin(time * 2.5) * 0.045;
      ctx.strokeStyle = "rgba(210, 240, 255, 0.34)";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      tracePoly(islandRocks.outer, cx, cy, foamScale);
      ctx.stroke();

      ctx.fillStyle = "#1d2730";
      ctx.strokeStyle = "#364654";
      ctx.lineWidth = 2;
      tracePoly(islandRocks.outer, cx, cy, 1);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#303d48";
      ctx.strokeStyle = "#526473";
      ctx.lineWidth = 1.5;
      tracePoly(islandRocks.mid, cx, cy, 1);
      ctx.fill();
      ctx.stroke();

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

    const spillGrad = ctx.createRadialGradient(cx, cy, lighthouseRadius * 0.3, cx, cy, lighthouseRadius * 1.85);
    spillGrad.addColorStop(0, `rgba(255, 238, 175, ${(0.58 + lanternRatio * 0.35) * flicker})`);
    spillGrad.addColorStop(0.42, `rgba(247, 192, 82, ${(0.24 + lanternRatio * 0.22) * flicker})`);
    spillGrad.addColorStop(1, "rgba(247, 192, 82, 0)");
    ctx.fillStyle = spillGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, lighthouseRadius * 1.85, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#ece3d5";
    ctx.strokeStyle = "#6e5633";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, lighthouseRadius * 0.88, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#c9424b";
    ctx.lineWidth = 6.5;
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.16;
      ctx.beginPath();
      ctx.arc(cx, cy, lighthouseRadius * 0.72, a, a + Math.PI / 3);
      ctx.stroke();
    }

    // 6 warm glowing mullioned windows
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6 + 0.26;
      const wx = cx + Math.cos(a) * lighthouseRadius * 0.62;
      const wy = cy + Math.sin(a) * lighthouseRadius * 0.62;
      const wg = ctx.createRadialGradient(wx, wy, 1, wx, wy, 13);
      wg.addColorStop(0, `rgba(255, 244, 184, ${0.95 * flicker})`);
      wg.addColorStop(0.5, `rgba(247, 184, 68, ${0.5 * flicker})`);
      wg.addColorStop(1, "rgba(247, 184, 68, 0)");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, 13, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = "#fff1b8";
      ctx.strokeStyle = "#3f2e17";
      ctx.lineWidth = 1.4;
      ctx.fillRect(-3.6, -4.4, 7.2, 8.8);
      ctx.strokeRect(-3.6, -4.4, 7.2, 8.8);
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

    ctx.fillStyle = "#26333d";
    ctx.strokeStyle = "#f7cf86";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, lighthouseRadius * 0.46, 0, TAU);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + wheelAngle * 0.2;
      const gx = cx + Math.cos(a) * lighthouseRadius * 0.36;
      const gy = cy + Math.sin(a) * lighthouseRadius * 0.36;
      ctx.fillStyle = lanternRatio > 0 ? "#fff6c8" : "#6e5534";
      ctx.beginPath();
      ctx.arc(gx, gy, 2.8, 0, TAU);
      ctx.fill();
    }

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

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx + Math.cos(wheelAngle) * lighthouseRadius * 0.16, cy + Math.sin(wheelAngle) * lighthouseRadius * 0.16, lighthouseRadius * 0.09, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawEntities() {
    const def = currentLevelDef();
    for (const ent of entities) {
      const bob = reducedMotion ? 0 : Math.sin(time * 4 + ent.bobOffset) * 2.2;
      const r = ent.dist + bob;
      const x = cx + Math.cos(ent.angle) * r;
      const y = cy + Math.sin(ent.angle) * r;
      const heading = ent.angle + Math.PI;

      // Phase 11 & 12: Apply sea fog attenuation + refraction band mirage distortion
      const fogCover = getFogObscurationAt(x, y);
      const visibility = clamp(1 - fogCover * 0.82, 0.22, 1);
      const refract = getRefractionAt(x, y);

      ctx.save();
      ctx.globalAlpha = visibility;
      ctx.translate(x + refract.dx, y + refract.dy);
      if (refract.stretch > 0.01) {
        ctx.scale(1 + refract.stretch, 1 - refract.stretch * 0.52);
      }

      if (ent.type === "boat" || ent.type === "swiftBoat") {
        const isGold = ent.type === "swiftBoat";
        const glowColor = isGold ? "rgba(255, 218, 110, 0.65)" : "rgba(103, 232, 249, 0.58)";
        const haloR = ent.lit ? 32 : 20;
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, haloR);
        g.addColorStop(0, glowColor);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, haloR, 0, TAU);
        ctx.fill();

        ctx.rotate(heading);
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

        ctx.fillStyle = ent.lit ? "#fff9e2" : isGold ? "#ffe49e" : "#7ff5ff";
        ctx.beginPath();
        ctx.arc(1, 0, 4.4, 0, TAU);
        ctx.fill();
      } else if (ent.type === "repair") {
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

        ctx.fillStyle = "#d1fae5";
        ctx.fillRect(-2.5, -7, 5, 14);
        ctx.fillRect(-7, -2.5, 14, 5);
      } else {
        const isHeavy = ent.type === "heavyMine";
        const pulse = reducedMotion ? 0.85 : 0.72 + Math.sin(time * (isHeavy ? 9 : 6) + ent.bobOffset) * 0.28;
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, isHeavy ? 32 : 24);
        g.addColorStop(0, isHeavy ? `rgba(255, 140, 66, ${0.55 * pulse})` : `rgba(251, 113, 133, ${0.48 * pulse})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, isHeavy ? 32 : 24, 0, TAU);
        ctx.fill();

        ctx.rotate(reducedMotion ? ent.bobOffset : time * (isHeavy ? 0.65 : 1.05) + ent.bobOffset);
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
        ctx.fillStyle = isHeavy ? "#3b231c" : "#2d1d28";
        ctx.strokeStyle = isHeavy && ent.hp === 1 ? "#ffd085" : isHeavy ? "#ff9f54" : "#fb7185";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, isHeavy ? 12 : 9.5, 0, TAU);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHeavy ? `rgba(255, 190, 90, ${pulse})` : `rgba(255, 115, 138, ${pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, isHeavy ? 4.5 : 3.6, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // Distant edge indicator pips (gradually obscured by fog & distorted by refraction bands)
      const maxVisible = Math.min(cx, cy) - 24;
      if (ent.dist > maxVisible) {
        const px = cx + Math.cos(ent.angle) * maxVisible;
        const py = cy + Math.sin(ent.angle) * maxVisible;
        const fogCover = getFogObscurationAt(px, py);
        const pipRefract = getRefractionAt(px, py);
        const pipColor =
          ent.type === "mine" || ent.type === "heavyMine"
            ? "#fb7185"
            : ent.type === "repair"
            ? "#34d399"
            : ent.type === "swiftBoat"
            ? "#ffe28a"
            : "#67e8f9";
        const baseAlpha = clamp(0.9 * (1 - fogCover * 0.78), 0.16, 0.88);
        const rx = px + pipRefract.dx;
        const ry = py + pipRefract.dy;

        ctx.save();
        // Faint chromatic mirage ghost echo when a refraction band bends this indicator
        if (pipRefract.strength > 0.15) {
          ctx.fillStyle = "rgba(120, 235, 255, 0.6)";
          ctx.globalAlpha = baseAlpha * 0.45 * pipRefract.strength;
          ctx.beginPath();
          ctx.ellipse(rx - pipRefract.dx * 1.25, ry, 5.5 + pipRefract.stretch * 8, 3.8, 0, 0, TAU);
          ctx.fill();

          ctx.fillStyle = "rgba(255, 210, 140, 0.55)";
          ctx.beginPath();
          ctx.ellipse(rx + pipRefract.dx * 1.25, ry, 5.5 + pipRefract.stretch * 8, 3.8, 0, 0, TAU);
          ctx.fill();
        }

        ctx.fillStyle = pipColor;
        ctx.globalAlpha = baseAlpha;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 4.5 * (1 + pipRefract.stretch * 1.35), 4.5 * (1 - pipRefract.stretch * 0.55), 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Helper: computes how heavily drifting sea fog obscures a given canvas point (0 = clear, 1 = dense fog)
  function getFogObscurationAt(x, y) {
    const def = currentLevelDef();
    const maxDim = Math.max(width, height) * 0.52;
    const distFromCenter = Math.hypot(x - cx, y - cy);
    const radialFactor = clamp((distFromCenter - wheelRadius * 0.72) / Math.max(120, maxDim - wheelRadius * 0.72), 0, 1);

    // Extra obscuration from any drifting fog bank currently passing over (x, y)
    let bankCover = 0;
    for (const f of fogBanks) {
      const fx = f.x * width;
      const fy = f.y * height;
      const dx = (x - fx) / f.rx;
      const dy = (y - fy) / f.ry;
      const d2 = dx * dx + dy * dy;
      if (d2 < 1) {
        bankCover += (1 - d2) * f.alpha * def.fogDensity * 1.35;
      }
    }

    // Keep the area immediately around the active tracing wheel clear for readability
    const distTracer = Math.hypot(x - tracer.x, y - tracer.y);
    const tracerClear = clamp((distTracer - 40) / 140, 0.35, 1);

    return clamp((radialFactor * def.fogDensity * 0.72 + bankCover) * tracerClear, 0, 0.86);
  }

  // Helper: computes animated sea-fog refraction distortion at canvas point (x, y)
  function getRefractionAt(x, y) {
    const def = currentLevelDef();
    const distFromCenter = Math.hypot(x - cx, y - cy);
    // Keep central lighthouse area undistorted; distortion strengthens on distant targets
    const distFactor = clamp((distFromCenter - wheelRadius * 0.85) / (wheelRadius * 1.1), 0, 1);
    if (distFactor <= 0.01) return { dx: 0, dy: 0, stretch: 0, strength: 0 };

    const waveSpeed = reducedMotion ? 0.2 : 1.0;
    let dx = 0;
    let dy = 0;
    let strength = 0;
    for (const band of refractionBands) {
      const yBase = band.yNorm * height;
      const waveY = yBase + Math.sin(x * band.freq + time * band.speed * waveSpeed + band.phase) * band.amp;
      const distY = Math.abs(y - waveY);
      const halfThick = band.thickness * 0.85;
      if (distY < halfThick) {
        const w = 1 - distY / halfThick;
        const slope = Math.cos(x * band.freq + time * band.speed * waveSpeed + band.phase);
        const ampScale = (reducedMotion ? 0.3 : 1) * (0.65 + def.fogDensity * 0.7);
        dx += slope * w * 9.5 * ampScale * distFactor;
        dy += (y - waveY) * w * 0.09 * ampScale * distFactor;
        strength = Math.max(strength, w * distFactor);
      }
    }
    return {
      dx,
      dy,
      stretch: clamp(strength * (reducedMotion ? 0.08 : 0.26), 0, 0.28),
      strength,
    };
  }

  // Phase 11 & 12: Drifting Sea Fog & Animated Refraction Bands
  function drawSeaFogAndRefraction() {
    const def = currentLevelDef();
    ctx.save();

    // Animated sea-fog refraction distortion bands (Phase 12)
    const bandAlpha = def.refractionAlpha * (reducedMotion ? 0.45 : 1);
    const waveSpeed = reducedMotion ? 0.2 : 1.0;
    for (const band of refractionBands) {
      const yBase = band.yNorm * height;
      const g = ctx.createLinearGradient(0, yBase - band.thickness, 0, yBase + band.thickness);
      g.addColorStop(0, "rgba(130, 200, 225, 0)");
      g.addColorStop(0.5, `rgba(175, 228, 248, ${bandAlpha * 0.68})`);
      g.addColorStop(1, "rgba(130, 200, 225, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let x = -20; x <= width + 20; x += 40) {
        const y = yBase + Math.sin(x * band.freq + time * band.speed * waveSpeed + band.phase) * band.amp;
        if (x === -20) ctx.moveTo(x, y - band.thickness * 0.5);
        else ctx.lineTo(x, y - band.thickness * 0.5);
      }
      for (let x = width + 20; x >= -20; x -= 40) {
        const y = yBase + Math.sin(x * band.freq + time * band.speed * waveSpeed + band.phase) * band.amp;
        ctx.lineTo(x, y + band.thickness * 0.5);
      }
      ctx.closePath();
      ctx.fill();

      // Subtle shimmering caustic ridge line marking the peak lens bend
      ctx.strokeStyle = `rgba(210, 242, 255, ${bandAlpha * 0.72})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let x = -20; x <= width + 20; x += 36) {
        const y = yBase + Math.sin(x * band.freq + time * band.speed * waveSpeed + band.phase) * band.amp;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Drifting mist banks (Phase 11), softer directly over the central lighthouse
    for (const f of fogBanks) {
      const fx = f.x * width;
      const fy = f.y * height;
      const distCenter = Math.hypot(fx - cx, fy - cy);
      const clearFactor = clamp((distCenter - wheelRadius * 0.5) / (wheelRadius * 1.4), 0.28, 1);
      const alpha = f.alpha * def.fogDensity * clearFactor;
      if (alpha < 0.015) continue;

      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(1, f.ry / f.rx);
      const fg = ctx.createRadialGradient(0, 0, f.rx * 0.1, 0, 0, f.rx);
      fg.addColorStop(0, `rgba(165, 206, 226, ${alpha})`);
      fg.addColorStop(0.55, `rgba(118, 162, 188, ${alpha * 0.52})`);
      fg.addColorStop(1, "rgba(75, 118, 142, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 0, f.rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawVFX() {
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

    if (state === "playing" && levelIndex >= 1 && !reducedMotion) {
      ctx.save();
      const intensity = Math.min(1, levelIndex * 0.25);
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

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 15px Georgia, serif";
    for (const ft of floatingTexts) {
      const a = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = "rgba(0,0,0,0.72)";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();

    if (watchBanner.timer > 0 && state === "playing") {
      const alpha = Math.min(1, watchBanner.timer * 1.4, (2.4 - watchBanner.timer + 0.1) * 3.5);
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f7cf86";
      ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(watchBanner.sub, cx, cy - wheelRadius - 42);
      ctx.fillStyle = "#f2eadc";
      ctx.font = "bold 26px Georgia, serif";
      ctx.fillText(watchBanner.text, cx, cy - wheelRadius - 14);
      ctx.restore();
    }

    if (damageFlash > 0 && !reducedMotion) {
      ctx.save();
      const dmg = ctx.createRadialGradient(cx, cy, wheelRadius * 0.7, cx, cy, Math.max(width, height) * 0.7);
      dmg.addColorStop(0, "rgba(251, 113, 133, 0)");
      dmg.addColorStop(1, `rgba(251, 113, 133, ${damageFlash * 0.42})`);
      ctx.fillStyle = dmg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (!reducedMotion && shakeMag > 0.1) {
      ctx.translate(rand(-shakeMag, shakeMag), rand(-shakeMag, shakeMag));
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
    drawSeaFogAndRefraction();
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
    pointerAngle = Math.atan2(clientY - rect.top - cy, clientX - rect.left - cx);
    usePointerAim = true;
  }

  window.addEventListener("resize", resize);

  canvas.addEventListener("pointermove", (e) => {
    if (state === "playing") updatePointerAngle(e.clientX, e.clientY);
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "playing") return;
    sound.ensureContext();
    updatePointerAngle(e.clientX, e.clientY);
    if (flareCharge >= 100) triggerFlare();
  });

  // Phase 17: Touch Controls
  document.querySelectorAll(".dpad .touch-btn[data-dir]").forEach((btn) => {
    const dir = btn.getAttribute("data-dir");
    const press = (e) => {
      e.preventDefault();
      sound.ensureContext();
      keys[dir] = true;
      btn.classList.add("pressed");
    };
    const release = (e) => {
      e.preventDefault();
      keys[dir] = false;
      btn.classList.remove("pressed");
    };
    btn.addEventListener("pointerdown", press);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
  });

  btnTouchTrace.addEventListener("click", (e) => {
    e.preventDefault();
    if (state !== "playing") return;
    sound.ensureContext();
    startTracing();
  });

  btnTouchClear.addEventListener("click", (e) => {
    e.preventDefault();
    if (state !== "playing") return;
    clearTracePath();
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
    } else if (code === "KeyF" && state === "playing") {
      triggerFlare();
    } else if (code === "KeyR" && (state === "playing" || state === "paused" || state === "gameover")) {
      restartCurrentLevel();
    } else if (code === "KeyH" && (state === "playing" || state === "menu" || state === "paused")) {
      showInstructions(state);
    } else if (code === "Space") {
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      if (state === "playing") {
        e.preventDefault();
        sound.ensureContext();
        startTracing();
      } else if (state === "levelcomplete") {
        e.preventDefault();
        loadLevel(levelIndex + 1, true);
      } else if (state === "menu" || state === "gameover" || state === "victory") {
        e.preventDefault();
        startGame();
      }
    } else if (code === "Enter") {
      if (state === "menu" || state === "victory") startGame();
      else if (state === "levelcomplete") loadLevel(levelIndex + 1, true);
      else if (state === "gameover") restartCurrentLevel();
      else if (state === "paused") togglePause();
      else if (state === "instructions") closeInstructions();
    } else if (code === "KeyP" || code === "Escape") {
      if (state === "instructions") closeInstructions();
      else if (state === "playing" || state === "paused") togglePause();
    } else if (code === "KeyM") {
      sound.ensureContext();
      sound.toggleMute();
      updateHUD();
    }
  });

  window.addEventListener("blur", clearKeys);

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    if (e.code === "ArrowUp" || e.code === "KeyW") keys.up = false;
    if (e.code === "ArrowDown" || e.code === "KeyS") keys.down = false;
  });

  // UI Button Listeners
  btnPlay.addEventListener("click", startGame);
  btnInstructions.addEventListener("click", () => showInstructions("menu"));
  btnInstructionsClose.addEventListener("click", closeInstructions);
  btnMenuMute.addEventListener("click", () => {
    sound.ensureContext();
    sound.toggleMute();
    updateHUD();
  });
  btnMenuMotion.addEventListener("click", toggleReducedMotion);

  btnHelp.addEventListener("click", () => showInstructions("playing"));
  btnPauseHelp.addEventListener("click", () => showInstructions("paused"));
  btnMute.addEventListener("click", () => {
    sound.ensureContext();
    sound.toggleMute();
    updateHUD();
  });
  btnMotion.addEventListener("click", toggleReducedMotion);
  btnRestartHud.addEventListener("click", restartCurrentLevel);
  btnPause.addEventListener("click", togglePause);
  btnFlare.addEventListener("click", triggerFlare);

  btnResume.addEventListener("click", togglePause);
  btnRestartLevelPause.addEventListener("click", restartCurrentLevel);
  btnRestartPause.addEventListener("click", startGame);
  btnQuit.addEventListener("click", returnToMenu);

  btnNextLevel.addEventListener("click", () => loadLevel(levelIndex + 1, true));
  btnLcRestart.addEventListener("click", restartCurrentLevel);

  btnVictoryReplay.addEventListener("click", startGame);
  btnVictoryMenu.addEventListener("click", returnToMenu);

  btnRetryLevel.addEventListener("click", restartCurrentLevel);
  btnRetry.addEventListener("click", startGame);
  btnGameOverMenu.addEventListener("click", returnToMenu);

  // Runtime inspection API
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
    getLevels: () => LEVELS.map((l) => ({ num: l.num, name: l.name, targetArea: l.targetArea, timeLimit: l.timeLimit, prisms: l.prisms.length })),
    getPrisms: () => beaconPrisms.map((p) => ({ col: p.col, row: p.row, x: p.x, y: p.y, radius: p.radius, hue: p.hue })),
    getFogObscuration: getFogObscurationAt,
    getTrace: () => ({
      isTracing: tracer.isTracing,
      level: territoryLevel,
      targetArea,
      lastActualArea,
      timeRemaining,
      reducedMotion,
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
  };

  // Boot
  applyReducedMotionClass();
  resize();
  buildIntegrityPips();
  updateHUD();
  showOverlay("menu");
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
