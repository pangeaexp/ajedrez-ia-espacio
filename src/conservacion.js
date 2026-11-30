// Conservación: importar PGN, respaldo portátil de sesión y FEN.
// Recibe las reglas del motor local; no depende del estado de la interfaz.
import { parseChessFen, normalizeSan } from './tablero.js'
import { validChessElo } from './evaluacion.js'
import { validGameOutcome, TIME_CONTROLS } from './partida.js'
import { openingById } from './aperturas.js'

export function createConservation({initial,legal,san,apply,copyPos,positionKey,sq}) {
  // Jugada SAN legal en `position`, con la misma forma que las entradas del historial.
  const sanEntry = (position,token,player) => {
    const wanted=normalizeSan(token), candidates=legal(position).filter(m=>normalizeSan(san(position,m))===wanted)
    if(candidates.length!==1)return null
    const m=candidates[0]
    return {entry:{move:{...m},notation:san(position,m),full:position.full,color:position.turn,player,before:copyPos(position),keyBefore:positionKey(position)},next:apply(position,m,m.promotion||'q')}
  }
  // Variantes de primer nivel entre paréntesis: alternativas a la jugada anterior. Las anidadas se ignoran.
  const parsePgn = async text => {
    const headers={}
    const body=String(text).replace(/^\s*\[([A-Za-z0-9_]+)\s+"((?:\\.|[^"])*)"\s*\]\s*$/gm,(_,key,value)=>{headers[key]=value.replace(/\\"/g,'"').replace(/\\\\/g,'\\');return ''})
    const moves=body.replace(/\{[^}]*\}/g,' ').replace(/;[^\n]*/g,' ').replace(/[()]/g,' $& ')
    const tokens=moves.replace(/\$\d+/g,' ').split(/\s+/).filter(Boolean).flatMap(t=>t.match(/^\d+\.(?:\.\.)?/) ? [t.replace(/^\d+\.(?:\.\.)?/,'')].filter(Boolean) : [t])
    const start=headers.SetUp==='1'&&headers.FEN?parseChessFen(headers.FEN):initial()
    let current=start, entries=[], depth=0, open=null, total=0
    const variations=[]
    for(const token0 of tokens){
      if(token0==='('){depth++;if(depth===1&&entries.length)open={id:variations.length+1,ply:entries.length-1,moves:[],position:entries[entries.length-1].before};continue}
      if(token0===')'){if(depth===1&&open){if(open.moves.length)variations.push({id:open.id,ply:open.ply,moves:open.moves});open=null}depth=Math.max(0,depth-1);continue}
      if(depth>1||(depth===1&&!open))continue
      const token=token0.replace(/^\d+\.(?:\.\.)?/,'')
      if(!token||/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)||/^e\.p\.$/i.test(token))continue
      if(++total>500)throw Error('El PGN supera el límite de 500 medios movimientos.')
      if(depth===1){
        if(variations.length>=50)throw Error('El PGN supera el límite de 50 variantes.')
        const played=sanEntry(open.position,token,'Variante')
        if(!played)throw Error('PGN inválido en una variante tras la jugada '+(open.ply+1)+': «'+token+'».')
        open.moves.push(played.entry);open.position=played.next
        continue
      }
      const played=sanEntry(current,token,headers[current.turn==='w'?'White':'Black']||'PGN')
      if(!played)throw Error('PGN inválido en la jugada '+(entries.length+1)+': «'+token+'».')
      entries.push(played.entry)
      current=played.next
      if(entries.length%8===0)await new Promise(resolve=>setTimeout(resolve,0))
    }
    if(!entries.length)throw Error('El PGN no contiene jugadas válidas.')
    return {position:current,history:entries,headers,variations}
  }
  const parseSession = async text => {
    const [marker,encoded]=String(text||'').trim().split(/\n/,2)
    if(marker!=='KUNOBI-CHESS-SESSION/1'||!encoded)throw Error('El respaldo de sesión no tiene un formato reconocido.')
    let data
    try{data=JSON.parse(decodeURIComponent(encoded))}catch(e){throw Error('El respaldo de sesión está dañado.')}
    const whiteDepth=data?.whiteDepth??data?.depth,blackDepth=data?.blackDepth??data?.depth,moveDelay=data?.moveDelay??750,interGameDelay=data?.interGameDelay??moveDelay,seed=typeof data?.seed==='string'?data.seed:'2026',engine=data?.engine??'local',whiteEngine=data?.whiteEngine??engine,blackEngine=data?.blackEngine??engine
    const whiteElo=data?.whiteElo??null,blackElo=data?.blackElo??null,outcome=data?.outcome??null,clock=data?.clock??null,savedVariations=data?.variations??[],solvedExercises=data?.solvedExercises??[],opening=data?.opening??null
    // Progreso de ejercicios: identificadores cortos, sin repetir.
    const validSolved=Array.isArray(solvedExercises)&&solvedExercises.length<=100&&solvedExercises.every(id=>typeof id==='string'&&/^[a-z0-9-]{1,32}$/.test(id))&&new Set(solvedExercises).size===solvedExercises.length
    // Tiempos en milisegundos, hasta 24 horas; el control debe ser uno de los admitidos.
    const validMs = value => Number.isSafeInteger(value)&&value>=0&&value<=86400000
    const validClock=clock===null||(clock&&Object.hasOwn(TIME_CONTROLS,clock.control)&&validMs(clock.w)&&validMs(clock.b))
    const tournament=data?.tournament??{count:2,total:0,completed:0,results:[],configs:{A:{engine:whiteEngine,depth:whiteDepth},B:{engine:blackEngine,depth:blackDepth}}}
    const validMetrics = metrics => metrics&&Number.isSafeInteger(metrics.nodes)&&metrics.nodes>=0&&Number.isFinite(metrics.searchMs)&&metrics.searchMs>=0
    const validConfig = config => config&&['local','stockfish'].includes(config.engine)&&[1,2,3].includes(config.depth)&&validChessElo(config.elo??null)
    const validTournament=tournament&&Number.isInteger(tournament.count??2)&&(tournament.count??2)>=2&&(tournament.count??2)<=10&&Number.isInteger(tournament.total)&&tournament.total>=0&&tournament.total<=10&&Number.isInteger(tournament.completed)&&tournament.completed>=0&&tournament.completed<=tournament.total&&Array.isArray(tournament.results)&&tournament.results.length===tournament.completed&&tournament.results.every((r,i)=>r&&r.game===i+1&&['1-0','0-1','1/2-1/2'].includes(r.result)&&Number.isSafeInteger(r.moves)&&r.moves>=0&&validMetrics(r)&&['A','B','draw'].includes(r.outcomeForA)&&['configA','configB'].every(key=>r[key]===undefined||(validConfig(r[key])&&validMetrics(r[key])))&&(r.opening===undefined||Boolean(openingById(r.opening))))&&(tournament.openings===undefined||Array.isArray(tournament.openings)&&tournament.openings.length<=5&&tournament.openings.every(id=>Boolean(openingById(id))))&&(!tournament.configs||['A','B'].every(k=>validConfig(tournament.configs[k])))
    const validVariations=Array.isArray(savedVariations)&&savedVariations.length<=50&&savedVariations.every(v=>v&&Number.isInteger(v.ply)&&v.ply>=0&&Array.isArray(v.moves)&&v.moves.length>=1&&v.moves.every(san=>typeof san==='string'))&&savedVariations.reduce((n,v)=>n+v.moves.length,0)<=500
    if((opening!==null&&!openingById(opening))||!validSolved||!validVariations||!validClock||!validGameOutcome(outcome)||!validChessElo(whiteElo)||!validChessElo(blackElo)||data?.version!==1||!['human','ai'].includes(data.mode)||![engine,whiteEngine,blackEngine].every(value=>['local','stockfish'].includes(value))||![1,2,3].includes(data.depth)||![1,2,3].includes(whiteDepth)||![1,2,3].includes(blackDepth)||![0,250,750,1500].includes(moveDelay)||![0,250,750,1500].includes(interGameDelay)||seed.length>32||!['w','b'].includes(data.humanColor)||!['w','b'].includes(data.orientation)||!Array.isArray(data.moves)||data.moves.length>500||!data.moves.every(m=>m&&typeof m.san==='string'&&(m.clk===undefined||validMs(m.clk)))||!validTournament)throw Error('El respaldo de sesión no es válido.')
    const start=parseChessFen(data.startFen)
    if(!data.moves.length&&savedVariations.length)throw Error('El respaldo de sesión no es válido.')
    if(!data.moves.length)return {opening,solvedExercises,variations:[],position:start,history:[],mode:data.mode,depth:data.depth,whiteDepth,blackDepth,moveDelay,interGameDelay,seed,engine,whiteEngine,blackEngine,whiteElo,blackElo,humanColor:data.humanColor,orientation:data.orientation,tournament,outcome,clock}
    // Replay one legal SAN per entry; never interpret backup strings as PGN markup.
    let current=start
    const history=[]
    for(const entry of data.moves){
      if(!/^(?:O-O(?:-O)?|0-0(?:-0)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?$/.test(entry.san))throw Error('El respaldo contiene una jugada SAN no válida.')
      const candidates=legal(current).filter(m=>normalizeSan(san(current,m))===normalizeSan(entry.san))
      if(candidates.length!==1)throw Error('El respaldo contiene una jugada SAN ilegal.')
      const move=candidates[0]
      history.push({move:{...move},notation:san(current,move),full:current.full,color:current.turn,player:typeof entry.player==='string'?entry.player:'PGN',before:copyPos(current),keyBefore:positionKey(current),...(entry.clk!==undefined?{clk:entry.clk}:{})})
      current=apply(current,move,move.promotion||'q')
      if(history.length%8===0)await new Promise(resolve=>setTimeout(resolve,0))
    }
    if(history.length!==data.moves.length)throw Error('El historial del respaldo no coincide con sus jugadas.')
    // Variantes: cada una se reproduce desde la posición anterior a su jugada de origen.
    const variations=[]
    for(const [index,saved] of savedVariations.entries()){
      if(saved.ply>=history.length)throw Error('El respaldo contiene una variante fuera de la partida.')
      let position=history[saved.ply].before
      const moves=[]
      for(const token of saved.moves){
        if(!/^(?:O-O(?:-O)?|0-0(?:-0)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?$/.test(token))throw Error('El respaldo contiene una jugada SAN no válida.')
        const played=sanEntry(position,token,'Variante')
        if(!played)throw Error('El respaldo contiene una variante con una jugada ilegal.')
        moves.push(played.entry);position=played.next
      }
      variations.push({id:index+1,ply:saved.ply,moves})
    }
    return {opening,solvedExercises,variations,position:current,history,mode:data.mode,depth:data.depth,whiteDepth,blackDepth,moveDelay,interGameDelay,seed,engine,whiteEngine,blackEngine,whiteElo,blackElo,humanColor:data.humanColor,orientation:data.orientation,tournament,outcome,clock}
  }
  const fenFor = position => {
    const rows=[]
    for(const row of position.board){let s='',empty=0;for(const x of row){if(!x)empty++;else{if(empty)s+=empty;s+=x;empty=0}}if(empty)s+=empty;rows.push(s)}
    const rights=['K','Q','k','q'].filter(k=>position.castle[k]).join('')||'-'
    return rows.join('/')+' '+position.turn+' '+rights+' '+(position.ep?sq(position.ep):'-')+' '+position.half+' '+position.full
  }
  // Texto del respaldo portátil a partir de la partida y sus ajustes.
  const sessionCodeFor = ({pos,history,mode,depth,whiteDepth,blackDepth,moveDelay,interGameDelay,matchSeed,engineChoice,whiteEngine,blackEngine,whiteElo,blackElo,humanColor,orientation,seriesCount,series,outcome=null,clock=null,variations=[],solvedExercises=[],opening=null}) => 'KUNOBI-CHESS-SESSION/1\n'+encodeURIComponent(JSON.stringify({version:1,...(opening?{opening}:{}),...(solvedExercises.length?{solvedExercises}:{}),...(variations.length?{variations:variations.map(v=>({ply:v.ply,moves:v.moves.map(e=>e.notation)}))}:{}),...(outcome?{outcome}:{}),...(clock?{clock:{control:clock.control,w:Math.round(clock.w),b:Math.round(clock.b)}}:{}),startFen:fenFor(history[0]?.before||pos),moves:history.map(h=>({san:h.notation,player:h.player,...(Number.isFinite(h.clk)?{clk:Math.round(h.clk)}:{})})),mode,depth,whiteDepth,blackDepth,moveDelay,interGameDelay,seed:matchSeed,engine:engineChoice,whiteEngine,blackEngine,whiteElo,blackElo,humanColor,orientation,tournament:{count:seriesCount,total:series.total,completed:series.completed,results:series.results,configs:series.configs||{A:{engine:whiteEngine,depth:whiteDepth},B:{engine:blackEngine,depth:blackDepth}},...(series.openings?{openings:series.openings}:{})}}))
  return {parsePgn,parseSession,fenFor,sessionCodeFor}
}
