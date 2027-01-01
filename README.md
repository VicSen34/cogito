# Cogito: juegos de lógica

App de juegos de lógica generados al momento, en español. Sin dependencias ni paso de compilación para jugar en local.

**Jugar (con sincronización):** el artifact de Claude «Cogito» (claude.ai o app móvil de Claude). Ahí el progreso, las rachas y las partidas a medias se guardan en tu cuenta y se sincronizan entre el ordenador y el móvil.

**Jugar en local:** abre `index.html`, o sirve la carpeta (`python -m http.server 8765`) y visita http://localhost:8765. Fuera de Claude el progreso queda en el navegador; usa *Ajustes → Copiar código de respaldo / Importar* para pasarlo entre dispositivos.

## Juegos

| Juego | Tipo | Tamaños |
|---|---|---|
| Sudoku | Números, 5 niveles graduados por técnica | 9×9 |
| Minas | Buscaminas que siempre se resuelve sin adivinar | 8×8 → 14×14 |
| Reinas | Una reina por fila, columna y región (Star Battle) | 6×6 → 10×10 |
| Conecta | Une parejas de colores llenando el tablero (Numberlink) | 5×5 → 9×9 |
| Fusión | Desliza y fusiona fichas (tipo 2048) | 4×4, 5×5 |
| Nonograma | Pistas numéricas que esconden un dibujo | 5×5 → 20×20 |
| Nonograma color | Nonograma con bloques de varios colores | 5×5 → 20×20 |
| Mosaico | Cada número cuenta las casillas pintadas de su 3×3 (Fill-a-Pix) | 6×6 → 15×15 |
| Nurikabe | Islas del tamaño de cada número en un mar conectado | 5×5 → 9×9 |
| Tapa | Un muro continuo guiado por los bloques que rodean cada pista | 5×5 → 10×10 |
| Sol y Luna | Binario 6×6 con signos = y × | 6×6 |
| Recorrido | Un trazo por todas las casillas siguiendo los números | 5×5 → 8×8 |
| Binario | Equilibra dos colores | 6×6 → 12×12 |
| Palabra | Adivina la palabra oculta con pistas de colores (tipo Wordle) | 5–6 letras |
| Código | Descifra el código de colores (tipo Mastermind) | 4–5 posiciones |
| Calcudoku | Cuadrado latino con jaulas aritméticas | 4×4 → 7×7 |
| Hitori | Tacha repetidos sin aislar zonas | 5×5 → 9×9 |
| Acertijo de Einstein | Deducción con pistas escritas | 3×4 → 4×5 |
| Acertijos | 18 acertijos laterales y de deducción | — |

Todos los tableros se generan a partir de una semilla y los de lógica tienen solución única. Extras: reto diario y racha, XP y niveles, logros, guardado automático de la partida, pistas, deshacer, revisar errores, tema claro/oscuro.

## Estructura

```
index.html          punto de entrada
css/styles.css      estilos (claro + oscuro, móvil)
js/core.js          RNG con semilla, registro, almacenamiento con marcas de tiempo, utilidades
js/sync.js          sincronización con la base de datos del artifact (por usuario) + código de respaldo
js/numbergrid.js    tablero compartido de Sudoku / Calcudoku
js/shadegrid.js     tablero y lógica compartidos de Mosaico / Nurikabe / Tapa
js/puzzles/*.js     un archivo por juego: generador + solver + interfaz
js/words.js         palabras de 5 y 6 letras (generado desde wspanish; soluciones comunes + intentos válidos)
js/riddles.js       acertijos
js/app.js           navegación, inicio, progreso, ajustes, partida, XP y logros
test/               tests de generadores (node test/generators.test.js [juego] [repeticiones])
build.js            empaqueta todo en dist/cogito.html (lo que se sube al artifact)
```

## Añadir un juego

Crea `js/puzzles/<id>.js` que llame a `LG.register({ id, name, cat, tagline, icon, rules, controls, difficulties, labels?, daily?, timed?, generate, create })` y añade su `<script>` a `index.html`. `create(host, ctx)` recibe `{ difficulty, rng, onWin, onLose, saved, toast, live }` y devuelve `{ save, undo?, hint?, check?, restart?, onKey?, destroy? }`. `save()` devuelve el estado del jugador en JSON; al reabrir la partida llega en `ctx.saved`.

## Publicar

`node build.js` y sube `dist/cogito.html` como `index.html` del artifact (capacidades declaradas: `db`, `user`, `ui`).
