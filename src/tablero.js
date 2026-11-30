// Tablero: FEN, casillas atacadas, conversión UCI/SAN y ejercicios de mate.
export const parseChessFen = text => {
  const fields=String(text||'').trim().split(/\s+/)
  if(fields.length!==6)throw Error('FEN inválido: se requieren 6 campos.')
  const [placement,turn,rights,ep,halfText,fullText]=fields, rows=placement.split('/')
  if(rows.length!==8||!['w','b'].includes(turn)||!/^(?:-|K?Q?k?q?)$/.test(rights))throw Error('FEN inválido: tablero, turno o enroques.')
  const board=rows.map(row=>{const cells=[];for(const ch of row){if(/[1-8]/.test(ch))for(let i=0;i<Number(ch);i++)cells.push(null);else if(/[prnbqkPRNBQK]/.test(ch))cells.push(ch);else throw Error('FEN inválido: pieza desconocida.')}if(cells.length!==8)throw Error('FEN inválido: cada fila debe tener 8 casillas.');return cells})
  const pieces=board.flat(), count=k=>pieces.filter(x=>x===k).length
  if(count('K')!==1||count('k')!==1)throw Error('FEN inválido: debe haber exactamente un rey de cada color.')
  if(board[0].some(x=>x?.toLowerCase()==='p')||board[7].some(x=>x?.toLowerCase()==='p'))throw Error('FEN inválido: un peón no puede estar en la última fila.')
  const kingSquare=piece=>{for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]===piece)return [r,c]}
  const [wr,wc]=kingSquare('K'),[br,bc]=kingSquare('k')
  if(Math.max(Math.abs(wr-br),Math.abs(wc-bc))<=1)throw Error('FEN inválido: los reyes no pueden estar en casillas adyacentes.')
  const [kr,kc]=turn==='w'?[br,bc]:[wr,wc]
  if(chessSquareAttacked({board},kr,kc,turn))throw Error('FEN inválido: el rey del bando que no mueve está en jaque.')
  for(const [symbol,row,rookCol,king,rook] of [['K',7,7,'K','R'],['Q',7,0,'K','R'],['k',0,7,'k','r'],['q',0,0,'k','r']])if(rights.includes(symbol)&&(board[row][4]!==king||board[row][rookCol]!==rook))throw Error('FEN inválido: derecho de enroque sin rey o torre en su casilla.')
  let epSquare=null
  if(ep!=='-'){if(!/^[a-h][36]$/.test(ep)||(turn==='w'&&ep[1]!=='6')||(turn==='b'&&ep[1]!=='3'))throw Error('FEN inválido: casilla de captura al paso incompatible con el turno.');const c=ep.charCodeAt(0)-97,r=8-Number(ep[1]),pawnRow=r+(turn==='w'?1:-1),pawn=turn==='w'?'p':'P';if(board[pawnRow]?.[c]!==pawn||board[r][c])throw Error('FEN inválido: captura al paso sin peón recién movido.');epSquare=[r,c]}
  if(!/^\d+$/.test(halfText)||!/^\d+$/.test(fullText)||Number(fullText)<1)throw Error('FEN inválido: contadores incorrectos.')
  return {board,turn,castle:{K:rights.includes('K'),Q:rights.includes('Q'),k:rights.includes('k'),q:rights.includes('q')},ep:epSquare,half:Number(halfText),full:Number(fullText)}
}
export const chessSquareAttacked = (p,r,c,by) => {
    const inside=(r,c)=>r>=0&&r<8&&c>=0&&c<8
    const at=(board,r,c)=>inside(r,c)?board[r][c]:null
    const side=piece=>piece&&(piece===piece.toUpperCase()?'w':'b')
    const pawn=by==='w'?'P':'p', dir=by==='w'?-1:1
    for(const dc of [-1,1]) if(at(p.board,r-dir,c-dc)===pawn) return true
    const knight=by==='w'?'N':'n'
    for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) if(at(p.board,r+dr,c+dc)===knight) return true
    const king=by==='w'?'K':'k'
    for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++) if((dr||dc)&&at(p.board,r+dr,c+dc)===king) return true
    const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]
    for(let i=0;i<dirs.length;i++){
      const [dr,dc]=dirs[i]; let nr=r+dr,nc=c+dc,step=1
      while(inside(nr,nc)){
        const q=at(p.board,nr,nc)
        if(q){ if(side(q)===by){ const t=q.toLowerCase(); if(t==='q'||(i<4&&t==='r')||(i>=4&&t==='b')||(step===1&&t==='k')) return true } break }
        nr+=dr;nc+=dc;step++
      }
    }
    return false
  }

export const uciToLegalMove = (uci,moves) => {
  if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(String(uci||'')))return null
  const [fromFile,fromRank,toFile,toRank]=uci
  const from=[8-Number(fromRank),fromFile.charCodeAt(0)-97],to=[8-Number(toRank),toFile.charCodeAt(0)-97],promotion=uci[4]||''
  return moves.find(m=>m.from[0]===from[0]&&m.from[1]===from[1]&&m.to[0]===to[0]&&m.to[1]===to[1]&&(m.promote?m.promotion===promotion:!promotion))||null
}
export const normalizeSan=s=>String(s||'').replace(/0/g,'O').replace(/[!?+#]+$/g,'').replace(/e\.p\.$/i,'').trim()
export const MATE_PUZZLES=[
  {title:'Mate en 1 · La dama manda',fen:'7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',solution:'Qf8#',hint:'Busca un jaque de dama que cierre la octava fila.'},
  {title:'Mate en 1 · El rey sin aire',fen:'7k/8/5KQ1/8/8/8/8/8 w - - 0 1',solution:'Qg7#',hint:'La dama puede dar jaque junto al rey negro; cubre g8 y h7.'},
  {title:'Mate en 1 · Encierra al rey',fen:'k7/8/2K5/8/8/8/8/1Q6 w - - 0 1',solution:'Qb7#',hint:'Busca un jaque en la séptima fila, protegido por el rey.'}
]
