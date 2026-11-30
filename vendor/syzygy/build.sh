#!/bin/sh
set -eu
cd "$(dirname "$0")"
# Emscripten 6.0.13. SINGLE_FILE embeds WASM, so the worker needs no URL imports.
emcc src/bridge.c src/tbprobe.c -Isrc -O3 -DTB_NO_THREADS \
  -sMODULARIZE=1 -sEXPORT_NAME=createSyzygyModule -sSINGLE_FILE=1 \
  -sENVIRONMENT=worker,node -sFORCE_FILESYSTEM=1 -sALLOW_MEMORY_GROWTH=1 \
  -sINITIAL_MEMORY=33554432 -sMAXIMUM_MEMORY=134217728 \
  '-sEXPORTED_FUNCTIONS=["_syzygy_init","_syzygy_probe"]' \
  '-sEXPORTED_RUNTIME_METHODS=["FS","ccall"]' -o fathom.js
