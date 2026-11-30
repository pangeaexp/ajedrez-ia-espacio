// Iconos de los controles y piezas vectoriales del tablero.
import React from 'react'

export function GameControlIcon({name}) {
  const shapes={
    copy:<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
    new:<><path d="M12 5v14M5 12h14" /></>,
    pause:<><path d="M8 5v14M16 5v14" strokeWidth="3" /></>,
    play:<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none" />,
    undo:<><path d="m8 4-5 5 5 5M3 9h11a7 7 0 0 1 0 14" transform="translate(1 -2)" /></>,
    flip:<><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4" /></>,
    step:<><path d="m5 5 10 7-10 7z" fill="currentColor" stroke="none" /><path d="M19 5v14" /></>,
    draw:<><path d="M6 9h12M6 15h12" /></>,
    resign:<><path d="M6 21V4M6 4h11l-2.5 4 2.5 4H6" /></>,
    moves:<><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" strokeWidth="3" /></>,
    chart:<><path d="M3 3v18h18" /><path d="m7 15 4-5 3 3 5-6" /></>,
    target:<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{shapes[name]}</svg>
}

export function ChessPiece({piece}) {
  const white=piece===piece.toUpperCase(),kind=piece.toLowerCase()
  const fill=white?'#fffaf0':'#183126',edge=white?'#263d31':'#f1ead7'
  const shapes={
    p:<><circle cx="24" cy="13" r="6" /><path d="M20 19h8l-1 6c0 5 3 8 6 10H15c3-2 6-5 6-10z" /></>,
    r:<><path d="M13 7h6v5h4V7h4v5h4V7h5v11l-5 4 2 13H15l2-13-4-4z" /><path d="M14 18h21M17 23h14" fill="none" /></>,
    n:<><path d="m16 7 9 3 6 5 3 9-4 11H14l3-10-4 1-5-5 9-9z" /><path d="m16 7 5 2-4 4M16 25l9-7M23 14l2 1" fill="none" /><circle cx="19" cy="15" r="1.2" fill={edge} stroke="none" /></>,
    b:<><path d="M24 6c-2 5-10 9-10 15 0 4 4 6 7 7l-6 7h18l-6-7c3-1 7-3 7-7 0-6-8-10-10-15z" /><path d="m24 12-5 9M19 28h10" fill="none" /></>,
    q:<><path d="m10 15 7 7 7-10 7 10 7-7-5 19H15z" /><circle cx="10" cy="12" r="3" /><circle cx="24" cy="9" r="3" /><circle cx="38" cy="12" r="3" /><path d="M15 29h18M15 34h18" fill="none" /></>,
    k:<><path d="M21 5h6v5h5v5h-5v5h-6v-5h-5v-5h5z" /><path d="M24 23c-8-10-16-4-12 3l5 9h14l5-9c4-7-4-13-12-3z" /><path d="M17 31h14" fill="none" /></>
  }
  return <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false" data-piece={piece} data-piece-color={white?'white':'black'} style={{display:'block',width:'100%',height:'100%',pointerEvents:'none'}}>
    <g fill={fill} stroke={edge} strokeWidth={white?1.8:1.3} strokeLinejoin="round" strokeLinecap="round">
      {shapes[kind]}
      <path d="M15 35h18l3 5H12z" /><path d="M11 40h26v3H11z" />
    </g>
  </svg>
}
