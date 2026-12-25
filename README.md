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

En el celular se juega con gestos sobre el tablero (ver abajo). Además quedan los botones táctiles debajo del tablero: mover, rotar, bajar y soltar de golpe.

## Gestos en el celular

Todo se hace sobre el tablero, sin tocar los botones:

- **Arrastrar el dedo de costado**: la pieza acompaña al dedo, celda por celda (si movés una celda y media, se mueve dos).
- **Tocar**: rota la pieza.
- **Deslizar hacia abajo**: baja la pieza acompañando el dedo (caída suave).
- **Deslizar rápido hacia abajo**: la suelta de golpe, como la barra espaciadora.
- **Deslizar hacia arriba**: rota al revés.

El tablero tiene `touch-action: none`, así que los gestos no scrollean la página ni hacen zoom. Además `overscroll-behavior: none` en `html`/`body` y un `preventDefault` en el `touchmove` cortan el **pull-to-refresh** de Chrome en Android y el rebote de Safari en iPhone: arrastrar el dedo hacia abajo no recarga la página. Si el contenido no entra en la pantalla (por ejemplo con la letra más grande), el scroll normal sigue funcionando. Cada gesto se mide contra la posición de la pieza (no contra los eventos), así que un dedo quieto o un movimiento largo no repiten el movimiento de más.

El tamaño de la celda se calcula al cargar y al girar el teléfono, para que el tablero, el panel y los botones entren siempre en pantalla.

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
