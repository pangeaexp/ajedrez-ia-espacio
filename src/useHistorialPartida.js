import { useMemo, useState } from 'react'
import { REVIEW_THRESHOLDS } from './revision.js'

export function useHistorialPartida({
  game,
  importing,
  seriesActive,
  analysis: {
    comparison,
    comparisonConfig,
    comparisonSnapshot,
    comparisonJobRef,
    comparisonLiveRef,
    comparisonFollowRef,
    liveCalculation,
    calculationTicket,
  },
  rules: { apply, copyPos, fenFor, positionKey, san, terminal },
  actions: {
    dispatchGame,
    cancelSeries,
    stopComparison,
    freezeComparison,
    cancelObsoleteStockfish,
    nextStockfishGame,
    setComparison,
    setComparisonSnapshot,
    setComparisonRevision,
    setShowCalculation,
    setHistoryPaused,
    setAuto,
    setStepping,
    setNotice,
    setRecovered,
    setSelected,
    setTrainingMessage,
    startPuzzle,
  },
}) {
  const { pos, history, cursor, historyPaused, clock, variations, variation } = game
  const [variantPreview, setVariantPreview] = useState(null)

  // Durante la revisión, las jugadas en el tablero crean o amplían variantes propias.
  const exploring = cursor !== null && !variantPreview && !importing

  const reviewing = cursor !== null
  // Keep each move's actual ply, including a FEN whose first move is black.
  const historyRows = []
  history.forEach((entry, index) => {
    let row = historyRows[historyRows.length - 1]
    if (entry.color === 'w' || !row || row.full !== entry.full) {
      row = { full: entry.full, white: null, black: null }
      historyRows.push(row)
    }
    row[entry.color === 'w' ? 'white' : 'black'] = { entry, ply: index + 1 }
  })
  const viewPly = reviewing ? Math.min(cursor, history.length) : history.length
  const mainViewPos = reviewing ? history[viewPly]?.before || pos : pos
  const activeComparison =
    comparison &&
    comparison.configKey === comparisonConfig &&
    comparison.historySource === history &&
    comparison.rootPly === viewPly &&
    comparison.rootFen === fenFor(mainViewPos)
      ? comparison
      : null
  const snapshotValid =
    comparisonSnapshot &&
    comparisonSnapshot.rootPly <= history.length &&
    comparisonSnapshot.rootFen === fenFor(history[comparisonSnapshot.rootPly]?.before || pos) &&
    comparisonSnapshot.historySource
      .slice(0, comparisonSnapshot.rootPly)
      .every((entry, index) => entry === history[index])
  const visibleComparison = activeComparison?.lines.length
    ? activeComparison
    : comparisonLiveRef.current && snapshotValid
      ? comparisonSnapshot
      : activeComparison
  const comparisonStale = Boolean(
    visibleComparison &&
    (visibleComparison.rootPly !== viewPly ||
      visibleComparison.rootFen !== fenFor(mainViewPos) ||
      visibleComparison.configKey !== comparisonConfig)
  )
  const comparisonUpdating = Boolean(comparison?.busy)
  const previewLine = variantPreview && visibleComparison?.lines[variantPreview.index]
  // Variante propia en pantalla: se muestra como una línea más desde la posición revisada.
  const userVariation = variation ? variations.find((v) => v.id === variation.id) || null : null
  const userLine = useMemo(
    () =>
      userVariation
        ? {
            moves: userVariation.moves.map((e) => e.move),
            line: userVariation.moves.map((e) => e.notation),
            user: true,
          }
        : null,
    [userVariation]
  )
  const shownLine = userLine || previewLine,
    shownStep = userLine ? variation.step : variantPreview?.step
  const viewPos = shownLine
    ? shownLine.moves.slice(0, shownStep).reduce((p, m) => apply(p, m, m.promotion || 'q'), mainViewPos)
    : mainViewPos

  const liveAnalysis =
    liveCalculation?.ticket === calculationTicket && cursor === null && !historyPaused
      ? liveCalculation
      : null
  let analysisIndex = -1
  if (history[viewPly]?.searchStats?.analysis) analysisIndex = viewPly
  else
    for (let i = viewPly - 1; i >= 0; i--)
      if (history[i].searchStats?.analysis) {
        analysisIndex = i
        break
      }
  const analysisEntry = history[analysisIndex]
  const displayedAnalysis =
    liveAnalysis ||
    (analysisEntry
      ? {
          ...analysisEntry.searchStats.analysis,
          rootKey: analysisEntry.keyBefore || positionKey(analysisEntry.before),
        }
      : null)

  const navigate = (target, followAnalysis = true) => {
    const follow = followAnalysis && comparisonFollowRef.current
    stopComparison()
    comparisonFollowRef.current = follow
    if (follow) setComparisonRevision((value) => value + 1)
    const seriesNotice = cancelSeries()
    dispatchGame({ type: 'navigate', index: target })
    setAuto(false)
    setStepping(false)
    setNotice(seriesNotice + 'La partida queda pausada hasta pulsar Continuar partida')
  }
  const resume = () => {
    const keep =
      comparisonFollowRef.current || Boolean(comparisonSnapshot?.lines.length || comparison?.lines.length)
    comparisonJobRef.current++
    cancelObsoleteStockfish()
    comparisonFollowRef.current = keep
    comparisonLiveRef.current = keep
    const snapshot = comparison?.lines.length ? comparison : comparisonSnapshot
    const retained = snapshot ? { ...snapshot, busy: false, continuous: false } : null
    setComparison(retained)
    setComparisonSnapshot(retained)
    setVariantPreview(null)
    setComparisonRevision((value) => value + 1)
    dispatchGame({ type: 'resume' })
    setRecovered(false)
    setAuto(true)
    setStepping(false)
    setNotice('')
  }

  const selectVariant = (index, step = 0) => {
    const shown = visibleComparison
    if (
      !shown?.lines[index] ||
      !Number.isInteger(step) ||
      step < 0 ||
      step > shown.lines[index].moves.length
    )
      return
    if (comparisonLiveRef.current) {
      const snapshot = {
        ...shown,
        sourceConfigKey: shown.sourceConfigKey || shown.configKey,
        configKey: comparisonConfig,
        historySource: history,
        busy: false,
        continuous: false,
      }
      navigate(shown.rootPly, false)
      comparisonFollowRef.current = true
      setComparison(snapshot)
      setComparisonSnapshot(snapshot)
    } else if (comparison.continuous && comparison.busy) freezeComparison()
    setHistoryPaused(true)
    setAuto(false)
    setStepping(false)
    setSelected(null)
    setVariantPreview({ index, step })
  }
  const stepVariant = (delta) =>
    setVariantPreview((p) =>
      p
        ? { ...p, step: Math.max(0, Math.min(comparison.lines[p.index].moves.length, p.step + delta)) }
        : null
    )
  const leaveVariant = () => {
    setVariantPreview(null)
    setHistoryPaused(true)
    setAuto(false)
    setStepping(false)
    if (comparison?.sourceConfigKey && comparison.sourceConfigKey !== comparisonConfig)
      setComparisonRevision((value) => value + 1)
  }
  const variantKey = (event) => {
    if (!variantPreview || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    if (event.key === 'Home' || event.key === 'End')
      selectVariant(
        variantPreview.index,
        event.key === 'Home' ? 0 : comparison.lines[variantPreview.index].moves.length
      )
    else stepVariant(event.key === 'ArrowLeft' ? -1 : 1)
  }
  const previewCalculation = (step) => {
    const line = displayedAnalysis,
      rootPly = liveAnalysis ? history.length : analysisIndex
    if (!line || rootPly < 0 || !Number.isInteger(step) || step < 0 || step > line.moves.length) return
    const root = history[rootPly]?.before || pos
    navigate(rootPly, false)
    setComparison({
      configKey: comparisonConfig,
      historySource: history,
      root: copyPos(root),
      rootFen: fenFor(root),
      rootPly,
      lines: [line],
      engine: line.engine,
      nodes: line.nodes,
      elapsedMs: line.elapsedMs,
      busy: false,
    })
    setVariantPreview({ index: 0, step })
    setShowCalculation(true)
  }

  const addVariationMove = (m, prom = m?.promotion || 'q') => {
    if (!m || !exploring) return
    const base = viewPos
    stopComparison()
    dispatchGame({
      type: 'variationMove',
      entry: {
        move: { ...m, promotion: m.promote ? prom : undefined },
        notation: san(base, m, prom),
        full: base.full,
        color: base.turn,
        player: 'Variante',
        before: copyPos(base),
        keyBefore: positionKey(base),
      },
    })
    setNotice('')
  }
  const viewVariation = (id, step) => {
    stopComparison()
    cancelSeries()
    setAuto(false)
    setStepping(false)
    dispatchGame({ type: 'variationView', id, step })
  }
  const deleteVariation = (id) => {
    dispatchGame({ type: 'variationDelete', id })
    setNotice('Variante eliminada.')
  }
  const promoteVariation = (id) => {
    const chosen = variations.find((v) => v.id === id)
    if (!chosen?.moves.length) return
    if (clock) {
      setNotice('Con reloj no se puede promover una variante: cambiaría los tiempos de la partida.')
      return
    }
    if (seriesActive) {
      setNotice('Detén la serie antes de promover una variante.')
      return
    }
    const lastEntry = chosen.moves[chosen.moves.length - 1],
      dropped = variations.filter((v) => v.ply > chosen.ply).length
    stopComparison()
    nextStockfishGame()
    dispatchGame({
      type: 'variationPromote',
      id,
      pos: apply(lastEntry.before, lastEntry.move, lastEntry.move.promotion || 'q'),
    })
    setNotice(
      'La variante es ahora la línea principal; la anterior queda como variante.' +
        (dropped
          ? ' Se descartaron ' +
            dropped +
            (dropped === 1 ? ' variante posterior.' : ' variantes posteriores.')
          : '') +
        ' Pulsa Continuar partida para seguir.'
    )
  }
  const variationLabel = (entry, index) =>
    (entry.color === 'w' ? entry.full + '. ' : index === 0 ? entry.full + '… ' : '') + entry.notation

  // Convierte la posición que se ve en un ejercicio de «mejor jugada», comprobado con el motor.
  const practicePosition = () => {
    const base = viewPos
    if (terminal(base).over) {
      setTrainingMessage('Esta posición ya ha terminado.')
      return
    }
    startPuzzle(null, {
      id: 'custom',
      kind: 'best',
      moves: 1,
      title: 'Posición propia',
      fen: fenFor(base),
      hint:
        'Busca la jugada más fuerte. Se acepta si no pierde más de ' +
        REVIEW_THRESHOLDS.inaccuracy +
        ' puntos de probabilidad de victoria según Stockfish (Equilibrada).',
    })
  }

  // Comparar jugada estudia la última jugada real del historial en este punto.
  const visibleMoveIndex = viewPly - 1
  const visibleMove = history[visibleMoveIndex]

  return {
    exploring,
    reviewing,
    historyRows,
    viewPly,
    mainViewPos,
    viewPos,
    activeComparison,
    visibleComparison,
    comparisonStale,
    comparisonUpdating,
    userVariation,
    userLine,
    shownLine,
    shownStep,
    previewLine,
    liveAnalysis,
    analysisIndex,
    analysisEntry,
    displayedAnalysis,
    visibleMove,
    visibleMoveIndex,
    navigate,
    resume,
    variantPreview,
    setVariantPreview,
    selectVariant,
    stepVariant,
    leaveVariant,
    variantKey,
    previewCalculation,
    addVariationMove,
    viewVariation,
    deleteVariation,
    promoteVariation,
    variationLabel,
    practicePosition,
  }
}
