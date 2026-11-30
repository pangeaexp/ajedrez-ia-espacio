import React from 'react'
import { EXERCISES, exerciseGroup } from './ejercicios.js'
import { REVIEW_LABELS, REVIEW_SYMBOLS, REVIEW_THRESHOLDS } from './revision.js'

export function PanelEntrenamiento({
  activeSection,
  trainingBusy,
  trainingMessage,
  mode,
  turn,
  humanColor,
  end,
  historyPaused,
  reviewing,
  viewPly,
  history,
  review,
  reviewDone,
  importing,
  series,
  reviewGame,
  cancelReview,
  navigate,
  san,
  puzzleIndex,
  puzzleSolved,
  exercise,
  exerciseChecking,
  customExercise,
  solvedExercises,
  viewPos,
  terminal,
  setTrainingResultTarget,
  giveHint,
  analyzeVisibleMove,
  setPuzzleIndex,
  setPuzzleSolved,
  setCustomExercise,
  setTrainingMessage,
  startPuzzle,
  practicePosition,
}) {
  return (
    <section
      className="panel section-panel training-panel"
      id="section-training"
      role="tabpanel"
      aria-labelledby="tab-training"
      hidden={activeSection !== 'training'}
    >
      <h3>Entrenar en esta posición</h3>
      <div className="control-row training-actions">
        <button
          type="button"
          className="action-button primary"
          aria-label="Pedir pista"
          disabled={
            trainingBusy ||
            (puzzleIndex !== null
              ? puzzleSolved
              : end.over || historyPaused || reviewing || (mode === 'human' && turn !== humanColor))
          }
          onClick={() => {
            setTrainingResultTarget(puzzleIndex === null ? 'analysis' : 'exercise')
            giveHint()
          }}
        >
          {trainingBusy ? 'Calculando…' : 'Pedir pista'}
        </button>
        <button
          type="button"
          className="action-button"
          aria-label="Comparar jugada"
          title="Compara la jugada visible con la recomendación del motor"
          disabled={trainingBusy || viewPly === 0}
          onClick={() => {
            setTrainingResultTarget('analysis')
            analyzeVisibleMove()
          }}
        >
          Comparar jugada
        </button>
      </div>
      {trainingMessage && (
        <div
          className="training-message"
          role="status"
          aria-live="polite"
          aria-label={puzzleIndex !== null ? 'Resultado del ejercicio' : 'Resultado del entrenamiento'}
        >
          {trainingMessage}
        </div>
      )}
      <section className="game-review" aria-label="Revisión de la partida">
        <div className="control-row">
          <button
            type="button"
            className="action-button"
            aria-label="Revisar partida"
            title="Analiza cada posición con Stockfish (Equilibrada) y marca imprecisiones y errores; pausa la partida"
            disabled={
              !history.length ||
              Boolean(review?.busy && review.historySource === history) ||
              importing ||
              series.active
            }
            onClick={reviewGame}
          >
            Revisar partida
          </button>
          {review?.busy && review.historySource === history && (
            <>
              <span role="status" aria-live="polite">
                Revisando {review.done}/{review.total}…
              </span>
              <button type="button" className="action-button" onClick={cancelReview}>
                Cancelar
              </button>
            </>
          )}
        </div>
        {review?.error && review.historySource === history && <p role="alert">{review.error}</p>}
        {review && review.historySource !== history && !review.busy && (
          <p className="helper">La partida cambió desde la última revisión. Vuelve a revisarla.</p>
        )}
        {reviewDone && (
          <>
            <table className="review-summary">
              <thead>
                <tr>
                  <th scope="col">Color</th>
                  <th scope="col">Precisión</th>
                  <th scope="col" title={REVIEW_LABELS.inaccuracy}>
                    ?!
                  </th>
                  <th scope="col" title={REVIEW_LABELS.mistake}>
                    ?
                  </th>
                  <th scope="col" title={REVIEW_LABELS.blunder}>
                    ??
                  </th>
                </tr>
              </thead>
              <tbody>
                {['w', 'b'].map((color) => {
                  const row = reviewDone.summary[color]
                  return (
                    <tr key={color}>
                      <th scope="row">{color === 'w' ? 'Blancas' : 'Negras'}</th>
                      <td>{row.accuracy === null ? '—' : Math.round(row.accuracy) + ' %'}</td>
                      <td>{row.inaccuracy}</td>
                      <td>{row.mistake}</td>
                      <td>{row.blunder}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {reviewDone.moves.some((m) => m.classification) ? (
              <ol className="review-moments" aria-label="Momentos decisivos">
                {reviewDone.moves
                  .filter((m) => m.classification)
                  .map((m) => {
                    const entry = history[m.ply],
                      bestMove = reviewDone.best[m.ply]
                    return (
                      <li key={m.ply}>
                        <button
                          type="button"
                          className={'review-moment ' + m.classification}
                          onClick={() => navigate(m.ply, false)}
                          aria-label={
                            REVIEW_LABELS[m.classification] +
                            ': ' +
                            entry.full +
                            (entry.color === 'w' ? '. ' : '… ') +
                            entry.notation +
                            (bestMove ? '; mejor ' + san(entry.before, bestMove) : '')
                          }
                        >
                          <span>
                            {entry.full +
                              (entry.color === 'w' ? '. ' : '… ') +
                              entry.notation +
                              REVIEW_SYMBOLS[m.classification]}
                          </span>
                          <span>−{Math.round(m.loss)} %</span>
                          {bestMove && <span>mejor {san(entry.before, bestMove)}</span>}
                        </button>
                      </li>
                    )
                  })}
              </ol>
            ) : (
              <p className="helper">Sin imprecisiones ni errores según los umbrales de la revisión.</p>
            )}
            <p className="helper">
              Pérdida en puntos de probabilidad de victoria de quien mueve: ?! desde{' '}
              {REVIEW_THRESHOLDS.inaccuracy}, ? desde {REVIEW_THRESHOLDS.mistake}, ?? desde{' '}
              {REVIEW_THRESHOLDS.blunder}. Motor: {reviewDone.engines.join(', ') || '—'}. Es una
              estimación, no una puntuación Elo.
            </p>
          </>
        )}
      </section>
      <details className="training-exercises">
        <summary>
          Ejercicios · {solvedExercises.filter((id) => EXERCISES.some((e) => e.id === id)).length}/
          {EXERCISES.length} resueltos
          {exercise ? ' · ' + exercise.title + (puzzleSolved ? ' · resuelto' : '') : ''}
        </summary>
        <label className="field">
          Ejercicio
          <select
            className="training-select"
            aria-label="Ejercicio de mate"
            value={puzzleIndex ?? ''}
            onChange={(e) => {
              if (e.target.value === '') {
                setPuzzleIndex(null)
                setPuzzleSolved(false)
                setCustomExercise(null)
                setTrainingMessage('')
              } else if (e.target.value !== 'custom') {
                setTrainingResultTarget('exercise')
                startPuzzle(Number(e.target.value))
              }
            }}
          >
            <option value="">Elegir ejercicio</option>
            {[...new Set(EXERCISES.map(exerciseGroup))].map((group) => (
              <optgroup key={group} label={group}>
                {EXERCISES.map(
                  (item, index) =>
                    exerciseGroup(item) === group && (
                      <option key={item.id} value={index}>
                        {(solvedExercises.includes(item.id) ? '✓ ' : '') + item.title}
                      </option>
                    )
                )}
              </optgroup>
            ))}
            {customExercise && <option value="custom">Posición propia</option>}
          </select>
        </label>
        {exercise && (
          <p className="helper">
            {puzzleSolved
              ? 'Resuelto. Elige otro ejercicio.'
              : exerciseChecking
                ? 'Comprobando la jugada…'
                : (turn === 'w' ? 'Juegan blancas. ' : 'Juegan negras. ') +
                  (exercise.kind === 'mate'
                    ? 'Una respuesta incorrecta conserva la posición.'
                    : exercise.kind === 'endgame'
                      ? 'Syzygy comprueba cada jugada; si cambia el resultado, no se juega.'
                      : 'El motor comprueba la jugada; si pierde ventaja, no se juega.')}
          </p>
        )}
        <button
          type="button"
          className="action-button"
          title="Convierte la posición que ves en un ejercicio de mejor jugada"
          disabled={series.active || importing || terminal(viewPos).over}
          onClick={() => {
            setTrainingResultTarget('exercise')
            practicePosition()
          }}
        >
          Practicar esta posición
        </button>
      </details>
    </section>
  )
}
