/* Juntar frutas - juego estilo Suika, en JavaScript vanilla sobre canvas.
   Tercer juego del sitio: soltás frutas en una caja, dos iguales se juntan
   y se transforman en una más grande. Si la pila pasa la línea de arriba, se
   termina la partida. */
(function () {
  'use strict';

  // ---------- medidas del mundo ----------
  // La caja mide 360 x 480 unidades y se escala para entrar en la pantalla.
  // Arriba de la caja queda una franja donde espera la fruta que vas a soltar.
  var BOX_W = 360;
  var BOX_H = 460;
  var WALL = 7;
  var TOP_PAD = 100;
  var VIEW_W = BOX_W + WALL * 2;
  var VIEW_H = BOX_H + TOP_PAD + WALL;

  var DANGER_Y = 104;      // si una fruta quieta queda por encima, corre el reloj
  var DANGER_LIMIT = 1.8;  // segundos de gracia antes de perder
  var DROP_Y = -40;        // centro de la fruta que espera arriba
  var GRAV = 2100;         // unidades por segundo al cuadrado
  var STEP = 1 / 120;      // paso fijo de la física
  var MAX_STEPS = 6;       // como mucho, seis pasos por cuadro
  var REST = 0.06;         // rebote entre frutas
  var FRICTION = 0.2;
  var DROP_COOLDOWN = 0.4; // segundos hasta que aparece la fruta siguiente
  var TAU = Math.PI * 2;
  var BEST_KEY = 'frutas.best';

  // Las once frutas, de la más chica a la más grande. `pts` es lo que suma
  // llegar a esa fruta al juntar dos de la anterior.
  var FRUITS = [
    { name: 'cereza',    r: 16, a: '#f4455f', b: '#96101f', pts: 0 },
    { name: 'frutilla',  r: 22, a: '#ff5f76', b: '#bb1a38', pts: 1 },
    { name: 'uva',       r: 29, a: '#b982ff', b: '#54179c', pts: 3 },
    { name: 'mandarina', r: 36, a: '#ffbe55', b: '#cf6a00', pts: 6 },
    { name: 'naranja',   r: 45, a: '#ffab33', b: '#b85100', pts: 10 },
    { name: 'manzana',   r: 56, a: '#ff6a6a', b: '#9c1010', pts: 15 },
    { name: 'pera',      r: 68, a: '#cdee63', b: '#5f8a0c', pts: 21 },
    { name: 'durazno',   r: 81, a: '#ffc973', b: '#cf6f24', pts: 28 },
    { name: 'ananá',     r: 94, a: '#ffe473', b: '#bd8f00', pts: 36 },
    { name: 'melón',     r: 107, a: '#93e46f', b: '#377d19', pts: 45 },
    { name: 'sandía',    r: 122, a: '#63d96e', b: '#186a24', pts: 55 }
  ];
  var MAX_LEVEL = FRUITS.length - 1;
  // Lo que puede caer de arriba: solo las cinco más chicas, con las chicas
  // más seguidas.
  var SPAWN = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4];

  var canvas = document.getElementById('frCanvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var wrapEl = canvas.parentElement;
  var mainEl = document.getElementById('game-frutas');
  var scoreEl = document.getElementById('frScore');
  var bestEl = document.getElementById('frBest');
  var nextEl = document.getElementById('frNext');
  var overlay = document.getElementById('frOverlay');
  var overlayTitle = document.getElementById('frOverlayTitle');
  var overlayText = document.getElementById('frOverlayText');
  var overlaySub = document.getElementById('frOverlaySub');
  var startBtn = document.getElementById('frStartBtn');
  var pauseBtn = document.getElementById('frPauseBtn');
  var restartBtn = document.getElementById('frRestartBtn');

  var scale = 1;
  var dpr = 1;
  var fruits = [];
  var effects = [];
  var seq = 0;
  var score = 0;
  var best = 0;
  var state = 'idle';
  var currentLevel = 0;
  var nextLevel = 0;
  var dropX = BOX_W / 2;
  var cooldown = 0;
  var dangerTime = 0;
  var visible = false;
  var looping = false;
  var rafId = null;
  var lastFrame = 0;
  var acc = 0;
  var shownScore = -1;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function randSpawn() {
    return SPAWN[Math.floor(Math.random() * SPAWN.length)];
  }

  function readBest() {
    try {
      var v = Number(localStorage.getItem(BEST_KEY) || 0);
      return isFinite(v) && v > 0 ? Math.floor(v) : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(v) {
    try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* sin almacenamiento */ }
  }

  // ---------- tamaño ----------
  function setupCanvas() {
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(VIEW_W * scale * dpr);
    canvas.height = Math.round(VIEW_H * scale * dpr);
    canvas.style.width = (VIEW_W * scale) + 'px';
    canvas.style.height = (VIEW_H * scale) + 'px';
  }

  function fit() {
    if (!canvas) return;
    var pad = 8;
    var availW = (wrapEl && wrapEl.clientWidth ? wrapEl.clientWidth : window.innerWidth) - pad * 2;
    var chrome = 0;
    if (mainEl && wrapEl) chrome = mainEl.getBoundingClientRect().height - wrapEl.getBoundingClientRect().height;
    if (chrome <= 0) chrome = 168;
    var availH = window.innerHeight - chrome - 16;
    var s = Math.min(availW / VIEW_W, availH / VIEW_H);
    scale = Math.max(0.42, Math.min(1.35, s));
    setupCanvas();
    render();
  }

  // ---------- frutas ----------
  function addFruit(level, x, y, vx, vy) {
    var f = {
      id: ++seq,
      level: level,
      r: FRUITS[level].r,
      x: x,
      y: y,
      vx: vx || 0,
      vy: vy || 0,
      danger: 0,
      age: 0,
      contacts: 0
    };
    fruits.push(f);
    return f;
  }

  function inBox(f) {
    f.x = clamp(f.x, f.r, BOX_W - f.r);
    if (f.y + f.r > BOX_H) f.y = BOX_H - f.r;
    if (f.y - f.r < -TOP_PAD * 0.5) f.y = f.r - TOP_PAD * 0.5;
  }

  function newGame() {
    fruits = [];
    effects = [];
    score = 0;
    cooldown = 0;
    dangerTime = 0;
    dropX = BOX_W / 2;
    currentLevel = randSpawn();
    nextLevel = randSpawn();
    shownScore = -1;
    updateHud();
    drawNext();
  }

  function start() {
    newGame();
    hideOverlay();
    state = 'playing';
    if (pauseBtn) pauseBtn.textContent = 'Pausa';
    lastFrame = 0;
    acc = 0;
  }

  function restart() {
    start();
  }

  function pause() {
    if (state === 'playing') {
      state = 'paused';
      showOverlay('Pausa', 'El juego está detenido.', 'Seguir');
      if (pauseBtn) pauseBtn.textContent = 'Seguir';
    } else if (state === 'paused') {
      state = 'playing';
      hideOverlay();
      if (pauseBtn) pauseBtn.textContent = 'Pausa';
      lastFrame = 0;
      acc = 0;
    }
  }

  function gameOver() {
    state = 'over';
    if (pauseBtn) pauseBtn.textContent = 'Pausa';
    if (score > best) {
      best = score;
      saveBest(best);
    }
    updateHud();
    showOverlay('Se llenó la caja', 'Puntaje: ' + score + (score >= best && score > 0 ? ' · ¡Récord!' : ''), 'Jugar de nuevo');
  }

  function drop() {
    if (state !== 'playing' || cooldown > 0) return null;
    var r = FRUITS[currentLevel].r;
    var x = clamp(dropX, r + 1, BOX_W - r - 1);
    var f = addFruit(currentLevel, x, DROP_Y, 0, 30);
    currentLevel = nextLevel;
    nextLevel = randSpawn();
    cooldown = DROP_COOLDOWN;
    drawNext();
    return f;
  }

  // ---------- física ----------
  function step(dt) {
    var i, j, a, b, f;

    for (i = 0; i < fruits.length; i++) {
      fruits[i].contacts = 0;
    }

    for (i = 0; i < fruits.length; i++) {
      f = fruits[i];
      f.age += dt;
      f.vy += GRAV * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;

      if (f.x - f.r < 0) {
        f.x = f.r;
        f.contacts++;
        if (f.vx < 0) f.vx = -f.vx * 0.25;
      }
      if (f.x + f.r > BOX_W) {
        f.x = BOX_W - f.r;
        f.contacts++;
        if (f.vx > 0) f.vx = -f.vx * 0.25;
      }
      if (f.y + f.r > BOX_H) {
        f.y = BOX_H - f.r;
        f.contacts++;
        if (f.vy > 0) f.vy = -f.vy * 0.12;
        f.vx *= 0.88;
      }
      if (f.y - f.r < -TOP_PAD * 0.5) {
        f.y = f.r - TOP_PAD * 0.5;
        if (f.vy < 0) f.vy = 0;
      }
    }

    // Choques: cuatro pasadas para que la pila se acomode sin hundirse.
    for (var iter = 0; iter < 4; iter++) {
      for (i = 0; i < fruits.length; i++) {
        a = fruits[i];
        for (j = i + 1; j < fruits.length; j++) {
          b = fruits[j];
          var dx = b.x - a.x;
          var dy = b.y - a.y;
          var rs = a.r + b.r;
          var d2 = dx * dx + dy * dy;
          if (d2 >= rs * rs || d2 < 1e-9) continue;
          a.contacts++;
          b.contacts++;
          var d = Math.sqrt(d2);
          var nx = dx / d;
          var ny = dy / d;
          var overlap = rs - d;
          var ma = a.r * a.r;
          var mb = b.r * b.r;
          var tm = ma + mb;
          var corr = overlap * (iter === 0 ? 0.9 : 0.55);
          a.x -= nx * corr * (mb / tm);
          a.y -= ny * corr * (mb / tm);
          b.x += nx * corr * (ma / tm);
          b.y += ny * corr * (ma / tm);

          var rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rvn < 0) {
            var jn = -(1 + REST) * rvn / (1 / ma + 1 / mb);
            a.vx -= jn * nx / ma;
            a.vy -= jn * ny / ma;
            b.vx += jn * nx / mb;
            b.vy += jn * ny / mb;

            // roce: frena el deslizamiento lateral entre frutas
            var tx = -ny;
            var ty = nx;
            var rvt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
            var jt = -rvt * FRICTION / (1 / ma + 1 / mb);
            var lim = Math.abs(jn) * 0.5;
            jt = clamp(jt, -lim, lim);
            a.vx -= jt * tx / ma;
            a.vy -= jt * ty / ma;
            b.vx += jt * tx / mb;
            b.vy += jt * ty / mb;
          }
        }
      }
      for (i = 0; i < fruits.length; i++) inBox(fruits[i]);
    }

    mergePass();
    updateDanger(dt);
  }

  // Dos frutas del mismo tamaño que se tocan se juntan en una más grande.
  function mergePass() {
    if (fruits.length < 2) return;
    var used = {};
    var born = [];
    var i, j;

    for (i = 0; i < fruits.length; i++) {
      var a = fruits[i];
      if (used[a.id]) continue;
      for (j = i + 1; j < fruits.length; j++) {
        var b = fruits[j];
        if (used[b.id] || b.level !== a.level) continue;
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var reach = a.r + b.r + 2;
        if (dx * dx + dy * dy > reach * reach) continue;

        used[a.id] = true;
        used[b.id] = true;

        var ma = a.r * a.r;
        var mb = b.r * b.r;
        var mx = (a.x * ma + b.x * mb) / (ma + mb);
        var my = (a.y * ma + b.y * mb) / (ma + mb);
        var vx = (a.vx + b.vx) * 0.35;
        var vy = (a.vy + b.vy) * 0.35;

        if (a.level >= MAX_LEVEL) {
          // dos sandías se revientan y dejan puntos
          score += 100;
          effects.push({ x: mx, y: my, r: a.r * 1.15, t: 0, max: 0.55 });
        } else {
          var lv = a.level + 1;
          score += FRUITS[lv].pts;
          born.push({ level: lv, x: mx, y: my, vx: vx, vy: vy });
          effects.push({ x: mx, y: my, r: a.r * 0.9, t: 0, max: 0.45 });
        }
        break;
      }
    }

    if (!born.length) return;

    var keep = [];
    for (i = 0; i < fruits.length; i++) {
      if (!used[fruits[i].id]) keep.push(fruits[i]);
    }
    fruits = keep;
    for (i = 0; i < born.length; i++) {
      var f = addFruit(born[i].level, born[i].x, born[i].y, born[i].vx, born[i].vy);
      f.age = 0.4; // la fruta nueva ya cuenta para la línea de peligro
      inBox(f);
    }
    updateHud();
  }

  function updateDanger(dt) {
    var worst = 0;
    for (var i = 0; i < fruits.length; i++) {
      var f = fruits[i];
      // cuenta como peligro si está apoyada (toca piso, pared u otra fruta)
      // y aun así se queda por encima de la línea
      if (f.y - f.r < DANGER_Y && f.contacts > 0 && f.age > 0.3) {
        f.danger += dt;
      } else {
        f.danger = Math.max(0, f.danger - dt * 2.5);
      }
      if (f.danger > worst) worst = f.danger;
    }
    dangerTime = worst;
    if (worst > DANGER_LIMIT && state === 'playing') gameOver();
  }

  function updateEffects(dt) {
    if (!effects.length) return;
    var keep = [];
    for (var i = 0; i < effects.length; i++) {
      effects[i].t += dt;
      if (effects[i].t < effects[i].max) keep.push(effects[i]);
    }
    effects = keep;
  }

  // ---------- dibujo ----------
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function stem(c, r, len, wide) {
    c.save();
    c.strokeStyle = '#5a3a12';
    c.lineWidth = Math.max(1, r * wide);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, -r * 0.82);
    c.quadraticCurveTo(r * 0.12, -r * (0.82 + len * 0.4), r * 0.34, -r * (0.82 + len * 0.5));
    c.stroke();
    c.restore();
  }

  function leaf(c, r) {
    c.save();
    c.fillStyle = '#3f9b3a';
    c.beginPath();
    c.ellipse(r * 0.34, -r * 0.72, r * 0.3, r * 0.15, -0.5, 0, TAU);
    c.fill();
    c.restore();
  }

  function crown(c, r) {
    c.save();
    c.fillStyle = '#3f9b3a';
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + (i - 2) * 0.42;
      c.beginPath();
      c.moveTo(0, -r * 0.72);
      c.lineTo(Math.cos(a) * r * 0.42, -r * 0.72 + Math.sin(a) * r * 0.42);
      c.lineTo(Math.cos(a + 0.2) * r * 0.2, -r * 0.6);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function drawFruitShape(c, level, r) {
    var f = FRUITS[level];
    var i, a;

    // cuerpo
    var g = c.createRadialGradient(-r * 0.34, -r * 0.38, r * 0.06, 0, 0, r * 1.04);
    g.addColorStop(0, f.a);
    g.addColorStop(1, f.b);
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = Math.max(1, r * 0.055);
    c.strokeStyle = 'rgba(0,0,0,0.22)';
    c.stroke();

    // detalles que van adentro de la fruta, recortados al círculo
    c.save();
    c.beginPath();
    c.arc(0, 0, Math.max(0.5, r - 1), 0, TAU);
    c.clip();

    switch (level) {
      case 1: // frutilla: semillas
        c.fillStyle = 'rgba(255,246,190,0.95)';
        for (i = 0; i < 8; i++) {
          a = (i / 8) * TAU + 0.4;
          c.beginPath();
          c.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, Math.max(0.7, r * 0.065), 0, TAU);
          c.fill();
        }
        break;

      case 2: // uva: granos
        c.fillStyle = 'rgba(48,0,90,0.26)';
        var grains = [[-0.34, -0.06], [0.22, -0.3], [0.04, 0.32], [0.4, 0.16], [-0.36, 0.4]];
        for (i = 0; i < grains.length; i++) {
          c.beginPath();
          c.arc(grains[i][0] * r, grains[i][1] * r, r * 0.23, 0, TAU);
          c.fill();
        }
        break;

      case 4: // naranja: gajos
        c.strokeStyle = 'rgba(130,62,0,0.32)';
        c.lineWidth = Math.max(1, r * 0.05);
        for (i = 0; i < 8; i++) {
          a = (i / 8) * TAU;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
          c.stroke();
        }
        c.beginPath();
        c.arc(0, 0, r * 0.16, 0, TAU);
        c.stroke();
        break;

      case 6: // pera: panza más clara
        c.fillStyle = 'rgba(255,255,215,0.2)';
        c.beginPath();
        c.ellipse(0, r * 0.3, r * 0.6, r * 0.48, 0, 0, TAU);
        c.fill();
        break;

      case 7: // durazno: hendidura
        c.strokeStyle = 'rgba(150,60,20,0.3)';
        c.lineWidth = Math.max(1, r * 0.05);
        c.beginPath();
        c.moveTo(-r * 0.08, -r);
        c.quadraticCurveTo(r * 0.22, 0, -r * 0.08, r);
        c.stroke();
        break;

      case 8: // ananá: rombos
        c.strokeStyle = 'rgba(150,100,0,0.4)';
        c.lineWidth = Math.max(1, r * 0.035);
        for (i = -5; i <= 5; i++) {
          c.beginPath();
          c.moveTo(-r, i * r * 0.2 - r * 0.75);
          c.lineTo(r, i * r * 0.2 + r * 0.75);
          c.stroke();
          c.beginPath();
          c.moveTo(-r, i * r * 0.2 + r * 0.75);
          c.lineTo(r, i * r * 0.2 - r * 0.75);
          c.stroke();
        }
        break;

      case 9: // melón: franjas claras
        c.strokeStyle = 'rgba(240,255,190,0.28)';
        c.lineWidth = Math.max(1, r * 0.07);
        for (i = -2; i <= 2; i++) {
          c.beginPath();
          c.moveTo(i * r * 0.36, -r);
          c.quadraticCurveTo(i * r * 0.36 + r * 0.14, 0, i * r * 0.36, r);
          c.stroke();
        }
        break;

      case 10: // sandía: franjas oscuras
        c.strokeStyle = 'rgba(8,52,14,0.5)';
        c.lineWidth = Math.max(1.5, r * 0.09);
        for (i = -3; i <= 3; i++) {
          c.beginPath();
          c.moveTo(i * r * 0.3, -r);
          c.quadraticCurveTo(i * r * 0.3 + r * 0.12, 0, i * r * 0.3, r);
          c.stroke();
        }
        break;
    }
    c.restore();

    // rabito, hoja o corona: van afuera del cuerpo
    switch (level) {
      case 0: stem(c, r, 0.9, 0.16); break;
      case 1: crown(c, r); break;
      case 2: stem(c, r, 0.7, 0.13); break;
      case 3: leaf(c, r); break;
      case 5: stem(c, r, 0.8, 0.14); leaf(c, r); break;
      case 6: stem(c, r, 0.7, 0.12); break;
      case 7: leaf(c, r); break;
      case 8: crown(c, r); break;
    }

    // brillo
    c.beginPath();
    c.ellipse(-r * 0.33, -r * 0.36, r * 0.21, r * 0.12, -0.7, 0, TAU);
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fill();
  }

  function drawWalls() {
    ctx.save();
    ctx.lineWidth = WALL;
    ctx.strokeStyle = '#22304d';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-WALL / 2, 0);
    ctx.lineTo(-WALL / 2, BOX_H + WALL / 2 - 16);
    ctx.quadraticCurveTo(-WALL / 2, BOX_H + WALL / 2, 16, BOX_H + WALL / 2);
    ctx.lineTo(BOX_W - 16, BOX_H + WALL / 2);
    ctx.quadraticCurveTo(BOX_W + WALL / 2, BOX_H + WALL / 2, BOX_W + WALL / 2, BOX_H + WALL / 2 - 16);
    ctx.lineTo(BOX_W + WALL / 2, 0);
    ctx.stroke();

    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(143,227,255,0.3)';
    ctx.stroke();
    ctx.restore();
  }

  function drawNext() {
    if (!nextEl) return;
    var c = nextEl.getContext('2d');
    var W = nextEl.width;
    var H = nextEl.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    var r = Math.min(W, H) * 0.36;
    c.save();
    c.translate(W / 2, H / 2);
    drawFruitShape(c, nextLevel, r);
    c.restore();
  }

  function render() {
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var s = dpr * scale;
    ctx.setTransform(s, 0, 0, s, WALL * s, TOP_PAD * s);

    // fondo de la caja
    var bg = ctx.createLinearGradient(0, 0, 0, BOX_H);
    bg.addColorStop(0, '#0a1327');
    bg.addColorStop(1, '#05080f');
    roundRect(ctx, 0, 0, BOX_W, BOX_H, 12);
    ctx.fillStyle = bg;
    ctx.fill();

    // línea de peligro
    var dg = Math.min(1, dangerTime / DANGER_LIMIT);
    ctx.save();
    ctx.setLineDash([9, 7]);
    ctx.lineWidth = dg > 0 ? 2.2 : 1.6;
    ctx.strokeStyle = dg > 0
      ? 'rgba(255,86,110,' + (0.4 + 0.55 * dg).toFixed(2) + ')'
      : 'rgba(140,180,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(8, DANGER_Y);
    ctx.lineTo(BOX_W - 8, DANGER_Y);
    ctx.stroke();
    ctx.restore();

    drawWalls();

    // frutas
    for (var i = 0; i < fruits.length; i++) {
      var f = fruits[i];
      ctx.save();
      ctx.translate(f.x, f.y);
      // sombra suave abajo
      ctx.beginPath();
      ctx.ellipse(0, f.r * 0.3, f.r * 0.84, f.r * 0.2, 0, 0, TAU);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fill();
      drawFruitShape(ctx, f.level, f.r);
      ctx.restore();
    }

    // estallidos al juntar
    for (i = 0; i < effects.length; i++) {
      var e = effects[i];
      var k = e.t / e.max;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.strokeStyle = '#8fe3ff';
      ctx.lineWidth = 2.5 * (1 - k) + 0.6;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (0.7 + k * 0.9), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // fruta que espera arriba
    if (state === 'playing' && cooldown <= 0) {
      var pr = FRUITS[currentLevel].r;
      var px = clamp(dropX, pr + 1, BOX_W - pr - 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(143,227,255,0.16)';
      ctx.setLineDash([4, 9]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, DROP_Y + pr + 4);
      ctx.lineTo(px, BOX_H - 4);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(px, DROP_Y);
      if (reduceMotion) {
        drawFruitShape(ctx, currentLevel, pr);
      } else {
        var bob = Math.sin(Date.now() / 320) * 2;
        ctx.translate(0, bob);
        drawFruitShape(ctx, currentLevel, pr);
      }
      ctx.restore();
    }
  }

  // ---------- HUD ----------
  function updateHud() {
    if (scoreEl && score !== shownScore) {
      scoreEl.textContent = String(score);
      shownScore = score;
    }
    if (bestEl) bestEl.textContent = String(Math.max(best, score));
  }

  function showOverlay(title, text, button) {
    if (!overlay) return;
    if (overlayTitle) overlayTitle.textContent = title;
    if (overlayText) overlayText.textContent = text;
    if (overlaySub) overlaySub.hidden = true;
    if (startBtn) startBtn.textContent = button;
    overlay.hidden = false;
  }

  function hideOverlay() {
    if (overlay) overlay.hidden = true;
  }

  // ---------- ciclo ----------
  function loop(now) {
    if (!looping) return;
    rafId = requestAnimationFrame(loop);
    if (!lastFrame) lastFrame = now;
    var dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    if (state === 'playing') {
      if (cooldown > 0) cooldown = Math.max(0, cooldown - dt);
      acc += dt;
      var steps = 0;
      while (acc >= STEP && steps < MAX_STEPS) {
        step(STEP);
        acc -= STEP;
        steps++;
        if (state !== 'playing') break;
      }
      if (steps >= MAX_STEPS) acc = 0;
    }
    updateEffects(dt);
    updateHud();
    render();
  }

  // ---------- controles ----------
  function pointToWorld(e) {
    var rect = canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) / (scale || 1) - WALL;
    return clamp(x, 0, BOX_W);
  }

  var dragging = false;
  var dragMoved = false;
  var dragStartX = 0;

  function onPointerDown(e) {
    if (state !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    dragMoved = false;
    dragStartX = pointToWorld(e);
    dropX = dragStartX;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (state !== 'playing') return;
    var x = pointToWorld(e);
    if (dragging) {
      if (Math.abs(x - dragStartX) > 4) dragMoved = true;
      e.preventDefault();
    }
    dropX = x;
  }

  function onPointerUp(e) {
    if (state !== 'playing') { dragging = false; return; }
    if (dragging) {
      dropX = pointToWorld(e);
      dragging = false;
      drop();
      e.preventDefault();
      return;
    }
    // un toque sin arrastre también tira la fruta donde tocaste
    dropX = pointToWorld(e);
    drop();
  }

  function onPointerCancel() {
    dragging = false;
  }

  var KEY_STEP = 14;

  function onKeyDown(e) {
    if (document.body.getAttribute('data-game') !== 'frutas') return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      e.preventDefault();
      dropX = clamp(dropX - KEY_STEP, 0, BOX_W);
      return;
    }
    if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      e.preventDefault();
      dropX = clamp(dropX + KEY_STEP, 0, BOX_W);
      return;
    }
    if (k === ' ' || k === 'Enter' || k === 'Spacebar') {
      e.preventDefault();
      if (state === 'idle' || state === 'over') start();
      else if (state === 'paused') pause();
      else drop();
      return;
    }
    if (k === 'p' || k === 'P') {
      if (state === 'playing' || state === 'paused') pause();
      return;
    }
    if (k === 'r' || k === 'R') restart();
  }

  function bindInput() {
    document.addEventListener('keydown', onKeyDown);

    if (!document.getElementById('frGestureStyle')) {
      var st = document.createElement('style');
      st.id = 'frGestureStyle';
      st.textContent = 'body[data-game="frutas"] { touch-action: none; }';
      document.head.appendChild(st);
    }

    if (window.PointerEvent) {
      canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
      canvas.addEventListener('pointermove', onPointerMove, { passive: false });
      canvas.addEventListener('pointerup', onPointerUp, { passive: false });
      canvas.addEventListener('pointercancel', onPointerCancel, { passive: true });
      canvas.addEventListener('pointerleave', function () { dragging = false; });
    }
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    if (startBtn) {
      startBtn.addEventListener('click', function () {
        if (state === 'paused') pause();
        else start();
      });
    }
    if (pauseBtn) {
      pauseBtn.addEventListener('click', function () {
        if (state === 'playing' || state === 'paused') pause();
        pauseBtn.blur();
      });
    }
    if (restartBtn) {
      restartBtn.addEventListener('click', function () {
        restart();
        restartBtn.blur();
      });
    }
    if (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('button')) return;
        if (state === 'paused') pause();
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state === 'playing') pause();
    });

    var fitPending = false;
    window.addEventListener('resize', function () {
      if (fitPending) return;
      fitPending = true;
      requestAnimationFrame(function () {
        fitPending = false;
        if (visible) fit();
      });
    });
    window.addEventListener('orientationchange', function () {
      if (visible) fit();
    });
  }

  // ---------- arranque ----------
  function show() {
    visible = true;
    fit();
    if (!looping) {
      looping = true;
      lastFrame = 0;
      acc = 0;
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
    best = readBest();
    currentLevel = randSpawn();
    nextLevel = randSpawn();
    setupCanvas();
    updateHud();
    drawNext();
    bindInput();
    render();
  }

  window.Frutas = {
    get state() { return state; },
    get score() { return score; },
    get best() { return best; },
    get fruits() { return fruits.map(function (f) { return { level: f.level, x: f.x, y: f.y, r: f.r }; }); },
    get nextLevel() { return nextLevel; },
    get currentLevel() { return currentLevel; },
    get danger() { return dangerTime; },
    start: start,
    restart: restart,
    pause: pause,
    drop: drop,
    setDropX: function (x) { dropX = clamp(x, 0, BOX_W); },
    dropAt: function (x, level) {
      if (typeof level === 'number') currentLevel = clamp(level, 0, MAX_LEVEL);
      dropX = clamp(x, 0, BOX_W);
      return drop();
    },
    addFruit: function (x, y, level) { return addFruit(clamp(level, 0, MAX_LEVEL), x, y, 0, 0); },
    fastForward: function (seconds) {
      if (cooldown > 0) cooldown = Math.max(0, cooldown - seconds);
      var n = Math.max(1, Math.round(seconds / STEP));
      for (var i = 0; i < n && state === 'playing'; i++) step(STEP);
      updateEffects(seconds);
      updateHud();
      render();
    },
    show: show,
    hide: hide,
    fit: fit
  };

  init();
})();
