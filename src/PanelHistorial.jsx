import React from 'react'
import { GameControlIcon } from './piezas.jsx'
import {
  chessEvaluationLabel,
  chessCompactScore,
  chessWdlPercent,
  chessCompactNumber,
  chessStrengthSummary,
} from './evaluacion.js'
import { REVIEW_SYMBOLS } from './revision.js'
import { chessSyzygyLabel } from './syzygy.js'
import { localStrength, formatEstimate } from './calibracion.js'
import { LOCAL_CALIBRATION } from './calibracion-datos.js'

export function PanelHistorial({
  activeSection,
  history,
  historyRows,
  viewPly,
  reviewing,
  navigate,
  copy,
  pgn,
  fen,
  variations,
  variation,
  userVariation,
  viewVariation,
  variationLabel,
  clock,
  series,
  promoteVariation,
  deleteVariation,
}) {
  return (
    <div
      className="panel section-panel"
      id="section-game"
      role="tabpanel"
      aria-labelledby="tab-game"
      hidden={activeSection !== 'game'}
    >
      <div className="history-heading">
        <h3>Movimientos</h3>
        <button
          type="button"
          className="icon-button history-export"
          aria-label="Exportar PGN"
          title="Exportar PGN"
          disabled={!history.length}
          onClick={() => copy(pgn())}
        >
          <GameControlIcon name="copy" />
        </button>
        <details>
          <summary>FEN</summary>
          <div className="fen">FEN · {fen()}</div>
          <button className="action-button" onClick={() => copy(fen())}>
            Copiar FEN
          </button>
        </details>
      </div>
      <div className="moves" aria-label="Movimientos de la partida">
        <table className="history-table">
          <thead>
            <tr>
              <th scope="col">N.º</th>
              <th scope="col">Blancas</th>
              <th scope="col">Negras</th>
            </tr>
          </thead>
          <tbody>
            {historyRows.map((row) => (
              <tr className="move-pair" key={row.full}>
                <th scope="row" className="move-no">
                  {row.full}
                  {row.white ? '.' : '…'}
                </th>
                {[row.white, row.black].map((item, column) => (
                  <td key={column}>
                    {item ? (
                      <button
                        className="move-button"
                        aria-label={
                          'Ver posición tras ' +
                          row.full +
                          (item.entry.color === 'w' ? '. ' : '… ') +
                          item.entry.notation
                        }
                        title={
                          item.entry.searchStats
                            ? item.entry.searchStats.engine +
                              (item.entry.searchStats.moveSource === 'syzygy'
                                ? ' · Syzygy DTZ ' + item.entry.searchStats.tablebase.moveDtz
                                : '') +
                              ' · d' +
                              item.entry.searchStats.depth +
                              ' · ' +
                              item.entry.searchStats.nodes +
                              ' nodos'
                            : item.entry.color === 'w'
                              ? 'Blancas'
                              : 'Negras'
                        }
                        data-history-ply={item.ply}
                        data-history-color={item.entry.color}
                        data-search-engine={item.entry.searchStats?.engine}
                        data-search-depth={item.entry.searchStats?.depth}
                        data-search-nodes={item.entry.searchStats?.nodes}
                        data-search-elo={item.entry.searchStats?.targetElo}
                        data-move-source={item.entry.searchStats?.moveSource}
                        aria-current={viewPly === item.ply ? 'step' : undefined}
                        onClick={() => navigate(item.ply)}
                      >
                        {item.entry.notation}
                      </button>
                    ) : (
                      <span aria-label="Sin jugada">—</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!historyRows.length && <p className="compact-empty">Todavía no hay jugadas.</p>}
      </div>
      {history.length > 0 && (
        <p className="helper variation-hint">
          {reviewing
            ? 'Mueve una pieza para probar una variante desde esta posición.'
            : 'Revisa una jugada anterior y mueve una pieza para crear una variante.'}
        </p>
      )}
      {variations.length > 0 && (
        <section className="user-variations" aria-label="Variantes propias">
          {variations.map((v) => (
            <div
              key={v.id}
              className={'user-variation' + (variation?.id === v.id ? ' active' : '')}
              data-variation-ply={v.ply}
            >
              <div className="variation-line" aria-label={'Variante desde la posición ' + v.ply}>
                {v.moves.map((entry, j) => (
                  <button
                    key={j}
                    type="button"
                    className="variation-move"
                    aria-pressed={variation?.id === v.id && variation.step === j + 1}
                    onClick={() => viewVariation(v.id, j + 1)}
                  >
                    {variationLabel(entry, j)}
                  </button>
                ))}
              </div>
              <div className="variation-actions">
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Promover a línea principal"
                  title="Promover a línea principal"
                  disabled={Boolean(clock) || series.active}
                  onClick={() => promoteVariation(v.id)}
                >
                  ⇧
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Eliminar variante"
                  title="Eliminar variante"
                  onClick={() => deleteVariation(v.id)}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
          {userVariation && (
            <button
              type="button"
              className="action-button variation-exit"
              onClick={() => navigate(userVariation.ply, false)}
            >
              Volver a la línea principal
            </button>
          )}
        </section>
      )}
    </div>
  )
}

export function AnalisisPartida({
  history,
  viewPly,
  reviewing,
  historyPaused,
  status,
  navigate,
  showCalculation,
  setShowCalculation,
  mainViewPos,
  viewPos,
  terminal,
  keysFor,
  importing,
  promotion,
  san,
  fenFor,
  activeComparison,
  visibleComparison,
  comparisonUpdating,
  comparisonLive,
  comparisonStale,
  compareVariations,
  stopComparison,
  freezeComparison,
  variantPreview,
  setVariantPreview,
  userLine,
  previewLine,
  variantKey,
  stepVariant,
  leaveVariant,
  selectVariant,
  previewCalculation,
  variantMoveNumber,
  compactRows,
  chartRef,
  chartWidth,
  chartHeight,
  chartX,
  chartY,
  evaluationPoints,
  evaluationSegments,
  reviewMarks,
  reviewDone,
  compactMetrics,
  compactLine,
  liveAnalysis,
  syzygyEligible,
  syzygyFen,
  visibleSyzygy,
  probabilityState,
  probabilityWdl,
  probabilitySource,
  currentPositionAnalysis,
  mode,
  humanColor,
  engineForColor,
  whiteElo,
  blackElo,
  whiteDepth,
  blackDepth,
  depth,
  compactEngine,
  engineName,
  liveVariants,
  toggleLiveVariants,
}) {
  return (
    <section className="analysis-workbench" aria-label="Historial y análisis compacto">
      <section className="analysis-summary" aria-label="Evaluación y búsqueda">
        <div className="analysis-actions">
          <button
            className="icon-button"
            aria-label="3 variantes en directo"
            aria-pressed={Boolean(liveVariants)}
            title={
              liveVariants
                ? 'Las 3 mejores variantes siguen la partida sin pausarla. Pulsa para ocultarlas.'
                : 'Mostrar las 3 mejores variantes durante la partida'
            }
            disabled={importing || Boolean(promotion)}
            onClick={toggleLiveVariants}
          >
            ≋3
          </button>
          <button
            className="icon-button"
            aria-label={
              visibleComparison?.continuous && visibleComparison.busy
                ? 'Detener análisis infinito'
                : 'Iniciar análisis infinito'
            }
            title={
              visibleComparison?.continuous && visibleComparison.busy
                ? 'Detener y conservar las líneas calculadas'
                : 'Análisis infinito del turno actual y respuestas del rival; mantiene la partida pausada'
            }
            disabled={
              Boolean(variantPreview) ||
              Boolean(userLine) ||
              Boolean(visibleComparison?.busy && !visibleComparison.continuous) ||
              terminal(mainViewPos, keysFor(history.slice(0, viewPly), mainViewPos)).over ||
              importing ||
              Boolean(promotion)
            }
            onClick={() =>
              visibleComparison?.continuous && visibleComparison.busy
                ? freezeComparison()
                : compareVariations(true)
            }
          >
            {visibleComparison?.continuous && visibleComparison.busy ? 'Detener ■' : 'Analizar ∞'}
          </button>
        </div>
        <div
          className="position-analysis metrics-line"
          aria-label="Métricas del cálculo de origen"
          data-analysis-status={
            comparisonUpdating
              ? 'searching'
              : compactMetrics?.status || (compactMetrics ? 'completed' : 'unavailable')
          }
          data-analysis-fen={visibleComparison?.rootFen || compactMetrics?.rootFen}
          data-score-type={compactMetrics?.evaluation?.type}
          data-score-value={compactMetrics?.evaluation?.value}
          data-analysis-depth={compactMetrics?.depth}
          data-analysis-nodes={compactMetrics?.nodes}
          data-analysis-ms={compactMetrics?.elapsedMs}
          data-move-source={compactMetrics?.moveSource}
        >
          <div className="summary-score">
            <strong
              title={chessEvaluationLabel(compactMetrics?.evaluation)}
              aria-label={chessEvaluationLabel(compactMetrics?.evaluation)}
            >
              {chessCompactScore(compactMetrics?.evaluation)}
            </strong>
            <span aria-label="Evaluación desde blancas" title="Evaluación desde blancas">
              <span className="evaluation-perspective-prefix">desde </span>blancas
            </span>
          </div>
          <div className="analysis-engine" title={compactMetrics?.engine}>
            {compactMetrics?.moveSource === 'syzygy'
              ? 'Syzygy · DTZ ' + compactMetrics.tablebase.moveDtz
              : compactMetrics
                ? compactMetrics.engine?.startsWith('Stockfish')
                  ? 'SF'
                  : 'Local'
                : 'Sin cálculo para esta posición'}
            {compactMetrics &&
              compactMetrics.moveSource !== 'syzygy' &&
              ' · d' +
                compactMetrics.depth +
                ' · ' +
                (compactMetrics.elapsedMs / 1000).toFixed(1) +
                ' s'}
          </div>
        </div>
      </section>
      <div className="compact-toolbar">
        <nav className="history-nav" aria-label="Navegación por el historial">
          {[
            ['⏮', 'Inicio del historial', 0, viewPly === 0],
            ['◀', 'Jugada anterior', viewPly - 1, viewPly === 0],
            ['▶', 'Jugada siguiente', viewPly + 1, viewPly === history.length],
            ['⏭', 'Final del historial', history.length, !reviewing],
          ].map(([icon, label, target, disabled]) => (
            <button
              key={label}
              className="icon-button"
              aria-label={label}
              title={label}
              disabled={disabled}
              onClick={() => navigate(target)}
            >
              {icon}
            </button>
          ))}
        </nav>
        <span className="current-move">
          {viewPly === 0
            ? 'Inicio'
            : history[viewPly - 1]?.before.full +
              (history[viewPly - 1]?.color === 'w' ? '. ' : '… ') +
              history[viewPly - 1]?.notation}
        </span>
        <span
          className="review-marker"
          role="status"
          aria-label={
            (historyPaused ? 'Partida pausada. ' : '') + 'Posición ' + viewPly + ' de ' + history.length
          }
          title={status}
        >
          {historyPaused ? '⏸ ' : ''}
          {viewPly}/{history.length}
        </span>
        <label className="compact-toggle" title="Mostrar cálculo de la IA">
          <input
            type="checkbox"
            aria-label="Mostrar cálculo de la IA"
            checked={showCalculation}
            onChange={(e) => {
              setShowCalculation(e.target.checked)
              if (!e.target.checked) setVariantPreview(null)
            }}
          />
          ∑
        </label>
      </div>

      {showCalculation && (
        <>
          <section
            ref={chartRef}
            className="evaluation-chart"
            aria-label="Gráfica de evaluación por jugada"
            title="Evaluaciones desde blancas, antes de cada jugada. Huecos sin datos; líneas separadas por motor; mates M."
          >
            {evaluationPoints.length ? (
              <svg
                viewBox={'0 0 ' + chartWidth + ' ' + chartHeight}
                role="group"
                aria-label="Evaluación desde blancas. Cada punto pausa y abre su posición."
              >
                {[5, 0, -5].map((value) => (
                  <g key={value}>
                    <line
                      x1="32"
                      x2={chartWidth - 14}
                      y1={chartY({ type: 'cp', value: value * 100 })}
                      y2={chartY({ type: 'cp', value: value * 100 })}
                      stroke={value === 0 ? '#6f8774' : '#c2cfbe'}
                      strokeWidth={value === 0 ? 1.5 : 1}
                    />
                    <text x="2" y={chartY({ type: 'cp', value: value * 100 }) + 4} fill="currentColor">
                      {value > 0 ? '+' : ''}
                      {value}
                    </text>
                  </g>
                ))}
                {evaluationSegments.map((segment, i) => (
                  <polyline
                    key={i}
                    fill="none"
                    stroke={segment[0].engine.startsWith('Stockfish') ? '#315d4b' : '#8c6124'}
                    strokeWidth="2.4"
                    strokeDasharray={segment[0].engine.startsWith('Stockfish') ? undefined : '4 3'}
                    points={segment.map((p) => chartX(p.ply) + ',' + chartY(p.evaluation)).join(' ')}
                  />
                ))}
                {evaluationPoints.map((point) => (
                  <g key={point.ply}>
                    <circle
                      cx={chartX(point.ply)}
                      cy={chartY(point.evaluation)}
                      r={viewPly === point.ply ? 6 : 4.5}
                      fill={point.engine.startsWith('Stockfish') ? '#315d4b' : '#8c6124'}
                      role="button"
                      tabIndex={0}
                      aria-label={
                        'Posición ' +
                        point.ply +
                        ' · ' +
                        chessEvaluationLabel(point.evaluation) +
                        ' · ' +
                        point.engine
                      }
                      data-evaluation-ply={point.ply}
                      onClick={() => navigate(point.ply)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          navigate(point.ply)
                        }
                      }}
                    >
                      <title>{point.engine + ' · ' + chessEvaluationLabel(point.evaluation)}</title>
                    </circle>
                    {point.evaluation.type === 'mate' && viewPly === point.ply && (
                      <text
                        x={chartX(point.ply)}
                        y={chartY(point.evaluation) + (point.evaluation.winner === 'w' ? 16 : -9)}
                        fill="currentColor"
                      >
                        M
                      </text>
                    )}
                  </g>
                ))}
                {reviewMarks.map((mark) => (
                  <text
                    key={'review-' + mark.ply}
                    className={'review-mark ' + mark.classification}
                    x={chartX(mark.ply + 1)}
                    y={chartY(reviewDone.evaluations[mark.ply + 1]) - 8}
                    textAnchor="middle"
                    data-review-ply={mark.ply}
                    aria-hidden="true"
                  >
                    {REVIEW_SYMBOLS[mark.classification]}
                  </text>
                ))}
                <text x="32" y={chartHeight - 4} fill="currentColor">
                  0
                </text>
                <text x={chartWidth - 14} y={chartHeight - 4} textAnchor="end" fill="currentColor">
                  {history.length}
                </text>
              </svg>
            ) : (
              <span className="compact-empty" aria-label="Sin evaluaciones registradas">
                Sin evaluaciones todavía
              </span>
            )}
          </section>
          <section className="calculation-panel" aria-label="Cálculo de la IA">
            <section
              className="variant-panel"
              aria-label="Comparación de variantes"
              onKeyDown={variantKey}
              data-comparison-status={
                comparisonUpdating
                  ? 'searching'
                  : activeComparison?.error
                    ? 'error'
                    : visibleComparison
                      ? 'completed'
                      : 'unavailable'
              }
              data-comparison-live={comparisonLive ? 'true' : 'false'}
              data-comparison-stale={comparisonStale ? 'true' : 'false'}
              data-comparison-target-fen={fenFor(mainViewPos)}
              data-analysis-mode={comparisonLive ? 'live' : visibleComparison?.analysisMode}
              data-tablebase-mode={visibleComparison?.tablebaseMode ? 'true' : undefined}
              data-tablebase-resolved={visibleComparison?.resolved ? 'true' : undefined}
              data-comparison-engine={visibleComparison?.engine}
              data-comparison-fen={visibleComparison?.rootFen}
            >
              <div className="compact-toolbar">
                {(comparisonStale || (comparisonLive && comparisonUpdating)) && (
                  <span
                    className="comparison-origin"
                    title={
                      'Variantes de la posición ' +
                      (visibleComparison?.rootPly ?? viewPly) +
                      (comparisonUpdating
                        ? '; actualizando la posición ' + viewPly
                        : '; última posición analizada')
                    }
                    aria-label={
                      'Variantes de origen en posición ' +
                      (visibleComparison?.rootPly ?? viewPly) +
                      (comparisonUpdating ? ', actualizando posición ' + viewPly : '')
                    }
                  >
                    p{visibleComparison?.rootPly ?? viewPly}
                    {comparisonUpdating ? ' ◌' : ''}
                  </span>
                )}
                {visibleComparison?.busy && (
                  <>
                    <span
                      role="status"
                      aria-label={
                        visibleComparison.continuous
                          ? 'Análisis infinito en curso'
                          : 'Calculando variantes'
                      }
                    >
                      {visibleComparison.continuous ? '∞' : '◌'}{' '}
                      {visibleComparison.progress
                        ? visibleComparison.progress.done + '/' + visibleComparison.progress.total
                        : ''}
                    </span>
                    {!visibleComparison.continuous && (
                      <button
                        className="icon-button"
                        aria-label="Cancelar comparación"
                        title="Cancelar comparación"
                        onClick={stopComparison}
                      >
                        ×
                      </button>
                    )}
                  </>
                )}
                {previewLine && (
                  <>
                    <span
                      className="preview-marker"
                      role="status"
                      aria-label={
                        'Vista previa, variante ' +
                        (variantPreview.index + 1) +
                        ', paso ' +
                        variantPreview.step +
                        ' de ' +
                        previewLine.moves.length +
                        '. Partida pausada'
                      }
                    >
                      V{variantPreview.index + 1} · {variantPreview.step}/{previewLine.moves.length} ⏸
                    </span>
                    <button
                      className="icon-button"
                      aria-label="Anterior en variante"
                      title="Anterior en variante"
                      disabled={variantPreview.step === 0}
                      onClick={() => stepVariant(-1)}
                    >
                      ◀
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Siguiente en variante"
                      title="Siguiente en variante"
                      disabled={variantPreview.step === previewLine.moves.length}
                      onClick={() => stepVariant(1)}
                    >
                      ▶
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Volver a la partida"
                      title="Volver a la partida; mantiene la pausa"
                      onClick={leaveVariant}
                    >
                      ↩
                    </button>
                  </>
                )}
              </div>
              {visibleComparison?.tablebaseMode && (
                <p className="tb-comparison-note">
                  Syzygy · {visibleComparison.partial ? 'consulta parcial' : 'resultado exacto'}.{' '}
                  {visibleComparison.resolved
                    ? 'Líneas completas.'
                    : visibleComparison.busy
                      ? 'Ampliando líneas…'
                      : 'Líneas hasta ' + visibleComparison.lineLimit + ' medios movimientos.'}{' '}
                  WDL y DTZ tras cada SAN, desde blancas; ±1 son tablas con la regla de 50 movimientos.
                </p>
              )}
              {visibleComparison?.tablebaseError && (
                <p role="status">Syzygy no disponible; variantes del motor elegido.</p>
              )}
              {(activeComparison?.error || visibleComparison?.error) && (
                <p role="alert">{activeComparison?.error || visibleComparison?.error}</p>
              )}
              {compactRows.map((variant, i) => (
                <div
                  className="variant-row"
                  key={i}
                  data-variant-depth={variant.depth}
                  data-variant-score={variant.evaluation?.value}
                  data-variant-type={variant.evaluation?.type}
                >
                  <button
                    className="variant-rank variant-score"
                    aria-label={'Variante ' + (i + 1) + ' · origen'}
                    title={'Variante ' + (i + 1) + ' · origen'}
                    aria-pressed={variantPreview?.index === i}
                    data-variant-index={i}
                    onClick={() => (visibleComparison ? selectVariant(i) : previewCalculation(0))}
                  >
                    {variant.tablebase
                      ? 'WDL ' + variant.tablebase.wdl
                      : chessCompactScore(variant.evaluation)}
                  </button>
                  <div className="variant-line" aria-label={'Jugadas de variante ' + (i + 1)}>
                    {variant.line.map((label, j) => (
                      <React.Fragment key={j}>
                        {variantMoveNumber(j) && (
                          <span className="variant-number" aria-hidden="true">
                            {variantMoveNumber(j)}
                          </span>
                        )}
                        <button
                          className="variant-move"
                          data-variant-line={i}
                          data-variant-step={j + 1}
                          aria-label={'Variante ' + (i + 1) + ', paso ' + (j + 1) + ': ' + label}
                          aria-current={
                            variantPreview?.index === i && variantPreview.step === j + 1
                              ? 'step'
                              : undefined
                          }
                          onClick={() =>
                            visibleComparison ? selectVariant(i, j + 1) : previewCalculation(j + 1)
                          }
                        >
                          {label}
                        </button>
                        {variant.annotations?.[j] && (
                          <span
                            className="variant-tb"
                            aria-label={
                              'Syzygy tras ' +
                              label +
                              ', desde blancas: ' +
                              (variant.annotations[j].error
                                ? 'no disponible'
                                : 'WDL ' +
                                  variant.annotations[j].wdl +
                                  ', DTZ ' +
                                  variant.annotations[j].dtz)
                            }
                            title={
                              variant.annotations[j].error ||
                              variant.annotations[j].text ||
                              'Posición resultante desde blancas; contador ' +
                                variant.annotations[j].half +
                                ' medios movimientos'
                            }
                            data-tb-fen={variant.annotations[j].fen}
                            data-tb-wdl={variant.annotations[j].wdl}
                            data-tb-dtz={variant.annotations[j].dtz}
                            data-tb-half={variant.annotations[j].half}
                          >
                            {'WDL ' +
                              (variant.annotations[j].wdl ?? '—') +
                              ' · DTZ ' +
                              (variant.annotations[j].dtz ?? '—')}
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </section>

            {syzygyEligible && (
              <section
                className="syzygy-panel"
                aria-label="Final exacto Syzygy"
                aria-live="polite"
                data-syzygy-fen={syzygyFen}
                data-syzygy-state={
                  !visibleSyzygy || visibleSyzygy.busy
                    ? 'loading'
                    : visibleSyzygy.error
                      ? 'error'
                      : 'ready'
                }
                data-syzygy-wdl={visibleSyzygy?.wdl}
                data-syzygy-wdl50={visibleSyzygy?.wdl50}
                data-syzygy-dtz={visibleSyzygy?.dtz}
              >
                <strong>Syzygy · ≤4 piezas</strong>
                <span>
                  {!visibleSyzygy || visibleSyzygy.busy
                    ? 'Consultando tablas locales…'
                    : visibleSyzygy.error
                      ? 'Tablas locales no disponibles. El análisis del motor sigue disponible.'
                      : chessSyzygyLabel(visibleSyzygy)}
                </span>
                {visibleSyzygy?.best && (
                  <span>
                    {'DTZ ' + Math.abs(visibleSyzygy.dtz) + ' · ' + san(viewPos, visibleSyzygy.best)}
                  </span>
                )}
                <details>
                  <summary>Sobre este final</summary>
                  <p>
                    Resultado con juego perfecto y regla de 50 movimientos. DTZ cuenta medios movimientos
                    hasta captura, movimiento de peón o mate; no es distancia al mate. DTZ 0 indica
                    tablas; en victorias o derrotas condicionadas por 50 movimientos, valores superiores
                    a 100 usan la codificación Syzygy y no son una distancia literal. El signo de DTZ y
                    WDL interno se refiere al bando que mueve. La repetición y el final ya declarado
                    tienen prioridad. En finales cubiertos, ambos motores seleccionan jugadas con Syzygy
                    y DTZ; los niveles y el objetivo Elo no limitan esas jugadas exactas.
                  </p>
                  {visibleSyzygy?.wdl !== undefined && (
                    <p>
                      {'WDL base ' +
                        visibleSyzygy.wdl +
                        ' (contador reiniciado); WDL con contador actual ' +
                        visibleSyzygy.wdl50 +
                        '. Los valores +1 y −1 corresponden a tablas por la regla de 50 movimientos, aunque sin ella existiría victoria o derrota.'}
                    </p>
                  )}
                  {visibleSyzygy?.error && <p>{visibleSyzygy.error}</p>}
                </details>
              </section>
            )}

            <section
              className="wdl-panel"
              aria-label="Probabilidades WDL desde blancas"
              title={
                comparisonStale
                  ? 'WDL de la posición ' +
                    visibleComparison.rootPly +
                    (comparisonUpdating
                      ? '; actualizando la posición ' + viewPly
                      : '; última posición analizada')
                  : probabilityState === 'preview'
                    ? 'Vista previa sin WDL individual'
                    : probabilityState === 'uncalibrated'
                      ? 'Motor local sin modelo probabilístico calibrado'
                      : probabilityWdl
                        ? 'Estimación Stockfish WDL desde blancas; posición de origen del análisis, no probabilidad personal'
                        : 'Sin WDL de Stockfish para esta posición'
              }
              data-wdl-state={probabilityState}
              data-wdl-fen={
                probabilitySource
                  ? visibleComparison?.rootFen || currentPositionAnalysis?.rootFen
                  : undefined
              }
              data-wdl-stale={comparisonStale && probabilityWdl ? 'true' : 'false'}
              data-wdl-white-win={probabilityWdl?.whiteWin}
              data-wdl-draw={probabilityWdl?.draw}
              data-wdl-black-win={probabilityWdl?.blackWin}
            >
              {probabilityWdl ? (
                <>
                  <div
                    className="wdl-track"
                    role="img"
                    aria-label={
                      'Victoria blanca ' +
                      chessWdlPercent(probabilityWdl.whiteWin) +
                      ', tablas ' +
                      chessWdlPercent(probabilityWdl.draw) +
                      ', victoria negra ' +
                      chessWdlPercent(probabilityWdl.blackWin)
                    }
                  >
                    <span className="wdl-win" style={{ width: probabilityWdl.whiteWin / 10 + '%' }} />
                    <span className="wdl-draw" style={{ width: probabilityWdl.draw / 10 + '%' }} />
                    <span className="wdl-loss" style={{ width: probabilityWdl.blackWin / 10 + '%' }} />
                  </div>
                  <span className="wdl-values">
                    <span aria-label={'Ganan blancas ' + chessWdlPercent(probabilityWdl.whiteWin)}>
                      Blancas {chessWdlPercent(probabilityWdl.whiteWin)}
                    </span>
                    <span aria-label={'Tablas ' + chessWdlPercent(probabilityWdl.draw)}>
                      Tablas {chessWdlPercent(probabilityWdl.draw)}
                    </span>
                    <span aria-label={'Ganan negras ' + chessWdlPercent(probabilityWdl.blackWin)}>
                      Negras {chessWdlPercent(probabilityWdl.blackWin)}
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <div
                    className="wdl-track wdl-empty"
                    role="img"
                    aria-label={
                      probabilityState === 'uncalibrated'
                        ? 'Sin modelo calibrado'
                        : 'Sin WDL para la posición visible'
                    }
                  />
                  <span className="wdl-values">
                    <span aria-label="Victoria blanca no disponible">Blancas —</span>
                    <span aria-label="Tablas no disponibles">Tablas —</span>
                    <span aria-label="Victoria negra no disponible">Negras —</span>
                  </span>
                </>
              )}
            </section>

            <details className="analysis-help">
              <summary aria-label="Ayuda de análisis" title="Ayuda de análisis">
                Detalles del análisis
              </summary>
              <div className="search-metrics">
                <span
                  title="Profundidad en medios movimientos"
                  aria-label={'Profundidad ' + (compactMetrics?.depth ?? 'no disponible')}
                >
                  d{compactMetrics?.depth ?? '—'}
                </span>
                <span title="Nodos" aria-label={(compactMetrics?.nodes ?? 'Sin datos') + ' nodos'}>
                  {chessCompactNumber(compactMetrics?.nodes)}
                </span>
                <span title="Tiempo total de cálculo">
                  {compactMetrics?.elapsedMs === undefined
                    ? '—'
                    : compactMetrics.elapsedMs >= 1000
                      ? (compactMetrics.elapsedMs / 1000).toFixed(1) + 's'
                      : Math.round(compactMetrics.elapsedMs) + 'ms'}
                </span>
                <span title="Nodos por segundo">
                  {chessCompactNumber(
                    compactMetrics?.nps ??
                      (compactMetrics
                        ? (compactMetrics.nodes * 1000) / Math.max(1, compactMetrics.elapsedMs)
                        : undefined)
                  )}
                  /s
                </span>
                <span
                  title="Posición de origen de las métricas"
                  aria-label={'Métricas de origen en posición ' + (compactMetrics?.rootPly ?? viewPly)}
                >
                  p{compactMetrics?.rootPly ?? viewPly}
                </span>
                {(liveAnalysis || compactLine?.status === 'searching') && (
                  <span aria-label="Cálculo provisional" title="Provisional">
                    {liveAnalysis ? '◌' : '≈'}
                  </span>
                )}
              </div>{'              '}
              <section className="elo-panel" aria-label="Fuerza y Elo">
                <span>Elo</span>
                {(mode === 'ai' ? ['w', 'b'] : [humanColor === 'w' ? 'b' : 'w']).map((color) => {
                  const engine = engineForColor(color),
                    target = color === 'w' ? whiteElo : blackElo,
                    level = mode === 'ai' ? (color === 'w' ? whiteDepth : blackDepth) : depth,
                    summary = chessStrengthSummary(
                      engine,
                      level,
                      target,
                      engine === 'local' ? localStrength(LOCAL_CALIBRATION, level) : null
                    )
                  return (
                    <span
                      className="elo-row"
                      key={color}
                      data-elo-color={color}
                      data-elo-state={summary.state}
                      data-elo-target={engine === 'stockfish' ? target : undefined}
                    >
                      <span aria-label={color === 'w' ? 'Blancas' : 'Negras'}>
                        {color === 'w' ? '♔' : '♚'}
                      </span>
                      <span>{compactEngine(engineName(engine))}</span>
                      <span title={summary.configured} aria-label={summary.configured}>
                        {summary.state === 'configured' ? 'obj. ' + target : 'NC'}
                      </span>
                      {summary.measured ? (
                        <span
                          title={
                            'Calibrado el ' +
                            summary.measured.measuredAt +
                            ' contra Stockfish con UCI_Elo (' +
                            summary.measured.games +
                            ' partidas): ' +
                            formatEstimate(summary.measured) +
                            '. No es un Elo FIDE.'
                          }
                          aria-label={'Fuerza medida ' + formatEstimate(summary.measured)}
                        >
                          med. {formatEstimate(summary.measured)}
                        </span>
                      ) : (
                        <span
                          title="Fuerza medida no disponible; producto sin calibración"
                          aria-label="Fuerza medida no disponible"
                        >
                          med. —
                        </span>
                      )}
                    </span>
                  )
                })}
              </section>
              <p>
                Pulsa una jugada SAN para revisar su posición. Revisar pausa la partida; salir de una
                variante conserva la pausa. Las flechas del teclado recorren la variante; Inicio y Fin
                saltan a sus extremos.
              </p>
              <p>
                Evaluación y WDL desde blancas. Las métricas pN corresponden al origen del cálculo,
                también durante una vista previa. d es profundidad en medios movimientos; en el motor
                local provisional es objetivo. k/M indican miles/millones; /s, nodos por segundo. La
                gráfica no rellena huecos y separa motores; M indica mate.
              </p>
              <p>
                WDL es una estimación del modelo de Stockfish para autojuego, no una probabilidad
                personal. Un tablero hipotético sin análisis no hereda WDL. Elo obj. es objetivo
                configurado; med. es fuerza medida y NC, sin calibrar. Actualmente no existe Elo medido
                del producto. Las comparaciones y el análisis ∞ analizan sin limitación Elo. ∞ profundiza
                sin jugar hasta pulsar ■; seleccionar una SAN congela las líneas. En revisión, cambiar de
                posición o motor recalcula las líneas. Al continuar se conservan y actualizan durante la
                partida; pN indica su origen mientras se renuevan. Pulsar una SAN vuelve a pausar.
                Stockfish usa go infinite y el motor local profundidades sucesivas; el coste de cada
                profundidad puede aumentar mucho.
              </p>
            </details>
          </section>
        </>
      )}
    </section>
  )
}
