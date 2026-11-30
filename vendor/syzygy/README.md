# Syzygy local · 3 y 4 piezas

Lector compartido por Stockfish y el motor local para análisis, entrenamiento
y selección de jugadas. Los reyes cuentan como piezas. Ambos motores usan
WDL y DTZ en finales cubiertos, con respaldo al motor elegido si falla la consulta. No se consulta ninguna API ni se descarga nada durante el juego.

## Procedencia

- Fathom: [jdart1/Fathom](https://github.com/jdart1/Fathom), commit
  `c9c6fef0dddc05d2e242c183acf5833149ab676d`. Fuentes sin modificar en `src/`,
  salvo el adaptador propio `bridge.c`. Licencia MIT en `LICENSE`.
- 35 WDL (`.rtbw`) y 35 DTZ (`.rtbz`) de los directorios
  [WDL](https://tablebase.lichess.ovh/tables/standard/3-4-5-wdl/) y
  [DTZ](https://tablebase.lichess.ovh/tables/standard/3-4-5-dtz/) de Lichess,
  seleccionando exclusivamente material de hasta cuatro piezas.
- Datos binarios: 4.346.080 bytes (4,145 MiB). `tables.json` contiene esos
  archivos en base64 (5.795.964 bytes), para importarlos como recurso local
  `?raw` en Kunobi sin depender de extensiones de archivo no reconocidas.
- `manifest.json` fija tamaño y SHA-256 de cada tabla. Las pruebas verifican
  todos los hashes. El worker verifica tamaños y, cuando Web Crypto está
  disponible, también SHA-256 antes de abrirlas.

## Reproducir

Con Emscripten **6.0.13** en PATH:

```sh
sh vendor/syzygy/build.sh
```

Genera `fathom.js`, con WASM incrustado, memoria inicial de 32 MiB y límite de
128 MiB. El sistema de archivos vive en memoria dentro de un worker de un hilo.
No requiere SharedArrayBuffer ni servidor de tablas.

Para volver a descargar los mismos datos:

```sh
python3 vendor/syzygy/download.py
```

Este comando de mantenimiento requiere red y rechaza cambios respecto al
manifiesto existente. La ejecución del prototipo usa solo los archivos locales.

## Contrato

El adaptador recibe FEN completa y conserva turno, captura al paso y contador.
WDL base devuelve −2, −1, 0, +1, +2 desde el bando que mueve. El resultado raíz
ajusta WDL al contador actual mediante DTZ. Los valores ±1 son tablas con la
regla de 50 movimientos, aunque exista victoria o derrota sin esa regla.
DTZ tiene signo desde el bando que mueve y no es distancia al mate. En WDL ±1,
los valores superiores a 100 son una codificación Syzygy, no distancia literal.

El componente valida las jugadas contra su generador legal; da prioridad a mate,
ahogado, material insuficiente, 100 medios movimientos y triple repetición del
historial. Ordena las candidatas por resultado efectivo y DTZ, incluyendo las repeticiones
inmediatas y las respuestas del defensor que permiten una tercera repetición.
Minimiza DTZ al ganar y lo maximiza al perder; comprueba el historial antes de
cada selección, fuera de la caché FEN. Las tablas no codifican el historial completo de repeticiones.

El cliente mantiene un worker por tablero, consultas concurrentes deduplicadas y
una caché de 64 FEN completas. Se descartan resultados de contextos anteriores al
navegar, importar o revisar una variante. Los errores se muestran como falta de
tablas; entrenamiento recurre al motor seleccionado e identifica ese respaldo.
El worker se libera al desmontar el componente y puede recuperarse tras un fallo.

## Verificar

```sh
node --test tests/chess.test.cjs tests/auditorias.test.cjs tests/syzygy.test.cjs
```

La suite dedicada usa el WASM real en un worker con acceso de red prohibido.
Comprueba hashes, ambos turnos, contador 99, finales ganados/tablas, captura,
mate, las cuatro promociones, captura al paso, caché, errores y cierre.
La página `prueba-syzygy-2026-11-01.mdx` comprueba la interfaz real en Kunobi.

## Variantes y análisis infinito

La comparación construye hasta tres líneas de ocho medios movimientos con la selección Syzygy compartida. El análisis ∞ amplía los horizontes a 16, 32, 64 y hasta 128, deteniéndose cuando las líneas son terminales o se alcanza el límite. Cada SAN conserva WDL/DTZ desde blancas, FEN y contador de la posición resultante. Cada rama usa su propio historial y se detiene en los finales locales declarados. Las variantes del motor que entran en cobertura también se anotan. Un fallo intermedio deja una consulta parcial explícita. Véase `syzygy-variantes-2026-11-01.mdx`.

## Auditoría independiente

El cliente reconoce los centinelas terminales de Fathom y no produce jugadas ficticias en mate/ahogado. Cada worker y petición conserva su generación; eventos y limpiezas de un lector retirado no interfieren con su sustituto. Entrenamiento consulta Syzygy una sola vez por acción antes del respaldo. La auditoría contrasta 1.684 posiciones y 19.778 sucesoras con chess 1.11.2, además de cuarenta partidas completas. Véase `auditoria-syzygy-2026-11-01.mdx`.
