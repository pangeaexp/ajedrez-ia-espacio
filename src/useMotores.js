import { useEffect, useRef } from 'react'
import { uciToLegalMove } from './tablero.js'
import { createStockfishClient, parseChessSearchInfo } from './stockfish.js'
import { chessSyzygyEligible, chessSyzygyOutcome, createSyzygyClient } from './syzygy.js'

// One lazy client per engine for the life of the mounted prototype.
export function useMotores({
  stockfishSource,
  stockfishWasmUrl,
  syzygySource,
  syzygyWorkerSource,
  syzygyTables,
  syzygyManifest,
  rules: { fenFor, sq, san, legal, apply, positionKey, terminal, bestMove, keysFor },
  history,
  engineForColor,
  eloForColor,
  engineName,
  onFallback,
}) {
  const stockfishAssetsRef = useRef(null),
    stockfishClientRef = useRef(null),
    stockfishGameRef = useRef(0)
  const syzygyClientRef = useRef(null)

  const stockfishBestMove = async (
    position,
    cancelled,
    searchDepth,
    stats,
    entries,
    onAnalysis = null,
    multiPV = 1,
    targetElo = null,
    infinite = false
  ) => {
    const started = performance.now(),
      gameToken = stockfishGameRef.current
    let peakDepth = 0,
      nodes = 0
    if (stats) {
      stats.depth = 0
      stats.nodes = 0
      stats.elapsedMs = 0
      stats.targetElo = targetElo
      stats.engine = 'Stockfish 19 Lite'
    }
    if (!stockfishClientRef.current)
      stockfishClientRef.current = createStockfishClient({
        makeWorker: (url) => new Worker(url),
        setTimer: setTimeout,
        clearTimer: clearTimeout,
        setPoll: setInterval,
        clearPoll: clearInterval,
        loadAssets: () => {
          if (!stockfishAssetsRef.current)
            stockfishAssetsRef.current = (async () => {
              const response = await fetch(stockfishWasmUrl)
              if (!response.ok) throw Error('No se pudo leer el módulo WASM local.')
              const bytes = await response.arrayBuffer()
              return {
                wasmUrl: URL.createObjectURL(new Blob([bytes], { type: 'application/wasm' })),
                sourceUrl: URL.createObjectURL(new Blob([stockfishSource], { type: 'text/javascript' })),
              }
            })()
          const loading = stockfishAssetsRef.current
          return loading.catch((error) => {
            if (stockfishAssetsRef.current === loading) stockfishAssetsRef.current = null
            throw error
          })
        },
      })
    const client = stockfishClientRef.current
    try {
      const depthByLevel = [6, 9, 12],
        engineDepth = depthByLevel[Math.max(0, Math.min(2, searchDepth - 1))]
      const command =
        'position fen ' +
        fenFor(entries[0]?.before || position) +
        (entries.length
          ? ' moves ' +
            entries
              .map((h) => sq(h.move.from) + sq(h.move.to) + (h.move.promote ? h.move.promotion || 'q' : ''))
              .join(' ')
          : '')
      const uci = await client.search({
        position: command,
        depth: engineDepth,
        gameToken,
        cancelled,
        multiPV,
        targetElo,
        infinite,
        clock: stats?.clock ?? null,
        onInfo: (depth, count) => {
          if (depth !== null) peakDepth = depth
          nodes = count
          if (stats) {
            stats.depth = peakDepth
            stats.nodes = count
            stats.elapsedMs = performance.now() - started
          }
        },
        onAnalysis: (line) => {
          if (cancelled() || !/\bpv /.test(line)) return
          const info = parseChessSearchInfo(line, position.turn, multiPV)
          if (!info) return
          if (info.depth !== null) peakDepth = info.depth
          if (info.nodes !== null) nodes = info.nodes
          const pv = line
              .split(/\bpv /)[1]
              .trim()
              .split(/\s+/)
              .slice(0, infinite ? 16 : 8),
            moves = []
          let current = position
          for (const uci of pv) {
            const move = uciToLegalMove(uci, legal(current))
            if (!move) break
            moves.push(move)
            current = apply(current, move)
          }
          if (moves.length)
            onAnalysis?.({
              ...info,
              targetElo,
              moves,
              depth: peakDepth,
              targetDepth: engineDepth,
              nodes,
              elapsedMs: Math.max(0, performance.now() - started),
              kind: 'pv',
            })
        },
      })
      if (cancelled() || uci === null) return null
      const move = uciToLegalMove(uci, legal(position))
      if (uci !== '(none)' && uci !== '0000' && !move) {
        const error = Error('Stockfish devolvió una jugada que no es legal en la posición actual.')
        client.invalidate(error)
        throw error
      }
      return move
    } finally {
      if (stats) {
        stats.depth = peakDepth
        stats.nodes = nodes
        stats.elapsedMs = Math.max(0, performance.now() - started)
      }
    }
  }

  const probeSyzygy = async (position, entries = [], cancelled = () => false, suppliedKeys = null) => {
    if (!chessSyzygyEligible(position) || cancelled()) return null
    const rootFen = fenFor(position),
      rootKeys = suppliedKeys?.length ? suppliedKeys : keysFor(entries, position),
      state = terminal(position, rootKeys)
    if (state.over)
      return { source: 'syzygy', fen: rootFen, turn: position.turn, terminal: state, moves: [] }
    try {
      if (!syzygyClientRef.current)
        syzygyClientRef.current = createSyzygyClient({
          setTimer: setTimeout,
          clearTimer: clearTimeout,
          loadAssets: async () => ({
            source: syzygySource + '\n' + syzygyWorkerSource,
            tables: syzygyTables,
            manifest: JSON.parse(syzygyManifest),
          }),
          makeWorker: (source) => {
            const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
            try {
              return new Worker(url)
            } finally {
              URL.revokeObjectURL(url)
            }
          },
        })
      const result = await syzygyClientRef.current.probe(rootFen)
      if (cancelled()) return null
      const legalMoves = legal(position),
        moves = result.moves.map((row) => ({ ...row, move: uciToLegalMove(row.uci, legalMoves) }))
      let best = uciToLegalMove(result.bestUci, legalMoves)
      if (
        !best ||
        moves.length !== legalMoves.length ||
        new Set(moves.map((row) => row.uci)).size !== legalMoves.length ||
        moves.some((row) => !row.move)
      )
        throw Error('Jugadas Syzygy incompatibles con la posición.')
      // Repetition depends on the full game, so apply it outside the FEN cache.
      const resultForMover = (state) =>
        state.result === '1/2-1/2' ? 0 : state.result === (position.turn === 'w' ? '1-0' : '0-1') ? 1 : -1
      const counts = new Map()
      for (const key of rootKeys) counts.set(key, (counts.get(key) || 0) + 1)
      const repetitionThreat = [...counts.values()].some((count) => count >= 2)
      const candidates = moves.map((row) => {
        const after = apply(position, row.move),
          childKey = positionKey(after),
          childKeys = [...rootKeys, childKey]
        const state = terminal(after, childKeys)
        let outcome = state.over ? resultForMover(state) : chessSyzygyOutcome(row.wdl50)
        let reason = state.over ? state.text : null
        // A defender can take an immediate repetition draw on its next turn.
        if (outcome > 0 && !state.over && repetitionThreat) {
          for (const reply of legal(after)) {
            const next = apply(after, reply),
              key = positionKey(next)
            if (childKeys.filter((value) => value === key).length < 2) continue
            const replyState = terminal(next, [...childKeys, key])
            if (replyState.over && resultForMover(replyState) < outcome) {
              outcome = resultForMover(replyState)
              reason = 'Respuesta rival: ' + replyState.text
            }
          }
        }
        return {
          ...row,
          outcome,
          reason,
          terminal: state.over,
          repetitions: rootKeys.filter((value) => value === childKey).length,
          zeroing: after.half === 0,
        }
      })
      candidates.sort((a, b) => {
        if (a.outcome !== b.outcome) return b.outcome - a.outcome
        // Take mate or a declared draw before continuing to play.
        if (a.outcome >= 0 && a.terminal !== b.terminal) return a.terminal ? -1 : 1
        // Winning DTZ must decrease; delaying conversion is appropriate in a loss.
        if (a.outcome !== 0 && a.dtz !== b.dtz) return a.outcome > 0 ? a.dtz - b.dtz : b.dtz - a.dtz
        if (a.repetitions !== b.repetitions) return a.repetitions - b.repetitions
        if (a.outcome === 0 && a.zeroing !== b.zeroing) return a.zeroing ? -1 : 1
        if (a.wdl50 !== b.wdl50) return b.wdl50 - a.wdl50
        return a.uci < b.uci ? -1 : a.uci > b.uci ? 1 : 0
      })
      best = candidates[0].move
      return { ...result, best, moves, candidates, outcome: candidates[0].outcome }
    } catch (error) {
      if (!cancelled()) return { fen: rootFen, error: String(error?.message || error) }
    }
    return null
  }

  const chooseBestMove = async (
    position,
    positionKeys,
    cancelled,
    searchDepth,
    seed,
    stats,
    selectedEngine = engineForColor(position.turn),
    entries = history,
    onAnalysis = null,
    allowSyzygy = true,
    targetElo = stats ? eloForColor(position.turn) : null
  ) => {
    const publish = (info, engine) => {
      if (cancelled() || !info.moves?.length || (!stats && !onAnalysis)) return
      let current = position
      const line = info.moves.map((move) => {
        const label = san(current, move)
        current = apply(current, move)
        return label
      })
      const analysis = {
        ...info,
        wdl: engine.startsWith('Stockfish') ? info.wdl || null : null,
        targetElo: engine.startsWith('Stockfish') ? (stats?.targetElo ?? null) : null,
        line,
        engine,
        rootFen: fenFor(position),
        rootPly: entries.length,
        status: 'searching',
        elapsedMs: info.elapsedMs || 0,
      }
      analysis.nps = info.nps ?? Math.round((analysis.nodes * 1000) / Math.max(1, analysis.elapsedMs))
      if (stats) stats.analysis = analysis
      onAnalysis?.(analysis)
    }
    const finish = (move, engine) => {
      if (!move || cancelled()) return move
      const previous = stats?.analysis,
        first = previous?.moves[0]
      if (
        !first ||
        sq(first.from) !== sq(move.from) ||
        sq(first.to) !== sq(move.to) ||
        (first.promotion || 'q') !== (move.promotion || 'q')
      )
        publish(
          {
            moves: [move],
            depth: stats?.depth || searchDepth,
            nodes: stats?.nodes || 0,
            evaluation: engine.startsWith('Motor local') ? stats?.evaluation || null : null,
            kind: 'chosen',
          },
          engine
        )
      if (stats) {
        stats.engine = engine
        if (stats.analysis) {
          stats.analysis = {
            ...stats.analysis,
            status: 'completed',
            depth: stats.depth,
            nodes: stats.nodes,
            elapsedMs: stats.elapsedMs,
            nps: Math.round((stats.nodes * 1000) / Math.max(1, stats.elapsedMs)),
          }
          stats.evaluation = stats.analysis.evaluation || null
        }
      }
      return move
    }
    const local = async (engine) => {
      if (stats) stats.targetElo = null
      return finish(
        await bestMove(position, positionKeys, cancelled, searchDepth, seed, stats, (info) =>
          publish(info, engine)
        ),
        engine
      )
    }
    if (cancelled()) return null
    if (stats) {
      delete stats.moveSource
      delete stats.tablebase
      delete stats.tablebaseFallbackReason
    }
    if (allowSyzygy && chessSyzygyEligible(position)) {
      const started = performance.now()
      const table = await probeSyzygy(position, entries, cancelled, positionKeys)
      if (cancelled()) return null
      if (table?.terminal) return null
      if (table?.best) {
        const engine = engineName(selectedEngine),
          chosen = table.candidates.find((row) => row.move === table.best)
        const tablebase = {
          source: 'syzygy',
          fen: table.fen,
          wdl: table.wdl,
          wdl50: table.wdl50,
          dtz: table.dtz,
          moveDtz: chosen.dtz,
          outcome: chosen.outcome,
          reason: chosen.reason || 'dtz',
          selectedEngine,
        }
        if (stats) {
          delete stats.analysis
          delete stats.evaluation
          delete stats.fallbackReason
          Object.assign(stats, {
            engine,
            moveSource: 'syzygy',
            tablebase,
            depth: 0,
            nodes: 0,
            targetElo: null,
            elapsedMs: Math.max(0, performance.now() - started),
          })
        }
        publish(
          {
            moves: [table.best],
            depth: 0,
            nodes: 0,
            evaluation: null,
            wdl: null,
            kind: 'tablebase',
            moveSource: 'syzygy',
            tablebase,
            elapsedMs: Math.max(0, performance.now() - started),
          },
          engine
        )
        return finish(table.best, engine)
      }
      if (stats && table?.error) stats.tablebaseFallbackReason = table.error
    }
    if (selectedEngine !== 'stockfish') return local('Motor local reforzado')
    try {
      return finish(
        await stockfishBestMove(
          position,
          cancelled,
          searchDepth,
          stats,
          entries,
          (info) => publish(info, 'Stockfish 19 Lite'),
          1,
          targetElo
        ),
        'Stockfish 19 Lite'
      )
    } catch (error) {
      if (cancelled()) return null
      onFallback(
        'Stockfish no pudo calcular esta jugada; se usa el motor local reforzado. ' +
          String(error?.message || '')
      )
      onAnalysis?.(null)
      if (stats) {
        delete stats.analysis
        delete stats.evaluation
        stats.fallbackReason = String(error?.message || 'Error del motor seleccionado.')
      }
      return local('Motor local reforzado · respaldo')
    }
  }

  useEffect(
    () => () => {
      stockfishClientRef.current?.dispose()
      stockfishClientRef.current = null
      const loading = stockfishAssetsRef.current
      stockfishAssetsRef.current = null
      loading
        ?.then((assets) => {
          URL.revokeObjectURL(assets.wasmUrl)
          URL.revokeObjectURL(assets.sourceUrl)
        })
        .catch(() => {})
    },
    []
  )
  useEffect(
    () => () => {
      syzygyClientRef.current?.dispose()
      syzygyClientRef.current = null
    },
    []
  )

  return {
    stockfishBestMove,
    probeSyzygy,
    chooseBestMove,
    cancelStockfish: () => stockfishClientRef.current?.cancel(),
    cancelObsoleteStockfish: () => stockfishClientRef.current?.cancelCancelled(),
    nextStockfishGame: () => {
      stockfishGameRef.current++
    },
  }
}
