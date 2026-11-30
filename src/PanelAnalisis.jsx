import React from 'react'
import { openingById } from './aperturas.js'

// Pestaña «Análisis»: estudiar la posición, seguir una serie y conservar la partida.
// Los motores se eligen en «Nueva partida»; aquí no se configuran.
export function PanelAnalisis({
  activeSection,
  mode,
  engineName,
  variantPreview,
  userLine,
  visibleComparison,
  end,
  importing,
  promotion,
  compareVariations,
  series,
  rematch,
  resumeSeries,
  pauseSeries,
  stopSeries,
  whiteDepth,
  blackDepth,
  interGameDelay,
  setInterGameDelay,
  matchSeed,
  setMatchSeed,
  lastSearchStats,
  history,
  formatDuration,
  matchStartedAt,
  totalSearchNodes,
  totalSearchMs,
  copy,
  pgn,
  fen,
  conservationOpen,
  setConservationOpen,
  importOpen,
  setImportOpen,
  importText,
  setImportText,
  importGame,
  sessionOpen,
  sessionText,
  setSessionOpen,
  prepareSession,
}) {
  return (
    <section
      className="panel section-panel lab-panel"
      id="section-lab"
      role="tabpanel"
      aria-labelledby="tab-lab"
      hidden={activeSection !== 'lab'}
    >
      <h3>Estudiar la posición</h3>
      <div className="control-row lab-actions">
        <button
          className="action-button"
          disabled={
            series.active ||
            Boolean(variantPreview) ||
            Boolean(userLine) ||
            Boolean(visibleComparison?.busy) ||
            end.over ||
            importing ||
            Boolean(promotion)
          }
          title="Pausa la partida y compara hasta tres variantes con el motor del turno"
          onClick={() => compareVariations()}
        >
          Pausar y comparar 3 variantes
        </button>
        {mode === 'ai' && !series.active && (
          <button className="action-button" onClick={rematch}>
            Revancha · invertir colores
          </button>
        )}
      </div>
      <p className="helper">
        Revisa una jugada anterior en Partida y mueve una pieza para crear tu propia variante.
      </p>

      {(series.active || series.results.length > 0) && (
        <section className="lab-series" aria-label="Serie">
          <h3>
            Serie ·{' '}
            {series.active
              ? (series.paused ? 'pausada' : 'en curso') +
                ' · ' +
                Math.min(series.completed + 1, series.total) +
                ' de ' +
                series.total
              : 'terminada · ' + series.completed + ' de ' + series.total}
          </h3>
          {series.active && (
            <div className="control-row lab-series-actions">
              {series.paused ? (
                <button className="action-button primary" onClick={resumeSeries}>
                  Reanudar serie
                </button>
              ) : (
                <button className="action-button" onClick={pauseSeries}>
                  Pausar serie
                </button>
              )}
              <button className="action-button" onClick={stopSeries}>
                Detener serie
              </button>
            </div>
          )}
          {series.results.length > 0 && (
            <details className="lab-results">
              <summary>
                Resultados · {series.completed}/{series.total}
              </summary>
              <div className="training-message" aria-live="polite">
                {series.configs &&
                  (() => {
                    const score = (key) =>
                      series.results.reduce(
                        (s, r) => ({
                          wins: s.wins + (r.outcomeForA === key ? 1 : 0),
                          draws: s.draws + (r.outcomeForA === 'draw' ? 1 : 0),
                          losses: s.losses + (r.outcomeForA !== 'draw' && r.outcomeForA !== key ? 1 : 0),
                          nodes: s.nodes + (r[key === 'A' ? 'configA' : 'configB']?.nodes || 0),
                          searchMs: s.searchMs + (r[key === 'A' ? 'configA' : 'configB']?.searchMs || 0),
                        }),
                        { wins: 0, draws: 0, losses: 0, nodes: 0, searchMs: 0 }
                      )
                    return ['A', 'B'].map((key) => {
                      const cfg = series.configs[key],
                        s = score(key)
                      return (
                        <div key={key}>
                          <strong>
                            {key === 'A' ? 'Empezó con blancas' : 'Empezó con negras'} ·{' '}
                            {engineName(cfg.engine)} · nivel {cfg.depth}:
                          </strong>{' '}
                          {s.wins} victorias, {s.draws} tablas, {s.losses} derrotas · {s.nodes} nodos ·{' '}
                          {Math.round(s.searchMs)} ms de búsqueda
                        </div>
                      )
                    })
                  })()}
                {series.results.map((r) => (
                  <div key={r.game}>
                    Partida {r.game}
                    {r.opening && ' · ' + openingById(r.opening)?.name}: {r.result} · {r.moves} medios
                    movimientos · {r.nodes} nodos totales · {Math.round(r.searchMs)} ms de búsqueda
                  </div>
                ))}
                <small>Métricas de cálculo; no son una medición Elo.</small>
              </div>
            </details>
          )}
        </section>
      )}

      {mode === 'ai' && end.over && (
        <div className="training-message" role="status">
          <strong>{end.text}</strong>
          <br />
          {history.length} medios movimientos · {formatDuration(performance.now() - matchStartedAt)} ·{' '}
          {totalSearchNodes} nodos buscados · {Math.round(totalSearchMs)} ms de cálculo
          <br />
          Niveles: blancas {whiteDepth}, negras {blackDepth} · semilla «{matchSeed}»
        </div>
      )}

      <details
        className="game-conservation"
        open={conservationOpen}
        onToggle={(e) => setConservationOpen(e.currentTarget.open)}
      >
        <summary
          aria-label="Importar, exportar y respaldo"
          title="Importar, copiar PGN/FEN y guardar o restaurar la sesión"
        >
          Importar y respaldo
        </summary>
        <div className="controls">
          <div className="control-row">
            <button className="action-button" disabled={!history.length} onClick={() => copy(pgn())}>
              Copiar PGN
            </button>
            <button className="action-button" onClick={() => copy(fen())}>
              Copiar FEN
            </button>
          </div>
          <div className="control-row">
            <button className="action-button" onClick={() => setImportOpen((v) => !v)}>
              {importOpen ? 'Cerrar importación' : 'Importar PGN / FEN / sesión'}
            </button>
            <button className="action-button" onClick={prepareSession}>
              Guardar respaldo de sesión
            </button>
          </div>
          {importOpen && (
            <div className="import-panel">
              <label htmlFor="chess-import" className="helper">
                Pega una partida PGN, una posición FEN o un respaldo de sesión. Se valida antes de
                sustituir la partida actual.
              </label>
              <textarea
                id="chess-import"
                className="import-text"
                aria-label="PGN, FEN o respaldo de sesión para importar"
                maxLength={50000}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={
                  'PGN: 1. e4 e5 2. Nf3 Nc6\n\nFEN: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1\n\nSesión: KUNOBI-CHESS-SESSION/1…'
                }
              />
              <div className="control-row">
                <button className="action-button primary" disabled={importing} onClick={importGame}>
                  {importing ? 'Validando…' : 'Validar e importar'}
                </button>
              </div>
            </div>
          )}
          {sessionOpen && (
            <div className="import-panel">
              <label htmlFor="chess-session-export" className="helper">
                Guarda este texto fuera de Kunobi. Para restaurarlo, pégalo en Importar PGN / FEN /
                sesión. La restauración queda pausada.
              </label>
              <textarea
                id="chess-session-export"
                className="import-text"
                aria-label="Respaldo de sesión"
                readOnly
                value={sessionText}
                onFocus={(e) => e.target.select()}
              />
              <div className="control-row">
                <button className="action-button" onClick={() => setSessionOpen(false)}>
                  Cerrar respaldo
                </button>
              </div>
            </div>
          )}
        </div>
      </details>

      <details className="lab-advanced">
        <summary>Detalles de los motores</summary>
        <div className="lab-color-grid">
          <label className="field">
            Pausa entre partidas de una serie
            <select
              aria-label="Pausa entre partidas"
              disabled={series.active}
              value={interGameDelay}
              onChange={(e) => setInterGameDelay(Number(e.target.value))}
            >
              <option value="0">Sin pausa</option>
              <option value="250">250 ms</option>
              <option value="750">750 ms</option>
              <option value="1500">1,5 s</option>
            </select>
          </label>
          <label className="field">
            Semilla
            <input
              aria-label="Semilla de desempate"
              disabled={series.active}
              value={matchSeed}
              maxLength={32}
              onChange={(e) => setMatchSeed(e.target.value)}
              placeholder="Semilla"
            />
          </label>
        </div>
        <p className="helper">
          Stockfish se ejecuta sin conexión en un worker, con profundidad 6, 9 y 12 para Rápida, Media y
          Profunda; si falla, la jugada pasa al motor local. El motor local busca a profundidad 1, 2 y 3
          con extensión táctica, y la semilla desempata sus jugadas. El objetivo Elo de Stockfish no es
          una fuerza medida.
        </p>
        {lastSearchStats && (
          <p className="helper">
            Último cálculo · {lastSearchStats.engine || 'Motor local'} · d{lastSearchStats.depth} ·{' '}
            {lastSearchStats.nodes} nodos · {Math.round(lastSearchStats.elapsedMs)} ms
          </p>
        )}
      </details>
    </section>
  )
}
