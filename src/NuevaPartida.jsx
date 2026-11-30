import React, { useState } from 'react'
import { TIME_CONTROLS } from './partida.js'
import { ChessPiece } from './piezas.jsx'

export const NIVELES = ['Rápida', 'Media', 'Profunda']
export const OPCIONES_ELO = [1320, 1500, 1800, 2100, 2400, 2700, 3000, 3190]

export const nombreJugador = (player) =>
  (player.engine === 'stockfish' ? 'Stockfish' : 'Local') +
  ' · ' +
  NIVELES[player.depth - 1] +
  (player.engine === 'stockfish' && player.elo ? ' · Elo ' + player.elo : '')

// Resumen de quién juega con cada color en la partida en curso.
export function resumenEnfrentamiento({ mode, humanColor, rival, white, black }) {
  if (mode === 'ai') return 'Blancas: ' + nombreJugador(white) + ' — Negras: ' + nombreJugador(black)
  return (
    'Tú con ' + (humanColor === 'w' ? 'blancas' : 'negras') + ' contra ' + nombreJugador(rival)
  )
}

// Ficha compacta de un jugador: rey del color, quién juega, nivel en barras y Elo si lo hay.
function FichaJugador({ color, human, player }) {
  return (
    <span className="matchup-chip" data-color={color}>
      <span className="matchup-king" aria-hidden="true">
        <ChessPiece piece={color === 'w' ? 'K' : 'k'} />
      </span>
      {human ? (
        <span>Tú</span>
      ) : (
        <>
          <span>{player.engine === 'stockfish' ? 'SF' : 'Local'}</span>
          <span className="matchup-level" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <i key={n} className={n <= player.depth ? 'on' : undefined} />
            ))}
          </span>
          {player.engine === 'stockfish' && player.elo ? (
            <small className="matchup-elo">{player.elo}</small>
          ) : null}
        </>
      )}
    </span>
  )
}

// Botón de la cabecera: las dos fichas, blancas primero. Abre o cierra «Nueva partida».
export function Enfrentamiento({ mode, humanColor, rival, white, black, extra, open, onToggle }) {
  const summary = resumenEnfrentamiento({ mode, humanColor, rival, white, black }) + (extra || '')
  const side = (color) =>
    mode === 'ai'
      ? { human: false, player: color === 'w' ? white : black }
      : { human: color === humanColor, player: rival }
  return (
    <button
      type="button"
      className="chess-matchup"
      aria-label={(open ? 'Cerrar Nueva partida · ' : 'Nueva partida · ') + summary}
      title={summary + (open ? '' : ' · Pulsa para preparar una nueva partida')}
      aria-expanded={open}
      onClick={onToggle}
    >
      <FichaJugador color="w" {...side('w')} />
      <span className="matchup-vs" aria-hidden="true">
        –
      </span>
      <FichaJugador color="b" {...side('b')} />
      {extra ? <small className="matchup-extra">{extra.replace(/^ · /, '')}</small> : null}
      <span className="matchup-action" aria-hidden="true">
        {open ? '×' : '+'}
      </span>
    </button>
  )
}

function ElegirMotor({ label, player, onChange }) {
  return (
    <div className="setup-player">
      <label className="field">
        {label}
        <select
          aria-label={'Motor y nivel · ' + label}
          value={player.engine + ':' + player.depth}
          onChange={(event) => {
            const [engine, depth] = event.target.value.split(':')
            onChange({ ...player, engine, depth: Number(depth) })
          }}
        >
          {['local', 'stockfish'].flatMap((engine) =>
            [1, 2, 3].map((depth) => (
              <option key={engine + ':' + depth} value={engine + ':' + depth}>
                {(engine === 'stockfish' ? 'Stockfish' : 'Motor local') + ' · ' + NIVELES[depth - 1]}
              </option>
            ))
          )}
        </select>
      </label>
      <label className="field">
        Elo
        <select
          aria-label={'Objetivo Elo · ' + label}
          title={
            player.engine === 'stockfish'
              ? 'Objetivo de Stockfish; no es una fuerza medida'
              : 'Solo Stockfish admite un objetivo Elo'
          }
          disabled={player.engine !== 'stockfish'}
          value={player.engine === 'stockfish' ? (player.elo ?? '') : ''}
          onChange={(event) =>
            onChange({ ...player, elo: event.target.value === '' ? null : Number(event.target.value) })
          }
        >
          <option value="">Sin objetivo</option>
          {OPCIONES_ELO.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

// Ficha para preparar la partida: nada empieza hasta pulsar «Empezar».
export function NuevaPartida({ initial, onStart, onCancel }) {
  const [draft, setDraft] = useState(initial)
  const set = (key) => (value) => setDraft((current) => ({ ...current, [key]: value }))
  const ai = draft.mode === 'ai'
  const series = ai && draft.games > 1
  return (
    <section
      className="panel section-panel game-panel setup-panel"
      aria-labelledby="setup-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel()
      }}
    >
      <h3 id="setup-title">Nueva partida</h3>
      <div className="setup-modes" role="radiogroup" aria-label="Modo de juego">
        {[
          ['human', 'Tú contra la IA'],
          ['ai', 'IA contra IA'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={draft.mode === value}
            className="setup-mode"
            onClick={() => set('mode')(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <h4>Jugadores</h4>
      {ai ? (
        <>
          <ElegirMotor label="Blancas" player={draft.white} onChange={set('white')} />
          <ElegirMotor label="Negras" player={draft.black} onChange={set('black')} />
        </>
      ) : (
        <>
          <div className="setup-player">
            <label className="field">
              Tú juegas con
              <select
                aria-label="Tu color"
                value={draft.color}
                onChange={(event) => set('color')(event.target.value)}
              >
                <option value="w">Blancas</option>
                <option value="b">Negras</option>
                <option value="random">Aleatorio</option>
              </select>
            </label>
          </div>
          <ElegirMotor label="Rival" player={draft.rival} onChange={set('rival')} />
        </>
      )}

      <h4>Opciones</h4>
      <div className="setup-options">
        <label className="field">
          Reloj
          <select
            aria-label="Control de tiempo"
            value={draft.timeControl}
            onChange={(event) => set('timeControl')(event.target.value)}
          >
            <option value="none">Sin reloj</option>
            {Object.keys(TIME_CONTROLS).map((key) => (
              <option key={key} value={key}>
                {key.replace('+', ' + ')}
              </option>
            ))}
          </select>
        </label>
        {ai && (
          <label className="field">
            Pausa entre jugadas
            <select
              aria-label="Pausa entre jugadas"
              value={draft.moveDelay}
              onChange={(event) => set('moveDelay')(Number(event.target.value))}
            >
              <option value="0">Sin pausa</option>
              <option value="250">250 ms</option>
              <option value="750">750 ms</option>
              <option value="1500">1,5 s</option>
            </select>
          </label>
        )}
        {ai && (
          <label className="field">
            Partidas
            <select
              aria-label="Número de partidas"
              value={draft.games}
              onChange={(event) => set('games')(Number(event.target.value))}
            >
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? '1 partida' : n + ' partidas (serie)'}
                </option>
              ))}
            </select>
          </label>
        )}
        {series && (
          <label className="field">
            Aperturas
            <select
              aria-label="Aperturas de la serie"
              value={draft.openings}
              onChange={(event) => set('openings')(event.target.value)}
            >
              <option value="start">Posición inicial</option>
              <option value="book">Libro variado</option>
            </select>
          </label>
        )}
      </div>
      {series && (
        <p className="helper">
          Los motores alternan los colores en cada partida y conservan su nivel.
        </p>
      )}
      <label className="setup-check">
        <input
          type="checkbox"
          checked={draft.liveVariants}
          onChange={(event) => set('liveVariants')(event.target.checked)}
        />
        Mostrar las 3 mejores variantes durante la partida
      </label>

      <div className="control-row setup-actions">
        <button type="button" className="action-button primary" onClick={() => onStart(draft)}>
          ▶ Empezar
        </button>
        <button type="button" className="action-button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </section>
  )
}
