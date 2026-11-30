import React from 'react'
import { ChessPiece } from './piezas.jsx'

const choices = [['q', 'Dama'], ['r', 'Torre'], ['b', 'Alfil'], ['n', 'Caballo']]

export function Coronacion({color, dialogRef, onKeyDown, onChoose}) {
  return <div className="promotion">
    <div className="promotion-card" ref={dialogRef} onKeyDown={onKeyDown} role="dialog" aria-modal="true" aria-label="Promoción de peón">
      <strong>Elige una pieza para promocionar</strong>
      <div className="promotion-pieces">
        {choices.map(([piece, name]) => <button key={piece} aria-label={name} onClick={() => onChoose(piece)}>
          <ChessPiece piece={color === 'w' ? piece.toUpperCase() : piece} />
        </button>)}
      </div>
    </div>
  </div>
}
