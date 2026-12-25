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
- En el panel, debajo del nivel, se ve el **objetivo** del siguiente nivel (`objetivo 4500`) y una barra con lo que falta. Al llegar, el número del nivel hace un pulso y la barra destella. En el nivel 12 dice `nivel máximo` y la barra queda llena.
- A partir del nivel 4 las piezas empiezan a brillar más, y el tablero también.

## Transiciones

- Al rotar, la pieza gira sobre sí misma (un cuarto de vuelta) en unos 120 ms.
- Al bajar, la pieza se desliza una celda en vez de saltar; al moverse de costado, se desliza hacia el lado.
- La duración se acorta cuando el nivel acelera (en el nivel 12 el giro dura ~65 ms y la caída ~70 ms, menos que el intervalo de caída), así que nunca se atrasa ni se acumula.
- Con `prefers-reduced-motion` las transiciones se desactivan.

El récord queda guardado en el navegador (`localStorage`).

## Archivos

- `index.html` — estructura del tablero, panel de puntaje y controles.
- `styles.css` — colores clásicos de las piezas, brillo por nivel y diseño responsive.
- `ntetris.js` — lógica del juego: piezas, rotación, colisiones, líneas, niveles y velocidad.
