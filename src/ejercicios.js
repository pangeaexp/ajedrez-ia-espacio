// Ejercicios: mates en 1, 2 y 3, finales con Syzygy y comprobación de jugadas.
// Las funciones reciben las reglas del motor local ({legal, apply, terminal}).
import { MATE_PUZZLES } from './tablero.js'

const mates = (rules,position) => rules.legal(position).filter(m=>{
  const next=rules.apply(position,m,m.promotion||'q')
  return rules.terminal(next).text.startsWith('Jaque mate')
})
export const mateMoves = mates

// ¿Fuerza `move` el mate en `moves` jugadas propias como máximo? Exhaustivo: para pruebas y para moves ≤ 2.
export const forcesMate = (rules,position,move,moves) => {
  const next=rules.apply(position,move,move.promotion||'q'),state=rules.terminal(next)
  if(state.over)return state.text.startsWith('Jaque mate')
  if(moves<=1)return false
  return rules.legal(next).every(reply=>{
    const after=rules.apply(next,reply,reply.promotion||'q')
    return !rules.terminal(after).over&&rules.legal(after).some(m=>forcesMate(rules,after,m,moves-1))
  })
}
// Jugadas que fuerzan el mate en `moves` (todas las soluciones).
export const mateKeys = (rules,position,moves) => rules.legal(position).filter(m=>forcesMate(rules,position,m,moves))

// Respuesta que más resiste: la primera que evita el mate en `moves`, o la primera legal.
export const toughestReply = (rules,position,moves) => {
  const replies=rules.legal(position)
  return replies.find(reply=>{const after=rules.apply(position,reply,reply.promotion||'q');return !rules.terminal(after).over&&!rules.legal(after).some(m=>forcesMate(rules,after,m,moves))})||replies[0]||null
}

// Mates en 2 y 3 compuestos con el solucionador (tests/partida.test.cjs comprueba cada uno).
// `keys` lista en SAN todas las primeras jugadas que fuerzan el mate; para moves ≤ 2 se comprueba en el momento.
const MATE_IN_MORE=[
  {id:'mate2-1',kind:'mate',moves:2,title:'Mate en 2 · Jugada tranquila',fen:'3k4/8/N7/8/2Q5/8/8/K7 w - - 0 1',hint:'No des jaque: lleva la dama a una casilla que deje al rey negro sin la séptima fila.',solution:'1. Qf7 Kc8 2. Qc7#'},
  {id:'mate2-2',kind:'mate',moves:2,title:'Mate en 2 · El rey ayuda',fen:'1k6/8/2R5/2K5/8/4B3/8/8 w - - 0 1',hint:'La torre y el alfil ya vigilan; acerca el rey blanco.',solution:'1. Kb6 Ka8 2. Rc8#'},
  {id:'mate2-3',kind:'mate',moves:2,title:'Mate en 2 · Dos torres',fen:'8/1R6/7k/8/8/8/1K6/2R5 w - - 0 1',hint:'Corta al rey por una columna con la torre libre; la otra remata.',solution:'1. Rg1 Kh5 2. Rh7#'},
  {id:'mate2-4',kind:'mate',moves:2,title:'Mate en 2 · Rey y torres',fen:'4R3/4K3/7k/8/2R5/8/8/8 w - - 0 1',hint:'Antes de dar jaque, acerca el rey para quitar casillas.',solution:'1. Kf6 Kh7 2. Rh4#'},
  {id:'mate3-1',kind:'mate',moves:3,title:'Mate en 3 · Dama y torre',fen:'8/5k2/8/8/8/8/3R4/6KQ w - - 0 1',keys:['Qc6'],hint:'La dama corta al rey sin dar jaque; la torre termina por la columna d.',solution:'1. Qc6 Kf8 2. Qc7 Ke8 3. Rd8#'},
  {id:'mate3-2',kind:'mate',moves:3,title:'Mate en 3 · El rincón',fen:'5N2/8/6Q1/8/K7/8/8/k7 w - - 0 1',keys:['Qg2'],hint:'Encierra al rey en la esquina con la dama y acerca el rey blanco, sin ahogar.',solution:'1. Qg2 Kb1 2. Kb3 Ka1 3. Qf1#'},
  {id:'mate3-3',kind:'mate',moves:3,title:'Mate en 3 · El rey primero',fen:'8/8/8/8/R7/4k3/8/1K3R2 w - - 0 1',keys:['Kc2'],hint:'Empieza con el rey: quita casillas al rey negro antes de usar las torres.',solution:'1. Kc2 Ke2 2. Rff4 Ke3 3. Rae4#'},
]

// Finales de hasta cuatro piezas: Syzygy comprueba que cada jugada conserva el resultado del objetivo.
const ENDGAMES=[
  {id:'final-dama',kind:'endgame',goal:'win',title:'Final · Dama contra rey',fen:'8/8/8/4k3/8/8/8/3QK3 w - - 0 1',hint:'Lleva la dama a un salto de caballo del rey para empujarlo al borde, acerca tu rey y cuidado con el ahogado.'},
  {id:'final-torre',kind:'endgame',goal:'win',title:'Final · Torre contra rey',fen:'8/8/8/4k3/8/8/8/R3K3 w - - 0 1',hint:'Corta al rey con la torre y usa la oposición de los reyes para empujarlo fila a fila hasta el borde.'},
  {id:'final-peon',kind:'endgame',goal:'win',title:'Final · Rey y peón',fen:'3k4/8/3K4/3P4/8/8/8/8 w - - 0 1',hint:'El rey va delante del peón: gana la oposición antes de avanzarlo.'},
  {id:'final-defensa',kind:'endgame',goal:'draw',title:'Final · Defensa con el rey',fen:'8/8/8/4k3/8/8/4P3/4K3 b - - 0 1',hint:'Ponte delante del peón y mantén la oposición; si se pierde el peón o llega el ahogado, son tablas.'},
]

export const EXERCISES=[
  ...MATE_PUZZLES.map((puzzle,index)=>({id:'mate1-'+(index+1),kind:'mate',moves:1,...puzzle})),
  ...MATE_IN_MORE,
  ...ENDGAMES
]
// Final: tras la jugada mueve el rival; `wdl` es su valor Syzygy. Ganar exige que pierda sin salvarse por los 50 movimientos (−2); las tablas, que no gane.
export const endgameKeeps = (goal,wdl) => goal==='win'?wdl===-2:wdl<=0
export const exerciseGroup = exercise => exercise.kind==='mate'?'Mate en '+exercise.moves:exercise.kind==='endgame'?'Finales':'Posición propia'

// Comprueba la jugada del ejercicio sin búsqueda pesada. `remaining`: jugadas propias que quedan.
// Devuelve {ok, solved, refutation}. Para mate en 3, la primera jugada se compara con `keys`.
export const checkMateMove = (rules,exercise,position,move,remaining,label) => {
  const next=rules.apply(position,move,move.promotion||'q'),state=rules.terminal(next)
  if(state.text.startsWith('Jaque mate'))return {ok:true,solved:true}
  if(remaining<=1||state.over)return {ok:false,solved:false,refutation:null}
  if(remaining===2){
    const ok=forcesMate(rules,position,move,2)
    return {ok,solved:false,refutation:ok?null:toughestReply(rules,next,1)}
  }
  return {ok:(exercise.keys||[]).includes(label),solved:false,refutation:null}
}
