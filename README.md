# Ntetris · Ms. Pac-Man · Frutas

Tres juegos en la misma página, sin frameworks ni dependencias. Arriba de todo hay tres pestañas (**Ntetris**, **Ms. Pac-Man** y **Frutas**) para pasar de uno al otro; también se puede entrar a Ms. Pac-Man desde el botón *Jugar Ms. Pac-Man* de la pantalla de inicio del Tetris. Al cambiar de juego, el que queda atrás se pausa.

## Ntetris

Tetris clásico en JavaScript vanilla: el tablero y las piezas son elementos HTML (`div`) y el estilo de las piezas está en CSS.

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
- Al pasar de nivel aparece una pantalla con los **bailarines rusos**, el guiño clásico del Tetris: tres bailarines dibujados píxel por píxel que se agachan y patean al ritmo. El juego se detiene unos 3,6 segundos y sigue solo; también se cierra con un toque en la pantalla, con **Seguir** o con **Enter**.

## Transiciones

- Al rotar, la pieza gira sobre sí misma (un cuarto de vuelta) en unos 120 ms.
- Al bajar, la pieza se desliza una celda en vez de saltar; al moverse de costado, se desliza hacia el lado.
- La duración se acorta cuando el nivel acelera (en el nivel 12 el giro dura ~65 ms y la caída ~70 ms, menos que el intervalo de caída), así que nunca se atrasa ni se acumula.
- Con `prefers-reduced-motion` las transiciones se desactivan.

El récord queda guardado en el navegador (`localStorage`).

## Ms. Pac-Man

El laberinto se dibuja en un `<canvas>` y el juego corre entero en JavaScript vanilla.

- **← → ↑ ↓** en la compu (también W A S D).
- En el celular: **arrastrá el dedo** sobre el laberinto en la dirección que quieras ir; podés corregir el rumbo sin levantar el dedo. **Un toque** (sin arrastrar) pone pausa y otro toque la saca.
- **P** pausa, **R** reinicia, **Enter** o **Espacio** arranca.

Reglas, como el arcade:

- Punto chico: 10 puntos. Píldora grande: 50 y asusta a los fantasmas 7 segundos (el tiempo se acorta a medida que suben los niveles).
- Comerse un fantasma asustado: 200, 400, 800 y 1600 si los comés seguidos. Después vuelve a la casa y sale de nuevo.
- **Blinky** (rojo), **Pinky** (rosa), **Inky** (celeste) y **Clyde** (naranja), cada uno con su forma de perseguir: Blinky va derecho, Pinky se adelanta cuatro casillas, Inky combina la posición de Blinky con la de Ms. Pac-Man y Clyde se acerca hasta ocho casillas y después se va a su rincón.
- La casa de los fantasmas tiene **dos puertas**, así que salen por cualquiera de las dos.
- Hay **dos laberintos** que se alternan al subir de nivel, y la velocidad sube un poco en cada uno.
- **Fruta** a los 70 y a los 170 puntos comidos, y cambia con el nivel: cereza (100), frutilla (200), naranja (500), galletita (700), manzana (1000), pera (2000) y banana (5000). En el panel se ve la fruta del nivel.
- Tres vidas. Al comer todos los puntos del laberinto pasás de nivel.
- Récord guardado en el navegador (`localStorage`).

En el celular el laberinto se ajusta al ancho y al alto de la pantalla: entra sin scroll, sin zoom y sin recarga por gesto (`touch-action: none`, `overscroll-behavior: none` y el mismo bloqueo de `touchmove` que usa el Tetris).

## Frutas

El juego de juntar frutas, estilo *Suika*: caen frutas dentro de una caja y dos iguales que se tocan se juntan en una más grande. Está dibujado en un `<canvas>` y la física es propia, sin librerías.

- **En la compu**: **← →** mueven la fruta que espera arriba, **espacio** o **Enter** la sueltan, **P** pausa y **R** reinicia.
- **En el celular**: arrastrá el dedo para apuntar y soltá para tirar la fruta. Un toque sin arrastrar también la tira donde tocaste.

Reglas:

- Las frutas caen solas: ruedan, se apilan y se empujan entre ellas.
- Dos frutas **iguales** que se tocan se juntan en la siguiente más grande y suman puntos.
- Hay once frutas: cereza, frutilla, uva, mandarina, naranja, manzana, pera, durazno, ananá, melón y sandía. De arriba solo caen las cinco más chicas.
- Dos sandías juntas revientan y suman 100 puntos.
- Si la pila queda por encima de la línea punteada durante casi dos segundos, se termina la partida; mientras está pasada de la línea, la línea se pone roja.
- Récord guardado en el navegador (`localStorage`).

La física usa pasos fijos (120 por segundo, como mucho seis por cuadro): gravedad, choques entre frutas con rebote y roce, y choques contra las paredes y el piso. Así la pila se acomoda igual en cualquier pantalla, sin depender de los cuadros por segundo.

## Archivos

- `index.html` — estructura del tablero, panel de puntaje y controles.
- `styles.css` — colores clásicos de las piezas, brillo por nivel y diseño responsive.
- `ntetris.js` — lógica del Tetris: piezas, rotación, colisiones, líneas, niveles y velocidad.
- `mspacman.js` — Ms. Pac-Man: laberintos, movimiento, inteligencia de los fantasmas, puntos, frutas, vidas y niveles.
- `mspacman.css` — pestañas de juego y diseño del panel y del tablero de Ms. Pac-Man.
- `frutas.js` — Juntar frutas: física de las frutas, choques, mezclas, puntos y línea de peligro.
- `frutas.css` — diseño del panel y de la caja de Juntar frutas.
- `games.js` — el selector que muestra un juego y pausa los otros.
