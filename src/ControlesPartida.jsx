import React from 'react'
import { GameControlIcon } from './piezas.jsx'
import { formatClock } from './partida.js'

export function ControlesPartida({
  status,
  recovered,
  notice,
  clock,
  clockShown,
  clockRunning,
  turn,
  mode,
  auto,
  stepping,
  puzzleIndex,
  end,
  historyPaused,
  series,
  gamePaused,
  pauseLabel,
  canUndo,
  canFinish,
  reset,
  toggleGamePause,
  undo,
  offerDraw,
  resign,
  flip,
  setStepping,
}) {
  return (
    <div className="panel status-panel">
      <div className="common-actions" role="group" aria-label="Controles de la partida">
        <button
          type="button"
          className="action-button game-control"
          aria-label="Nueva partida"
          title="Nueva partida"
          onClick={reset}
        >
          <GameControlIcon name="new" />
        </button>
        <button
          type="button"
          className="action-button primary game-control status-action"
          aria-label={pauseLabel}
          title={pauseLabel}
          disabled={end.over && !historyPaused && !series.active}
          onClick={toggleGamePause}
        >
          <GameControlIcon name={gamePaused ? 'play' : 'pause'} />
        </button>
        <button
          type="button"
          className="action-button game-control"
          aria-label="Deshacer"
          title="Deshacer"
          disabled={!canUndo}
          onClick={undo}
        >
          <GameControlIcon name="undo" />
        </button>
        {mode === 'human' && puzzleIndex === null && (
          <button
            type="button"
            className="action-button game-control"
            aria-label="Ofrecer tablas"
            title="Ofrecer tablas"
            disabled={!canFinish}
            onClick={offerDraw}
          >
            <GameControlIcon name="draw" />
          </button>
        )}
        {mode === 'human' && puzzleIndex === null && (
          <button
            type="button"
            className="action-button game-control"
            aria-label="Abandonar"
            title="Abandonar"
            disabled={!canFinish}
            onClick={resign}
          >
            <GameControlIcon name="resign" />
          </button>
        )}
        <button
          type="button"
          className="action-button game-control"
          aria-label="Girar tablero"
          title="Girar tablero"
          onClick={flip}
        >
          <GameControlIcon name="flip" />
        </button>
        {mode === 'ai' && !auto && !historyPaused && (
          <button
            type="button"
            className="action-button game-control"
            aria-label="Avanzar una jugada"
            title="Avanzar una jugada"
            disabled={end.over || stepping}
            onClick={() => setStepping(true)}
          >
            <GameControlIcon name="step" />
          </button>
        )}
      </div>
      <div className="status-row">
        <div className="turnline" role="status" aria-live="polite" aria-label={status} title={status}>
          {status}
          <small className="context-notice">
            {recovered
              ? 'Sesión restaurada desde un respaldo. Está pausada hasta que pulses Continuar partida.'
              : ''}{' '}
            {notice === 'La partida queda pausada hasta pulsar Continuar partida' ? '' : notice}
          </small>
        </div>
      </div>
      {clock && (
        <div className="clock-row" role="group" aria-label={'Relojes · ' + clock.control}>
          {['w', 'b'].map((color) => {
            const left = clockShown(color)
            return (
              <div
                key={color}
                className={
                  'clock' +
                  (clockRunning && turn === color ? ' active' : '') +
                  (left < 20000 ? ' low' : '')
                }
                aria-label={(color === 'w' ? 'Blancas' : 'Negras') + ': ' + formatClock(left)}
              >
                <span>{color === 'w' ? '♔ Blancas' : '♚ Negras'}</span>
                <strong>{formatClock(left)}</strong>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
