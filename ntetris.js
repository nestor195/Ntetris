/* Ntetris - Tetris clásico en JavaScript vanilla.
   El tablero y las piezas son elementos HTML (divs) con estilos en CSS. */
(function () {
  'use strict';

  var COLS = 10;
  var ROWS = 20;

  // Matrices de las 7 piezas clásicas.
  var SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
    L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
    O: [[1, 1], [1, 1]],
    S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
    T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
    Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]]
  };
  var TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

  var LINE_POINTS = { 1: 100, 2: 300, 3: 500, 4: 800 };
  var LEVEL_STEP = 1500;  // puntos por nivel
  var MAX_LEVEL = 12;
  var BASE_INTERVAL = 800; // ms por caída en nivel 1
  var HIGH_SCORE_KEY = 'ntetris.highscore';

  var boardEl = document.getElementById('board');
  var nextEl = document.getElementById('next');
  var levelEl = document.getElementById('level');
  var scoreEl = document.getElementById('score');
  var linesEl = document.getElementById('lines');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlayTitle');
  var overlayText = document.getElementById('overlayText');
  var startBtn = document.getElementById('startBtn');
  var pauseBtn = document.getElementById('pauseBtn');
  var restartBtn = document.getElementById('restartBtn');
  var levelTargetEl = document.getElementById('levelTarget');
  var progressEl = document.getElementById('progress');
  var progressFill = document.getElementById('progressFill');
  var levelUpEl = document.getElementById('levelUp');
  var levelUpTitle = document.getElementById('levelUpTitle');
  var levelUpBtn = document.getElementById('levelUpBtn');
  var dancersEl = document.getElementById('levelUpDancers');
  var dancersCtx = dancersEl && dancersEl.getContext ? dancersEl.getContext('2d') : null;

  // ---------- creación de la grilla ----------
  var cells = [];
  for (var i = 0; i < COLS * ROWS; i++) {
    var cell = document.createElement('div');
    cell.className = 'cell';
    boardEl.appendChild(cell);
    cells.push(cell);
  }

  var nextCells = [];
  for (var j = 0; j < 16; j++) {
    var ncell = document.createElement('div');
    ncell.className = 'cell';
    nextEl.appendChild(ncell);
    nextCells.push(ncell);
  }

  // ---------- estado ----------
  var grid, current, nextType, bag, score, lines, level, state, dropCounter, lastTime, rafId;
  // nivel recién alcanzado, a la espera de mostrar la pantalla de los bailarines
  var pendingLevel = 0;
  var levelUpTimer = null;
  var dancersRaf = 0;

  // Transición pendiente: se aplica a las celdas de la pieza en el próximo render.
  var pendingAnim = null;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function emptyGrid() {
    var g = [];
    for (var r = 0; r < ROWS; r++) {
      g.push(new Array(COLS).fill(null));
    }
    return g;
  }

  function refillBag() {
    bag = TYPES.slice();
    for (var k = bag.length - 1; k > 0; k--) {
      var n = Math.floor(Math.random() * (k + 1));
      var tmp = bag[k];
      bag[k] = bag[n];
      bag[n] = tmp;
    }
  }

  function nextFromBag() {
    if (!bag || bag.length === 0) refillBag();
    return bag.pop();
  }

  function cloneMatrix(m) {
    return m.map(function (row) { return row.slice(); });
  }

  function rotateMatrix(m, dir) {
    var size = m.length;
    var out = [];
    for (var r = 0; r < size; r++) {
      out.push(new Array(size).fill(0));
    }
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        if (dir < 0) out[size - 1 - x][y] = m[y][x];
        else out[x][size - 1 - y] = m[y][x];
      }
    }
    return out;
  }

  function spawn(type) {
    var matrix = cloneMatrix(SHAPES[type]);
    var width = matrix[0].length;
    // arranca arriba, centrada
    var x = Math.floor((COLS - width) / 2);
    var y = type === 'I' ? -1 : 0;
    current = { type: type, matrix: matrix, x: x, y: y };
    if (collides(matrix, x, y)) {
      gameOver();
    }
  }

  function collides(matrix, posX, posY) {
    for (var y = 0; y < matrix.length; y++) {
      for (var x = 0; x < matrix[y].length; x++) {
        if (!matrix[y][x]) continue;
        var boardX = posX + x;
        var boardY = posY + y;
        if (boardX < 0 || boardX >= COLS || boardY >= ROWS) return true;
        if (boardY < 0) continue;
        if (grid[boardY][boardX]) return true;
      }
    }
    return false;
  }

  function move(dx) {
    if (state !== 'playing') return false;
    if (!collides(current.matrix, current.x + dx, current.y)) {
      current.x += dx;
      pendingAnim = { kind: dx < 0 ? 'left' : 'right', dur: animDuration('move') };
      render();
      return true;
    }
    return false;
  }

  function rotate(dir) {
    if (state !== 'playing' || !current) return;
    dir = dir < 0 ? -1 : 1;
    var rotated = rotateMatrix(current.matrix, dir);
    var kicks = dir > 0 ? [0, -1, 1, -2, 2] : [0, 1, -1, 2, -2];
    var giro = { kind: 'rotate', dir: dir, dur: animDuration('rotate') };
    for (var i = 0; i < kicks.length; i++) {
      if (!collides(rotated, current.x + kicks[i], current.y)) {
        current.matrix = rotated;
        current.x += kicks[i];
        pendingAnim = giro;
        render();
        return;
      }
      // patada hacia arriba, útil contra el piso
      if (!collides(rotated, current.x + kicks[i], current.y - 1)) {
        current.matrix = rotated;
        current.x += kicks[i];
        current.y -= 1;
        pendingAnim = giro;
        render();
        return;
      }
    }
  }

  function stepDown() {
    if (collides(current.matrix, current.x, current.y + 1)) {
      lockPiece();
      return false;
    }
    current.y += 1;
    pendingAnim = { kind: 'down', dur: animDuration('down') };
    return true;
  }

  function softDrop() {
    if (state !== 'playing') return;
    if (stepDown()) {
      score += 1;
      updateStats();
    }
    dropCounter = 0;
    render();
  }

  function hardDrop() {
    if (state !== 'playing') return;
    var dropped = 0;
    while (!collides(current.matrix, current.x, current.y + 1)) {
      current.y += 1;
      dropped++;
    }
    score += dropped * 2;
    updateStats();
    lockPiece();
  }

  function lockPiece() {
    for (var y = 0; y < current.matrix.length; y++) {
      for (var x = 0; x < current.matrix[y].length; x++) {
        if (!current.matrix[y][x]) continue;
        var boardY = current.y + y;
        var boardX = current.x + x;
        if (boardY < 0) continue; // pieza que quedó arriba del todo
        grid[boardY][boardX] = current.type;
      }
    }
    clearLines();
    if (state !== 'playing') return;
    spawn(nextType);
    nextType = nextFromBag();
    renderNext();
    dropCounter = 0;
    render();
  }

  function clearLines() {
    var cleared = 0;
    for (var y = ROWS - 1; y >= 0; y--) {
      var full = true;
      for (var x = 0; x < COLS; x++) {
        if (!grid[y][x]) { full = false; break; }
      }
      if (full) {
        grid.splice(y, 1);
        grid.unshift(new Array(COLS).fill(null));
        cleared++;
        y++; // revisar la misma fila otra vez
      }
    }
    if (cleared > 0) {
      lines += cleared;
      score += (LINE_POINTS[cleared] || 0) * level;
      updateStats();
    }
  }

  function levelForScore(value) {
    return Math.min(MAX_LEVEL, 1 + Math.floor(value / LEVEL_STEP));
  }

  function dropInterval() {
    return Math.max(70, BASE_INTERVAL * Math.pow(0.84, level - 1));
  }

  function updateStats() {
    var newLevel = levelForScore(score);
    var subio = newLevel > level;
    level = newLevel;
    levelEl.textContent = String(level);
    scoreEl.textContent = String(score);
    linesEl.textContent = String(lines);
    boardEl.setAttribute('data-level', String(level));
    boardEl.style.setProperty('--level-glow', String(Math.min(12, (level - 1) * 1.2)));
    // el brillo del tablero crece con el nivel (se usa en CSS)
    document.querySelector('.board-wrap').style.setProperty('--glow', String(Math.min(30, (level - 1) * 3)));
    if (subio) {
      levelEl.classList.remove('bump');
      void levelEl.offsetWidth; // reinicia la animación
      levelEl.classList.add('bump');
      pendingLevel = level; // la pantalla de los bailarines sale en el próximo cuadro
    }
    updateLevelGoal(subio);
  }

  // Muestra el puntaje objetivo del nivel y cuánto falta para llegar.
  function updateLevelGoal(subio) {
    var maxed = level >= MAX_LEVEL;
    var start = (level - 1) * LEVEL_STEP;
    var target = level * LEVEL_STEP;
    var pct = maxed ? 100 : ((score - start) / (target - start)) * 100;
    pct = Math.max(0, Math.min(100, pct));

    if (maxed) {
      levelTargetEl.textContent = 'nivel máximo';
      levelTargetEl.classList.add('is-max');
    } else {
      levelTargetEl.textContent = 'objetivo ' + target;
      levelTargetEl.classList.remove('is-max');
    }

    progressFill.style.width = pct.toFixed(1) + '%';
    progressEl.setAttribute('aria-valuemin', String(start));
    progressEl.setAttribute('aria-valuemax', String(target));
    progressEl.setAttribute('aria-valuenow', String(Math.min(score, target)));
    progressEl.setAttribute('aria-valuetext', maxed
      ? 'Nivel máximo alcanzado, ' + score + ' puntos'
      : 'Nivel ' + level + ', ' + score + ' de ' + target + ' puntos para el siguiente nivel');

    if (subio) {
      progressEl.classList.remove('levelup');
      void progressEl.offsetWidth; // reinicia la animación
      progressEl.classList.add('levelup');
    }
  }

  // La animación de la pieza se acorta a medida que sube la velocidad,
  // para que en los niveles altos nunca se atrase ni se acumule.
  function animDuration(kind) {
    if (reduceMotion) return 0;
    var interval = dropInterval();
    if (kind === 'rotate') return Math.round(Math.min(120, Math.max(55, interval * 0.55)));
    return Math.round(Math.min(95, Math.max(40, interval * 0.6)));
  }

  function render() {
    var anim = pendingAnim;
    pendingAnim = null;
    for (var i = 0; i < cells.length; i++) {
      cells[i].className = 'cell';
      cells[i].removeAttribute('data-piece');
    }
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var type = grid[y][x];
        if (type) paintCell(x, y, type, null);
      }
    }
    if (current) {
      for (var py = 0; py < current.matrix.length; py++) {
        for (var px = 0; px < current.matrix[py].length; px++) {
          if (!current.matrix[py][px]) continue;
          var by = current.y + py;
          var bx = current.x + px;
          if (by < 0) continue;
          paintCell(bx, by, current.type, anim);
        }
      }
    }
  }

  function paintCell(x, y, type, anim) {
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return;
    var el = cells[y * COLS + x];
    el.className = 'cell filled' + (anim ? ' anim-' + anim.kind : '');
    el.setAttribute('data-piece', type);
    if (!anim) return;
    if (anim.kind === 'rotate') el.style.setProperty('--anim-dir', String(anim.dir || 1));
    if (anim.dur > 0) {
      el.style.setProperty('--anim-dur', anim.dur + 'ms');
      // reinicia la animación aunque la celda ya la estuviera corriendo
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    }
  }

  function renderNext() {
    for (var i = 0; i < nextCells.length; i++) {
      nextCells[i].className = 'cell';
      nextCells[i].removeAttribute('data-piece');
    }
    if (!nextType) return;
    var matrix = SHAPES[nextType];
    var minX = 99, maxX = -1, minY = 99, maxY = -1;
    for (var y = 0; y < matrix.length; y++) {
      for (var x = 0; x < matrix[y].length; x++) {
        if (!matrix[y][x]) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    var offX = Math.floor((4 - (maxX - minX + 1)) / 2) - minX;
    var offY = Math.floor((4 - (maxY - minY + 1)) / 2) - minY;
    for (var yy = 0; yy < matrix.length; yy++) {
      for (var xx = 0; xx < matrix[yy].length; xx++) {
        if (!matrix[yy][xx]) continue;
        var cx = xx + offX;
        var cy = yy + offY;
        if (cx < 0 || cx >= 4 || cy < 0 || cy >= 4) continue;
        var el = nextCells[cy * 4 + cx];
        el.className = 'cell filled';
        el.setAttribute('data-piece', nextType);
      }
    }
  }

  // ---------- bucle ----------
  function loop(time) {
    rafId = requestAnimationFrame(loop);
    // el nivel nuevo se anuncia recién cuando la pieza ya quedó acomodada
    if (pendingLevel && state === 'playing') {
      showLevelUp(pendingLevel);
      pendingLevel = 0;
      lastTime = time;
      return;
    }
    if (state !== 'playing') {
      lastTime = time;
      return;
    }
    if (!lastTime) lastTime = time;
    var delta = time - lastTime;
    lastTime = time;
    dropCounter += delta;
    if (dropCounter >= dropInterval()) {
      dropCounter = 0;
      if (!stepDown()) {
        render();
        return;
      }
      render();
    }
  }

  var overlaySub = document.getElementById('overlaySub');

  function showOverlay(title, text, buttonLabel) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startBtn.textContent = buttonLabel;
    overlaySub.hidden = title !== 'Ntetris';
    overlay.hidden = false;
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  function setState(next) {
    state = next;
    document.body.setAttribute('data-state', next);
    pauseBtn.textContent = state === 'paused' ? 'Seguir' : 'Pausa';
  }

  // ---------- pantalla de subida de nivel: los bailarines rusos ----------
  // El guiño clásico del Tetris: tres bailarines que se agachan y patean al
  // ritmo mientras se anuncia el nivel nuevo. Dibujados píxel por píxel,
  // sin imágenes ni dependencias.
  var DANCER_W = 16;
  var DANCER_H = 18;
  var DANCER_SCALE = 4;
  var DANCER_FRAME_MS = 190;
  var LEVEL_UP_MS = 3600;
  var DANCER_COLORS = {
    D: '#a01c1c', // gorro
    W: '#f3f1ea', // piel del gorro y mangas
    S: '#e8b48c', // cara y manos
    H: '#3a2318', // ojos y bigote
    R: '#c0392b', // túnica
    G: '#e8c34a', // faja
    N: '#2b3a5c', // pantalón
    K: '#14161c'  // botas
  };
  var DANCER_POSES = [
    [ // agachado, brazos al costado
      '.....DDDDDD.....',
      '.....DDDDDD.....',
      '....WWWWWWWW....',
      '.....SSSSSS.....',
      '.....SHSSHS.....',
      '.....SSSSSS.....',
      '.....SHHHHS.....',
      '......SSSS......',
      '...RRRRRRRRRR...',
      '.WWRRRRRRRRRRWW.',
      '.SWRRRRRRRRRRWS.',
      '...RGGGGGGGGR...',
      '..NNNNNNNNNNNN..',
      '..NNNN....NNNN..',
      '.KKKKK....KKKKK.',
      '.KKKKK....KKKKK.',
      '................',
      '................'
    ],
    [ // patada al costado, brazos abiertos
      '.....DDDDDD.....',
      '.....DDDDDD.....',
      '....WWWWWWWW....',
      '.....SSSSSS.....',
      '.....SHSSHS.....',
      '.....SSSSSS.....',
      '.....SHHHHS.....',
      '......SSSS......',
      'WWWRRRRRRRRRRWWW',
      'WWWRRRRRRRRRRWWW',
      'S..RRRRRRRRRRRRS',
      '...RGGGGGGGGR...',
      '..NNNNNNNNNNNN..',
      '..NNNN....NNNN..',
      '..KKKK....NNNNNN',
      '.KKKKK.....KKKKK',
      '................',
      '................'
    ]
  ];

  function drawDancer(pose, flip, x0, y0, s) {
    var art = DANCER_POSES[pose];
    for (var r = 0; r < art.length; r++) {
      var row = art[r];
      for (var col = 0; col < row.length; col++) {
        var ch = row.charAt(col);
        if (ch === '.') continue;
        var color = DANCER_COLORS[ch];
        if (!color) continue;
        var cx = flip ? row.length - 1 - col : col;
        dancersCtx.fillStyle = color;
        dancersCtx.fillRect(x0 + cx * s, y0 + r * s, s, s);
      }
    }
  }

  function drawDancers(elapsed) {
    if (!dancersCtx) return;
    var W = dancersEl.width;
    var H = dancersEl.height;
    dancersCtx.clearRect(0, 0, W, H);

    // piso iluminado
    var floorY = H - 12;
    var glow = dancersCtx.createLinearGradient(0, floorY - 26, 0, floorY);
    glow.addColorStop(0, 'rgba(80, 170, 255, 0)');
    glow.addColorStop(1, 'rgba(80, 170, 255, 0.16)');
    dancersCtx.fillStyle = glow;
    dancersCtx.fillRect(0, floorY - 26, W, 26);
    dancersCtx.fillStyle = 'rgba(140, 210, 255, 0.45)';
    dancersCtx.fillRect(0, floorY, W, 2);

    var step = Math.floor(elapsed / DANCER_FRAME_MS);
    var dancerW = DANCER_W * DANCER_SCALE;
    var gap = (W - dancerW * 3) / 4;
    for (var i = 0; i < 3; i++) {
      var beat = (((step + i) % 4) + 4) % 4; // cada bailarín va un poco corrido
      var pose = beat % 2 === 0 ? 0 : 1;
      var flip = beat === 3;
      var bounce = pose === 1 ? -2 : 0;
      var x = Math.round(gap + i * (dancerW + gap));
      var y = floorY - 2 - DANCER_H * DANCER_SCALE + bounce;
      drawDancer(pose, flip, x, y, DANCER_SCALE);
    }
  }

  function stopDancers() {
    if (dancersRaf) {
      cancelAnimationFrame(dancersRaf);
      dancersRaf = 0;
    }
  }

  function startDancers() {
    stopDancers();
    if (!dancersCtx) return;
    drawDancers(0);
    if (reduceMotion) return; // sin animación, pero la pantalla se ve igual
    var t0 = 0;
    var tick = function (ts) {
      if (!t0) t0 = ts;
      drawDancers(ts - t0);
      dancersRaf = requestAnimationFrame(tick);
    };
    dancersRaf = requestAnimationFrame(tick);
  }

  function showLevelUp(n) {
    if (!levelUpEl) return;
    levelUpTitle.textContent = 'Nivel ' + n;
    levelUpEl.hidden = false;
    gesture = null;
    setState('levelup');
    startDancers();
    levelUpTimer = window.setTimeout(dismissLevelUp, LEVEL_UP_MS);
  }

  // oculta la pantalla sin tocar el estado del juego
  function closeLevelUp() {
    if (levelUpTimer) {
      window.clearTimeout(levelUpTimer);
      levelUpTimer = null;
    }
    stopDancers();
    if (levelUpEl) levelUpEl.hidden = true;
  }

  // sigue el juego: lo llama el temporizador, el botón o un toque
  function dismissLevelUp() {
    if (state !== 'levelup') {
      closeLevelUp();
      return;
    }
    closeLevelUp();
    if (document.body.getAttribute('data-game') === 'pacman') {
      // si se cambió de juego mientras tanto, queda en pausa al volver
      setState('paused');
      showOverlay('Pausa', 'El juego está detenido.', 'Seguir');
      return;
    }
    setState('playing');
    lastTime = 0;
    dropCounter = 0;
  }

  function reset() {
    pendingAnim = null;
    pendingLevel = 0;
    closeLevelUp();
    grid = emptyGrid();
    bag = [];
    score = 0;
    lines = 0;
    level = 1;
    dropCounter = 0;
    lastTime = 0;
    nextType = nextFromBag();
    spawn(nextFromBag());
    updateStats();
    renderNext();
    render();
    setState('ready');
    showOverlay('Ntetris', 'Arrastrá el dedo para mover, tocá para rotar y deslizá abajo para bajar.', 'Jugar');
  }

  function start() {
    if (state === 'levelup') {
      dismissLevelUp();
      return;
    }
    if (state === 'over') {
      reset();
    }
    if (state === 'paused') {
      togglePause();
      return;
    }
    hideOverlay();
    setState('playing');
    lastTime = 0;
    dropCounter = 0;
  }

  function togglePause() {
    if (state === 'playing') {
      setState('paused');
      showOverlay('Pausa', 'El juego está detenido.', 'Seguir');
    } else if (state === 'paused') {
      hideOverlay();
      setState('playing');
      lastTime = 0;
    }
  }

  function gameOver() {
    setState('over');
    if (current) current = null;
    var best = Number(localStorage.getItem(HIGH_SCORE_KEY) || 0);
    var record = score > best;
    if (record) {
      try { localStorage.setItem(HIGH_SCORE_KEY, String(score)); } catch (e) { /* sin storage */ }
    }
    var text = 'Puntaje: ' + score + ' · Líneas: ' + lines + ' · Nivel: ' + level;
    if (record && score > 0) text += ' — ¡Nuevo récord!';
    showOverlay('Game Over', text, 'Jugar de nuevo');
  }

  function restart() {
    reset();
    start();
  }

  // ---------- controles ----------
  document.addEventListener('keydown', function (e) {
    // con Ms. Pac-Man en pantalla el teclado es del otro juego
    if (document.body.getAttribute('data-game') === 'pacman') return;
    var key = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'Spacebar'].indexOf(key) !== -1) {
      e.preventDefault();
    }
    if (key === 'Enter' && state !== 'playing') {
      start();
      return;
    }
    if (key === 'p' || key === 'P') {
      togglePause();
      return;
    }
    if (key === 'r' || key === 'R') {
      restart();
      return;
    }
    if (state !== 'playing') return;
    switch (key) {
      case 'ArrowLeft': move(-1); break;
      case 'ArrowRight': move(1); break;
      case 'ArrowDown': softDrop(); break;
      case 'ArrowUp': rotate(); break;
      case ' ':
      case 'Spacebar': hardDrop(); break;
    }
  });

  // ---------- gestos sobre el tablero ----------
  // Arrastrar: la pieza sigue al dedo, celda por celda.
  // Tocar: rota. Deslizar abajo: baja suave; deslizar rápido: suelta de golpe.
  // Deslizar arriba: rota al revés.
  var TAP_SLOP = 12;     // px de movimiento tolerados para tomarlo como toque
  var TAP_MS = 320;      // duración máxima de un toque
  var SWIPE_MIN = 34;    // px mínimos para un deslizamiento vertical
  var FLICK_VY = 0.85;   // px/ms desde donde el deslizamiento cuenta como rápido
  var gesture = null;

  function nowMs() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  function boardStep() {
    var r = boardEl.getBoundingClientRect();
    return { stepX: r.width / COLS, stepY: r.height / ROWS };
  }

  function pushSample(g, y) {
    var t = nowMs();
    g.samples.push({ t: t, y: y });
    while (g.samples.length > 2 && t - g.samples[0].t > 140) g.samples.shift();
  }

  function verticalSpeed(g) {
    if (g.samples.length < 2) return 0;
    var a = g.samples[0];
    var b = g.samples[g.samples.length - 1];
    var dt = b.t - a.t;
    return dt > 0 ? (b.y - a.y) / dt : 0;
  }

  function onPointerDown(e) {
    if (state !== 'playing' || !current || gesture) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var step = boardStep();
    gesture = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      t0: nowMs(),
      stepX: step.stepX,
      stepY: step.stepY,
      piece: current,
      pieceX0: current.x,
      pieceY0: current.y,
      samples: [],
      flickDown: false
    };
    pushSample(gesture, e.clientY);
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
    e.preventDefault();
  }

  function onPointerMove(e) {
    var g = gesture;
    if (!g || e.pointerId !== g.id) return;
    if (state !== 'playing' || current !== g.piece) return;
    e.preventDefault();
    var dx = e.clientX - g.x0;
    var dy = e.clientY - g.y0;
    pushSample(g, e.clientY);

    // Un deslizamiento rápido hacia abajo se resuelve como "soltar" al final,
    // así que mientras tanto no se baja la pieza celda por celda.
    var vy = verticalSpeed(g);
    if (vy > FLICK_VY && dy > SWIPE_MIN * 0.5) g.flickDown = true;

    // horizontal: la pieza sigue al dedo, celda por celda
    var wantX = g.pieceX0 + Math.round(dx / g.stepX);
    var diff = wantX - current.x;
    while (diff !== 0) {
      if (!move(diff > 0 ? 1 : -1)) break;
      diff = wantX - current.x;
    }

    // vertical: bajar suave acompañando el dedo
    if (!g.flickDown && current === g.piece && state === 'playing') {
      var wantY = g.pieceY0 + Math.round(dy / g.stepY);
      var down = wantY - current.y;
      while (down > 0 && state === 'playing' && current === g.piece) {
        softDrop();
        down = wantY - current.y;
      }
    }
  }

  function onPointerUp(e) {
    var g = gesture;
    if (!g || e.pointerId !== g.id) return;
    gesture = null;
    try { boardEl.releasePointerCapture(e.pointerId); } catch (err) { /* nada */ }
    if (state !== 'playing' || current !== g.piece) return;

    var dx = e.clientX - g.x0;
    var dy = e.clientY - g.y0;
    var dt = nowMs() - g.t0;
    var ax = Math.abs(dx);
    var ay = Math.abs(dy);

    if (ax <= TAP_SLOP && ay <= TAP_SLOP && dt <= TAP_MS) {
      rotate(1);
      return;
    }
    if (ay > SWIPE_MIN && ay > ax) {
      if (dy > 0) {
        if (g.flickDown || (dt < 260 && dy / Math.max(dt, 1) > FLICK_VY)) hardDrop();
      } else {
        rotate(-1);
      }
    }
  }

  function onPointerCancel(e) {
    if (gesture && e.pointerId === gesture.id) gesture = null;
  }

  function bindGestures() {
    if (!window.PointerEvent) return;
    boardEl.addEventListener('pointerdown', onPointerDown);
    boardEl.addEventListener('pointermove', onPointerMove, { passive: false });
    boardEl.addEventListener('pointerup', onPointerUp);
    boardEl.addEventListener('pointercancel', onPointerCancel);
    boardEl.addEventListener('lostpointercapture', onPointerCancel);
    // el menú de "guardar imagen" / selección de iOS no tiene nada que hacer acá
    boardEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  // ---------- sin recarga ni rebote por gesto ----------
  // Arrastrar el dedo hacia abajo con la página arriba de todo hace que el
  // navegador del celular recargue (Chrome) o rebote (Safari), y eso choca con
  // el gesto de bajar la pieza. El CSS corta el overscroll; esto lo cubre en
  // los navegadores que todavía no lo respetan, sin trabar el scroll normal
  // cuando el contenido no entra en la pantalla.
  function scrollableToward(node, dy) {
    // la página entera (viewport)
    var doc = document.scrollingElement || document.documentElement;
    if (doc && doc.scrollHeight - doc.clientHeight > 1) {
      if (dy > 0 ? doc.scrollTop > 0.5 : doc.scrollTop + doc.clientHeight < doc.scrollHeight - 0.5) return true;
    }
    var el = node;
    while (el && el.nodeType === 1) {
      var style = getComputedStyle(el);
      if (/(auto|scroll|overlay)/.test(style.overflowY) && el.scrollHeight - el.clientHeight > 1) {
        var top = el.scrollTop;
        // dy > 0: el dedo baja, se scrollea hacia arriba (hace falta scrollTop)
        if (dy > 0 ? top > 0.5 : top + el.clientHeight < el.scrollHeight - 0.5) return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  var touchY = 0;
  var touchTracked = false;

  function onDocTouchStart(e) {
    touchTracked = e.touches.length === 1;
    if (touchTracked) touchY = e.touches[0].clientY;
  }

  function onDocTouchMove(e) {
    if (!touchTracked || e.touches.length !== 1 || e.defaultPrevented) return;
    var target = e.target;
    var y = e.touches[0].clientY;
    var dy = y - touchY;
    touchY = y;
    if (!dy) return;
    if (!scrollableToward(target, dy)) e.preventDefault();
  }

  function bindNoRefresh() {
    document.addEventListener('touchstart', onDocTouchStart, { passive: true });
    document.addEventListener('touchmove', onDocTouchMove, { passive: false });
    // Safari: arrastrar el dedo en un elemento seleccionable abre el menú de copiar
    document.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  // Ajusta el tamaño de la celda al alto real disponible: el tablero nunca
  // empuja el panel ni los botones fuera de la pantalla.
  var gameEl = document.querySelector('.game');

  function fitBoard() {
    var root = document.documentElement;
    var bodyStyle = getComputedStyle(document.body);
    var padY = parseFloat(bodyStyle.paddingTop) + parseFloat(bodyStyle.paddingBottom);
    var cell = Math.min(30, window.innerWidth * 0.08);
    root.style.setProperty('--cell', cell.toFixed(2) + 'px');
    for (var pass = 0; pass < 4; pass++) {
      var rect = gameEl.getBoundingClientRect();
      var overflow = rect.bottom - (window.innerHeight - parseFloat(bodyStyle.paddingBottom));
      if (overflow <= 0.5) break;
      cell = Math.max(10, cell - overflow / ROWS);
      root.style.setProperty('--cell', cell.toFixed(2) + 'px');
    }
  }

  function bindTouchButtons() {
    var buttons = document.querySelectorAll('[data-action]');
    Array.prototype.forEach.call(buttons, function (btn) {
      var action = btn.getAttribute('data-action');
      var repeatTimer = null;
      var delayTimer = null;

      function fire() {
        if (state === 'playing') {
          if (action === 'left') move(-1);
          else if (action === 'right') move(1);
          else if (action === 'down') softDrop();
        } else if (action === 'down' && state !== 'playing') {
          // nada
        }
      }

      function startRepeat(e) {
        e.preventDefault();
        if (state !== 'playing') {
          if (action === 'rotate' || action === 'drop') return;
        }
        if (action === 'rotate') { rotate(); return; }
        if (action === 'drop') { hardDrop(); return; }
        fire();
        delayTimer = window.setTimeout(function () {
          repeatTimer = window.setInterval(fire, 90);
        }, 220);
      }

      function stopRepeat() {
        if (delayTimer) window.clearTimeout(delayTimer);
        if (repeatTimer) window.clearInterval(repeatTimer);
        delayTimer = null;
        repeatTimer = null;
      }

      btn.addEventListener('touchstart', startRepeat, { passive: false });
      btn.addEventListener('touchend', stopRepeat);
      btn.addEventListener('touchcancel', stopRepeat);
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); startRepeat(e); });
      btn.addEventListener('mouseup', stopRepeat);
      btn.addEventListener('mouseleave', stopRepeat);
      btn.addEventListener('click', function (e) { e.preventDefault(); });
    });
  }

  startBtn.addEventListener('click', function () {
    if (state === 'paused') togglePause();
    else if (state === 'over') { reset(); start(); }
    else start();
  });
  pauseBtn.addEventListener('click', function () {
    if (state === 'playing' || state === 'paused') togglePause();
  });
  restartBtn.addEventListener('click', restart);
  if (levelUpBtn) levelUpBtn.addEventListener('click', dismissLevelUp);
  if (levelUpEl) {
    levelUpEl.addEventListener('click', function (e) {
      if (e.target === levelUpBtn) return;
      dismissLevelUp();
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') togglePause();
  });

  bindTouchButtons();
  bindGestures();
  bindNoRefresh();
  fitBoard();
  var fitPending = false;
  window.addEventListener('resize', function () {
    if (fitPending) return;
    fitPending = true;
    requestAnimationFrame(function () {
      fitPending = false;
      fitBoard();
    });
  });
  window.addEventListener('orientationchange', fitBoard);
  reset();
  rafId = requestAnimationFrame(loop);

  // pequeño hook para pruebas automatizadas
  window.Ntetris = {
    get state() { return state; },
    get score() { return score; },
    get lines() { return lines; },
    get level() { return level; },
    get levelTarget() { return level >= MAX_LEVEL ? null : level * LEVEL_STEP; },
    get levelUp() { return !!(levelUpEl && !levelUpEl.hidden); },
    get grid() { return grid; },
    get piece() {
      return current ? { type: current.type, x: current.x, y: current.y, matrix: current.matrix } : null;
    },
    start: start,
    moveLeft: function () { move(-1); },
    moveRight: function () { move(1); },
    rotate: rotate,
    softDrop: softDrop,
    hardDrop: hardDrop,
    pause: togglePause,
    restart: restart,
    setScore: function (v) { score = v; updateStats(); },
    fit: fitBoard
  };
})();
