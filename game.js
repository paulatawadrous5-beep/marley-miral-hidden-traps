(function () {
  "use strict";

  /* =========================================================
     CHARACTERS
  ========================================================= */
  var CHARACTERS = [
    { name: "Marley", color: "#ff5d5d", dark: "#c73f3f" },
    { name: "Miral",  color: "#4ec9ff", dark: "#2f96c4" },
    { name: "John",   color: "#7ee08a", dark: "#4bab58" },
    { name: "Paul",   color: "#ffd23f", dark: "#cc9f1c" },
    { name: "Marmar", color: "#ff8fd8", dark: "#c95fab" },
    { name: "Miko",   color: "#b98cff", dark: "#8a5ee0" },
    { name: "Mariam", color: "#ffb26b", dark: "#d1813a" }
  ];

  var selectedCharacter = 0;

  /* =========================================================
     DOM
  ========================================================= */
  var characterSelect = document.getElementById("characterSelect");
  var gameScreen = document.getElementById("gameScreen");
  var charGrid = document.getElementById("charGrid");
  var startBtn = document.getElementById("startBtn");
  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");
  var hudLevel = document.getElementById("hudLevel");
  var hudTries = document.getElementById("hudTries");
  var pauseBtn = document.getElementById("pauseBtn");
  var readyOverlay = document.getElementById("readyOverlay");
  var readyTitle = document.getElementById("readyTitle");
  var readySub = document.getElementById("readySub");
  var levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
  var lcTries = document.getElementById("lcTries");
  var nextLevelBtn = document.getElementById("nextLevelBtn");
  var gameCompleteOverlay = document.getElementById("gameCompleteOverlay");
  var backToMenuBtn = document.getElementById("backToMenuBtn");
  var pauseOverlay = document.getElementById("pauseOverlay");
  var resumeBtn = document.getElementById("resumeBtn");
  var restartBtn = document.getElementById("restartBtn");
  var menuBtn = document.getElementById("menuBtn");
  var btnLeft = document.getElementById("btnLeft");
  var btnRight = document.getElementById("btnRight");
  var btnJump = document.getElementById("btnJump");

  /* =========================================================
     CHARACTER SELECT LOGIC
  ========================================================= */
  var cards = Array.prototype.slice.call(charGrid.querySelectorAll(".char-card"));
  cards.forEach(function (card) {
    card.addEventListener("click", function () {
      cards.forEach(function (c) { c.classList.remove("selected"); });
      card.classList.add("selected");
      selectedCharacter = parseInt(card.getAttribute("data-char"), 10);
      startBtn.disabled = false;
      startBtn.textContent = "START GAME";
    });
  });

  startBtn.addEventListener("click", function () {
    characterSelect.classList.add("hidden");
    gameScreen.classList.remove("hidden");
    resizeCanvas();
    currentLevelIndex = 0;
    startLevel(currentLevelIndex);
  });

  backToMenuBtn.addEventListener("click", function () {
    gameCompleteOverlay.classList.add("hidden");
    gameScreen.classList.add("hidden");
    characterSelect.classList.remove("hidden");
  });

  menuBtn.addEventListener("click", function () {
    paused = false;
    pauseOverlay.classList.add("hidden");
    gameScreen.classList.add("hidden");
    characterSelect.classList.remove("hidden");
  });

  /* =========================================================
     TOUCH DETECTION
  ========================================================= */
  function isTouchDevice() {
    return ("ontouchstart" in window) || navigator.maxTouchPoints > 0 || window.matchMedia("(pointer: coarse)").matches;
  }
  if (isTouchDevice()) {
    document.body.classList.add("touch-mode");
  }

  /* =========================================================
     CANVAS / RESIZE
  ========================================================= */
  var DPR = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  var DESIGN_HEIGHT = 600; // physics/world reference height
  var SCALE = 1;

  function resizeCanvas() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    canvas.width = Math.floor(w * DPR);
    canvas.height = Math.floor(h * DPR);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    SCALE = (canvas.height / DESIGN_HEIGHT);
  }
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("orientationchange", function () { setTimeout(resizeCanvas, 200); });
  resizeCanvas();

  /* =========================================================
     INPUT
  ========================================================= */
  var input = { left: false, right: false, jump: false, jumpPressed: false };

  window.addEventListener("keydown", function (e) {
    if (e.code === "ArrowLeft" || e.code === "KeyA") input.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") input.right = true;
    if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
      if (!input.jump) input.jumpPressed = true;
      input.jump = true;
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", function (e) {
    if (e.code === "ArrowLeft" || e.code === "KeyA") input.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") input.right = false;
    if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") input.jump = false;
  });

  function bindTouchBtn(el, onDown, onUp) {
    el.addEventListener("touchstart", function (e) { e.preventDefault(); onDown(); }, { passive: false });
    el.addEventListener("touchend", function (e) { e.preventDefault(); onUp(); }, { passive: false });
    el.addEventListener("touchcancel", function (e) { e.preventDefault(); onUp(); }, { passive: false });
    el.addEventListener("mousedown", function (e) { e.preventDefault(); onDown(); });
    el.addEventListener("mouseup", function (e) { e.preventDefault(); onUp(); });
    el.addEventListener("mouseleave", function () { onUp(); });
  }
  bindTouchBtn(btnLeft, function () { input.left = true; }, function () { input.left = false; });
  bindTouchBtn(btnRight, function () { input.right = true; }, function () { input.right = false; });
  bindTouchBtn(btnJump, function () {
    if (!input.jump) input.jumpPressed = true;
    input.jump = true;
  }, function () { input.jump = false; });

  pauseBtn.addEventListener("click", function () {
    if (!levelActive) return;
    paused = !paused;
    pauseOverlay.classList.toggle("hidden", !paused);
  });
  resumeBtn.addEventListener("click", function () {
    paused = false;
    pauseOverlay.classList.add("hidden");
  });
  restartBtn.addEventListener("click", function () {
    paused = false;
    pauseOverlay.classList.add("hidden");
    startLevel(currentLevelIndex);
  });
  nextLevelBtn.addEventListener("click", function () {
    levelCompleteOverlay.classList.add("hidden");
    currentLevelIndex++;
    if (currentLevelIndex >= LEVELS.length) {
      gameCompleteOverlay.classList.remove("hidden");
    } else {
      startLevel(currentLevelIndex);
    }
  });

  /* =========================================================
     LEVEL DEFINITIONS (design units, groundY = 520)
     x grows right. Each level built fresh from raw data.
  ========================================================= */
  var GY = 520; // ground line y
  var DEATH_Y = 640;

  function P(x, y, w, h) { return { x: x, y: y, w: w, h: h }; }

  var LEVELS = [
    // ---------------- LEVEL 1 : Sunny Start ----------------
    {
      name: "Sunny Start",
      bg: "#7EC8E3",
      platform: "#2E6E85",
      accent: "#FFFFFF",
      spike: "#E84545",
      width: 2400,
      spawn: { x: 60, y: GY - 60 },
      platforms: [
        P(0, GY, 500, 80),
        P(560, GY, 340, 80),
        P(980, GY, 260, 80),
        P(1320, GY, 500, 80),
        P(1900, GY, 500, 80)
      ],
      moving: [
        { x: 900, y: GY - 90, w: 110, h: 20, axis: "x", range: 140, speed: 0.9, phase: 0 }
      ],
      crumble: [],
      fake: [],
      spikes: [
        { x: 1500, y: GY, w: 40, h: 34, orient: "up", triggerDist: 130 }
      ],
      fallingSpikes: [],
      walls: [],
      door: P(2260, GY - 90, 60, 90)
    },

    // ---------------- LEVEL 2 : Green Fields ----------------
    {
      name: "Green Fields",
      bg: "#8BC34A",
      platform: "#3E6B1F",
      accent: "#FFFFFF",
      spike: "#D84343",
      width: 3000,
      spawn: { x: 60, y: GY - 60 },
      platforms: [
        P(0, GY, 380, 80),
        P(500, GY, 220, 80),
        P(860, GY, 200, 80),
        P(1200, GY, 260, 80),
        P(1620, GY, 200, 80),
        P(1980, GY, 300, 80),
        P(2440, GY, 560, 80)
      ],
      moving: [
        { x: 1460, y: GY - 100, w: 100, h: 20, axis: "y", range: 90, speed: 1.1, phase: 0.5 }
      ],
      crumble: [
        { x: 720, y: GY, w: 120, h: 24 }
      ],
      fake: [
        { x: 2130, y: GY, w: 130, h: 24 }
      ],
      spikes: [
        { x: 1030, y: GY, w: 40, h: 34, orient: "up", triggerDist: 120 }
      ],
      fallingSpikes: [
        { x: 1780, y: 30, w: 34, h: 34, triggerDist: 160 }
      ],
      walls: [],
      door: P(2860, GY - 90, 60, 90)
    },

    // ---------------- LEVEL 3 : Orange Zone ----------------
    {
      name: "Orange Zone",
      bg: "#FF9800",
      platform: "#8A4B00",
      accent: "#FFFFFF",
      spike: "#7A1F1F",
      width: 3400,
      spawn: { x: 60, y: GY - 60 },
      platforms: [
        P(0, GY, 340, 80),
        P(440, GY, 180, 80),
        P(760, GY, 160, 80),
        P(1040, GY, 160, 80),
        P(1360, GY, 240, 80),
        P(1760, GY, 200, 80),
        P(2120, GY, 220, 80),
        P(2500, GY, 900, 80)
      ],
      moving: [
        { x: 1980, y: GY - 90, w: 110, h: 20, axis: "x", range: 160, speed: 1.2, phase: 0 }
      ],
      crumble: [
        { x: 620, y: GY, w: 100, h: 24 },
        { x: 1250, y: GY, w: 80, h: 24 }
      ],
      fake: [
        { x: 940, y: GY, w: 70, h: 24 }
      ],
      spikes: [
        { x: 500, y: GY, w: 36, h: 32, orient: "up", triggerDist: 110 },
        { x: 1440, y: GY, w: 36, h: 32, orient: "up", triggerDist: 110 }
      ],
      fallingSpikes: [
        { x: 1840, y: 30, w: 34, h: 34, triggerDist: 150 }
      ],
      walls: [
        { x: 2320, y: GY - 220, w: 26, h: 220, range: 190, speed: 0.8, phase: 0 }
      ],
      door: P(3260, GY - 90, 60, 90)
    },

    // ---------------- LEVEL 4 : Purple Night ----------------
    {
      name: "Purple Night",
      bg: "#5E3B9E",
      platform: "#2D1B52",
      accent: "#FFD23F",
      spike: "#FF5D5D",
      width: 3800,
      spawn: { x: 60, y: GY - 60 },
      platforms: [
        P(0, GY, 300, 80),
        P(380, GY, 140, 80),
        P(640, GY, 140, 80),
        P(900, GY, 160, 80),
        P(1220, GY, 140, 80),
        P(1500, GY, 200, 80),
        P(1860, GY, 140, 80),
        P(2140, GY, 160, 80),
        P(2440, GY, 200, 80),
        P(2800, GY, 1000, 80)
      ],
      moving: [
        { x: 1060, y: GY - 100, w: 100, h: 20, axis: "y", range: 100, speed: 1.0, phase: 0 },
        { x: 2300, y: GY - 90, w: 100, h: 20, axis: "x", range: 150, speed: 1.4, phase: 1 }
      ],
      crumble: [
        { x: 520, y: GY, w: 90, h: 24 },
        { x: 1660, y: GY, w: 90, h: 24 }
      ],
      fake: [
        { x: 780, y: GY, w: 90, h: 24 },
        { x: 2000, y: GY, w: 110, h: 24 }
      ],
      spikes: [
        { x: 1360, y: GY, w: 36, h: 32, orient: "up", triggerDist: 110 },
        { x: 2600, y: GY, w: 36, h: 32, orient: "up", triggerDist: 110 }
      ],
      fallingSpikes: [
        { x: 1140, y: 30, w: 34, h: 34, triggerDist: 150 },
        { x: 2540, y: 30, w: 34, h: 34, triggerDist: 150 }
      ],
      walls: [
        { x: 1960, y: GY - 230, w: 26, h: 230, range: 200, speed: 1.0, phase: 0.5 }
      ],
      door: P(3660, GY - 90, 60, 90)
    },

    // ---------------- LEVEL 5 : Red Alert ----------------
    {
      name: "Red Alert",
      bg: "#E53935",
      platform: "#7A0000",
      accent: "#FFFFFF",
      spike: "#1A1A1A",
      width: 4200,
      spawn: { x: 60, y: GY - 60 },
      platforms: [
        P(0, GY, 280, 80),
        P(340, GY, 120, 80),
        P(560, GY, 120, 80),
        P(780, GY, 120, 80),
        P(1000, GY, 140, 80),
        P(1280, GY, 120, 80),
        P(1500, GY, 160, 80),
        P(1800, GY, 120, 80),
        P(2020, GY, 140, 80),
        P(2300, GY, 160, 80),
        P(2600, GY, 140, 80),
        P(2880, GY, 200, 80),
        P(3220, GY, 1000, 80)
      ],
      moving: [
        { x: 1150, y: GY - 95, w: 90, h: 20, axis: "y", range: 100, speed: 1.3, phase: 0 },
        { x: 1950, y: GY - 90, w: 90, h: 20, axis: "x", range: 140, speed: 1.6, phase: 0.7 },
        { x: 2760, y: GY - 100, w: 90, h: 20, axis: "y", range: 110, speed: 1.2, phase: 1.2 }
      ],
      crumble: [
        { x: 460, y: GY, w: 80, h: 24 },
        { x: 900, y: GY, w: 80, h: 24 },
        { x: 2470, y: GY, w: 100, h: 24 }
      ],
      fake: [
        { x: 680, y: GY, w: 80, h: 24 },
        { x: 1400, y: GY, w: 80, h: 24 },
        { x: 3080, y: GY, w: 110, h: 24 }
      ],
      spikes: [
        { x: 1660, y: GY, w: 36, h: 32, orient: "up", triggerDist: 100 },
        { x: 2160, y: GY, w: 36, h: 32, orient: "up", triggerDist: 100 },
        { x: 2960, y: GY, w: 36, h: 32, orient: "up", triggerDist: 100 }
      ],
      fallingSpikes: [
        { x: 780, y: 30, w: 34, h: 34, triggerDist: 140 },
        { x: 2050, y: 30, w: 34, h: 34, triggerDist: 140 },
        { x: 2900, y: 30, w: 34, h: 34, triggerDist: 140 }
      ],
      walls: [
        { x: 1250, y: GY - 220, w: 26, h: 220, range: 190, speed: 1.1, phase: 0 },
        { x: 2640, y: GY - 220, w: 26, h: 220, range: 190, speed: 1.3, phase: 0.8 }
      ],
      door: P(4060, GY - 90, 60, 90)
    },

    // ---------------- LEVEL 6 : Final Challenge ----------------
    {
      name: "Final Challenge",
      bg: "#263238",
      platform: "#0D1417",
      accent: "#FFD23F",
      spike: "#FF3B3B",
      width: 4800,
      spawn: { x: 60, y: GY - 60 },
      platforms: [
        P(0, GY, 260, 80),
        P(320, GY, 110, 80),
        P(520, GY, 110, 80),
        P(720, GY, 110, 80),
        P(930, GY, 130, 80),
        P(1160, GY, 110, 80),
        P(1370, GY, 110, 80),
        P(1580, GY, 150, 80),
        P(1830, GY, 110, 80),
        P(2040, GY, 130, 80),
        P(2270, GY, 110, 80),
        P(2480, GY, 150, 80),
        P(2730, GY, 110, 80),
        P(2940, GY, 130, 80),
        P(3170, GY, 150, 80),
        P(3420, GY, 1380, 80)
      ],
      moving: [
        { x: 850, y: GY - 95, w: 90, h: 20, axis: "y", range: 100, speed: 1.4, phase: 0 },
        { x: 1470, y: GY - 90, w: 90, h: 20, axis: "x", range: 140, speed: 1.7, phase: 0.4 },
        { x: 2170, y: GY - 100, w: 90, h: 20, axis: "y", range: 110, speed: 1.3, phase: 1.0 },
        { x: 2850, y: GY - 90, w: 90, h: 20, axis: "x", range: 150, speed: 1.8, phase: 1.5 }
      ],
      crumble: [
        { x: 440, y: GY, w: 70, h: 24 },
        { x: 1280, y: GY, w: 80, h: 24 },
        { x: 2380, y: GY, w: 80, h: 24 },
        { x: 3060, y: GY, w: 90, h: 24 }
      ],
      fake: [
        { x: 630, y: GY, w: 80, h: 24 },
        { x: 1940, y: GY, w: 90, h: 24 },
        { x: 2630, y: GY, w: 80, h: 24 },
        { x: 3300, y: GY, w: 100, h: 24 }
      ],
      spikes: [
        { x: 1060, y: GY, w: 36, h: 32, orient: "up", triggerDist: 100 },
        { x: 1730, y: GY, w: 36, h: 32, orient: "up", triggerDist: 100 },
        { x: 2560, y: GY, w: 36, h: 32, orient: "up", triggerDist: 100 },
        { x: 3260, y: GY, w: 36, h: 32, orient: "up", triggerDist: 100 }
      ],
      fallingSpikes: [
        { x: 990, y: 30, w: 34, h: 34, triggerDist: 140 },
        { x: 1670, y: 30, w: 34, h: 34, triggerDist: 140 },
        { x: 2320, y: 30, w: 34, h: 34, triggerDist: 140 },
        { x: 3130, y: 30, w: 34, h: 34, triggerDist: 140 }
      ],
      walls: [
        { x: 1150, y: GY - 220, w: 26, h: 220, range: 190, speed: 1.2, phase: 0 },
        { x: 2050, y: GY - 220, w: 26, h: 220, range: 190, speed: 1.4, phase: 0.6 },
        { x: 2900, y: GY - 220, w: 26, h: 220, range: 190, speed: 1.5, phase: 1.1 }
      ],
      door: P(4660, GY - 90, 60, 90)
    }
  ];

  /* =========================================================
     PHYSICS CONSTANTS (design units)
  ========================================================= */
  var GRAVITY = 2400;
  var JUMP_VELOCITY = -840;
  var MOVE_SPEED = 300;
  var FRICTION_GROUND = 2400;
  var PLAYER_W = 30;
  var PLAYER_H = 46;

  /* =========================================================
     GAME STATE
  ========================================================= */
  var currentLevelIndex = 0;
  var level = null;
  var player = null;
  var camera = { x: 0, y: 0 };
  var tries = 1;
  var levelActive = false;
  var paused = false;
  var levelStartTime = 0;
  var lastTime = 0;

  function startLevel(idx) {
    level = cloneLevel(LEVELS[idx]);
    tries = 1;
    hudLevel.textContent = "Level " + (idx + 1) + ": " + level.name;
    hudTries.textContent = "Tries: " + tries;
    resetPlayer();
    camera.x = 0;
    camera.y = 0;
    levelActive = true;
    paused = false;
    levelCompleteOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    showReady(level.name);
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function cloneLevel(raw) {
    return JSON.parse(JSON.stringify(raw));
  }

  function resetPlayer() {
    player = {
      x: level.spawn.x,
      y: level.spawn.y,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      grounded: false,
      facing: 1,
      standingOn: null,
      alive: true
    };
    level.moving.forEach(function (m) { m.baseX = m.x; m.baseY = m.y; m.t = m.phase || 0; });
    level.walls.forEach(function (w) { w.baseY = w.y; w.t = w.phase || 0; });
    level.crumble.forEach(function (c) { c.state = "idle"; c.timer = 0; c.gone = false; });
    level.fake.forEach(function (f) { f.state = "idle"; f.timer = 0; f.gone = false; });
    level.spikes.forEach(function (s) { s.state = "idle"; s.timer = 0; });
    level.fallingSpikes.forEach(function (f) {
      f.state = "idle"; f.timer = 0; f.curY = f.y; f.vy = 0;
    });
  }

  function showReady(name) {
    readyTitle.textContent = name;
    readySub.textContent = "Watch your step...";
    readyOverlay.classList.remove("hidden");
    setTimeout(function () { readyOverlay.classList.add("hidden"); }, 1000);
  }

  function die() {
    if (!player.alive) return;
    player.alive = false;
    tries++;
    hudTries.textContent = "Tries: " + tries;
    setTimeout(function () {
      resetPlayer();
    }, 350);
  }

  function completeLevel() {
    levelActive = false;
    lcTries.textContent = "Finished in " + tries + " " + (tries === 1 ? "try" : "tries");
    levelCompleteOverlay.classList.remove("hidden");
  }

  /* =========================================================
     UPDATE
  ========================================================= */
  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function update(dt) {
    if (!levelActive || paused) return;
    if (!player.alive) return;

    // -------- moving platforms --------
    level.moving.forEach(function (m) {
      m.t += dt * m.speed;
      if (m.axis === "x") {
        m.x = m.baseX + Math.sin(m.t) * m.range;
      } else {
        m.y = m.baseY + Math.sin(m.t) * m.range;
      }
    });

    // -------- moving walls (gated corridor) --------
    level.walls.forEach(function (w) {
      w.t += dt * w.speed;
      w.y = w.baseY + Math.sin(w.t) * w.range - w.range; // oscillate mostly upward
    });

    // -------- spike triggers (floor spikes) --------
    level.spikes.forEach(function (s) {
      var dist = Math.abs((player.x + player.w / 2) - (s.x + s.w / 2));
      if (s.state === "idle" && dist < s.triggerDist) {
        s.state = "warning"; s.timer = 0;
      } else if (s.state === "warning") {
        s.timer += dt;
        if (s.timer > 0.32) { s.state = "active"; s.timer = 0; }
      } else if (s.state === "active") {
        s.timer += dt;
        if (s.timer > 1.1) { s.state = "cooldown"; s.timer = 0; }
      } else if (s.state === "cooldown") {
        s.timer += dt;
        if (s.timer > 0.8 && dist > s.triggerDist + 60) { s.state = "idle"; s.timer = 0; }
      }
    });

    // -------- falling spikes --------
    level.fallingSpikes.forEach(function (f) {
      var dist = Math.abs((player.x + player.w / 2) - (f.x + f.w / 2));
      if (f.state === "idle" && dist < f.triggerDist) {
        f.state = "warning"; f.timer = 0;
      } else if (f.state === "warning") {
        f.timer += dt;
        if (f.timer > 0.28) { f.state = "falling"; f.vy = 0; }
      } else if (f.state === "falling") {
        f.vy += GRAVITY * 1.4 * dt;
        f.curY += f.vy * dt;
        if (f.curY > GY - f.h) {
          f.curY = GY - f.h;
          f.state = "landed"; f.timer = 0;
        }
      } else if (f.state === "landed") {
        f.timer += dt;
        if (f.timer > 1.4 && dist > f.triggerDist + 80) {
          f.state = "idle"; f.curY = f.y; f.vy = 0;
        }
      }
    });

    // -------- crumble platforms --------
    level.crumble.forEach(function (c) {
      if (c.gone) return;
      var onIt = player.grounded && player.standingOn === c;
      if (c.state === "idle" && onIt) { c.state = "shaking"; c.timer = 0; }
      else if (c.state === "shaking") {
        c.timer += dt;
        if (c.timer > 0.45) { c.state = "gone"; c.gone = true; }
      }
    });

    // -------- fake platforms (look solid, vanish fast) --------
    level.fake.forEach(function (f) {
      if (f.gone) return;
      var onIt = player.grounded && player.standingOn === f;
      if (f.state === "idle" && onIt) { f.state = "shaking"; f.timer = 0; }
      else if (f.state === "shaking") {
        f.timer += dt;
        if (f.timer > 0.15) { f.state = "gone"; f.gone = true; }
      }
    });

    // -------- horizontal input --------
    var move = 0;
    if (input.left) move -= 1;
    if (input.right) move += 1;
    if (move !== 0) {
      player.vx += move * MOVE_SPEED * 6 * dt;
      player.vx = Math.max(-MOVE_SPEED, Math.min(MOVE_SPEED, player.vx));
      player.facing = move;
    } else {
      var decel = FRICTION_GROUND * dt;
      if (Math.abs(player.vx) <= decel) player.vx = 0;
      else player.vx -= Math.sign(player.vx) * decel;
    }

    // -------- jump --------
    if (input.jumpPressed && player.grounded) {
      player.vy = JUMP_VELOCITY;
      player.grounded = false;
    }
    input.jumpPressed = false;

    // -------- gravity --------
    player.vy += GRAVITY * dt;
    if (player.vy > 1600) player.vy = 1600;

    // -------- carry player on moving platform --------
    var carryDX = 0, carryDY = 0;
    if (player.grounded && player.standingOn && player.standingOn._isMoving) {
      var mp = player.standingOn;
      carryDX = mp.x - mp._prevX;
      carryDY = mp.y - mp._prevY;
    }

    // -------- integrate --------
    player.x += player.vx * dt + carryDX;
    player.y += player.vy * dt + carryDY;

    // -------- collision vs solids --------
    player.grounded = false;
    player.standingOn = null;
    var solids = collectSolids();

    solids.forEach(function (s) {
      if (!rectsOverlap(player, s)) return;
      // resolve using previous position heuristics: check vertical vs horizontal overlap depth
      var overlapX = Math.min(player.x + player.w - s.x, s.x + s.w - player.x);
      var overlapY = Math.min(player.y + player.h - s.y, s.y + s.h - player.y);
      if (overlapX < overlapY) {
        // horizontal resolve
        if (player.x < s.x) player.x -= overlapX; else player.x += overlapX;
        player.vx = 0;
      } else {
        // vertical resolve
        if (player.y < s.y) {
          player.y -= overlapY;
          if (player.vy >= 0) {
            player.vy = 0;
            player.grounded = true;
            player.standingOn = s;
          }
        } else {
          player.y += overlapY;
          if (player.vy < 0) player.vy = 0;
        }
      }
    });

    // record moving platform prev positions AFTER using them this frame
    level.moving.forEach(function (m) {
      m._isMoving = true;
      m._prevX = m.x; m._prevY = m.y;
    });

    // -------- hazards --------
    checkHazards();

    // -------- world bounds / fall death --------
    if (player.y > DEATH_Y) die();
    if (player.x < 0) player.x = 0;

    // -------- door --------
    if (rectsOverlap(player, level.door)) {
      completeLevel();
    }

    // -------- camera --------
    var targetX = player.x - canvasDesignWidth() * 0.4;
    targetX = Math.max(0, Math.min(level.width - canvasDesignWidth(), targetX));
    camera.x += (targetX - camera.x) * Math.min(1, dt * 6);
  }

  function canvasDesignWidth() {
    return canvas.width / SCALE;
  }

  function collectSolids() {
    var list = [];
    level.platforms.forEach(function (p) { list.push(p); });
    level.moving.forEach(function (m) { list.push(m); });
    level.crumble.forEach(function (c) { if (!c.gone) list.push(c); });
    level.fake.forEach(function (f) { if (!f.gone) list.push(f); });
    return list;
  }

  function checkHazards() {
    // floor/pop spikes
    level.spikes.forEach(function (s) {
      if (s.state !== "active") return;
      var hb = spikeHitbox(s);
      if (rectsOverlap(player, hb)) die();
    });
    // falling spikes
    level.fallingSpikes.forEach(function (f) {
      if (f.state !== "falling" && f.state !== "landed") return;
      var hb = { x: f.x, y: f.curY, w: f.w, h: f.h };
      if (rectsOverlap(player, hb)) die();
    });
    // moving walls (deadly on contact while moving)
    level.walls.forEach(function (w) {
      var hb = { x: w.x, y: w.y, w: w.w, h: w.h };
      if (rectsOverlap(player, hb)) die();
    });
  }

  function spikeHitbox(s) {
    if (s.orient === "up") return { x: s.x, y: s.y - s.h * spikeExtend(s), w: s.w, h: s.h * spikeExtend(s) };
    return { x: s.x, y: s.y, w: s.w, h: s.h };
  }
  function spikeExtend(s) {
    if (s.state === "active") return 1;
    if (s.state === "warning") return 0.15;
    return 0;
  }

  /* =========================================================
     RENDER
  ========================================================= */
  function render() {
    var w = canvas.width, h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!level) { ctx.fillStyle = "#111"; ctx.fillRect(0, 0, w, h); return; }

    ctx.fillStyle = level.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.scale(SCALE, SCALE);
    ctx.translate(-camera.x, -camera.y);

    // platforms
    ctx.fillStyle = level.platform;
    level.platforms.forEach(function (p) { drawRect(p, level.platform); });

    // moving platforms
    level.moving.forEach(function (m) { drawRect(m, level.accent, level.platform); });

    // crumble platforms
    level.crumble.forEach(function (c) {
      if (c.gone) return;
      var alpha = c.state === "shaking" ? (0.5 + 0.5 * Math.sin(performance.now() / 40)) : 1;
      ctx.globalAlpha = alpha;
      drawRect(c, "#B36B00");
      ctx.globalAlpha = 1;
    });

    // fake platforms (visually identical to normal ground)
    level.fake.forEach(function (f) {
      if (f.gone) return;
      drawRect(f, level.platform);
    });

    // moving walls
    level.walls.forEach(function (w) {
      drawRect(w, "#3a3a3a", level.spike);
    });

    // floor spikes
    level.spikes.forEach(function (s) {
      drawSpike(s);
    });

    // falling spikes
    level.fallingSpikes.forEach(function (f) {
      if (f.state === "idle") {
        // small warning marker at ceiling
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.fillRect(f.x + f.w / 2 - 2, 0, 4, 14);
      } else {
        drawTriangleDown({ x: f.x, y: f.curY, w: f.w, h: f.h }, level.spike);
      }
    });

    // door
    var reached = false;
    drawDoor(level.door, level.accent);

    // player
    drawPlayer();

    ctx.restore();
  }

  function drawRect(r, color, strokeColor) {
    ctx.fillStyle = color;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
    }
  }

  function drawTriangleDown(r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x + r.w, r.y);
    ctx.lineTo(r.x + r.w / 2, r.y + r.h);
    ctx.closePath();
    ctx.fill();
  }

  function drawSpike(s) {
    var ext = spikeExtend(s);
    if (ext <= 0.02 && s.state === "idle") {
      // flat seam on the ground indicating nothing (kept subtle, not a giveaway)
      return;
    }
    var hh = s.h * ext;
    var baseColor = s.state === "warning" ? shade(level.spike, 40) : level.spike;
    ctx.fillStyle = baseColor;
    var n = 3;
    var segW = s.w / n;
    for (var i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * segW, s.y);
      ctx.lineTo(s.x + (i + 0.5) * segW, s.y - hh);
      ctx.lineTo(s.x + (i + 1) * segW, s.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function shade(hex, amt) {
    var c = parseInt(hex.slice(1), 16);
    var r = Math.min(255, ((c >> 16) & 255) + amt);
    var g = Math.min(255, ((c >> 8) & 255) + amt);
    var b = Math.min(255, (c & 255) + amt);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function drawDoor(d, accent) {
    ctx.fillStyle = "#1c1c1c";
    ctx.fillRect(d.x - 4, d.y - 4, d.w + 8, d.h + 8);
    ctx.fillStyle = accent;
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.fillStyle = "#1c1c1c";
    ctx.beginPath();
    ctx.arc(d.x + d.w - 10, d.y + d.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer() {
    var c = CHARACTERS[selectedCharacter];
    if (!player.alive) return;
    ctx.fillStyle = c.color;
    roundRect(player.x, player.y, player.w, player.h, 8);
    ctx.fill();
    ctx.fillStyle = "#1a1a1a";
    var eyeY = player.y + player.h * 0.32;
    var eyeOffset = player.facing >= 0 ? player.w * 0.55 : player.w * 0.2;
    ctx.beginPath();
    ctx.arc(player.x + eyeOffset, eyeY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* =========================================================
     LOOP
  ========================================================= */
  function loop(now) {
    if (!levelActive) return;
    var dt = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

})();