/* Selector de juego: Ntetris, Ms. Pac-Man o Juntar frutas, en la misma página. */
(function () {
  'use strict';

  var GAMES = ['tetris', 'pacman', 'frutas'];
  var screens = {
    tetris: document.getElementById('game-tetris'),
    pacman: document.getElementById('game-pacman'),
    frutas: document.getElementById('game-frutas')
  };
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.game-tab'));
  var toPacman = document.getElementById('toPacmanBtn');

  function current() {
    var g = document.body.getAttribute('data-game');
    return GAMES.indexOf(g) >= 0 ? g : 'tetris';
  }

  function show(name) {
    if (GAMES.indexOf(name) < 0) name = 'tetris';
    var from = current();

    if (name === from) {
      // ya está en pantalla, solo asegura el tamaño
      if (name === 'pacman' && window.MsPacman) window.MsPacman.fit();
      if (name === 'frutas' && window.Frutas) window.Frutas.fit();
      return;
    }

    document.body.setAttribute('data-game', name);
    GAMES.forEach(function (g) {
      if (screens[g]) screens[g].hidden = g !== name;
    });
    tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-game') === name;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    // el que queda atrás se pausa
    if (window.Ntetris && window.Ntetris.state === 'playing') window.Ntetris.pause();
    if (window.MsPacman && name !== 'pacman') window.MsPacman.hide();
    if (window.Frutas && name !== 'frutas') window.Frutas.hide();

    if (name === 'pacman' && window.MsPacman) window.MsPacman.show();
    if (name === 'frutas' && window.Frutas) window.Frutas.show();
    if (name === 'tetris' && window.Ntetris && window.Ntetris.fit) window.Ntetris.fit();

    if (window.scrollTo) window.scrollTo(0, 0);
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      show(tab.getAttribute('data-game'));
      tab.blur();
    });
  });

  if (toPacman) {
    toPacman.addEventListener('click', function () {
      show('pacman');
      toPacman.blur();
    });
  }

  window.NGames = { show: show, current: current };
  show('tetris');
})();
