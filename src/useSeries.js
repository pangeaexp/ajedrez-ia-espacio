import { useEffect, useRef, useState } from 'react'
import { openingById, openingForGame, openingOrder, playOpening } from './aperturas.js'

const nextRematchSeed = (seed) => (String(seed) + '-R').slice(-32)

export function useSeries({
  pos,
  history,
  end,
  opening,
  matchSeed,
  interGameDelay,
  white,
  black,
  initial,
  openingRules,
  actions: {
    stopComparison,
    cancelStockfish,
    setAuto,
    setStepping,
    setNotice,
    setMatchSeed,
    enterAutoLab,
    resetLabTraining,
    assignLabEngines,
    assignLabElo,
    loadLabPosition,
    nextStockfishGame,
  },
}) {
  const [matchId, setMatchId] = useState(0)
  const [seriesCount, setSeriesCount] = useState(2)
  const [seriesOpenings, setSeriesOpenings] = useState('start')
  const [series, setSeries] = useState({
    active: false,
    paused: false,
    total: 0,
    completed: 0,
    results: [],
    configs: null,
  })
  const seriesTimerRef = useRef(null)
  const seriesActiveRef = useRef(false)
  const seriesHandledRef = useRef(-1)
  const matchStartedAtRef = useRef(performance.now())

  const markMatchStarted = () => {
    setMatchId((id) => id + 1)
    matchStartedAtRef.current = performance.now()
    nextStockfishGame()
  }

  const clearNextGame = () => {
    if (seriesTimerRef.current === null) return
    clearTimeout(seriesTimerRef.current)
    seriesTimerRef.current = null
  }
  useEffect(() => clearNextGame, [])

  const stopSeries = () => {
    seriesActiveRef.current = false
    clearNextGame()
    cancelStockfish()
    setSeries((current) => ({ ...current, active: false, paused: false }))
    setAuto(false)
    setStepping(false)
    setNotice('Serie detenida. La partida actual queda pausada.')
  }

  const cancelSeries = () => {
    if (!seriesActiveRef.current) return ''
    stopSeries()
    return 'Serie detenida. '
  }

  const pauseSeries = () => {
    if (!seriesActiveRef.current) return
    clearNextGame()
    cancelStockfish()
    setSeries((current) => ({ ...current, paused: true }))
    setAuto(false)
    setStepping(false)
    setNotice('Serie pausada. Pulsa Reanudar para continuar.')
  }

  const restoreSeries = (tournament) => {
    clearNextGame()
    seriesActiveRef.current = false
    setSeriesCount(tournament.count ?? 2)
    setSeriesOpenings(tournament.openings ? 'book' : 'start')
    setSeries({ ...tournament, active: false, paused: false })
  }

  // Cada par de partidas puede arrancar con la misma apertura del libro.
  const seriesStart = (openings, game) => {
    const id = openingForGame(openings, game)
    if (!id) return { pos: initial(), history: [], opening: null, label: '' }
    const book = openingById(id)
    const { position, history: entries } = playOpening(openingRules, book, initial())
    return { pos: position, history: entries, opening: id, label: ' · Apertura: ' + book.name }
  }

  const scheduleNextSeriesGame = (completed, total, delay, configs, openings = null) => {
    clearNextGame()
    seriesTimerRef.current = setTimeout(() => {
      seriesTimerRef.current = null
      if (!seriesActiveRef.current) return
      const game = completed + 1
      const [whiteConfig, blackConfig] = game % 2 === 0 ? [configs.B, configs.A] : [configs.A, configs.B]
      assignLabEngines(whiteConfig, blackConfig)
      assignLabElo(whiteConfig.elo ?? null, blackConfig.elo ?? null)
      setMatchSeed(nextRematchSeed)
      const next = seriesStart(openings, game)
      loadLabPosition(next)
      setAuto(true)
      markMatchStarted()
      setNotice('Partida ' + game + ' de ' + total + ' · colores intercambiados' + next.label + '.')
    }, delay)
  }

  const resumeSeries = () => {
    if (!seriesActiveRef.current) return
    setSeries((current) => ({ ...current, paused: false }))
    setAuto(true)
    setStepping(false)
    setNotice('')
    if (end.over && series.completed < series.total) {
      scheduleNextSeriesGame(
        series.completed,
        series.total,
        interGameDelay,
        series.configs,
        series.openings
      )
    }
  }

  const startSeries = () => {
    stopComparison()
    clearNextGame()
    seriesActiveRef.current = true
    seriesHandledRef.current = -1
    const total = Math.max(2, Math.min(10, Number(seriesCount) || 2))
    const configFor = ({ engine, depth, elo }) => ({
      engine,
      depth,
      ...(engine === 'stockfish' && elo !== null ? { elo } : {}),
    })
    const configs = { A: configFor(white), B: configFor(black) }
    const openings = seriesOpenings === 'book' ? openingOrder(matchSeed, Math.ceil(total / 2)) : null
    const first = seriesStart(openings, 1)
    enterAutoLab()
    assignLabEngines(configs.A, configs.B)
    loadLabPosition(first)
    resetLabTraining()
    setSeries({
      active: true,
      paused: false,
      total,
      completed: 0,
      results: [],
      configs,
      ...(openings ? { openings } : {}),
    })
    markMatchStarted()
    setNotice('Serie de ' + total + ' partidas iniciada' + first.label + '.')
  }

  const rematch = () => {
    stopComparison()
    const seriesNotice = cancelSeries()
    seriesActiveRef.current = false
    assignLabEngines(black, white)
    assignLabElo(black.elo, white.elo)
    setMatchSeed(nextRematchSeed(matchSeed))
    enterAutoLab()
    loadLabPosition({ pos: initial() })
    resetLabTraining()
    setSeries((current) => ({ ...current, active: false }))
    markMatchStarted()
    setNotice(seriesNotice + 'Revancha: los motores y niveles cambian de color.')
  }

  const moveSearchStats = history.map((entry) => entry.searchStats).filter(Boolean)
  const lastSearchStats = moveSearchStats[moveSearchStats.length - 1]
  const totalSearchNodes = moveSearchStats.reduce((sum, stats) => sum + (stats.nodes || 0), 0)
  const totalSearchMs = moveSearchStats.reduce((sum, stats) => sum + (stats.elapsedMs || 0), 0)
  useEffect(() => {
    if (!series.active || series.paused || !end.over || seriesHandledRef.current === matchId) return
    seriesHandledRef.current = matchId
    const game = series.completed + 1
    const configAWhite = game % 2 === 1
    const sideStats = (color) =>
      history
        .filter((entry) => entry.color === color && entry.searchStats)
        .reduce(
          (sum, entry) => ({
            nodes: sum.nodes + (entry.searchStats.nodes || 0),
            searchMs: sum.searchMs + (entry.searchStats.elapsedMs || 0),
          }),
          { nodes: 0, searchMs: 0 }
        )
    const outcomeForA =
      end.result === '1/2-1/2' ? 'draw' : (end.result === '1-0') === configAWhite ? 'A' : 'B'
    const result = {
      game,
      result: end.result,
      text: end.text,
      moves: history.length,
      seed: matchSeed,
      nodes: totalSearchNodes,
      searchMs: totalSearchMs,
      elapsedMs: Math.max(0, performance.now() - matchStartedAtRef.current),
      outcomeForA,
      configA: { ...series.configs.A, ...sideStats(configAWhite ? 'w' : 'b') },
      configB: { ...series.configs.B, ...sideStats(configAWhite ? 'b' : 'w') },
      ...(opening ? { opening } : {}),
    }
    const results = [...series.results, result]
    const completed = results.length
    if (completed >= series.total) {
      seriesActiveRef.current = false
      setSeries({ ...series, active: false, paused: false, completed, results })
      setAuto(false)
      setNotice('Serie terminada: ' + completed + ' partidas.')
    } else {
      setSeries({ ...series, completed, results })
      setAuto(false)
      scheduleNextSeriesGame(completed, series.total, interGameDelay, series.configs, series.openings)
    }
  }, [series, matchId, end.over, history, pos, interGameDelay])

  return {
    matchId,
    matchStartedAt: matchStartedAtRef.current,
    markMatchStarted,
    lastSearchStats,
    totalSearchNodes,
    totalSearchMs,
    series,
    seriesCount,
    setSeriesCount,
    seriesOpenings,
    setSeriesOpenings,
    startSeries,
    pauseSeries,
    resumeSeries,
    stopSeries,
    cancelSeries,
    rematch,
    restoreSeries,
  }
}
