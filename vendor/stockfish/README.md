# Stockfish 19 Lite · WASM

- Motor: Stockfish 19.0.0, compilación `lite-single` de Stockfish.js.
- Ejecución: Web Worker y WebAssembly de un hilo; el código y los binarios se empaquetan localmente en el Space. No se descargan en tiempo de juego.
- Fuente del paquete y notas de compilación: [nmrugg/stockfish.js v19.0.0](https://github.com/nmrugg/stockfish.js/tree/v19.0.0).
- Motor upstream: Stockfish; licencia GPL-3.0. Texto completo en [`Copying.txt`](Copying.txt).

El usuario puede seleccionar este motor o el motor local reforzado. Los niveles corresponden a búsquedas UCI de profundidad máxima 6, 9 y 12. La aplicación valida `bestmove` contra sus movimientos legales antes de aplicarlo y usa el motor local si Stockfish no está disponible.

SHA-256:

- `stockfish-19-lite-single.js`: `d3344124ab067fb0b90ee77873bb8e9fbf5fc01bc525fe714b0f942581e889e6`
- `stockfish-19-lite-single.wasm`: `57ac2d72312aba346760e3f173f687a8c211208e97a87268436f7f0e10bb5387`
