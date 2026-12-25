/* Ms. Pac-Man - juego completo en JavaScript vanilla, sobre canvas.
   Mismo estilo visual que el resto del sitio, sin dependencias. */
(function () {
  'use strict';

  var COLS = 28;
  var ROWS = 31;
  var GAME_SPEED = 0.9;
  var MAZES = [{"name":"clásico","grid":["############################","#............##............#","#.####.#####.##.#####.####.#","#o####.#####.##.#####.####o#","#.####.#####.##.#####.####.#","#..........................#","#.####.##.########.##.####.#","#.####.##.########.##.####.#","#......##....##....##......#","######.##### ## #####.######","######.##### ## #####.######","######.##          ##.######","######.## #------# ##.######","######.## #      # ##.######","      .   #      #   .      ","######.## #      # ##.######","######.## ######## ##.######","######.##          ##.######","######.## ######## ##.######","######.## ######## ##.######","#............##............#","#.####.#####.##.#####.####.#","#.####.#####.##.#####.####.#","#o..##.......  .......##..o#","###.##.##.########.##.##.###","###.##.##.########.##.##.###","#......##....##....##......#","#.##########.##.##########.#","#.##########.##.##########.#","#..........................#","############################"]},{"name":"arcade","grid":["############################","#............##............#","#.##########.##.##########.#","#o##########.##.##########o#","#.##########.##.##########.#","#..........................#","#.##.#####.######.#####.##.#","#.##.#####.######.#####.##.#","#......##..........##......#","######.##.########.##.######","XXXXX#.##.########.##.#XXXXX","XXXXX#.##          ##.#XXXXX","XXXXX#.## #------# ##.#XXXXX","######.## #      # ##.######","      .   #      #   .      ","######.## #      # ##.######","XXXXX#.## ######## ##.#XXXXX","XXXXX#.##          ##.#XXXXX","XXXXX#.## ######## ##.#XXXXX","######.## ######## ##.######","#............##............#","#.####.#####.##.#####.####.#","#.####.#####.##.#####.####.#","#o..##.......  .......##..o#","###.##.##.########.##.##.###","###.##.##.########.##.##.###","#......##....##....##......#","#.##########.##.##########.#","#.##########.##.##########.#","#..........................#","############################"]}];

  var PAC_START = { x: 13, y: 23 };
  var HOUSE = { x1: 11, x2: 16, y1: 13, y2: 15 };
  var DOOR_ROW = 12;
  var HOUSE_DOORS = [12, 15];       // dos salidas para los fantasmas
  var FRUIT_TILE = { x: 13, y: 17 };
  var START_LIVES = 3;
  var BEST_KEY = 'mspacman.best';

  var DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  var GHOSTS = [
    { name: 'Blinky', color: '#ff0000', start: { x: 13, y: 11 }, door: 12, corner: { x: 25, y: 1 }, release: 0 },
    { name: 'Pinky', color: '#ffb8ff', start: { x: 13, y: 14 }, door: 15, corner: { x: 2, y: 1 }, release: 1.2 },
    { name: 'Inky', color: '#00ffff', start: { x: 11, y: 14 }, door: 12, corner: { x: 25, y: 29 }, release: 3.4 },
    { name: 'Clyde', color: '#ffb851', start: { x: 16, y: 14 }, door: 15, corner: { x: 2, y: 29 }, release: 6.2 }
  ];

  // frutas por nivel: [nombre, puntos]
  var FRUITS = [
    { id: 'cherry', name: 'cereza', points: 100 },
    { id: 'strawberry', name: 'frutilla', points: 200 },
    { id: 'orange', name: 'naranja', points: 500 },
    { id: 'pretzel', name: 'galletita', points: 700 },
    { id: 'apple', name: 'manzana', points: 1000 },
    { id: 'pear', name: 'pera', points: 2000 },
    { id: 'banana', name: 'banana', points: 5000 }
  ];

  // scatter / chase: segundos por fase
  var MODES = [
    { kind: 'scatter', time: 7 },
    { kind: 'chase', time: 20 },
    { kind: 'scatter', time: 7 },
    { kind: 'chase', time: 20 },
    { kind: 'scatter', time: 5 },
    { kind: 'chase', time: 20 },
    { kind: 'scatter', time: 5 },
    { kind: 'chase', time: Infinity }
  ];

  var canvas = document.getElementById('pmCanvas');
  var ctx = canvas.getContext('2d');
  var scoreEl = document.getElementById('pmScore');
  var levelEl = document.getElementById('pmLevel');
  var livesEl = document.getElementById('pmLives');
  var bestEl = document.getElementById('pmBest');
  var fruitEl = document.getElementById('pmFruit');
  var overlay = document.getElementById('pmOverlay');
  var overlayTitle = document.getElementById('pmOverlayTitle');
  var overlayText = document.getElementById('pmOverlayText');
  var overlaySub = document.getElementById('pmOverlaySub');
  var startBtn = document.getElementById('pmStartBtn');
  var pauseBtn = document.getElementById('pmPauseBtn');
  var restartBtn = document.getElementById('pmRestartBtn');
  var logoEl = document.getElementById('pmLogo');
  var hintEl = document.getElementById('pmHint');

  var cell = 16;
  var dpr = 1;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var maze, dots, dotsLeft, dotsEaten;
  var pac, ghosts, score, level, lives, best, state, readyTimer, deathTimer, clearTimer;
  var frightUntil, frightTotal, ghostCombo, modeIndex, modeUntil, fruit, fruitTimer;
  var elapsed, rafId, running, lastFrame;

  // ---------- helpers de grilla ----------
  function wrapX(x) {
    if (x < 0) return COLS - 1;
    if (x >= COLS) return 0;
    return x;
  }

  function tileAt(x, y) {
    if (y < 0 || y >= ROWS) return '#';
    return maze[y][wrapX(x)];
  }

  // Ms. Pac-Man camina por puntos y pasillos; la puerta y el afuera no.
  function walkable(x, y) {
    var c = tileAt(x, y);
    return c !== '#' && c !== 'X' && c !== '-';
  }

  // Los fantasmas además pasan por la puerta de su casa.
  function ghostWalkable(x, y) {
    var c = tileAt(x, y);
    return c !== '#' && c !== 'X';
  }

  function inHouse(g) {
    return g.tx >= HOUSE.x1 && g.tx <= HOUSE.x2 && g.ty >= HOUSE.y1 && g.ty <= HOUSE.y2;
  }

  function pos(e) {
    return { x: e.tx + e.dir.x * e.prog, y: e.ty + e.dir.y * e.prog };
  }

  function fruitOfLevel(lv) {
    return FRUITS[Math.min(lv - 1, FRUITS.length - 1)];
  }

  function frightDuration() {
    return Math.max(2, 7 - (level - 1) * 0.45);
  }

  function pacSpeed() {
    return Math.min(9.6, 7.4 + (level - 1) * 0.14) * GAME_SPEED;
  }

  function ghostSpeed(g) {
    if (g.state === 'eaten') return 13 * GAME_SPEED;
    if (g.state === 'frightened') return 4.4 * GAME_SPEED;
    return Math.min(9.7, 7 + (level - 1) * 0.17) * GAME_SPEED;
  }

  // ---------- carga de nivel ----------
  function loadMaze(index) {
    var m = MAZES[index % MAZES.length];
    maze = m.grid.map(function (row) { return row.split(''); });
    dots = [];
    dotsLeft = 0;
    dotsEaten = 0;
    for (var y = 0; y < ROWS; y++) {
      var line = [];
      for (var x = 0; x < COLS; x++) {
        var c = maze[y][x];
        var v = c === '.' ? 1 : c === 'o' ? 2 : 0;
        line.push(v);
        if (v) dotsLeft++;
      }
      dots.push(line);
    }
  }

  function newEntity(x, y, dir) {
    return { tx: x, ty: y, dir: dir, prog: 0, blocked: false };
  }

  function makePac() {
    pac = newEntity(PAC_START.x, PAC_START.y, DIRS.left);
    pac.want = DIRS.left;
    pac.mouth = 0;
    pac.alive = true;
  }

  function makeGhosts() {
    ghosts = GHOSTS.map(function (def, i) {
      var g = newEntity(def.start.x, def.start.y, i === 0 ? DIRS.left : DIRS.up);
      g.name = def.name;
      g.color = def.color;
      g.corner = def.corner;
      g.door = def.door;
      g.releaseAt = def.release;
      g.home = { x: def.start.x, y: def.start.y };
      g.state = i === 0 ? 'normal' : 'house';
      g.bob = 0;
      g.frightened = false;
      return g;
    });
  }

  function resetPositions() {
    makePac();
    makeGhosts();
    frightUntil = 0;
    ghostCombo = 0;
    modeIndex = 0;
    modeUntil = MODES[0].time * 1000;
    fruit = null;
    fruitTimer = 0;
  }

  function startLevel() {
    loadMaze(level - 1);
    resetPositions();
    elapsed = 0;
    setState('ready');
    readyTimer = 1.5;
    updateHud();
    drawFruitIcon();
  }

  var bestBefore = 0;

  function newGame() {
    bestBefore = best;
    score = 0;
    level = 1;
    lives = START_LIVES;
    updateHud();
    startLevel();
  }

  function nextLevel() {
    level++;
    startLevel();
  }

  // ---------- avance sobre la grilla ----------
  // prog va de 0 (centro del tile) a 1 (centro del tile siguiente).
  function advance(e, dist, atTile) {
    var guard = 0;
    while (dist > 0 && guard++ < 16) {
      var remain = 1 - e.prog;
      if (dist < remain) {
        e.prog += dist;
        return;
      }
      dist -= remain;
      e.tx = wrapX(e.tx + e.dir.x);
      e.ty += e.dir.y;
      e.prog = 0;
      atTile(e);
      if (e.blocked) return;
    }
  }

  function reverse(e) {
    if (!e.dir.x && !e.dir.y) return;
    e.tx = wrapX(e.tx + e.dir.x);
    e.ty += e.dir.y;
    e.prog = 1 - e.prog;
    e.dir = { x: -e.dir.x, y: -e.dir.y };
  }

  function sameDir(a, b) {
    return a && b && a.x === b.x && a.y === b.y;
  }

  // ---------- Ms. Pac-Man ----------
  function pacAtTile() {
    var want = pac.want;
    if (want && walkable(pac.tx + want.x, pac.ty + want.y)) {
      pac.dir = want;
      pac.blocked = false;
      return;
    }
    if (!walkable(pac.tx + pac.dir.x, pac.ty + pac.dir.y)) {
      pac.blocked = true;
    }
  }

  function updatePac(dt) {
    // cambio de sentido en el mismo lugar, como el original
    if (pac.want && pac.want.x === -pac.dir.x && pac.want.y === -pac.dir.y && (pac.want.x || pac.want.y)) {
      reverse(pac);
      pac.blocked = false;
    }
    if (pac.blocked) {
      if (pac.want && walkable(pac.tx + pac.want.x, pac.ty + pac.want.y)) {
        pac.dir = pac.want;
        pac.blocked = false;
      } else {
        return;
      }
    }
    var dist = pacSpeed() * dt;
    advance(pac, dist, pacAtTile);
    pac.mouth += dt * 14;
    var here = pos(pac);
    eatAt(wrapX(Math.round(here.x)), Math.round(here.y));
    checkFruit();
  }

  function eatAt(x, y) {
    var v = dots[y][x];
    if (!v) return;
    dots[y][x] = 0;
    dotsLeft--;
    dotsEaten++;
    if (v === 1) {
      addScore(10);
    } else {
      addScore(50);
      frighten();
    }
    if (dotsEaten === 70 || dotsEaten === 170) spawnFruit();
    if (dotsLeft === 0) {
      setState('clear');
      clearTimer = 1.7;
    }
  }

  function addScore(points) {
    score += points;
    if (score > best) {
      best = score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* sin storage */ }
    }
    updateHud();
  }

  function frighten() {
    frightTotal = frightDuration();
    frightUntil = elapsed + frightTotal * 1000;
    ghostCombo = 0;
    for (var i = 0; i < ghosts.length; i++) {
      var g = ghosts[i];
      if (g.state === 'eaten' || g.state === 'house' || g.state === 'leaving') continue;
      if (!sameDir(g.dir, DIRS.up) && !sameDir(g.dir, DIRS.down) && !sameDir(g.dir, DIRS.left) && !sameDir(g.dir, DIRS.right)) continue;
      g.state = 'frightened';
      reverse(g);
    }
  }

  function spawnFruit() {
    fruit = fruitOfLevel(level);
    fruitTimer = 9;
    drawFruitIcon();
  }

  function checkFruit() {
    if (!fruit) return;
    var p = pos(pac);
    if (Math.abs(p.x - FRUIT_TILE.x) < 0.7 && Math.abs(p.y - FRUIT_TILE.y) < 0.7) {
      addScore(fruit.points);
      fruit = null;
    }
  }

  // ---------- fantasmas ----------
  function ghostTarget(g) {
    var p = pos(pac);
    var ptile = { x: Math.round(p.x), y: Math.round(p.y) };
    var mode = (MODES[modeIndex] || MODES[MODES.length - 1]).kind;
    if (mode === 'scatter' && g.state !== 'eaten') return g.corner;

    if (g.name === 'Blinky') return ptile;

    if (g.name === 'Pinky') {
      return { x: ptile.x + pac.dir.x * 4, y: ptile.y + pac.dir.y * 4 };
    }
    if (g.name === 'Inky') {
      var blinky = ghosts[0];
      var bx = blinky.tx + blinky.dir.x * 2;
      var by = blinky.ty + blinky.dir.y * 2;
      var px = ptile.x + pac.dir.x * 2;
      var py = ptile.y + pac.dir.y * 2;
      return { x: px * 2 - bx, y: py * 2 - by };
    }
    // Clyde: se acerca hasta 8 tiles y después se va a su rincón
    var dx = ptile.x - g.tx;
    var dy = ptile.y - g.ty;
    if (dx * dx + dy * dy > 64) return ptile;
    return g.corner;
  }

  function ghostAtTile(g) {
    var reverseDir = { x: -g.dir.x, y: -g.dir.y };
    var opts = [];
    var keys = ['up', 'left', 'down', 'right'];
    for (var i = 0; i < keys.length; i++) {
      var d = DIRS[keys[i]];
      if (sameDir(d, reverseDir)) continue;
      if (!ghostWalkable(g.tx + d.x, g.ty + d.y)) continue;
      // la puerta de la casa es solo para el que vuelve comido
      if (tileAt(g.tx + d.x, g.ty + d.y) === '-' && g.state !== 'eaten' && g.state !== 'returning') continue;
      opts.push(d);
    }
    if (!opts.length) {
      g.dir = reverseDir;
      return;
    }
    if (g.state === 'frightened') {
      g.dir = opts[Math.floor(Math.random() * opts.length)];
      return;
    }
    var target = g.state === 'eaten' ? { x: 13, y: 11 } : ghostTarget(g);
    var best = opts[0];
    var bestDist = Infinity;
    for (var j = 0; j < opts.length; j++) {
      var nx = wrapX(g.tx + opts[j].x);
      var ny = g.ty + opts[j].y;
      var dist = (nx - target.x) * (nx - target.x) + (ny - target.y) * (ny - target.y);
      if (dist < bestDist) { bestDist = dist; best = opts[j]; }
    }
    g.dir = best;
  }

  function updateGhost(g, dt) {
    if (g.state === 'house') {
      g.bob += dt * 6;
      g.releaseAt -= dt;
      // se acomoda en la columna de su puerta y sale
      if (g.releaseAt <= 0) g.state = 'leaving';
      return;
    }

    if (g.state === 'leaving') {
      var sp = ghostSpeed(g) * dt;
      if (g.ty >= HOUSE.y1 && g.tx !== g.door) {
        // dentro de la casa: primero se corre a la columna de su puerta
        var hx = g.door > g.tx ? 1 : -1;
        var nx = g.tx + hx * sp;
        g.tx = hx > 0 ? Math.min(g.door, nx) : Math.max(g.door, nx);
      } else {
        g.ty = Math.max(11, g.ty - sp);
      }
      g.prog = 0;
      if (g.ty <= 11) {
        g.ty = 11;
        g.tx = g.door;
        g.prog = 0;
        g.dir = DIRS.left;
        g.state = 'normal';
      }
      return;
    }

    if (g.state === 'returning') {
      // baja por la puerta hasta el centro de la casa
      g.ty = Math.min(14, g.ty + dt * 9 * GAME_SPEED);
      g.prog = 0;
      if (g.ty >= 14) {
        g.ty = 14;
        g.state = 'house';
        g.releaseAt = 0.8;
        g.dir = DIRS.up;
      }
      return;
    }

    if (g.state === 'eaten') {
      var gp = pos(g);
      if (Math.abs(gp.x - 13) < 0.6 && Math.abs(gp.y - 11) < 0.6) {
        g.tx = 13;
        g.ty = 11;
        g.prog = 0;
        g.dir = DIRS.down;
        g.state = 'returning';
        return;
      }
    }

    var dist = ghostSpeed(g) * dt;
    advance(g, dist, ghostAtTile);
  }

  function updateModes() {
    if (elapsed > modeUntil && modeIndex < MODES.length - 1) {
      modeIndex++;
      modeUntil = elapsed + MODES[modeIndex].time * 1000;
      for (var i = 0; i < ghosts.length; i++) {
        var g = ghosts[i];
        if (g.state === 'normal' || g.state === 'frightened') reverse(g);
      }
    }
    if (frightUntil && elapsed > frightUntil) {
      frightUntil = 0;
      for (var j = 0; j < ghosts.length; j++) {
        if (ghosts[j].state === 'frightened') ghosts[j].state = 'normal';
      }
    }
  }

  // ---------- choques ----------
  function checkCollisions() {
    var p = pos(pac);
    for (var i = 0; i < ghosts.length; i++) {
      var g = ghosts[i];
      if (g.state === 'eaten' || g.state === 'returning' || g.state === 'house') continue;
      var q = g.state === 'leaving' ? { x: g.tx, y: g.ty } : pos(g);
      if (Math.abs(p.x - q.x) < 0.72 && Math.abs(p.y - q.y) < 0.72) {
        if (g.state === 'frightened') {
          ghostCombo = Math.min(4, ghostCombo + 1);
          addScore(200 * Math.pow(2, ghostCombo - 1));
          g.state = 'eaten';
          g.dir = { x: -g.dir.x, y: -g.dir.y };
          return;
        }
        loseLife();
        return;
      }
    }
  }

  function loseLife() {
    setState('dying');
    deathTimer = 1.8;
    pac.alive = false;
  }

  function afterDeath() {
    lives--;
    updateHud();
    if (lives <= 0) {
      setState('over');
      var record = score > bestBefore && score > 0;
      showOverlay('Game Over', 'Puntaje: ' + score + ' · Nivel: ' + level + (record ? ' — ¡Récord!' : ''), 'Jugar de nuevo');
      return;
    }
    resetPositions();
    setState('ready');
    readyTimer = 1.4;
  }

  // ---------- estado y HUD ----------
  function setState(next) {
    state = next;
    document.body.setAttribute('data-pm-state', next);
    if (pauseBtn) pauseBtn.textContent = next === 'paused' ? 'Seguir' : 'Pausa';
  }

  function updateHud() {
    scoreEl.textContent = String(score);
    levelEl.textContent = String(level);
    var marks = '';
    for (var i = 0; i < Math.max(0, lives); i++) marks += '●';
    livesEl.textContent = marks || '—';
    bestEl.textContent = String(best);
  }

  function showOverlay(title, text, button) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlaySub.hidden = title !== 'MS. PAC-MAN';
    startBtn.textContent = button;
    overlay.hidden = false;
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  function start() {
    if (state === 'over') {
      newGame();
      hideOverlay();
      return;
    }
    if (state === 'paused') {
      hideOverlay();
      setState('playing');
      return;
    }
    if (state === 'idle') startLevel();   // deja el juego en 'ready'
    hideOverlay();
  }

  var pausedAt = 0;
  var swallowClick = false;

  function pause() {
    if (state === 'playing') {
      pausedAt = nowMs();
      setState('paused');
      showOverlay('Pausa', 'El juego está detenido.', 'Seguir');
    } else if (state === 'paused') {
      hideOverlay();
      setState('playing');
    }
  }

  function restart() {
    newGame();
    hideOverlay();
    setState('playing');
  }

  // ---------- dibujo ----------
  function setupCanvas() {
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(COLS * cell * dpr);
    canvas.height = Math.round(ROWS * cell * dpr);
    canvas.style.width = (COLS * cell) + 'px';
    canvas.style.height = (ROWS * cell) + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function fit() {
    if (!canvas) return;
    var pad = 8;
    var availW = (canvas.parentElement.clientWidth || window.innerWidth) - pad * 2;
    var chrome = 0;
    var mainEl = document.getElementById('game-pacman');
    if (mainEl) {
      var board = canvas.parentElement;
      chrome = mainEl.getBoundingClientRect().height - board.getBoundingClientRect().height;
    }
    if (chrome <= 0) chrome = 150;
    var availH = window.innerHeight - chrome - 16;
    var c = Math.floor(Math.min(availW / COLS, availH / ROWS, 24));
    cell = Math.max(7, c);
    setupCanvas();
    render();
  }

  function drawMaze() {
    var w = COLS * cell;
    var h = ROWS * cell;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#04060f';
    ctx.fillRect(0, 0, w, h);

    var lw = Math.max(1.2, cell * 0.14);
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2f4bff';
    ctx.fillStyle = 'rgba(24, 40, 120, 0.30)';

    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var c = maze[y][x];
        if (c === 'X') continue;
        var px = x * cell;
        var py = y * cell;
        if (c === '-') {
          ctx.strokeStyle = '#ffb8ff';
          ctx.beginPath();
          ctx.moveTo(px, py + cell / 2);
          ctx.lineTo(px + cell, py + cell / 2);
          ctx.stroke();
          ctx.strokeStyle = '#2f4bff';
          continue;
        }
        if (c !== '#') continue;
        ctx.fillRect(px, py, cell, cell);
        ctx.beginPath();
        if (y === 0 || maze[y - 1][x] !== '#') { ctx.moveTo(px, py + lw / 2); ctx.lineTo(px + cell, py + lw / 2); }
        if (y === ROWS - 1 || maze[y + 1][x] !== '#') { ctx.moveTo(px, py + cell - lw / 2); ctx.lineTo(px + cell, py + cell - lw / 2); }
        if (x === 0 || maze[y][x - 1] !== '#') { ctx.moveTo(px + lw / 2, py); ctx.lineTo(px + lw / 2, py + cell); }
        if (x === COLS - 1 || maze[y][x + 1] !== '#') { ctx.moveTo(px + cell - lw / 2, py); ctx.lineTo(px + cell - lw / 2, py + cell); }
        ctx.stroke();
      }
    }
  }

  function drawDots(t) {
    var pulse = 0.55 + 0.45 * Math.abs(Math.sin(t / 260));
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var v = dots[y][x];
        if (!v) continue;
        var cx = (x + 0.5) * cell;
        var cy = (y + 0.5) * cell;
        ctx.beginPath();
        if (v === 1) {
          ctx.fillStyle = '#ffd9a8';
          ctx.arc(cx, cy, Math.max(1, cell * 0.09), 0, Math.PI * 2);
        } else {
          ctx.fillStyle = '#ffe6c0';
          ctx.globalAlpha = 0.55 + 0.45 * pulse;
          ctx.arc(cx, cy, Math.max(2, cell * 0.3), 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawPac(t) {
    if (!pac) return;
    var p = pos(pac);
    var cx = (p.x + 0.5) * cell;
    var cy = (p.y + 0.5) * cell;
    var r = cell * 0.47;
    var deathK = Math.max(0, Math.min(1, deathTimer / 1.8));
    var mouth = state === 'dying' ? 0.97 - 0.8 * deathK : 0.12 + 0.5 * Math.abs(Math.sin(pac.mouth));
    var angle = Math.atan2(pac.dir.y, pac.dir.x);
    if (!pac.dir.x && !pac.dir.y) angle = 0;

    ctx.save();
    ctx.translate(cx, cy);
    if (state === 'dying') {
      ctx.globalAlpha = Math.min(1, deathK * 1.8);
      ctx.rotate((1 - deathK) * Math.PI * 1.6);
      r *= 0.3 + 0.7 * deathK;
    }
    ctx.rotate(angle);

    // cuerpo amarillo con la boca abierta
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, mouth * Math.PI, Math.PI * 2 - mouth * Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#ffe600';
    ctx.fill();

    // ojo
    ctx.beginPath();
    ctx.fillStyle = '#20180a';
    ctx.arc(r * 0.08, -r * 0.42, Math.max(1, r * 0.17), 0, Math.PI * 2);
    ctx.fill();

    // labios rojos en los bordes de la boca
    var lipR = r * 0.86;
    ctx.fillStyle = '#ff2d55';
    var a1 = mouth * Math.PI;
    var a2 = -mouth * Math.PI;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a1) * lipR, Math.sin(a1) * lipR, r * 0.24, r * 0.13, a1, 0, Math.PI * 2);
    ctx.ellipse(Math.cos(a2) * lipR, Math.sin(a2) * lipR, r * 0.24, r * 0.13, a2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // el moño, siempre arriba de la cabeza
    ctx.save();
    ctx.translate(cx, cy - r * 1.02);
    ctx.fillStyle = '#ff2d55';
    ctx.beginPath();
    ctx.moveTo(0, r * 0.22);
    ctx.lineTo(-r * 0.78, -r * 0.18);
    ctx.lineTo(-r * 0.5, -r * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, r * 0.22);
    ctx.lineTo(r * 0.78, -r * 0.18);
    ctx.lineTo(r * 0.5, -r * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, r * 0.02, Math.max(1, r * 0.18), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGhost(g, t) {
    var p = g.state === 'leaving' ? { x: g.tx, y: g.ty } : pos(g);
    var cx = (p.x + 0.5) * cell;
    var cy = (p.y + 0.5) * cell;
    if (g.state === 'house') cy += Math.sin(g.bob) * cell * 0.18;
    var r = cell * 0.46;
    var frightened = g.state === 'frightened';
    var blinking = frightened && frightUntil - elapsed < 2000 && Math.floor(t / 180) % 2 === 0;
    var eaten = g.state === 'eaten' || g.state === 'returning';

    if (!eaten) {
      ctx.beginPath();
      ctx.fillStyle = frightened ? (blinking ? '#f4f4ff' : '#2121de') : g.color;
      ctx.arc(cx, cy - r * 0.15, r, Math.PI, 0);
      ctx.lineTo(cx + r, cy + r * 0.75);
      var feet = 3;
      var step = (r * 2) / feet;
      for (var i = 0; i < feet; i++) {
        var x1 = cx + r - step * i;
        ctx.lineTo(x1 - step / 2, cy + r * 0.45);
        ctx.lineTo(x1 - step, cy + r * 0.75);
      }
      ctx.closePath();
      ctx.fill();
    }

    if (frightened && !eaten) {
      ctx.fillStyle = blinking ? '#2121de' : '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - r * 0.35, cy - r * 0.2, r * 0.16, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.35, cy - r * 0.2, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = blinking ? '#2121de' : '#ffffff';
      ctx.lineWidth = Math.max(1, cell * 0.09);
      ctx.beginPath();
      var my = cy + r * 0.3;
      ctx.moveTo(cx - r * 0.5, my);
      for (var k = 0; k < 4; k++) {
        ctx.lineTo(cx - r * 0.5 + (r * 0.25) * (k + 0.5), my + (k % 2 === 0 ? -r * 0.16 : r * 0.16));
      }
      ctx.lineTo(cx + r * 0.5, my);
      ctx.stroke();
      return;
    }

    // ojos
    var dx = g.dir.x;
    var dy = g.dir.y;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.34, cy - r * 0.2, r * 0.3, r * 0.36, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.34, cy - r * 0.2, r * 0.3, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1bff';
    ctx.beginPath();
    ctx.arc(cx - r * 0.34 + dx * r * 0.14, cy - r * 0.2 + dy * r * 0.16, r * 0.15, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.34 + dx * r * 0.14, cy - r * 0.2 + dy * r * 0.16, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFruitShape(c, x, y, size, id) {
    c.save();
    c.translate(x, y);
    var s = size;
    if (id === 'cherry') {
      c.fillStyle = '#ff1f3d';
      c.beginPath(); c.arc(-s * 0.22, s * 0.18, s * 0.28, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(s * 0.24, s * 0.24, s * 0.24, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#2fa84f'; c.lineWidth = Math.max(1, s * 0.1);
      c.beginPath(); c.moveTo(-s * 0.2, s * 0.05); c.quadraticCurveTo(0, -s * 0.5, s * 0.2, -s * 0.3); c.stroke();
    } else if (id === 'strawberry') {
      c.fillStyle = '#ff2b45';
      c.beginPath();
      c.moveTo(0, s * 0.55); c.quadraticCurveTo(-s * 0.55, s * 0.1, -s * 0.4, -s * 0.2);
      c.lineTo(s * 0.4, -s * 0.2); c.quadraticCurveTo(s * 0.55, s * 0.1, 0, s * 0.55);
      c.fill();
      c.fillStyle = '#39b54a';
      c.beginPath(); c.moveTo(0, -s * 0.42); c.lineTo(-s * 0.34, -s * 0.18); c.lineTo(s * 0.34, -s * 0.18); c.closePath(); c.fill();
    } else if (id === 'orange') {
      c.fillStyle = '#ff9f1c';
      c.beginPath(); c.arc(0, s * 0.1, s * 0.42, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#39b54a';
      c.beginPath(); c.ellipse(s * 0.16, -s * 0.34, s * 0.22, s * 0.1, -0.6, 0, Math.PI * 2); c.fill();
    } else if (id === 'apple') {
      c.fillStyle = '#e8283c';
      c.beginPath(); c.arc(-s * 0.16, s * 0.12, s * 0.32, 0, Math.PI * 2); c.arc(s * 0.16, s * 0.12, s * 0.32, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#6b3b16'; c.lineWidth = Math.max(1, s * 0.09);
      c.beginPath(); c.moveTo(0, -s * 0.16); c.lineTo(s * 0.06, -s * 0.48); c.stroke();
      c.fillStyle = '#39b54a';
      c.beginPath(); c.ellipse(s * 0.24, -s * 0.4, s * 0.18, s * 0.09, -0.5, 0, Math.PI * 2); c.fill();
    } else if (id === 'pear') {
      c.fillStyle = '#b6e02a';
      c.beginPath(); c.arc(0, s * 0.22, s * 0.3, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(0, -s * 0.12, s * 0.2, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#6b3b16'; c.lineWidth = Math.max(1, s * 0.08);
      c.beginPath(); c.moveTo(0, -s * 0.28); c.lineTo(s * 0.04, -s * 0.5); c.stroke();
    } else if (id === 'banana') {
      c.strokeStyle = '#ffd93b'; c.lineWidth = Math.max(2, s * 0.26); c.lineCap = 'round';
      c.beginPath(); c.arc(0, s * 0.06, s * 0.34, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    } else if (id === 'pretzel') {
      c.strokeStyle = '#b26a2c'; c.lineWidth = Math.max(2, s * 0.2);
      c.beginPath(); c.arc(0, s * 0.06, s * 0.32, Math.PI * 0.2, Math.PI * 1.8); c.stroke();
      c.fillStyle = '#f2f2f2';
      c.beginPath(); c.arc(-s * 0.16, -s * 0.2, Math.max(0.8, s * 0.05), 0, Math.PI * 2);
      c.arc(s * 0.2, s * 0.1, Math.max(0.8, s * 0.05), 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  function drawFruitIcon() {
    if (!fruitEl) return;
    var c2 = fruitEl.getContext('2d');
    var size = fruitEl.width;
    c2.clearRect(0, 0, size, size);
    drawFruitShape(c2, size / 2, size / 2, size * 0.85, fruitOfLevel(level).id);
  }

  function drawCenterText(text, color, sizeFactor) {
    ctx.save();
    ctx.font = '700 ' + Math.round(cell * (sizeFactor || 1.1)) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, COLS * cell / 2, 17.4 * cell);
    ctx.restore();
  }

  function render() {
    if (!ctx || !maze) return;
    var t = elapsed;
    drawMaze();
    drawDots(t);
    if (fruit) drawFruitShape(ctx, (FRUIT_TILE.x + 0.5) * cell, (FRUIT_TILE.y + 0.5) * cell, cell * 1.1, fruit.id);
    if (ghosts) for (var i = 0; i < ghosts.length; i++) drawGhost(ghosts[i], t);
    drawPac(t);
    if (state === 'ready') drawCenterText('¡LISTA!', '#ffe600', 1.0);
    if (state === 'clear') drawCenterText('NIVEL ' + level, '#8fe3ff', 1.0);
  }

  // ---------- bucle ----------
  function update(dt) {
    if (state === 'playing') {
      elapsed += dt * 1000;
      updateModes();
      updatePac(dt);
      for (var i = 0; i < ghosts.length; i++) updateGhost(ghosts[i], dt);
      if (state === 'playing') checkCollisions();
      if (fruit) {
        fruitTimer -= dt;
        if (fruitTimer <= 0) fruit = null;
      }
      if (state === 'playing' && dotsLeft === 0) {
        setState('clear');
        clearTimer = 1.7;
      }
    } else if (state === 'ready') {
      readyTimer -= dt;
      if (readyTimer <= 0) setState('playing');
    } else if (state === 'dying') {
      deathTimer -= dt;
      if (deathTimer <= 0) afterDeath();
    } else if (state === 'clear') {
      clearTimer -= dt;
      if (clearTimer <= 0) nextLevel();
    }
  }

  function loop(now) {
    if (!looping) return;
    rafId = requestAnimationFrame(loop);
    if (!lastFrame) lastFrame = now;
    var dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (state === 'idle' || state === 'paused' || state === 'over') {
      render();
      return;
    }
    update(dt);
    render();
  }

  // ---------- controles ----------
  function setWant(name) {
    if (!DIRS[name]) return;
    pac.want = DIRS[name];
    if (state === 'idle' || state === 'paused') return;
  }

  var KEYMAP = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    a: 'left', d: 'right', w: 'up', s: 'down',
    A: 'left', D: 'right', W: 'up', S: 'down'
  };

  function onKeyDown(e) {
    if (document.body.getAttribute('data-game') !== 'pacman') return;
    var dir = KEYMAP[e.key];
    if (dir) {
      e.preventDefault();
      setWant(dir);
      return;
    }
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'Spacebar') {
      e.preventDefault();
      if (state === 'idle' || state === 'over') start();
      else if (state === 'paused') pause();
      return;
    }
    if (e.key === 'p' || e.key === 'P') {
      if (state === 'playing' || state === 'paused') pause();
      return;
    }
    if (e.key === 'r' || e.key === 'R') restart();
  }

  // Arrastrar el dedo: la dirección sale del sentido del arrastre, y se puede
  // corregir sin levantar el dedo. Un toque sin movimiento pone pausa.
  var GESTURE_STEP = 16;
  var TAP_SLOP = 12;
  var TAP_MS = 320;
  var touch = null;

  function nowMs() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  function screenPoint(e) {
    return { x: e.clientX, y: e.clientY };
  }

  function onPointerDown(e) {
    if (!visible || document.body.getAttribute('data-game') !== 'pacman') return;
    if (touch) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var target = e.target && e.target.nodeType === 1 ? e.target : e.target && e.target.parentElement;
    if (target && target.closest && target.closest('button, a, input, select, textarea, [role="button"], [role="tab"], [contenteditable="true"]')) return;
    var p = screenPoint(e);
    var captureTarget = target && typeof target.setPointerCapture === 'function' ? target : null;
    touch = { id: e.pointerId, x0: p.x, y0: p.y, ax: p.x, ay: p.y, t0: nowMs(), moved: false, captureTarget: captureTarget };
    try { if (captureTarget) captureTarget.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!touch || e.pointerId !== touch.id) return;
    if (!visible || document.body.getAttribute('data-game') !== 'pacman') { touch = null; return; }
    e.preventDefault();
    var p = screenPoint(e);
    var dx = p.x - touch.ax;
    var dy = p.y - touch.ay;
    if (Math.abs(dx) < GESTURE_STEP && Math.abs(dy) < GESTURE_STEP) return;
    touch.moved = true;
    if (Math.abs(dx) > Math.abs(dy)) setWant(dx > 0 ? 'right' : 'left');
    else setWant(dy > 0 ? 'down' : 'up');
    touch.ax = p.x;
    touch.ay = p.y;
  }

  function onPointerUp(e) {
    if (!touch || e.pointerId !== touch.id) return;
    var activeTouch = touch;
    var p = screenPoint(e);
    var dx = p.x - activeTouch.x0;
    var dy = p.y - activeTouch.y0;
    var dt = nowMs() - activeTouch.t0;
    var tap = !activeTouch.moved && Math.abs(dx) <= TAP_SLOP && Math.abs(dy) <= TAP_SLOP && dt <= TAP_MS;
    touch = null;
    try { if (activeTouch.captureTarget) activeTouch.captureTarget.releasePointerCapture(e.pointerId); } catch (err) { /* nada */ }
    if (!visible || document.body.getAttribute('data-game') !== 'pacman') return;
    if (tap) {
      if (state === 'playing') {
        pause();
        swallowClick = true;   // el click que sigue a este toque no reanuda
      } else if (state === 'paused') {
        pause();
      } else if (state === 'idle' || state === 'over') {
        start();
      }
    }
  }

  function onPointerCancel(e) {
    if (touch && e.pointerId === touch.id) touch = null;
  }

  function bindInput() {
    document.addEventListener('keydown', onKeyDown);
    if (!document.getElementById('pmGestureStyle')) {
      var gestureStyle = document.createElement('style');
      gestureStyle.id = 'pmGestureStyle';
      gestureStyle.textContent = 'body[data-game="pacman"] { touch-action: none; }';
      document.head.appendChild(gestureStyle);
    }
    if (window.PointerEvent) {
      document.addEventListener('pointerdown', onPointerDown, { passive: false, capture: true });
      document.addEventListener('pointermove', onPointerMove, { passive: false, capture: true });
      document.addEventListener('pointerup', onPointerUp, true);
      document.addEventListener('pointercancel', onPointerCancel, true);
      document.addEventListener('lostpointercapture', onPointerCancel, true);
    }
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    startBtn.addEventListener('click', function () {
      if (state === 'paused') pause();
      else if (state === 'over') { newGame(); hideOverlay(); setState('playing'); }
      else start();
    });
    if (pauseBtn) pauseBtn.addEventListener('click', function () {
      if (state === 'playing' || state === 'paused') pause();
    });
    // tocar el cartel de pausa (fuera del botón) también sigue el juego
    overlay.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      // el click que el navegador dispara justo después del toque que pausó no reanuda
      if (swallowClick) { swallowClick = false; return; }
      if (state === 'paused') pause();
    });
    if (restartBtn) restartBtn.addEventListener('click', restart);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state === 'playing') pause();
    });
    var fitPending = false;
    window.addEventListener('resize', function () {
      if (fitPending) return;
      fitPending = true;
      requestAnimationFrame(function () { fitPending = false; if (visible) fit(); });
    });
    window.addEventListener('orientationchange', function () { if (visible) fit(); });
  }

  // ---------- pantalla de presentación ----------

  function drawLogo() {
    if (!logoEl) return;
    var c = logoEl.getContext('2d');
    var W = logoEl.width;
    var H = logoEl.height;
    c.clearRect(0, 0, W, H);
    var r = H * 0.3;

    // Ms. Pac-Man
    c.save();
    c.translate(W * 0.24, H * 0.55);
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r, Math.PI * 0.22, Math.PI * 1.78);
    c.closePath();
    c.fillStyle = '#ffe600';
    c.fill();
    c.beginPath();
    c.fillStyle = '#ff2d55';
    c.ellipse(r * 0.34, -r * 0.3, r * 0.2, r * 0.12, -0.5, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.fillStyle = '#1a1200';
    c.arc(r * 0.02, -r * 0.45, r * 0.12, 0, Math.PI * 2);
    c.fill();
    c.translate(0, -r * 0.86);
    c.fillStyle = '#ff2d55';
    c.beginPath();
    c.moveTo(0, r * 0.24); c.lineTo(-r * 0.62, -r * 0.1); c.lineTo(-r * 0.42, -r * 0.44);
    c.closePath(); c.fill();
    c.beginPath();
    c.moveTo(0, r * 0.24); c.lineTo(r * 0.62, -r * 0.1); c.lineTo(r * 0.42, -r * 0.44);
    c.closePath(); c.fill();
    c.beginPath(); c.arc(0, r * 0.06, r * 0.16, 0, Math.PI * 2); c.fill();
    c.restore();

    // Blinky
    c.save();
    c.translate(W * 0.5, H * 0.58);
    c.fillStyle = '#ff0000';
    c.beginPath();
    c.arc(0, -r * 0.15, r, Math.PI, 0);
    c.lineTo(r, r * 0.75);
    for (var i = 0; i < 3; i++) {
      var step = (r * 2) / 3;
      c.lineTo(r - step * i - step / 2, r * 0.45);
      c.lineTo(r - step * i - step, r * 0.75);
    }
    c.closePath();
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(-r * 0.34, -r * 0.2, r * 0.3, r * 0.36, 0, 0, Math.PI * 2);
    c.ellipse(r * 0.34, -r * 0.2, r * 0.3, r * 0.36, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1b1bff';
    c.beginPath();
    c.arc(-r * 0.28, -r * 0.2, r * 0.15, 0, Math.PI * 2);
    c.arc(r * 0.4, -r * 0.2, r * 0.15, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Pinky
    c.save();
    c.translate(W * 0.74, H * 0.58);
    c.fillStyle = '#ffb8ff';
    c.beginPath();
    c.arc(0, -r * 0.15, r, Math.PI, 0);
    c.lineTo(r, r * 0.75);
    for (var j = 0; j < 3; j++) {
      var st = (r * 2) / 3;
      c.lineTo(r - st * j - st / 2, r * 0.45);
      c.lineTo(r - st * j - st, r * 0.75);
    }
    c.closePath();
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(-r * 0.34, -r * 0.2, r * 0.3, r * 0.36, 0, 0, Math.PI * 2);
    c.ellipse(r * 0.34, -r * 0.2, r * 0.3, r * 0.36, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1b1bff';
    c.beginPath();
    c.arc(-r * 0.4, -r * 0.2, r * 0.15, 0, Math.PI * 2);
    c.arc(r * 0.28, -r * 0.2, r * 0.15, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // ---------- arranque ----------
  var visible = false;
  var looping = false;

  function show() {
    visible = true;
    fit();
    if (!looping) {
      looping = true;
      lastFrame = 0;
      rafId = requestAnimationFrame(loop);
    }
  }

  function hide() {
    visible = false;
    looping = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    if (state === 'playing') pause();
  }

  function init() {
    best = Number((function () {
      try { return localStorage.getItem(BEST_KEY) || 0; } catch (e) { return 0; }
    })());
    score = 0;
    level = 1;
    lives = START_LIVES;
    loadMaze(0);
    resetPositions();
    elapsed = 0;
    setupCanvas();
    updateHud();
    drawFruitIcon();
    drawLogo();
    setState('idle');
    render();
    showOverlay('MS. PAC-MAN', 'Comé todos los puntos y esquivá a los cuatro fantasmas. Las píldoras grandes los asustan y te dejan comerlos.', 'Jugar');
    bindInput();
    fit();
  }

  if (canvas && canvas.getContext) {
    init();
  }

  // API para las pruebas automatizadas y para el selector de juegos
  window.MsPacman = {
    show: show,
    hide: hide,
    start: function () { hideOverlay(); setState('playing'); },
    pause: pause,
    restart: restart,
    fit: fit,
    get state() { return state; },
    get score() { return score; },
    get level() { return level; },
    get lives() { return lives; },
    get dotsLeft() { return dotsLeft; },
    get frightLeft() { return Math.max(0, frightUntil - elapsed); },
    get pac() { return { tx: pac.tx, ty: pac.ty, dir: pac.dir, want: pac.want, blocked: pac.blocked }; },
    get ghosts() {
      return ghosts.map(function (g) { return { name: g.name, state: g.state, tx: g.tx, ty: g.ty, dir: g.dir }; });
    },
    get fruit() { return fruit ? { id: fruit.id, points: fruit.points } : null; },
    get mazeName() { return MAZES[(level - 1) % MAZES.length].name; },
    setDir: setWant,
    placePac: function (x, y, dirName) {
      pac.tx = x; pac.ty = y; pac.prog = 0; pac.blocked = false;
      pac.dir = DIRS[dirName || 'left'];
      pac.want = pac.dir;
    },
    placeGhost: function (i, x, y, dirName, ghostState) {
      var g = ghosts[i];
      g.tx = x; g.ty = y; g.prog = 0;
      g.dir = DIRS[dirName || 'left'];
      g.state = ghostState || 'normal';
    },
    setGhostState: function (i, s) { ghosts[i].state = s; },
    frighten: frighten,
    clearDots: function (keepX, keepY) {
      for (var y = 0; y < ROWS; y++) {
        for (var x = 0; x < COLS; x++) {
          if (x === keepX && y === keepY) continue;
          if (dots[y][x]) { dots[y][x] = 0; dotsLeft--; }
        }
      }
    },
    eatAt: eatAt,
    addScore: addScore,
    spawnFruit: spawnFruit
  };
})();
