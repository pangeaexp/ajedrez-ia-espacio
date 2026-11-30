// Motor local reforzado: reglas, evaluación y búsqueda alfa-beta.
// `depth` es la profundidad por defecto de bestMove y bestMoveSteps.
import { chessSquareAttacked } from './tablero.js'

export function createLocalEngine({depth}) {
  const inside = (r,c) => r>=0 && r<8 && c>=0 && c<8
  const side = p => p && (p===p.toUpperCase()?'w':'b')
  const at = (b,r,c) => inside(r,c) ? b[r][c] : null
  const copyPos = p => ({...p, board:p.board.map(row=>row.slice()), castle:{...p.castle}, ep:p.ep && [...p.ep]})
  const locateKing = (p,color) => {
    const k=color==='w'?'K':'k'
    for(let r=0;r<8;r++) for(let c=0;c<8;c++) if(p.board[r][c]===k) return [r,c]
    return null
  }
  const attacked = chessSquareAttacked
  const inCheck = (p,color) => {const k=locateKing(p,color);return k?attacked(p,k[0],k[1],color==='w'?'b':'w'):true}
  const pseudo = (p,r,c) => {
    const piece=at(p.board,r,c); if(!piece) return []
    const color=side(piece), kind=piece.toLowerCase(), moves=[]
    const add=(nr,nc,extra={})=>{ if(!inside(nr,nc)) return; const target=at(p.board,nr,nc); if(side(target)===color || target?.toLowerCase()==='k') return; moves.push({from:[r,c],to:[nr,nc],...extra}) }
    if(kind==='p'){
      const d=color==='w'?-1:1, start=color==='w'?6:1, last=color==='w'?0:7
      if(!at(p.board,r+d,c)){add(r+d,c,{promote:r+d===last});if(r===start&&!at(p.board,r+2*d,c))add(r+2*d,c,{double:true})}
      for(const dc of [-1,1]) {const t=at(p.board,r+d,c+dc);if(t&&side(t)!==color&&t.toLowerCase()!=='k')add(r+d,c+dc,{promote:r+d===last});else if(!t&&p.ep&&p.ep[0]===r+d&&p.ep[1]===c+dc&&at(p.board,r,c+dc)===(color==='w'?'p':'P'))add(r+d,c+dc,{ep:true})}
    } else if(kind==='n'){
      for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]])add(r+dr,c+dc)
    } else if(kind==='k'){
      for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(dr||dc)add(r+dr,c+dc)
      const home=color==='w'?7:0, enemy=color==='w'?'b':'w'
      if(r===home&&c===4&&!inCheck(p,color)){
        const kingRight=color==='w'?'K':'k', queenRight=color==='w'?'Q':'q', rook=color==='w'?'R':'r'
        if(p.castle[kingRight]&&at(p.board,home,7)===rook&&!at(p.board,home,5)&&!at(p.board,home,6)&&!attacked(p,home,5,enemy)&&!attacked(p,home,6,enemy))moves.push({from:[r,c],to:[home,6],castle:'K'})
        if(p.castle[queenRight]&&at(p.board,home,0)===rook&&!at(p.board,home,1)&&!at(p.board,home,2)&&!at(p.board,home,3)&&!attacked(p,home,3,enemy)&&!attacked(p,home,2,enemy))moves.push({from:[r,c],to:[home,2],castle:'Q'})
      }
    } else {
      const dirs=kind==='b'?[[-1,-1],[-1,1],[1,-1],[1,1]]:kind==='r'?[[-1,0],[1,0],[0,-1],[0,1]]:[[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]
      for(const [dr,dc] of dirs){let nr=r+dr,nc=c+dc;while(inside(nr,nc)){const target=at(p.board,nr,nc);if(!target)moves.push({from:[r,c],to:[nr,nc]});else{if(side(target)!==color&&target.toLowerCase()!=='k')moves.push({from:[r,c],to:[nr,nc]});break}nr+=dr;nc+=dc}}
    }
    return moves
  }
  const apply = (p,m,prom=m.promotion||'q') => {
    const n=copyPos(p), [[r,c],[nr,nc]]= [m.from,m.to], piece=n.board[r][c], color=side(piece), target=n.board[nr][nc]
    n.board[r][c]=null
    if(m.ep)n.board[r][nc]=null
    n.board[nr][nc]=m.promote?(color==='w'?prom.toUpperCase():prom):piece
    if(m.castle){const row=r;if(m.castle==='K'){n.board[row][5]=n.board[row][7];n.board[row][7]=null}else{n.board[row][3]=n.board[row][0];n.board[row][0]=null}}
    if(piece.toLowerCase()==='k'){n.castle[color==='w'?'K':'k']=false;n.castle[color==='w'?'Q':'q']=false}
    if(piece.toLowerCase()==='r'){if(r===7&&c===0)n.castle.Q=false;if(r===7&&c===7)n.castle.K=false;if(r===0&&c===0)n.castle.q=false;if(r===0&&c===7)n.castle.k=false}
    if(target&&target.toLowerCase()==='r'){if(nr===7&&nc===0)n.castle.Q=false;if(nr===7&&nc===7)n.castle.K=false;if(nr===0&&nc===0)n.castle.q=false;if(nr===0&&nc===7)n.castle.k=false}
    n.ep=m.double?[(r+nr)/2,c]:null
    n.half=piece.toLowerCase()==='p'||target||m.ep?0:p.half+1
    n.full=p.full+(color==='b'?1:0); n.turn=color==='w'?'b':'w'
    return n
  }
  const legal = (p,color=p.turn) => {
    const all=[]
    for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(side(p.board[r][c])===color)for(const m of pseudo(p,r,c)){const n=apply(p,m);if(!inCheck(n,color)){if(m.promote){for(const promotion of ['q','r','b','n'])all.push({...m,promotion})}else all.push(m)}}
    return all
  }
  // Identity includes en passant only when a legal capture is available.
  const positionKey = p => {
    const canCapture=p.ep&&[-1,1].some(dc=>{
      const r=p.ep[0]+(p.turn==='w'?1:-1),c=p.ep[1]+dc
      return at(p.board,r,c)===(p.turn==='w'?'P':'p')&&pseudo(p,r,c).some(m=>m.ep&&!inCheck(apply(p,m),p.turn))
    })
    const ep=canCapture?p.ep.join(','):'-'
    return p.board.map(row=>row.map(x=>x||'.').join('')).join('/')+' '+p.turn+' '+['K','Q','k','q'].filter(k=>p.castle[k]).join('')+' '+ep
  }
  const insufficient = p => {
    const pieces=[]
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){const x=p.board[r][c];if(x&&x.toLowerCase()!=='k')pieces.push({kind:x.toLowerCase(),square:(r+c)%2})}
    if(!pieces.length)return true
    if(pieces.length===1)return ['b','n'].includes(pieces[0].kind)
    return pieces.every(x=>x.kind==='b'&&x.square===pieces[0].square)
  }
  // Local policy: automatically end on threefold repetition or 100 halfmoves.
  const terminal = (p,keys=[],ms=legal(p),key=keys.length?positionKey(p):null) => {
    if(ms.length===0)return inCheck(p,p.turn)
      ? {over:true,text:p.turn==='w'?'Jaque mate · ganan negras':'Jaque mate · ganan blancas',result:p.turn==='w'?'0-1':'1-0'}
      : {over:true,text:'Tablas · ahogado',result:'1/2-1/2'}
    if(insufficient(p))return {over:true,text:'Tablas · material insuficiente',result:'1/2-1/2'}
    if(p.half>=100)return {over:true,text:'Tablas · 50 movimientos (automático local)',result:'1/2-1/2'}
    if(keys.length&&keys.filter(k=>k===key).length>=3)return {over:true,text:'Tablas · triple repetición (automático local)',result:'1/2-1/2'}
    return {over:false,text:'',result:'*'}
  }
  const material={p:100,n:320,b:330,r:500,q:900,k:0}
  const evaluate = (p,details=false) => {
    const pawnAttacks={w:Array(64).fill(0),b:Array(64).fill(0)},attacks={w:Array(64).fill(0),b:Array(64).fill(0)}
    const phase={w:0,b:0},queens={w:false,b:false},kings={},pieces=[]
    const phaseValue={n:1,b:1,r:2,q:4},attackWeight={p:1,n:2,b:2,r:3,q:5,k:1},mobilityWeight={n:4,b:3,r:2,q:1}
    const rays=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]],knightSteps=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]
    let materialScore=0,placement=0,mobility=0,kingSafety=0,kingActivity=0
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      const piece=p.board[r][c];if(!piece)continue
      const color=side(piece),kind=piece.toLowerCase(),sign=color==='w'?1:-1
      materialScore+=sign*material[kind];phase[color]+=phaseValue[kind]||0;if(kind==='q')queens[color]=true
      const center=3.5-(Math.abs(3.5-r)+Math.abs(3.5-c))/2
      placement+=sign*(kind==='p'?(color==='w'?6-r:r-1)*3:kind==='n'||kind==='b'?center*5:0)
      if(kind==='k')kings[color]=[r,c]
      const targets=[],add=(nr,nc)=>{if(inside(nr,nc)){targets.push([nr,nc]);attacks[color][nr*8+nc]+=attackWeight[kind];if(kind==='p')pawnAttacks[color][nr*8+nc]++}}
      if(kind==='p'){const dr=color==='w'?-1:1;add(r+dr,c-1);add(r+dr,c+1)}
      else if(kind==='n'){for(const [dr,dc] of knightSteps)add(r+dr,c+dc)}
      else if(kind==='k'){for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(dr||dc)add(r+dr,c+dc)}
      else for(let i=0;i<8;i++){
        if(kind==='b'&&i<4||kind==='r'&&i>=4)continue
        const [dr,dc]=rays[i];let nr=r+dr,nc=c+dc
        while(inside(nr,nc)){add(nr,nc);if(at(p.board,nr,nc))break;nr+=dr;nc+=dc}
      }
      pieces.push({r,c,color,kind,targets})
    }
    // Absolute pins constrain positional mobility without generating two legal trees per leaf.
    const pins={w:new Map(),b:new Map()}
    for(const color of ['w','b']){
      const king=kings[color];if(!king)continue
      for(let i=0;i<8;i++){
        const [dr,dc]=rays[i];let r=king[0]+dr,c=king[1]+dc,candidate=null
        while(inside(r,c)){
          const piece=at(p.board,r,c)
          if(piece){
            if(side(piece)===color){if(candidate!==null)break;candidate=r*8+c}
            else{if(candidate!==null&&(piece.toLowerCase()==='q'||(i<4?piece.toLowerCase()==='r':piece.toLowerCase()==='b')))pins[color].set(candidate,[dr,dc]);break}
          }
          r+=dr;c+=dc
        }
      }
    }
    for(const {r,c,color,kind,targets} of pieces){
      if(!mobilityWeight[kind])continue
      const enemy=color==='w'?'b':'w',pin=pins[color].get(r*8+c),king=kings[color]
      for(const [nr,nc] of targets){
        const target=at(p.board,nr,nc)
        if(side(target)===color||target?.toLowerCase()==='k'||pawnAttacks[enemy][nr*8+nc])continue
        if(pin&&(nr-king[0])*pin[1]!== (nc-king[1])*pin[0])continue
        mobility+=(color==='w'?1:-1)*mobilityWeight[kind]
      }
    }
    const endgame=1-Math.min(24,phase.w+phase.b)/24
    for(const color of ['w','b']){
      const king=kings[color];if(!king)continue
      const [r,c]=king,enemy=color==='w'?'b':'w',sign=color==='w'?1:-1,forward=color==='w'?-1:1
      let danger=0
      // A pawn shield matters while opposing non-pawn attackers remain; it fades in endings.
      for(let file=c-1;file<=c+1;file++)if(file>=0&&file<8){
        const pawn=color==='w'?'P':'p'
        if(at(p.board,r+forward,file)!==pawn)danger+=at(p.board,r+2*forward,file)===pawn?6:12
        let shield=false
        for(let rank=r+forward;inside(rank,file);rank+=forward)if(at(p.board,rank,file)===pawn){shield=true;break}
        if(!shield)danger+=8
      }
      danger+=(color==='w'?7-r:r)*6
      for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(inside(r+dr,c+dc))danger+=Math.min(8,attacks[enemy][(r+dr)*8+c+dc])*3
      kingSafety-=sign*danger*Math.min(12,phase[enemy]+(queens[enemy]?4:0))/12
      const center=3.5-(Math.abs(3.5-r)+Math.abs(3.5-c))/2
      kingActivity+=sign*center*6*endgame
    }
    const total=materialScore+placement+mobility+kingSafety+kingActivity
    return details?{material:materialScore,placement,mobility,kingSafety,kingActivity,total}:total
  }
  const captureValue = (p,m) => (m.ep?material.p:material[at(p.board,...m.to)?.toLowerCase()]||0)+(m.promote?material[m.promotion||'q']-material.p:0)
  const moveOrderValue = (p,m) => {
    const taken=m.ep?material.p:material[at(p.board,...m.to)?.toLowerCase()]||0
    const attacker=material[at(p.board,...m.from)?.toLowerCase()]||0
    return captureValue(p,m)*10-attacker+(m.promote?material[m.promotion||'q']:0)
  }
  // Centipawns: reserve a separate band for proven mates. Distance is always
  // measured in half-moves from the root, including the tactical extension.
  const MATE_SCORE = 100000, STATIC_SCORE_LIMIT = 50000
  const terminalScore = (p,end,rootPly=0) => end.result==='1/2-1/2'?0:(p.turn==='w'?-1:1)*(MATE_SCORE-rootPly)
  // Extend the leaf through forced captures and promotions to reduce horizon blunders.
  const quietSearch = function* (p,alpha,beta,keys=[],key,quietPly=0,rootPly=0) {
    yield
    const ms=legal(p),end=terminal(p,keys,ms,key)
    if(end.over)return terminalScore(p,end,rootPly)
    const checked=inCheck(p,p.turn),standPat=Math.max(-STATIC_SCORE_LIMIT,Math.min(STATIC_SCORE_LIMIT,evaluate(p)))
    if(quietPly>=2)return standPat
    let best=checked?(p.turn==='w'?-Infinity:Infinity):standPat
    if(!checked){
      if(p.turn==='w'){if(standPat>=beta)return standPat;alpha=Math.max(alpha,standPat)}
      else{if(standPat<=alpha)return standPat;beta=Math.min(beta,standPat)}
    }
    const forcing=checked?ms:ms.filter(m=>captureValue(p,m)>0)
    forcing.sort((a,b)=>moveOrderValue(p,b)-moveOrderValue(p,a))
    for(const m of forcing){
      const n=apply(p,m),nextKey=positionKey(n),score=yield* quietSearch(n,alpha,beta,[...keys,nextKey],nextKey,quietPly+1,rootPly+1)
      if(p.turn==='w'){best=Math.max(best,score);alpha=Math.max(alpha,best)}
      else{best=Math.min(best,score);beta=Math.min(beta,best)}
      if(beta<=alpha)break
    }
    return best
  }
  const search = function* (p,d,alpha,beta,keys=[],key,rootPly=0) {
    yield
    if(d===0)return yield* quietSearch(p,alpha,beta,keys,key,0,rootPly)
    const ms=legal(p), end=terminal(p,keys,ms,key)
    if(end.over)return terminalScore(p,end,rootPly)
    ms.sort((a,b)=>moveOrderValue(p,b)-moveOrderValue(p,a))
    let best=p.turn==='w'?-Infinity:Infinity
    for(const m of ms){
      const n=apply(p,m), nextKey=positionKey(n)
      const v=yield* search(n,d-1,alpha,beta,[...keys,nextKey],nextKey,rootPly+1)
      if(p.turn==='w'){best=Math.max(best,v);alpha=Math.max(alpha,best)}
      else{best=Math.min(best,v);beta=Math.min(beta,best)}
      if(beta<=alpha)break
    }
    return best
  }
  const bestMoveSteps = function* (p,keys=[],searchDepth=depth,seed='0',onAnalysis=()=>{}) {
    yield
    const ms=legal(p)
    if(terminal(p,keys,ms).over)return null
    ms.sort((a,b)=>captureValue(p,b)-captureValue(p,a))
    let value=p.turn==='w'?-Infinity:Infinity, alpha=-Infinity,beta=Infinity,candidates=[]
    for(const m of ms){
      const n=apply(p,m), nextKey=positionKey(n)
      let v=yield* search(n,Math.max(0,searchDepth-1),alpha,beta,[...keys,nextKey],nextKey,1)
      // A root value equal to the current bound may only be a cutoff bound.
      // Re-search ties exactly before making the seeded choice.
      if(v===value)v=yield* search(n,Math.max(0,searchDepth-1),-Infinity,Infinity,[...keys,nextKey],nextKey,1)
      if((p.turn==='w'&&v>value)||(p.turn==='b'&&v<value)){value=v;candidates=[m]}
      else if(v===value)candidates.push(m)
      if(p.turn==='w')alpha=Math.max(alpha,value);else beta=Math.min(beta,value)
      onAnalysis({moves:[candidates[0]],depth:searchDepth,targetDepth:searchDepth,rootsDone:ms.indexOf(m)+1,rootsTotal:ms.length,evaluation:Math.abs(value)>STATIC_SCORE_LIMIT?{type:'mate',value:Math.sign(value)*Math.ceil((MATE_SCORE-Math.abs(value))/2),winner:value>0?'w':'b',bound:'exact'}:{type:'cp',value,bound:'exact'},kind:'candidate'})
    }
    if(candidates.length<2)return candidates[0]||null
    let hash=2166136261
    for(const ch of String(seed)+'|'+positionKey(p))hash=Math.imul(hash^ch.charCodeAt(0),16777619)
    return candidates[(hash>>>0)%candidates.length]
  }
  // Each slice is bounded by both elapsed time and visited nodes. A real timer
  // returns control to Kunobi's event loop, resetting its loop watchdog.
  const bestMove = async (p,keys=[],cancelled=()=>false,searchDepth=depth,seed='0',stats=null,onAnalysis=null) => {
    const started=performance.now()
    let latest=null,lastUpdate=started
    const emit=()=>{if(latest)onAnalysis?.({...latest,nodes:totalNodes,elapsedMs:Math.max(0,performance.now()-started)})}
    const steps=bestMoveSteps(p,keys,searchDepth,seed,info=>{latest=info;emit()})
    let deadline=performance.now()+8,nodes=0,totalNodes=0
    if(stats){stats.depth=searchDepth;stats.nodes=0;stats.elapsedMs=0}
    try {
      while(!cancelled()){
        const next=steps.next()
        if(next.done){if(stats){stats.nodes=totalNodes;stats.elapsedMs=Math.max(0,performance.now()-started);stats.evaluation=latest?.evaluation||null}return next.value}
        nodes++;totalNodes++
        if(nodes%16===0||performance.now()>=deadline){
          await new Promise(resolve=>setTimeout(resolve,0))
          deadline=performance.now()+8;nodes=0
          if(performance.now()-lastUpdate>=120){emit();lastUpdate=performance.now()}
        }
      }
      return null
    } finally {if(stats&&cancelled()){stats.nodes=totalNodes;stats.elapsedMs=Math.max(0,performance.now()-started);stats.cancelled=true}steps.return()}
  }
  const sq = ([r,c]) => String.fromCharCode(97+c)+(8-r)
  const san = (p,m,prom=m.promotion||'q') => {
    const piece=at(p.board,...m.from), taken=Boolean(at(p.board,...m.to)||m.ep)
    let s=''
    if(m.castle)s=m.castle==='K'?'O-O':'O-O-O'
    else {
      if(piece.toLowerCase()==='p')s=taken?String.fromCharCode(97+m.from[1]):''
      else {
        s=piece.toUpperCase()
        const rivals=legal(p).filter(x=>at(p.board,...x.from)===piece&&sq(x.to)===sq(m.to)&&sq(x.from)!==sq(m.from))
        if(rivals.length){
          if(rivals.every(x=>x.from[1]!==m.from[1]))s+=String.fromCharCode(97+m.from[1])
          else if(rivals.every(x=>x.from[0]!==m.from[0]))s+=8-m.from[0]
          else s+=sq(m.from)
        }
      }
      s+=(taken?'x':'')+sq(m.to)+(m.promote?'='+prom.toUpperCase():'')
    }
    const n=apply(p,m,prom);if(inCheck(n,n.turn))s+=legal(n).length?'+':'#'
    return s
  }
  return {inside,side,at,copyPos,locateKing,attacked,inCheck,pseudo,apply,legal,positionKey,insufficient,terminal,material,evaluate,captureValue,moveOrderValue,MATE_SCORE,terminalScore,quietSearch,search,bestMoveSteps,bestMove,sq,san,STATIC_SCORE_LIMIT}
}
