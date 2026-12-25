# Ntetris

Tetris clásico en JavaScript vanilla: el tablero y las piezas son elementos HTML (`div`) y el estilo de las piezas está en CSS. Sin frameworks ni dependencias.

## Cómo jugar

Abrí `index.html` en el navegador (doble clic alcanza, no hace falta servidor) y tocá **Jugar**.

- **← →**: mover la pieza
- **↑**: rotar
- **↓**: bajar más rápido
- **Espacio**: bajar de golpe
- **P**: pausa / seguir
- **R**: reiniciar

En el celular aparecen botones táctiles abajo: mover, rotar, bajar y soltar de golpe.

## Puntaje y niveles

- 1 línea: 100 puntos · 2 líneas: 300 · 3 líneas: 500 · 4 líneas: 800 (multiplicado por el nivel).
- Cada 1500 puntos subís un nivel (hasta el nivel 12) y la pieza cae más rápido.
- A partir del nivel 4 las piezas empiezan a brillar más, y el tablero también.

El récord queda guardado en el navegador (`localStorage`).

## Archivos

- `index.html` — estructura del tablero, panel de puntaje y controles.
- `styles.css` — colores clásicos de las piezas, brillo por nivel y diseño responsive.
- `ntetris.js` — lógica del juego: piezas, rotación, colisiones, líneas, niveles y velocidad.
