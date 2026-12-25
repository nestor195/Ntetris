/* Selector de juego: Ntetris o Ms. Pac-Man, en la misma página. */
(function () {
  'use strict';

  var tetrisEl = document.getElementById('game-tetris');
  var pacEl = document.getElementById('game-pacman');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.game-tab'));
  var toPacman = document.getElementById('toPacmanBtn');

  function current() {
    return document.body.getAttribute('data-game') === 'pacman' ? 'pacman' : 'tetris';
  }

  function show(name) {
    var pac = name === 'pacman';
    if (pac === (current() === 'pacman')) {
      // ya está en pantalla, solo asegura el tamaño
      if (pac && window.MsPacman) window.MsPacman.fit();
      return;
    }
    document.body.setAttribute('data-game', pac ? 'pacman' : 'tetris');
    tetrisEl.hidden = pac;
    pacEl.hidden = !pac;
    tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-game') === (pac ? 'pacman' : 'tetris');
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (pac) {
      if (window.Ntetris && window.Ntetris.state === 'playing') window.Ntetris.pause();
      if (window.MsPacman) window.MsPacman.show();
    } else {
      if (window.MsPacman) window.MsPacman.hide();
      if (window.Ntetris && window.Ntetris.fit) window.Ntetris.fit();
    }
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
