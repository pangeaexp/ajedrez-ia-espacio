// Partida: estado del tablero, historial y revisión como transiciones puras.
// El componente lo usa con useReducer; las pruebas lo ejecutan sin interfaz.

// Variantes propias: un nivel de alternativas a la jugada `ply` de la línea principal.
// `variation` es la variante que se ve ({id, step}) o null.
export const initialGameState = pos => ({pos,history:[],cursor:null,historyPaused:false,selected:null,promotion:null,outcome:null,clock:null,variations:[],variation:null,opening:null})

// Relojes: base e incremento en milisegundos. `since` es el instante en que empezó a correr
// el reloj del color que mueve, o null si está parado. Las acciones reciben `now`.
export const TIME_CONTROLS={'3+2':{base:180000,inc:2000},'5+0':{base:300000,inc:0},'10+5':{base:600000,inc:5000},'15+10':{base:900000,inc:10000}}
export const newClock = setting => {
  if(!setting)return null
  const control=TIME_CONTROLS[setting.control]
  if(!control)throw Error('Control de tiempo desconocido: '+setting.control)
  return {control:setting.control,base:control.base,inc:control.inc,w:setting.w??control.base,b:setting.b??control.base,since:null}
}
export const clockRemaining = (clock,color,turn,now) => clock[color]-(clock.since!==null&&color===turn?Math.max(0,now-clock.since):0)
const stopClock = (state,now) => {
  const {clock}=state
  if(!clock||clock.since===null)return clock
  return {...clock,[state.pos.turn]:clockRemaining(clock,state.pos.turn,state.pos.turn,now),since:null}
}
// Sin material para dar mate el rival no gana por tiempo: solo rey, o rey y un alfil o un caballo frente a un rey solo.
// Si el otro bando tiene piezas, pueden tapar las salidas de su rey y el mate es posible (p. ej. 7k/5K1n/8/4N3/… Ng6#).
// Aproximación: no analiza posiciones muertas como alfiles del mismo color en ambos bandos.
export const cannotMate = (board,color) => {
  const pieces=side=>board.flat().filter(x=>x&&(x===x.toUpperCase()?'w':'b')===side&&x.toLowerCase()!=='k').map(x=>x.toLowerCase())
  const own=pieces(color),rival=pieces(color==='w'?'b':'w')
  return own.length===0||(own.length===1&&['n','b'].includes(own[0])&&rival.length===0)
}
const flagOutcome = (pos,color) => cannotMate(pos.board,color==='w'?'b':'w')?'time-draw':'time-'+color

export function gameReducer(state,action) {
  switch(action.type){
    // Compatibilidad con setPos, setHistory…: admite un valor o una función del valor anterior.
    case 'set': {
      const previous=state[action.key], value=typeof action.value==='function'?action.value(previous):action.value
      return Object.is(previous,value)?state:{...state,[action.key]:value}
    }
    case 'move': {
      if(state.outcome)return state
      const {clock}=state
      if(!clock)return {...state,pos:action.pos,history:[...state.history,action.entry],selected:null,promotion:null}
      const mover=state.pos.turn,left=clockRemaining(clock,mover,mover,action.now)
      // Una jugada que llega con el tiempo agotado no se aplica: cae la bandera.
      if(left<=0)return {...state,clock:{...clock,[mover]:0,since:null},outcome:gameOutcome(flagOutcome(state.pos,mover)),selected:null,promotion:null}
      const after=left+clock.inc,entry={...action.entry,clk:after,clockBefore:{w:clock.w,b:clock.b}}
      return {...state,pos:action.pos,history:[...state.history,entry],selected:null,promotion:null,clock:{...clock,[mover]:after,since:clock.since===null?null:action.now}}
    }
    case 'undo': {
      const count=action.count
      if(!count||count>state.history.length)return state
      const target=state.history[state.history.length-count],clock=state.clock&&target.clockBefore?{...state.clock,...target.clockBefore,since:state.clock.since===null?null:action.now}:state.clock
      const length=state.history.length-count
      return {...state,pos:target.before,history:state.history.slice(0,-count),selected:null,promotion:null,outcome:null,clock,variations:state.variations.filter(v=>v.ply<length),variation:null}
    }
    case 'navigate': {
      const index=Math.max(0,Math.min(state.history.length,action.index))
      return {...state,cursor:index===state.history.length?null:index,historyPaused:true,selected:null,promotion:null,variation:null}
    }
    case 'resume':
      return {...state,cursor:null,historyPaused:false,selected:null,variation:null}
    // Nueva partida, revancha, serie, ejercicio o importación: sustituye tablero e historial.
    case 'load':
      return {pos:action.pos,history:action.history??[],cursor:null,historyPaused:Boolean(action.paused),selected:null,promotion:null,outcome:gameOutcome(action.outcome??null),clock:newClock(action.clock??null),variations:action.variations??[],variation:null,opening:action.opening??null}
    // Abandono o tablas acordadas: la partida termina sin cambiar el tablero.
    case 'finish':
      return state.outcome?state:{...state,outcome:gameOutcome(action.outcome),selected:null,promotion:null,clock:stopClock(state,action.now)}
    // La interfaz arranca o detiene el reloj del color que mueve (pausa, revisión, final).
    case 'clockRun': {
      const {clock}=state
      if(!clock)return state
      if(action.running&&!state.outcome)return clock.since===null?{...state,clock:{...clock,since:action.now}}:state
      return clock.since===null?state:{...state,clock:stopClock(state,action.now)}
    }
    // Comprobación periódica: sin tiempo para el color que mueve, cae su bandera.
    case 'flag': {
      const {clock}=state,mover=state.pos.turn
      if(!clock||state.outcome||clockRemaining(clock,mover,mover,action.now)>0)return state
      return {...state,clock:{...clock,[mover]:0,since:null},outcome:gameOutcome(flagOutcome(state.pos,mover)),selected:null,promotion:null}
    }
    // Jugada sobre una posición revisada: sigue la línea principal o una variante si coincide,
    // amplía la variante que se ve (sustituyendo lo que siguiera) o crea una nueva.
    case 'variationMove': {
      const {entry}=action,view=state.variation&&state.variations.find(v=>v.id===state.variation.id)
      if(view){
        const step=state.variation.step
        if(step===0&&state.history[view.ply]?.notation===entry.notation)return {...state,cursor:view.ply+1===state.history.length?null:view.ply+1,variation:null,selected:null,promotion:null}
        if(view.moves[step]?.notation===entry.notation)return {...state,variation:{id:view.id,step:step+1},selected:null,promotion:null}
        const moves=[...view.moves.slice(0,step),entry]
        return {...state,variations:state.variations.map(v=>v===view?{...v,moves}:v),variation:{id:view.id,step:moves.length},selected:null,promotion:null}
      }
      const ply=state.cursor
      if(ply===null)return state
      if(state.history[ply]?.notation===entry.notation)return {...state,cursor:ply+1===state.history.length?null:ply+1,selected:null,promotion:null}
      const existing=state.variations.find(v=>v.ply===ply&&v.moves[0]?.notation===entry.notation)
      if(existing)return {...state,variation:{id:existing.id,step:1},selected:null,promotion:null}
      const id=state.variations.reduce((max,v)=>Math.max(max,v.id),0)+1
      return {...state,variations:[...state.variations,{id,ply,moves:[entry]}],variation:{id,step:1},selected:null,promotion:null}
    }
    case 'variationView': {
      const view=state.variations.find(v=>v.id===action.id)
      if(!view)return state
      return {...state,cursor:view.ply,historyPaused:true,variation:{id:view.id,step:Math.max(0,Math.min(view.moves.length,action.step??view.moves.length))},selected:null,promotion:null}
    }
    case 'variationDelete': {
      if(!state.variations.some(v=>v.id===action.id))return state
      return {...state,variations:state.variations.filter(v=>v.id!==action.id),variation:state.variation?.id===action.id?null:state.variation,selected:null,promotion:null}
    }
    // La variante pasa a ser la línea principal y la continuación anterior queda como variante.
    // Las variantes que salían de esa continuación se descartan: solo hay un nivel. `pos` es la posición final.
    case 'variationPromote': {
      const view=state.variations.find(v=>v.id===action.id)
      if(!view||!view.moves.length)return state
      const old=state.history.slice(view.ply)
      const variations=state.variations.filter(v=>v!==view&&v.ply<=view.ply).concat(old.length?[{id:view.id,ply:view.ply,moves:old}]:[])
      return {...state,pos:action.pos,history:[...state.history.slice(0,view.ply),...view.moves],cursor:null,historyPaused:true,variations,variation:null,outcome:null,selected:null,promotion:null}
    }
    default:
      throw Error('Acción de partida desconocida: '+action.type)
  }
}

// Profundidad del motor local según el tiempo que le queda a quien mueve.
export const clockDepth = (depth,remainingMs) => remainingMs===null?depth:remainingMs<20000?1:remainingMs<60000?Math.min(depth,2):depth

// Tiempo en formato de reloj: m:ss, o s,d por debajo de 10 segundos; h:mm:ss en PGN.
export const formatClock = ms => {
  const value=Math.max(0,ms)
  if(value<10000)return (Math.floor(value/100)/10).toFixed(1).replace('.',',')
  const total=Math.ceil(value/1000)
  return Math.floor(total/60)+':'+String(total%60).padStart(2,'0')
}
export const pgnClock = ms => {
  const total=Math.max(0,Math.round(ms/1000))
  return Math.floor(total/3600)+':'+String(Math.floor(total/60)%60).padStart(2,'0')+':'+String(total%60).padStart(2,'0')
}

// Medios movimientos que retira Deshacer; 0 si no se puede deshacer.
// En humano contra IA retira también la respuesta de la IA, si ya se produjo.
export const undoCount = ({history,cursor,historyPaused},mode,humanColor) => {
  if(!history.length||cursor!==null||historyPaused||(mode==='human'&&!history.some(h=>h.color===humanColor)))return 0
  return mode==='human'&&history[history.length-1].color!==humanColor&&history.length>=2?2:1
}

export const chessEngineName = engine => engine==='stockfish'?'Stockfish 19 Lite':'Motor local reforzado'

// Autor que registra el historial y el PGN para una jugada.
export const moveAuthor = ({human,engine,searchStats}) => human?'Humano':searchStats?.moveSource==='syzygy'?(searchStats.engine||chessEngineName(engine))+' · Syzygy':searchStats?.engine?.startsWith('Motor local')?'Motor local':engine==='stockfish'?'Stockfish 19 Lite':'Motor local'

// Resultados que no se deducen del tablero: abandono, acuerdo y tiempo. El código se guarda en el respaldo.
const OUTCOMES={
  'resign-w':{over:true,result:'0-1',text:'Abandono · ganan negras',code:'resign-w'},
  'resign-b':{over:true,result:'1-0',text:'Abandono · ganan blancas',code:'resign-b'},
  draw:{over:true,result:'1/2-1/2',text:'Tablas · por acuerdo',code:'draw'},
  'time-w':{over:true,result:'0-1',text:'Tiempo agotado · ganan negras',code:'time-w'},
  'time-b':{over:true,result:'1-0',text:'Tiempo agotado · ganan blancas',code:'time-b'},
  'time-draw':{over:true,result:'1/2-1/2',text:'Tablas · tiempo agotado sin material de mate',code:'time-draw'}
}
export const gameOutcome = code => {
  if(code===null)return null
  if(!Object.hasOwn(OUTCOMES,code))throw Error('Resultado de partida desconocido: '+code)
  return OUTCOMES[code]
}
export const validGameOutcome = code => code===null||Object.hasOwn(OUTCOMES,code)

// Política local: la IA acepta tablas si su evaluación estática no supera +0,25 a su favor.
export const DRAW_ACCEPT_LIMIT = 25
export const acceptsDraw = (whiteScore,aiColor) => (aiColor==='w'?whiteScore:-whiteScore)<=DRAW_ACCEPT_LIMIT
