import React from 'react'
import { ChessPiece } from './piezas.jsx'

const files = 'abcdefgh'
const pieceNames = {k:'Rey', q:'Dama', r:'Torre', b:'Alfil', n:'Caballo', p:'Peón'}

export function Tablero({
  board, boardRef, orientation, order, selected, destinations, lastMove, checkedKing,
  focusSquare, onFocusSquare, onSquareKey, onSquareClick,
  arrow, arrowMove, arrowLabel, squareName, pieceSide,
}) {
  return <div className="chess-board-wrap">
    <div className="chess-board" ref={boardRef} role="group" aria-label="Tablero de ajedrez" data-orientation={orientation}>
      {order.map((row, rowIndex) => order.map((column, columnIndex) => {
        const piece = board[row][column]
        const name = squareName([row, column])
        const color = pieceSide(piece)
        const light = (row + column) % 2 === 0
        const isSelected = selected?.[0] === row && selected[1] === column
        const isDestination = destinations.some(move => move.to[0] === row && move.to[1] === column)
        const isLast = lastMove && (
          (lastMove.from[0] === row && lastMove.from[1] === column) ||
          (lastMove.to[0] === row && lastMove.to[1] === column)
        )
        const isCheck = checkedKing?.[0] === row && checkedKing[1] === column
        const label = piece ? pieceNames[piece.toLowerCase()] + ' ' + (color === 'w' ? 'blanco' : 'negro') + ' ' : 'Casilla vacía '
        const className = 'square ' + (light ? 'light' : 'dark') +
          (isSelected ? ' selected' : '') + (isLast ? ' last' : '') + (isCheck ? ' check' : '')

        return <button
          key={row + '-' + column}
          data-square={name}
          tabIndex={focusSquare === name ? 0 : -1}
          aria-label={label + name}
          aria-pressed={isSelected}
          className={className}
          onFocus={() => onFocusSquare(name)}
          onKeyDown={event => onSquareKey(event, row, column)}
          onClick={() => onSquareClick(row, column)}
        >
          {piece && <span className={'piece ' + (color === 'w' ? 'white' : 'black')} aria-hidden="true"><ChessPiece piece={piece} /></span>}
          {isDestination && <span className={piece ? 'capture-ring' : 'dot'} />}
          {columnIndex === 0 && <span className="coord" aria-hidden="true">{8 - row}</span>}
          {rowIndex === 7 && <span className="coord" aria-hidden="true" style={{left:'auto', right:4, bottom:3}}>{files[column]}</span>}
        </button>
      }))}
      {arrow && <svg
        className="calculation-arrow"
        viewBox="0 0 100 100"
        role="img"
        aria-label={'Jugada calculada: ' + arrowLabel + ' de ' + squareName(arrowMove.from) + ' a ' + squareName(arrowMove.to)}
        data-analysis-from={squareName(arrowMove.from)}
        data-analysis-to={squareName(arrowMove.to)}
      >
        <circle cx={arrow.from.x} cy={arrow.from.y} r="2.3" fill="#ffc34a" />
        <line x1={arrow.from.x} y1={arrow.from.y} x2={arrow.to.x} y2={arrow.to.y} stroke="#ffc34a" strokeWidth="2.4" strokeLinecap="round" />
        <polygon points={arrow.points} fill="#ffc34a" />
      </svg>}
    </div>
  </div>
}
