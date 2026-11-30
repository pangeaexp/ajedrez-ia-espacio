import React, { useState, useReducer, useEffect, useMemo, useRef } from 'react'
import { parseChessFen, normalizeSan, MATE_PUZZLES } from './tablero.js'
import { useMotores } from './useMotores.js'
import { chessChartValue, validChessElo } from './evaluacion.js'
import { chessSyzygyEligible, chessSyzygyOutcome, chessSyzygyLabel } from './syzygy.js'
import { createLocalEngine } from './motor.js'
import { createConservation } from './conservacion.js'
import { reviewMoves, whiteWinPercent, classifyLoss } from './revision.js'
import { EXERCISES, checkMateMove, endgameKeeps } from './ejercicios.js'
import { openingById } from './aperturas.js'
import { useSeries } from './useSeries.js'
import { useReloj } from './useReloj.js'
import { useHistorialPartida } from './useHistorialPartida.js'
import { initialGameState, gameReducer, undoCount, chessEngineName, moveAuthor, acceptsDraw, clockDepth, pgnClock } from './partida.js'
import { ControlesPartida } from './ControlesPartida.jsx'
import { PestanasPartida } from './PestanasPartida.jsx'
import { PanelAnalisis } from './PanelAnalisis.jsx'
import { NuevaPartida, Enfrentamiento } from './NuevaPartida.jsx'
import { PanelEntrenamiento } from './PanelEntrenamiento.jsx'
import { AnalisisPartida, PanelHistorial } from './PanelHistorial.jsx'
import { Tablero } from './Tablero.jsx'
import { Coronacion } from './Coronacion.jsx'
import { prototypeStyles } from './prototipo-estilos.js'

export function ChessPrototype({
  stockfishSource,
  stockfishWasmUrl,
  syzygySource,
  syzygyWorkerSource,
  syzygyTables,
  syzygyManifest,
  // Las 3 mejores variantes siguen la partida sin pausarla; la ficha «Nueva partida» las activa o no.
  variantesEnDirecto=true,
}) {

  const initial = () => ({
    board: [
      ['r','n','b','q','k','b','n','r'],
      ['p','p','p','p','p','p','p','p'],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      ['P','P','P','P','P','P','P','P'],
      ['R','N','B','Q','K','B','N','R']
    ],
    turn:'w', castle:{K:true,Q:true,k:true,q:true}, ep:null, half:0, full:1
  })
  const [game, dispatchGame] = useReducer(gameReducer, null, () => initialGameState(initial()))
  const {pos,history,cursor,historyPaused,selected,promotion,outcome,clock,variations,variation,opening}=game
  // Asignaciones directas que aún usan la interfaz y las pruebas; las transiciones principales son acciones de gameReducer.
  const setGameField = key => value => dispatchGame({type:'set',key,value})
  const setPos=setGameField('pos'),setHistory=setGameField('history'),setCursor=setGameField('cursor'),setHistoryPaused=setGameField('historyPaused'),setSelected=setGameField('selected'),setPromotion=setGameField('promotion')
  const [mode, setMode] = useState('human')
  const [engineChoice,setEngineChoice]=useState('local')
  const [whiteEngine,setWhiteEngine]=useState('local')
  const [blackEngine,setBlackEngine]=useState('local')
  const [whiteElo,setWhiteElo]=useState(null)
  const [blackElo,setBlackElo]=useState(null)
  const [auto, setAuto] = useState(false)
  const [depth, setDepth] = useState(2)
  const [whiteDepth,setWhiteDepth]=useState(2)
  const [blackDepth,setBlackDepth]=useState(2)
  const [moveDelay,setMoveDelay]=useState(750)
  const [interGameDelay,setInterGameDelay]=useState(750)
  const [matchSeed,setMatchSeed]=useState('2026')
  const [notice, setNotice] = useState('')
  const [stepping, setStepping] = useState(false)
  const [showCalculation,setShowCalculation]=useState(true)
  const [liveCalculation,setLiveCalculation]=useState(null)
  const calculationJobRef=useRef(0)
  const [comparison,setComparison]=useState(null)
  const [comparisonSnapshot,setComparisonSnapshot]=useState(null)
  const comparisonLiveRef=useRef(false)
  const comparisonJobRef=useRef(0)
  const comparisonFollowRef=useRef(false)
  const [comparisonRevision,setComparisonRevision]=useState(0)

  const [colorChoice, setColorChoice] = useState('w')
  // Revisión automática: resultados ligados al historial que se revisó.
  const [review,setReview]=useState(null)
  const reviewJobRef=useRef(0)
  const [activeSection, setActiveSection] = useState('game')
  const [liveVariants,setLiveVariants]=useState(variantesEnDirecto)
  // Ficha «Nueva partida» abierta y partida pendiente de empezar cuando se aplique su configuración.
  const [setupOpen,setSetupOpen]=useState(false)
  const [pendingStart,setPendingStart]=useState(null)
  const [conservationOpen,setConservationOpen]=useState(false)
  const [humanColor, setHumanColor] = useState('w')
  const [orientation, setOrientation] = useState('w')
  const [recovered, setRecovered] = useState(false)
  const [importText, setImportText] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const [sessionText, setSessionText] = useState('')
  const [sessionOpen, setSessionOpen] = useState(false)
  const [importing, setImporting] = useState(false)
  const importBusyRef=useRef(false)
  const [trainingMessage,setTrainingMessage]=useState('')
  const [trainingResultTarget,setTrainingResultTarget]=useState('exercise')
  const [trainingBusy,setTrainingBusy]=useState(false)
  const [hintLevel,setHintLevel]=useState(0)
  const [puzzleIndex,setPuzzleIndex]=useState(null)
  const [puzzleSolved,setPuzzleSolved]=useState(false)
  // Ejercicio activo: índice de EXERCISES o 'custom' (posición propia). Progreso: ids resueltos.
  const [customExercise,setCustomExercise]=useState(null)
  const [solvedExercises,setSolvedExercises]=useState([])
  const [exerciseChecking,setExerciseChecking]=useState(false)
  const exerciseJobRef=useRef(0),posRef=useRef(null)
  const trainingJobRef=useRef(0)
  const [syzygyAnalysis,setSyzygyAnalysis]=useState(null)
  const [focusSquare, setFocusSquare] = useState('e2')
  const chartRef=useRef(null),[chartWidth,setChartWidth]=useState(320)
  const [chartHeight,setChartHeight]=useState(120)
  const boardRef=useRef(null),promotionRef=useRef(null),promotionReturnRef=useRef(null)

  const engineForColor = color => mode==='ai'?(color==='w'?whiteEngine:blackEngine):engineChoice
  const comparisonConfig=JSON.stringify([mode,engineChoice,whiteEngine,blackEngine,depth,whiteDepth,blackDepth,whiteElo,blackElo])
  const eloForColor = color => engineForColor(color)==='stockfish'?(color==='w'?whiteElo:blackElo):null
  const engineName = chessEngineName
  const {inside,side,at,copyPos,locateKing,attacked,inCheck,pseudo,apply,legal,positionKey,insufficient,terminal,material,evaluate,captureValue,moveOrderValue,MATE_SCORE,terminalScore,quietSearch,search,bestMoveSteps,bestMove,sq,san,STATIC_SCORE_LIMIT}=createLocalEngine({depth})
  const {parsePgn,parseSession,fenFor,sessionCodeFor}=createConservation({initial,legal,san,apply,copyPos,positionKey,sq})
  const sessionCode = () => sessionCodeFor({pos,history,mode,depth,whiteDepth,blackDepth,moveDelay,interGameDelay,matchSeed,engineChoice,whiteEngine,blackEngine,whiteElo,blackElo,humanColor,orientation,seriesCount,series,variations,solvedExercises,opening,outcome:outcome?.code??null,clock:clockSnapshot()})
  const keysFor = (entries,p) => [...entries.map(h=>h.keyBefore||positionKey(h.before)),positionKey(p)]
  const {
    stockfishBestMove, probeSyzygy, chooseBestMove, cancelStockfish,
    cancelObsoleteStockfish, nextStockfishGame,
  } = useMotores({
    stockfishSource, stockfishWasmUrl, syzygySource, syzygyWorkerSource, syzygyTables, syzygyManifest,
    rules:{fenFor,sq,san,legal,apply,positionKey,terminal,bestMove,keysFor},
    history, engineForColor, eloForColor, engineName, onFallback:setNotice,
  })
  const variationSearch = function* (p,d,alpha,beta,positionKeys,rootPly) {
    yield
    const ms=legal(p),end=terminal(p,positionKeys,ms)
    if(end.over)return {value:terminalScore(p,end,rootPly),moves:[]}
    if(d===0)return {value:yield* quietSearch(p,alpha,beta,positionKeys,undefined,0,rootPly),moves:[]}
    ms.sort((a,b)=>moveOrderValue(p,b)-moveOrderValue(p,a))
    let best={value:p.turn==='w'?-Infinity:Infinity,moves:[]}
    for(const move of ms){
      const next=apply(p,move),reply=yield* variationSearch(next,d-1,alpha,beta,[...positionKeys,positionKey(next)],rootPly+1)
      if(p.turn==='w'?reply.value>best.value:reply.value<best.value)best={value:reply.value,moves:[move,...reply.moves]}
      if(p.turn==='w')alpha=Math.max(alpha,best.value);else beta=Math.min(beta,best.value)
      if(beta<=alpha)break
    }
    return best
  }
  const localVariations = async (position,positionKeys,searchDepth,cancelled,onProgress=()=>{},lineLimit=8) => {
    const started=performance.now(),rows=[],roots=legal(position)
    let nodes=0,deadline=performance.now()+8,lastProgress=started
    roots.sort((a,b)=>moveOrderValue(position,b)-moveOrderValue(position,a))
    for(const move of roots){
      const next=apply(position,move),steps=variationSearch(next,searchDepth-1,-Infinity,Infinity,[...positionKeys,positionKey(next)],1)
      let reply
      try{
        while(!cancelled()){
          const step=steps.next();if(step.done){reply=step.value;break}
          nodes++
          if(nodes%16===0||performance.now()>=deadline){await new Promise(resolve=>setTimeout(resolve,0));deadline=performance.now()+8;if(!cancelled()&&performance.now()-lastProgress>=200){onProgress({done:rows.length,total:roots.length,nodes});lastProgress=performance.now()}}
        }
      }finally{steps.return()}
      if(cancelled())return null
      const value=reply.value,evaluation=Math.abs(value)>STATIC_SCORE_LIMIT?{type:'mate',value:Math.sign(value)*Math.ceil((MATE_SCORE-Math.abs(value))/2),winner:value>0?'w':'b',bound:'exact'}:{type:'cp',value,bound:'exact'}
      const moves=[move,...reply.moves].slice(0,lineLimit)
      let current=position
      const line=moves.map(m=>{const label=san(current,m);current=apply(current,m);return label})
      rows.push({moves,line,evaluation,depth:searchDepth,engine:'Motor local reforzado',sortValue:value})
      onProgress({done:rows.length,total:roots.length,nodes})
    }
    rows.sort((a,b)=>(position.turn==='w'?b.sortValue-a.sortValue:a.sortValue-b.sortValue))
    return {lines:rows.slice(0,3),engine:'Motor local reforzado',nodes,elapsedMs:performance.now()-started}
  }
  const stopComparison = () => {comparisonLiveRef.current=false;setComparisonSnapshot(null);comparisonFollowRef.current=false;comparisonJobRef.current++;cancelStockfish();setComparison(null);setVariantPreview(null)}
  const freezeComparison = () => {
    comparisonJobRef.current++;cancelObsoleteStockfish()
    setComparison(current=>current?{...current,busy:false,continuous:false,stopped:true}:current)
    setHistoryPaused(true);setAuto(false);setStepping(false)
  }
  const compareVariations = async (continuous=false,followPosition=false) => {
    continuous=continuous===true
    if(variantPreview&&!followPosition)return
    const rootPly=cursor===null?history.length:cursor,root=history[rootPly]?.before||pos,entries=history.slice(0,rootPly)
    if(terminal(root,keysFor(entries,root)).over)return
    if(!followPosition)navigate(rootPly,false)
    comparisonFollowRef.current=true
    trainingJobRef.current++;setTrainingBusy(false)
    const ticket=++comparisonJobRef.current,cancelled=()=>ticket!==comparisonJobRef.current
    const selectedEngine=engineForColor(root.turn),searchDepth=mode==='ai'?(root.turn==='w'?whiteDepth:blackDepth):depth
    const started=performance.now(),base={rootFen:fenFor(root),rootPly,configKey:comparisonConfig,historySource:history,root:copyPos(root),lines:[],busy:true,continuous,analysisMode:continuous?'infinite':'finite',engine:engineName(selectedEngine)}
    setComparison(base);setShowCalculation(true)
    let lastPaint=-Infinity,annotationVersion=0
    const publish=(result,busy=continuous)=>{
      if(cancelled())return Promise.resolve()
      const version=++annotationVersion,snapshot={...base,...result,busy}
      const commit=value=>{if(!cancelled()&&version===annotationVersion){
        setComparison(current=>cancelled()?current:value)
        if(value.lines?.length)setComparisonSnapshot(current=>cancelled()?current:value)
      }}
      commit(snapshot);lastPaint=performance.now()
      if(result.tablebaseMode)return Promise.resolve()
      return annotateSyzygyLines(result,root,entries,cancelled).then(annotated=>{
        if(annotated)commit({...snapshot,...annotated})
      })
    }
    try{
      let result
      if(chessSyzygyEligible(root)){
        const table=await probeSyzygy(root,entries,cancelled)
        if(cancelled())return
        if(table?.best){
          for(let limit=8;limit<=128;limit*=2){
            result=await syzygyVariations(root,entries,table,limit,cancelled,selectedEngine)
            if(cancelled()||!result)return
            const done=!continuous||result.resolved||result.lines.some(row=>row.error)||limit===128
            await publish({...result,continuous:!done&&continuous},!done)
            if(done)return
            await new Promise(resolve=>setTimeout(resolve,0))
          }
        }
        if(table?.error)base.tablebaseError=table.error
      }
      if(selectedEngine==='stockfish'){
        const groups=new Map(),stats={},required=Math.min(3,legal(root).length)
        let latestDepth=-1
        const latestComplete=()=>[...groups.entries()].filter(([,r])=>r.size>=required).sort((a,b)=>b[0]-a[0])[0]
        const heartbeat=continuous?setInterval(()=>{
          if(cancelled()||!result)return
          setComparison(current=>!cancelled()&&current?{...current,nodes:stats.nodes??current.nodes,elapsedMs:performance.now()-started}:current)
        },250):null
        try{await stockfishBestMove(root,cancelled,searchDepth,stats,entries,info=>{
          if(cancelled())return
          const level=groups.get(info.depth)||new Map()
          let current=root
          const line=info.moves.map(move=>{const label=san(current,move);current=apply(current,move);return label})
          level.set(info.rank,{...info,line,engine:'Stockfish 19 Lite'});groups.set(info.depth,level)
          const complete=latestComplete()
          if(complete&&complete[0]>=latestDepth){
            result={lines:[...complete[1].values()].sort((a,b)=>a.rank-b.rank).slice(0,3),engine:'Stockfish 19 Lite',nodes:info.nodes,elapsedMs:performance.now()-started}
            latestDepth=complete[0]
            if(continuous&&performance.now()-lastPaint>=200)publish(result)
            for(const depth of groups.keys())if(depth<latestDepth-1)groups.delete(depth)
          }
        },3,null,continuous)}finally{if(heartbeat!==null)clearInterval(heartbeat)}
        if(cancelled())return
        if(!result)throw Error('Stockfish no entregó un conjunto completo de variantes a una misma profundidad.')
        result={...result,nodes:stats.nodes,elapsedMs:stats.elapsedMs}
      }else{
        let level=continuous?1:searchDepth,totalNodes=0
        do{
          const iteration=await localVariations(root,keysFor(entries,root),level,cancelled,progress=>{
            if(cancelled())return
            if(!continuous)setComparison(current=>cancelled()?current:{...base,progress})
            else if(performance.now()-lastPaint>=200){setComparison(current=>!cancelled()&&current?{...current,progress:{...progress,targetDepth:level},nodes:totalNodes+progress.nodes,elapsedMs:performance.now()-started}:current);lastPaint=performance.now()}
          },continuous?16:8)
          if(cancelled()||!iteration)return
          totalNodes+=iteration.nodes
          result={...iteration,nodes:totalNodes,elapsedMs:performance.now()-started}
          if(continuous){await publish(result);level++;await new Promise(resolve=>setTimeout(resolve,0))}
        }while(continuous&&!cancelled())
      }
      if(cancelled()||!result)return
      await publish({...result,continuous:false},false)
    }catch(error){if(!cancelled())setComparison(current=>cancelled()?current:{...base,busy:false,continuous:false,error:String(error.message||error)})}
  }
  // All displayed WDL/DTZ values are normalized to white, after the SAN move.
  const syzygyNode = (table,position) => {
    const fen=fenFor(position),sign=position.turn==='w'?1:-1
    if(!table)return null
    if(table.error)return {fen,half:position.half,error:table.error,wdl:null,dtz:null}
    if(table.terminal){
      const outcome=table.terminal.result==='1/2-1/2'?0:table.terminal.result==='1-0'?1:-1
      return {fen,half:position.half,wdl:outcome*2,dtz:0,outcome,terminal:true,text:table.terminal.text,source:'syzygy'}
    }
    const outcome=table.outcome??chessSyzygyOutcome(table.wdl50)
    return {fen,half:position.half,wdl:outcome===0&&Math.abs(table.wdl50)===2?0:table.wdl50*sign,baseWdl:table.wdl*sign,dtz:table.dtz*sign,outcome:outcome*sign,text:outcome===0&&Math.abs(table.wdl50)===2?'Tablas con el historial actual; DTZ teórico de la tabla base.':undefined,source:'syzygy'}
  }
  const annotateSyzygyLines = async (result,root,entries,cancelled) => {
    const lines=[]
    for(const row of result.lines){
      let current=root,trail=[...entries]
      const moves=[],line=[],annotations=[]
      for(const move of row.moves){
        if(cancelled())return null
        const before=current,label=san(before,move)
        current=apply(before,move);trail.push({before,keyBefore:positionKey(before)})
        const state=terminal(current,keysFor(trail,current))
        const table=chessSyzygyEligible(current)?await probeSyzygy(current,trail,cancelled):null
        if(cancelled())return null
        moves.push(move);line.push(label);annotations.push(syzygyNode(table,current))
        if(state.over)break
      }
      lines.push({...row,moves,line,annotations})
    }
    return {...result,lines}
  }
  const syzygyVariations = async (root,entries,table,limit,cancelled,selectedEngine) => {
    const started=performance.now(),lines=[]
    for(const candidate of table.candidates.slice(0,3)){
      let current=root,trail=[...entries],nextMove=candidate.move,error=null
      const moves=[],line=[],annotations=[]
      for(let ply=0;ply<limit&&nextMove;ply++){
        if(cancelled())return null
        const before=current,label=san(before,nextMove)
        current=apply(before,nextMove);trail.push({before,keyBefore:positionKey(before)})
        moves.push(nextMove);line.push(label)
        const node=await probeSyzygy(current,trail,cancelled)
        if(cancelled())return null
        annotations.push(syzygyNode(node,current))
        if(!node||node.error){error=node?.error||'Posición sin cobertura Syzygy.';break}
        if(node.terminal)break
        nextMove=node.best
      }
      const sign=root.turn==='w'?1:-1
      const wdl=candidate.outcome===0&&Math.abs(candidate.wdl50)===2?0:candidate.wdl50*sign
      const tablebase={source:'syzygy',wdl,dtz:candidate.dtz*(candidate.wdl50<0?-1:1)*sign,moveDtz:candidate.dtz,outcome:candidate.outcome*sign}
      const complete=Boolean(annotations.at(-1)?.terminal)
      lines.push({moves,line,annotations,tablebase,moveSource:'syzygy',kind:'tablebase',evaluation:null,wdl:null,targetElo:null,depth:0,nodes:0,engine:engineName(selectedEngine),complete,truncated:!complete&&!error,error})
    }
    return {lines,engine:engineName(selectedEngine),nodes:0,elapsedMs:performance.now()-started,tablebaseMode:true,exact:!lines.some(row=>row.error),partial:lines.some(row=>row.error),resolved:lines.every(row=>row.complete),lineLimit:limit}
  }

  const keys=useMemo(()=>keysFor(history,pos),[history,pos])
  // Abandono o tablas acordadas tienen prioridad; si no, el final se deduce del tablero.
  const end=outcome||terminal(pos,keys)
  const {
    matchId, matchStartedAt, markMatchStarted, lastSearchStats, totalSearchNodes, totalSearchMs,
    series, seriesCount, setSeriesCount, seriesOpenings, setSeriesOpenings,
    startSeries, pauseSeries, resumeSeries, stopSeries, cancelSeries, rematch, restoreSeries,
  } = useSeries({
    pos, history, end, opening, matchSeed, interGameDelay, initial,
    white:{engine:whiteEngine,depth:whiteDepth,elo:whiteElo},
    black:{engine:blackEngine,depth:blackDepth,elo:blackElo},
    openingRules:{legal,san,apply,copyPos,positionKey},
    actions:{
      stopComparison, cancelStockfish, setAuto, setStepping, setNotice, setMatchSeed, nextStockfishGame,
      enterAutoLab:() => {
        setMode('ai')
        setAuto(true)
        setStepping(false)
      },
      resetLabTraining:() => {
        setRecovered(false)
        setPuzzleIndex(null)
        setPuzzleSolved(false)
        setTrainingMessage('')
      },
      assignLabEngines:(white,black) => {
        setWhiteEngine(white.engine)
        setWhiteDepth(white.depth)
        setBlackEngine(black.engine)
        setBlackDepth(black.depth)
      },
      assignLabElo:(white,black) => {
        setWhiteElo(white)
        setBlackElo(black)
      },
      loadLabPosition:({pos,history,opening}) => {
        dispatchGame({type:'load',pos,history,opening,clock:clockForNewGame()})
      },
    },
  })
  const {
    exploring, reviewing, historyRows, viewPly, mainViewPos, viewPos,
    activeComparison, visibleComparison, comparisonStale, comparisonUpdating,
    userVariation, userLine, shownLine, shownStep, previewLine,
    liveAnalysis, analysisIndex, analysisEntry, displayedAnalysis, visibleMove, visibleMoveIndex,
    navigate, resume, variantPreview, setVariantPreview, selectVariant, stepVariant, leaveVariant, variantKey, previewCalculation,
    addVariationMove, viewVariation, deleteVariation, promoteVariation, variationLabel, practicePosition,
  } = useHistorialPartida({
    game, importing, seriesActive:series.active,
    analysis:{
      comparison, comparisonConfig, comparisonSnapshot, comparisonJobRef, comparisonLiveRef, comparisonFollowRef,
      liveCalculation, calculationTicket:calculationJobRef.current,
    },
    rules:{apply,copyPos,fenFor,positionKey,san,terminal},
    actions:{
      dispatchGame, cancelSeries, stopComparison, freezeComparison, cancelObsoleteStockfish, nextStockfishGame,
      setComparison, setComparisonSnapshot, setComparisonRevision, setShowCalculation,
      setHistoryPaused, setAuto, setStepping, setNotice, setRecovered, setSelected, setTrainingMessage, startPuzzle,
    },
  })
  const exercise=puzzleIndex==='custom'?customExercise:puzzleIndex!==null?EXERCISES[puzzleIndex]||null:null
  posRef.current=pos
  const markSolved = id => setSolvedExercises(list=>list.includes(id)?list:[...list,id])
  const makeMove = (m,prom=m?.promotion||'q',searchStats=null) => {
    if(!m||cursor!==null||historyPaused||end.over)return
    const label=san(pos,m,prom), next=apply(pos,m,prom)
    if(exercise?.kind==='mate'&&!puzzleSolved&&pos.turn===humanColor){
      const remaining=exercise.moves-history.filter(h=>h.color===humanColor).length
      const verdict=checkMateMove({legal,apply,terminal},exercise,pos,{...m,promotion:prom},remaining,label)
      if(!verdict.ok){setNotice(remaining<=1?'Todavía no es mate. Revisa la pista y busca una jugada que dé jaque mate.':'Esa jugada no fuerza el mate en '+remaining+'.'+(verdict.refutation?' Las '+(pos.turn==='w'?'negras':'blancas')+' responderían '+san(next,verdict.refutation)+'.':'')+' Prueba otra.');setSelected(null);return}
      if(verdict.solved){setPuzzleSolved(true);markSolved(exercise.id);setTrainingMessage('¡Correcto! '+label+' es jaque mate. El ejercicio queda resuelto.')}
      else setTrainingMessage('Bien: '+label+' mantiene el mate. Quedan '+(remaining-1)+(remaining-1===1?' jugada.':' jugadas.'))
    }
    trainingJobRef.current++;setTrainingBusy(false);setHintLevel(0)
    const player=moveAuthor({human:mode==='human'&&pos.turn===humanColor,engine:engineForColor(pos.turn),searchStats})
    dispatchGame({type:'move',pos:next,now:performance.now(),entry:{move:{...m,promotion:m.promote?prom:undefined},notation:label,full:pos.full,color:pos.turn,player,before:copyPos(pos),keyBefore:keys[keys.length-1],searchStats:searchStats?{...searchStats}:null}});setRecovered(false);setNotice(searchStats?.fallbackReason?'Stockfish no pudo calcular esta jugada; se usó el motor local reforzado. '+searchStats.fallbackReason:searchStats?.tablebaseFallbackReason?'Syzygy no pudo consultar este final; jugó el motor elegido. '+searchStats.tablebaseFallbackReason:'')
  }
  const importGame = async () => {
    if(importBusyRef.current)return
    comparisonLiveRef.current=false;setComparisonSnapshot(null)
    const seriesNotice=cancelSeries()
    importBusyRef.current=true;setImporting(true)
    try {
      if(!importText.trim())throw Error('Pega una posición FEN o una partida PGN.')
      if(importText.trim().startsWith('KUNOBI-CHESS-SESSION/1')){
        if(importText.length>50000)throw Error('El respaldo supera el límite de 50 000 caracteres.')
        const saved=await parseSession(importText)
        dispatchGame({type:'load',pos:saved.position,history:saved.history,paused:true,outcome:saved.outcome,clock:saved.clock,variations:saved.variations,opening:saved.opening});setMode(saved.mode);setDepth(saved.depth);setWhiteDepth(saved.whiteDepth);setBlackDepth(saved.blackDepth);setMoveDelay(saved.moveDelay);setInterGameDelay(saved.interGameDelay);setMatchSeed(saved.seed);setEngineChoice(saved.engine);setWhiteEngine(saved.whiteEngine);setBlackEngine(saved.blackEngine);setWhiteElo(saved.whiteElo);setBlackElo(saved.blackElo);restoreSeries(saved.tournament);setHumanColor(saved.humanColor);setColorChoice(saved.humanColor);setOrientation(saved.orientation);setAuto(false);setStepping(false);setRecovered(true);setPuzzleIndex(null);setPuzzleSolved(false);setSolvedExercises(saved.solvedExercises);setTrainingMessage('');setNotice(seriesNotice+(saved.tournament.completed?'Respaldo restaurado. La serie y sus resultados se conservaron, pero no se reanudarán automáticamente.':'Sesión restaurada desde el respaldo. Pulsa Continuar partida cuando quieras seguir.'))
      } else if(importText.length>12000)throw Error('El texto PGN/FEN supera el límite de 12 000 caracteres.')
      else if(/^(?:[prnbqkPRNBQK1-8]+\/){7}[prnbqkPRNBQK1-8]+(?:\s|$)/.test(importText.trim())){
        const next=parseChessFen(importText.trim())
        dispatchGame({type:'load',pos:next});setMode('human');setHumanColor(next.turn);setOrientation(next.turn);setAuto(false);setStepping(false);setRecovered(false);setPuzzleIndex(null);setPuzzleSolved(false);setTrainingMessage('');setNotice(seriesNotice+('Posición FEN importada; juega con '+(next.turn==='w'?'blancas':'negras')+'.'))
      } else {
        const game=await parsePgn(importText)
        const whiteHuman=/humano/i.test(game.headers.White||''),blackHuman=/humano/i.test(game.headers.Black||'')
        const nextHuman=whiteHuman?'w':blackHuman?'b':game.position.turn
        dispatchGame({type:'load',pos:game.position,history:game.history,paused:true,variations:game.variations});setMode('human');setHumanColor(nextHuman);setOrientation(nextHuman);setAuto(false);setStepping(false);setRecovered(false);setPuzzleIndex(null);setPuzzleSolved(false);setTrainingMessage('');setNotice(seriesNotice+('PGN importado: '+game.history.length+' medios movimientos'+(game.variations.length?' y '+game.variations.length+(game.variations.length===1?' variante':' variantes'):'')+'. Revisa o pulsa Continuar partida.'))
      }
      nextStockfishGame();setImportText('');setImportOpen(false)
    } catch(e) {setNotice(seriesNotice+(e.message||'No se pudo importar la partida.'))}
    finally {importBusyRef.current=false;setImporting(false)}
  }
  const prepareSession = async () => {
    const code=sessionCode();setSessionText(code);setSessionOpen(true)
    try{await navigator.clipboard.writeText(code);setNotice('Respaldo de sesión copiado. Guárdalo para recuperarlo después.')}
    catch(e){setNotice('Respaldo listo en el campo de texto. Cópialo y guárdalo para recuperarlo después.')}
  }
  // Finales y posición propia: la jugada se comprueba antes de aplicarse (Syzygy o motor) y, si empeora, no se juega.
  const evaluationFrom = (stats,turn) => stats.tablebase?{type:'cp',value:(turn==='w'?1:-1)*Math.sign(stats.tablebase.outcome??0)*1000}:stats.evaluation||null
  const tryExerciseMove = async (m,prom=m?.promotion||'q') => {
    if(!m||exerciseChecking||!exercise)return
    const position=pos,entries=history,next=apply(position,m,prom),label=san(position,m,prom),ticket=++exerciseJobRef.current
    const cancelled=()=>ticket!==exerciseJobRef.current||posRef.current!==position
    // Entrada provisional de la jugada candidata: Stockfish reconstruye la posición a partir de las jugadas del historial.
    const stub=[...entries,{move:{...m,promotion:m.promote?prom:undefined},before:position,keyBefore:positionKey(position)}],state=terminal(next,keysFor(stub,next))
    setExerciseChecking(true);setSelected(null);setTrainingMessage('Comprobando '+label+'…')
    try{
      let verdict
      if(exercise.kind==='endgame'){
        if(state.over)verdict={ok:exercise.goal==='draw'?state.result!==(humanColor==='w'?'0-1':'1-0'):state.text.startsWith('Jaque mate')}
        else{
          const table=await probeSyzygy(next,stub,cancelled)
          if(cancelled())return
          if(!table||table.error)verdict={ok:true,message:'Syzygy no está disponible; la jugada se acepta sin comprobar.'}
          else{
            const ok=endgameKeeps(exercise.goal,table.wdl)
            let better=''
            if(!ok){const before=await probeSyzygy(position,entries,cancelled);if(cancelled())return;if(before?.best)better=' Syzygy prefiere '+san(position,before.best)+'.'}
            verdict={ok,message:ok?null:label+' cambia el resultado: tras ella, '+chessSyzygyLabel(table)+'.'+better+' Prueba otra.'}
          }
        }
      }else{
        const bestStats={},afterStats={},level=2
        const best=await chooseBestMove(position,keysFor(entries,position),cancelled,level,'exercise',bestStats,'stockfish',entries,null,true,null)
        if(cancelled())return
        if(!state.over)await chooseBestMove(next,keysFor(stub,next),cancelled,level,'exercise',afterStats,'stockfish',stub,null,true,null)
        if(cancelled())return
        const beforeEval=evaluationFrom(bestStats,position.turn),afterEval=state.over?(state.result==='1/2-1/2'?{type:'cp',value:0}:{type:'mate',value:0,winner:state.result==='1-0'?'w':'b'}):evaluationFrom(afterStats,next.turn)
        const sign=position.turn==='w'?1:-1,loss=beforeEval&&afterEval?Math.max(0,sign*(whiteWinPercent(beforeEval)-whiteWinPercent(afterEval))):null
        const bestLabel=best?san(position,best):null,same=bestLabel===label
        const ok=same||loss!==null&&classifyLoss(loss)===null
        verdict={ok,best:bestLabel,loss,message:ok?null:label+' pierde '+Math.round(loss??0)+' puntos de probabilidad de victoria.'+(bestLabel?' El motor prefiere '+bestLabel+'.':'')+' Prueba otra.'}
        if(ok){setPuzzleSolved(true);setTrainingMessage('¡Correcto! '+label+(same?' es la jugada del motor.':' no pierde ventaja ('+Math.round(loss)+' puntos; el motor prefería '+bestLabel+').')+' El ejercicio queda resuelto.')}
      }
      if(!verdict.ok){setNotice(verdict.message||'Esa jugada no cumple el objetivo del ejercicio. Prueba otra.');if(exercise.kind==='endgame')setTrainingMessage(verdict.message||'Esa jugada no cumple el objetivo.');return}
      if(exercise.kind==='endgame')setTrainingMessage(verdict.message||'Bien: '+label+' conserva el resultado.')
      makeMove(m,prom)
    }catch(error){if(!cancelled())setTrainingMessage('No se pudo comprobar la jugada: '+String(error?.message||error))}
    finally{if(ticket===exerciseJobRef.current)setExerciseChecking(false)}
  }
  // El final o la posición propia se resuelven al alcanzar su objetivo en el tablero.
  useEffect(()=>{
    if(!exercise||puzzleSolved||!end.over)return
    if(exercise.kind==='endgame'){
      const reached=exercise.goal==='win'?end.result===(humanColor==='w'?'1-0':'0-1'):end.result==='1/2-1/2'
      if(reached){setPuzzleSolved(true);markSolved(exercise.id);setTrainingMessage('¡Correcto! '+end.text+'. El final queda resuelto.')}
      else setTrainingMessage('El final terminó sin cumplir el objetivo: '+end.text+'. Vuelve a cargarlo para repetirlo.')
    }
  },[end.over,end.result])
  const giveHint = async () => {
    if(puzzleIndex!==null&&!puzzleSolved){
      const next=hintLevel+1;setHintLevel(next)
      if(next===1||exercise.solution){setTrainingMessage(next===1?'Pista: '+exercise.hint:'Solución: '+exercise.solution);return}
    }
    if(comparison?.busy)freezeComparison()
    const ticket=++trainingJobRef.current, depthUsed=depth
    setTrainingBusy(true);setTrainingMessage('Buscando una sugerencia con '+(engineForColor(pos.turn)==='stockfish'?'Stockfish 19 Lite…':'el motor local…'))
    try{
      const table=await probeSyzygy(pos,history,()=>ticket!==trainingJobRef.current)
      if(ticket!==trainingJobRef.current)return
      if(table&&!table.error){
        setTrainingMessage(table.terminal?table.terminal.text:'Syzygy local · '+chessSyzygyLabel(table)+'. Sugiere '+san(pos,table.best)+'. '+(table.dtz===0?'DTZ 0 (tablas).':Math.abs(table.wdl)===1?'DTZ Syzygy '+Math.abs(table.dtz)+' (valor codificado para tablas por 50 movimientos).':'DTZ '+Math.abs(table.dtz)+' medios movimientos hasta captura, movimiento de peón o mate; no es distancia al mate.'))
        setNotice('');return
      }
      const stats={}
      const move=await chooseBestMove(pos,keys,()=>ticket!==trainingJobRef.current,depthUsed,'training-hint',stats,engineForColor(pos.turn),history,null,false,null)
      if(ticket!==trainingJobRef.current)return
      setTrainingMessage((table?.error?'Syzygy no disponible; ':'')+(move?'La búsqueda de nivel '+depthUsed+' con '+stats.engine+' sugiere '+san(pos,move)+'. Pruébala en el tablero.':'No hay una jugada sugerida en esta posición.'))
      if(!stats.fallbackReason)setNotice('')
    }catch(e){if(ticket===trainingJobRef.current)setTrainingMessage('No se pudo calcular la pista.')}
    finally{if(ticket===trainingJobRef.current)setTrainingBusy(false)}
  }
  const analyzeVisibleMove = async () => {
    const index=visibleMoveIndex, entry=visibleMove
    if(!entry){setTrainingMessage('Navega hasta una jugada del historial para analizarla.');return}
    if(comparison?.busy)freezeComparison()
    const ticket=++trainingJobRef.current, depthUsed=depth
    const previousKeys=keysFor(history.slice(0,index),entry.before)
    setTrainingBusy(true);setTrainingMessage('Comparando la jugada con '+(engineForColor(entry.before.turn)==='stockfish'?'Stockfish 19 Lite…':'el motor local…'))
    try{
      const table=await probeSyzygy(entry.before,history.slice(0,index),()=>ticket!==trainingJobRef.current)
      if(ticket!==trainingJobRef.current)return
      if(table&&!table.error){
        if(table.terminal){setTrainingMessage(table.terminal.text);return}
        const playedUci=sq(entry.move.from)+sq(entry.move.to)+(entry.move.promote?entry.move.promotion||'q':'')
        const played=table.moves.find(row=>row.uci===playedUci)
        if(played){
          const after=apply(entry.before,entry.move)
          const afterKeys=keysFor(history.slice(0,index+1),after)
          const afterState=terminal(after,afterKeys)
          const playedOutcome=afterState.over?(afterState.result==='1/2-1/2'?0:afterState.result===(entry.color==='w'?'1-0':'0-1')?1:-1):chessSyzygyOutcome(played.wdl50)
          const candidate=table.candidates.find(row=>row.uci===playedUci)
          const preserved=(candidate?.outcome??playedOutcome)>=(table.outcome??chessSyzygyOutcome(table.wdl50))
          setTrainingMessage('Jugada '+entry.full+(entry.color==='w'?'.':'…')+' '+entry.notation+'. Syzygy local: '+(preserved?'conserva el resultado':'empeora el resultado')+'. '+chessSyzygyLabel(table)+'. Recomendación DTZ: '+san(entry.before,table.best)+'.')
          return
        }
      }
      const stats={}
      const best=await chooseBestMove(entry.before,previousKeys,()=>ticket!==trainingJobRef.current,depthUsed,'training-analysis',stats,engineForColor(entry.before.turn),history.slice(0,index),null,false,null)
      if(ticket!==trainingJobRef.current)return
      if(!best){setTrainingMessage('La posición anterior ya era terminal.');return}
      const matched=sq(best.from)===sq(entry.move.from)&&sq(best.to)===sq(entry.move.to)&&(best.promotion||'q')===(entry.move.promotion||'q')
      setTrainingMessage('Jugada '+entry.full+(entry.color==='w'?'.':'…')+' '+entry.notation+'. '+(matched?'Coincide con la recomendación':'El motor habría preferido '+san(entry.before,best))+ ' a nivel '+depthUsed+' con '+stats.engine+'.')
    }catch(e){if(ticket===trainingJobRef.current)setTrainingMessage('No se pudo analizar la jugada.')}
    finally{if(ticket===trainingJobRef.current)setTrainingBusy(false)}
  }
  // Stockfish en Equilibrada (profundidad 9) para cada posición; Syzygy en finales de hasta cuatro piezas.
  const REVIEW_LEVEL=2
  const reviewGame = async () => {
    if(!history.length||review?.busy&&review.historySource===history)return
    stopComparison()
    if(!end.over&&!reviewing)navigate(history.length,false)
    const ticket=++reviewJobRef.current,source=history,final=pos,cancelled=()=>ticket!==reviewJobRef.current
    const evaluations=[],best=[],engines=new Set()
    setReview({historySource:source,busy:true,done:0,total:source.length+1})
    try{
      for(let i=0;i<=source.length;i++){
        const position=i<source.length?source[i].before:final,entries=source.slice(0,i),positionKeys=keysFor(entries,position),state=terminal(position,positionKeys)
        if(state.over){evaluations.push(state.result==='1/2-1/2'?{type:'cp',value:0}:{type:'mate',value:0,winner:state.result==='1-0'?'w':'b'});best.push(null)}
        else{
          const stats={}
          const move=await chooseBestMove(position,positionKeys,cancelled,REVIEW_LEVEL,'review',stats,'stockfish',entries,null,true,null)
          if(cancelled())return
          // Syzygy da el resultado exacto con juego perfecto: se representa como ±10 o 0 desde blancas.
          const tb=stats.tablebase,sign=position.turn==='w'?1:-1
          evaluations.push(tb?{type:'cp',value:sign*Math.sign(tb.outcome??0)*1000,syzygy:true}:stats.evaluation||null);best.push(move)
          engines.add(tb?'Syzygy':stats.engine)
        }
        setReview(current=>current?.historySource===source&&current.busy?{...current,done:i+1}:current)
      }
      if(cancelled())return
      setReview({historySource:source,busy:false,done:source.length+1,total:source.length+1,evaluations,best,engines:[...engines].filter(Boolean),...reviewMoves(source,evaluations)})
    }catch(error){if(!cancelled())setReview({historySource:source,busy:false,error:'No se pudo completar la revisión: '+String(error?.message||error)})}
  }
  const cancelReview = () => {reviewJobRef.current++;cancelObsoleteStockfish();setReview(null)}
  const exerciseGoal = item => item.kind==='mate'?(item.moves===1?'Encuentra el mate en una jugada.':'Encuentra el mate en '+item.moves+' jugadas; la IA defiende.'):item.kind==='endgame'?(item.goal==='win'?'Gana el final contra la defensa de Syzygy.':'Consigue las tablas contra Syzygy.'):'Encuentra la mejor jugada.'
  function startPuzzle(index,custom=null) {
    stopComparison()
    nextStockfishGame();exerciseJobRef.current++;setExerciseChecking(false)
    const puzzle=custom||EXERCISES[index], next=parseChessFen(puzzle.fen)
    setCustomExercise(custom)
    trainingJobRef.current++;setTrainingBusy(false);setPuzzleIndex(custom?'custom':index);setPuzzleSolved(false);setHintLevel(0);setTrainingMessage(exerciseGoal(puzzle));
    dispatchGame({type:'load',pos:next});setMode('human');setHumanColor(next.turn);setColorChoice(next.turn);setOrientation(next.turn);setAuto(false);setStepping(false);setRecovered(false);setNotice('')
  }
  useEffect(()=>{trainingJobRef.current++;setTrainingBusy(false)},[pos,history,cursor,variantPreview,depth,engineChoice,whiteEngine,blackEngine,whiteElo,blackElo,mode])
  useEffect(()=>{
    const rootPly=cursor===null?history.length:cursor,root=history[rootPly]?.before||pos
    if(!comparisonFollowRef.current){
      if(comparison&&(comparison.configKey!==comparisonConfig||comparison.historySource!==history||comparison.rootPly!==rootPly||comparison.rootFen!==fenFor(root)))stopComparison()
      return
    }
    if(!comparisonLiveRef.current&&variantPreview&&comparison&&comparison.configKey===comparisonConfig&&comparison.historySource===history&&comparison.rootPly===rootPly&&comparison.rootFen===fenFor(root))return
    if(comparisonLiveRef.current&&comparison?.lines.length&&!comparison.busy&&(!comparison.sourceConfigKey||comparison.sourceConfigKey===comparisonConfig)&&comparison.configKey===comparisonConfig&&comparison.historySource===history&&comparison.rootPly===rootPly&&comparison.rootFen===fenFor(root)&&comparison.engine===engineName(engineForColor(root.turn)))return
    comparisonJobRef.current++;cancelObsoleteStockfish()
    setComparison(null);setVariantPreview(null)
    if(!comparisonLiveRef.current)setComparisonSnapshot(null)
    if(importing)return
    if(!comparisonLiveRef.current){setHistoryPaused(true);setAuto(false);setStepping(false)}
    compareVariations(false,true)
  },[pos,history,cursor,comparisonRevision,comparisonConfig,importing])
  useEffect(()=>()=>{comparisonJobRef.current++},[])
  useEffect(()=>()=>{reviewJobRef.current++},[])
  // Una revisión en curso se cancela si la partida cambia.
  useEffect(()=>{if(review?.busy&&review.historySource!==history)reviewJobRef.current++},[history])

  // Every search owns a cancellation flag, including paused single-step work.
  useEffect(()=>{
    const ticket=++calculationJobRef.current
    setLiveCalculation(null)
    const automated=mode==='human'?pos.turn!==humanColor:auto||stepping
    if(!automated||cursor!==null||historyPaused||importing||end.over||promotion)return
    let cancelled=false
    const searchDepth=mode==='ai'?(pos.turn==='w'?whiteDepth:blackDepth):depth
    const searchSeed=mode==='ai'?matchSeed+':'+matchId+':'+history.length:'0'
    let lastPaint=-Infinity
    const id=setTimeout(async()=>{
      const metrics={}
      // Con reloj, Stockfish recibe los tiempos restantes y el motor local baja la profundidad si le queda poco.
      const times=searchClock(),engine=engineForColor(pos.turn)
      if(times)metrics.clock=times
      const timedDepth=times&&engine!=='stockfish'?clockDepth(searchDepth,pos.turn==='w'?times.wtime:times.btime):searchDepth
      const m=await chooseBestMove(pos,keys,()=>cancelled,timedDepth,searchSeed,metrics,engineForColor(pos.turn),history,analysis=>{if(!cancelled&&ticket===calculationJobRef.current&&(!analysis||performance.now()-lastPaint>=120)){lastPaint=performance.now();setLiveCalculation(analysis?{...analysis,rootKey:positionKey(pos),ticket}:null)}})
      delete metrics.clock
      if(!cancelled){setStepping(false);if(m)makeMove(m,m.promotion||'q',metrics)}
    },mode==='ai'?moveDelay:250)
    return()=>{cancelled=true;if(calculationJobRef.current===ticket)calculationJobRef.current++;clearTimeout(id);cancelObsoleteStockfish()}
  },[pos,history,mode,auto,depth,whiteDepth,blackDepth,moveDelay,matchSeed,matchId,promotion,stepping,humanColor,cursor,historyPaused,importing,engineChoice,whiteEngine,blackEngine,whiteElo,blackElo,outcome])
  // forcedColor llega de «Nueva partida», que ya resolvió el color aleatorio.
  const reset = forcedColor => {
    stopComparison()
    const seriesNotice=cancelSeries()
    const color=forcedColor==='w'||forcedColor==='b'?forcedColor:colorChoice==='random'?(Math.random()<0.5?'w':'b'):colorChoice
    setHumanColor(color);setOrientation(mode==='human'?color:'w');setFocusSquare(color==='w'?'e2':'e7')
    dispatchGame({type:'load',pos:initial(),clock:clockForNewGame()});setRecovered(false);setPuzzleIndex(null);setPuzzleSolved(false);setTrainingMessage('');setNotice(seriesNotice+('Nueva partida'));setStepping(false);markMatchStarted()
  }
  const toggleGamePause = () => {
    if(historyPaused){resume();return}
    if(series.active){series.paused?resumeSeries():pauseSeries();return}
    if(mode==='ai'){setAuto(!auto);setStepping(false);setNotice('');return}
    navigate(history.length,false)
  }
  const flip = () => setOrientation(o=>o==='w'?'b':'w')
  const undo = () => {
    const seriesNotice=cancelSeries()
    const count=undoCount({history,cursor,historyPaused},mode,humanColor)
    if(!count)return
    dispatchGame({type:'undo',count,now:performance.now()});setNotice(seriesNotice+('Movimiento deshecho'));setStepping(false)
    if(mode==='ai')setAuto(false)
  }
  const playMove = (m,prom) => exploring?addVariationMove(m,prom):exercise&&!puzzleSolved&&exercise.kind!=='mate'&&pos.turn===humanColor?tryExerciseMove(m,prom):makeMove(m,prom)
  const clickSquare = (r,c) => {
    if(promotion||exerciseChecking||(exploring?terminal(viewPos).over:cursor!==null||historyPaused||end.over||mode==='ai'||pos.turn!==humanColor))return
    const base=exploring?viewPos:pos
    const piece=at(base.board,r,c), choices=selected?legal(base).filter(m=>m.from[0]===selected[0]&&m.from[1]===selected[1]&&m.to[0]===r&&m.to[1]===c):[]
    if(choices.length){const m=choices[0];if(m.promote){promotionReturnRef.current=boardRef.current?.querySelector('[data-square="'+sq(m.to)+'"]');setPromotion(m)}else playMove(m);return}
    if(piece&&side(piece)===base.turn){setSelected([r,c]);return}
    setSelected(null)
  }
  const boardKey = (event,r,c) => {
    if(event.key==='Enter'||event.key===' '){event.preventDefault();clickSquare(r,c);return}
    const step=orientation==='w'?1:-1
    const offsets={ArrowUp:[-step,0],ArrowDown:[step,0],ArrowLeft:[0,-step],ArrowRight:[0,step]}
    let target
    if(offsets[event.key]){const [dr,dc]=offsets[event.key];target=[r+dr,c+dc]}
    else if(event.key==='Home')target=[r,orientation==='w'?0:7]
    else if(event.key==='End')target=[r,orientation==='w'?7:0]
    else return
    event.preventDefault()
    if(inside(...target)){const name=sq(target);setFocusSquare(name);boardRef.current?.querySelector('[data-square="'+name+'"]')?.focus()}
  }
  useEffect(()=>{
    if(!promotion)return
    promotionRef.current?.querySelector('button')?.focus()
    return()=>promotionReturnRef.current?.focus()
  },[promotion])
  const promotionKey = event => {
    if(event.key!=='Tab')return
    const buttons=[...promotionRef.current.querySelectorAll('button')],index=buttons.indexOf(event.target)
    event.preventDefault();buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus()
  }
  const symbols={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'}
  const syzygyFen=fenFor(viewPos)
  const syzygyEligible=chessSyzygyEligible(viewPos)
  const visibleSyzygy=syzygyAnalysis?.fen===syzygyFen&&syzygyAnalysis.historySource===history&&syzygyAnalysis.rootPly===viewPly&&syzygyAnalysis.previewLine===shownLine&&syzygyAnalysis.previewStep===shownStep?syzygyAnalysis:null
  useEffect(()=>{
    let cancelled=false
    const context={historySource:history,rootPly:viewPly,previewLine:shownLine,previewStep:shownStep}
    setSyzygyAnalysis(syzygyEligible?{...context,fen:syzygyFen,busy:true}:null)
    if(syzygyEligible){
      // Hypothetical variant nodes have their own history, including repetition.
      const entries=history.slice(0,viewPly)
      let root=mainViewPos
      if(shownLine)for(const move of shownLine.moves.slice(0,shownStep)){
        const after=apply(root,move,move.promotion||'q');entries.push({before:root,after,keyBefore:positionKey(root)});root=after
      }
      probeSyzygy(viewPos,entries,()=>cancelled).then(result=>{if(!cancelled)setSyzygyAnalysis(result?{...result,...context}:null)})
    }
    return()=>{cancelled=true}
  },[syzygyFen,history,viewPly,shownLine,shownStep])
  const positionAnalysis=shownLine&&shownStep>0?null:liveAnalysis||(history[viewPly]?.searchStats?.analysis?.rootFen===fenFor(viewPos)?history[viewPly].searchStats.analysis:null)
  const currentPositionAnalysis=positionAnalysis?.engine===engineName(engineForColor(mainViewPos.turn))?positionAnalysis:null
  const positionEvaluation=currentPositionAnalysis?.evaluation||null
  const probabilitySource=previewLine&&!userLine?(variantPreview.step===0?previewLine:null):userLine&&shownStep>0?null:comparisonFollowRef.current?(visibleComparison?.lines[0]||null):currentPositionAnalysis
  const probabilityWdl=probabilitySource?.engine?.startsWith('Stockfish')?probabilitySource.wdl||null:null
  const probabilityState=shownLine&&shownStep>0?'preview':probabilityWdl?'available':(probabilitySource?.engine||engineName(engineForColor(mainViewPos.turn))).startsWith('Motor local')?'uncalibrated':'unavailable'

  const evaluationFill=positionEvaluation?(positionEvaluation.type==='mate'?(positionEvaluation.winner==='w'?100:0):50+50*Math.tanh(positionEvaluation.value/400)):50
  const arrowMove=showCalculation?(shownLine?shownLine.moves[shownStep]:displayedAnalysis?.rootKey===positionKey(viewPos)?displayedAnalysis.moves?.[0]:null):null
  const arrowLabel=shownLine?shownLine.line[shownStep]:displayedAnalysis?.line[0]
  let analysisArrow=null
  if(arrowMove){
    const point=([r,c])=>({x:(orientation==='w'?c:7-c)*12.5+6.25,y:(orientation==='w'?r:7-r)*12.5+6.25})
    const from=point(arrowMove.from),to=point(arrowMove.to),dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy),ux=dx/length,uy=dy/length
    analysisArrow={from,to,points:to.x+','+to.y+' '+(to.x-ux*5-uy*2.5)+','+(to.y-uy*5+ux*2.5)+' '+(to.x-ux*5+uy*2.5)+','+(to.y-uy*5-ux*2.5)}
  }
  const order=orientation==='w'?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0]
  const canUndo=history.length>0&&!reviewing&&!historyPaused&&(mode==='ai'||history.some(h=>h.color===humanColor))
  // Abandonar y ofrecer tablas: solo en humano contra IA, fuera de ejercicios y de la revisión.
  const canFinish=mode==='human'&&puzzleIndex===null&&!end.over&&!reviewing&&!historyPaused&&!importing
  const resign = () => {
    if(!canFinish)return
    stopComparison();dispatchGame({type:'finish',outcome:'resign-'+humanColor,now:performance.now()});setStepping(false);setNotice('Has abandonado la partida.')
  }
  const {
    timeControl, setTimeControl, changeTimeControl, clockForNewGame, clockRunning, clockPending, clockShown, clockSnapshot, searchClock,
  } = useReloj({
    clock, pos, dispatchGame, setNotice,
    canRun:!end.over&&cursor===null&&!historyPaused&&!importing&&(mode==='human'||auto||stepping)&&!(series.active&&series.paused),
    canChangeImmediately:!history.length&&!series.active&&puzzleIndex===null&&!end.over&&!importing,
  })
  const offerDraw = () => {
    if(!canFinish)return
    if(!acceptsDraw(evaluate(pos),humanColor==='w'?'b':'w')){setNotice('La IA rechaza las tablas: considera mejor su posición.');return}
    stopComparison();dispatchGame({type:'finish',outcome:'draw',now:performance.now()});setStepping(false);setNotice('La IA acepta las tablas.')
  }
  const formatDuration=ms=>{const seconds=Math.floor(ms/1000);return seconds>=60?Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s':seconds+' s'}
  useEffect(()=>{if(importOpen||sessionOpen)setConservationOpen(true)},[importOpen,sessionOpen])
  useEffect(()=>{
    const list=boardRef.current?.closest('.chess-app')?.querySelector('.moves')
    const item=list?.querySelector('[aria-current="step"]')
    const reveal=()=>{if(item){const row=item.getBoundingClientRect(),bounds=list.getBoundingClientRect(),top=bounds.top+(list.querySelector('thead')?.getBoundingClientRect().height||0);if(row.top<top)list.scrollTop=Math.floor(list.scrollTop+row.top-top);else if(row.bottom>bounds.bottom)list.scrollTop=Math.ceil(list.scrollTop+row.bottom-bounds.bottom)}}
    reveal()
    if(list&&typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(reveal);observer.observe(list);return()=>observer.disconnect()}
  },[viewPly,history,activeSection])
  useEffect(()=>{
    const item=boardRef.current?.closest('.chess-app')?.querySelector('.variant-move[aria-current="step"]'),list=item?.closest('.variant-line')
    if(item&&list){const left=item.getBoundingClientRect().left-list.getBoundingClientRect().left+list.scrollLeft;if(left<list.scrollLeft)list.scrollLeft=left;else if(left+item.offsetWidth>list.scrollLeft+list.clientWidth)list.scrollLeft=left+item.offsetWidth-list.clientWidth}
  },[variantPreview])
  const check=locateKing(viewPos,viewPos.turn)
  const checked=inCheck(viewPos,viewPos.turn)
  const destinations=selected&&!reviewing&&!historyPaused?legal(pos).filter(m=>m.from[0]===selected[0]&&m.from[1]===selected[1]):[]
  const reviewDone=review&&review.historySource===history&&!review.busy&&!review.error?review:null
  // Con una revisión completa, la gráfica usa sus evaluaciones (todas las posiciones, mismo motor).
  const evaluationPoints=reviewDone?reviewDone.evaluations.map((evaluation,ply)=>({ply,entry:history[ply],evaluation,engine:evaluation?.syzygy?'Syzygy':reviewDone.engines.find(e=>e!=='Syzygy')||'Stockfish 19 Lite'})).filter(p=>p.evaluation):history.map((entry,ply)=>({ply,entry,evaluation:entry.searchStats?.analysis?.evaluation,engine:entry.searchStats?.analysis?.engine})).filter(p=>p.evaluation)
  const reviewMarks=reviewDone?reviewDone.moves.filter(m=>m.classification&&reviewDone.evaluations[m.ply+1]):[]
  const chartX=ply=>32+Math.max(1,chartWidth-46)*ply/Math.max(1,history.length)
  const chartY=evaluation=>(chartHeight-4)/2-chessChartValue(evaluation)*(chartHeight-50)/10
  useEffect(()=>{
    const chart=chartRef.current
    if(!chart)return
    const resize=()=>{const width=Math.floor(chart.clientWidth),height=Math.round(chart.clientHeight);if(width>0)setChartWidth(current=>current===width?current:width);if(height>0)setChartHeight(current=>current===height?current:height)}
    resize()
    if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(resize);observer.observe(chart);return()=>observer.disconnect()}
  },[showCalculation])
  useEffect(()=>{
    const app=boardRef.current?.closest('.chess-app'),sidePanel=app?.querySelector('.side-panel'),board=app?.querySelector('.chess-board-wrap')
    if(!app||!sidePanel||!board||typeof ResizeObserver==='undefined')return
    let frame=0
    const update=()=>{
      frame=0
      const desktop=getComputedStyle(app.querySelector('.chess-layout')).gridTemplateColumns.split(' ').length===2
      const moves=sidePanel.querySelector('.moves'),chart=sidePanel.querySelector('.evaluation-chart'),wdl=sidePanel.querySelector('.wdl-panel')
      if(!desktop||activeSection!=='game'||setupOpen||!moves||!chart||!wdl){sidePanel.style.removeProperty('--history-height');sidePanel.style.removeProperty('--chart-height');return}
      const fixed=wdl.getBoundingClientRect().bottom-sidePanel.getBoundingClientRect().top-moves.getBoundingClientRect().height-chart.getBoundingClientRect().height
      const available=Math.floor(board.getBoundingClientRect().height-fixed-2)
      const historyHeight=Math.max(44,Math.min(88,available-120))
      const plotHeight=Math.max(80,Math.min(120,available-historyHeight))
      sidePanel.style.setProperty('--history-height',historyHeight+'px')
      sidePanel.style.setProperty('--chart-height',plotHeight+'px')
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(update)}
    const observer=new ResizeObserver(schedule)
    for(const element of [board,sidePanel,sidePanel.querySelector('.variant-panel'),sidePanel.querySelector('.analysis-summary')].filter(Boolean))observer.observe(element)
    schedule()
    return()=>{observer.disconnect();if(frame)cancelAnimationFrame(frame)}
  },[activeSection,setupOpen,showCalculation,history])
  const evaluationSegments=[]
  for(const point of evaluationPoints){
    const last=evaluationSegments[evaluationSegments.length-1],previous=last?.[last.length-1]
    if(previous&&previous.ply===point.ply-1&&previous.engine===point.engine)last.push(point)
    else evaluationSegments.push([point])
  }
  const compactLine=previewLine||visibleComparison?.lines[0]||(!comparisonFollowRef.current?currentPositionAnalysis:null)
  const compactMetrics=compactLine?{...compactLine,nodes:visibleComparison?.nodes??compactLine.nodes,elapsedMs:visibleComparison?.elapsedMs??compactLine.elapsedMs,rootPly:visibleComparison?.rootPly??compactLine.rootPly??analysisIndex}:null
  const compactEngine=engine=>engine?.startsWith('Stockfish')?'SF19':engine?.startsWith('Motor local')?'Local':'—'
  const compactRows=visibleComparison?.lines.length?visibleComparison.lines:!comparisonFollowRef.current&&currentPositionAnalysis?[currentPositionAnalysis]:[]
  const compactRowRoot=visibleComparison?.root||(liveAnalysis?pos:analysisEntry?.before)||mainViewPos
  const variantMoveNumber=index=>{const ply=index+(compactRowRoot.turn==='b'?1:0);return index===0||ply%2===0?String(compactRowRoot.full+Math.floor(ply/2))+(ply%2?'…':'.'):''}
  const fen = (position=viewPos) => fenFor(position)
  const pgn = () => {
    let out=''
    // Tras una variante, la siguiente jugada de negras vuelve a llevar su número.
    let renumber=true
    for(const [i,h] of history.entries()){
      if(h.color==='w')out+=h.full+'. ';else if(renumber)out+=h.full+'... '
      out+=h.notation+' '+(Number.isFinite(h.clk)?'{[%clk '+pgnClock(h.clk)+']} ':'');renumber=false
      for(const v of variations.filter(v=>v.ply===i)){out+='('+v.moves.map((e,j)=>(e.color==='w'?e.full+'. ':j===0?e.full+'... ':'')+e.notation).join(' ')+') ';renumber=true}
    }
    const playerName = color => {
      const players=new Set(history.filter(h=>h.color===color).map(h=>h.player))
      if(!players.size)return mode==='human'&&humanColor===color?'Humano':engineForColor(color)==='stockfish'?'Stockfish 19 Lite':'Motor local'
      return [...players].join(' / ')
    }
    const startFen=fenFor(history[0]?.before||pos),setup=startFen===fenFor(initial())?'':'[SetUp "1"]\n[FEN "'+startFen+'"]\n'
    const escapeHeader=text=>String(text).replace(/\\/g,'\\\\').replace(/"/g,'\\"')
    return '[Event "Ajedrez IA local"]\n[Site "Kunobi"]\n[Date "????.??.??"]\n[Round "-"]\n[White "'+escapeHeader(playerName('w'))+'"]\n[Black "'+escapeHeader(playerName('b'))+'"]\n[Result "'+end.result+'"]\n'+(opening?'[Opening "'+escapeHeader(openingById(opening)?.name||opening)+'"]\n':'')+(clock?'[TimeControl "'+clock.base/1000+'+'+clock.inc/1000+'"]\n':'')+setup+'\n'+out+(outcome?'{'+outcome.text+'} ':'')+end.result
  }
  const copy = async text => {setConservationOpen(true);try{await navigator.clipboard.writeText(text);setNotice('Copiado al portapapeles')}catch(e){setNotice(text)}}
  const last=shownLine?shownLine.moves[shownStep-1]:history[viewPly-1]?.move
  const status = userVariation?'Variante propia · '+variation.step+' de '+userVariation.moves.length+' · partida pausada':reviewing?'Revisión · posición '+viewPly+' de '+history.length+' · partida pausada':historyPaused?'Posición actual · partida pausada tras revisar':end.over?end.text:stepping?'IA calculando una jugada…':mode==='human'?(pos.turn===humanColor?'Tu turno · '+(humanColor==='w'?'blancas':'negras'):'La IA está pensando…'):auto?'IA vs. IA · turno de '+(pos.turn==='w'?'blancas':'negras'):'IA vs. IA · pausada'
  const gamePaused=historyPaused||(series.active?series.paused:mode==='ai'&&!auto)
  const pauseLabel=historyPaused?'Continuar partida':series.active?(series.paused?'Reanudar serie':'Pausar serie'):mode==='ai'?(auto?'Pausar':'Reanudar'):'Pausar'
  // Configuración que la ficha «Nueva partida» muestra al abrirse: la de la partida en curso.
  const rivalColor=humanColor==='w'?'b':'w'
  const setupDraft=()=>({
    mode,color:colorChoice,timeControl,moveDelay,liveVariants,
    rival:{engine:engineChoice,depth,elo:rivalColor==='w'?whiteElo:blackElo},
    white:{engine:whiteEngine,depth:whiteDepth,elo:whiteElo},
    black:{engine:blackEngine,depth:blackDepth,elo:blackElo},
    games:series.active?series.total:1,openings:seriesOpenings,
  })
  const openSetup = () => {setSetupOpen(true);setNotice('')}
  // Aplica la configuración y deja la partida pendiente: empieza en el render siguiente,
  // cuando reset y startSeries ya leen los motores, el reloj y la serie nuevos.
  const startGame = draft => {
    const ai=draft.mode==='ai'
    const color=draft.color==='random'?(Math.random()<0.5?'w':'b'):draft.color
    setMode(draft.mode);setColorChoice(draft.color);setTimeControl(draft.timeControl);setLiveVariants(draft.liveVariants)
    if(!draft.liveVariants)stopComparison()
    if(ai){
      setWhiteEngine(draft.white.engine);setWhiteDepth(draft.white.depth);setWhiteElo(draft.white.engine==='stockfish'?draft.white.elo:null)
      setBlackEngine(draft.black.engine);setBlackDepth(draft.black.depth);setBlackElo(draft.black.engine==='stockfish'?draft.black.elo:null)
      setMoveDelay(draft.moveDelay);setSeriesCount(Math.max(2,draft.games));setSeriesOpenings(draft.openings)
    }else{
      const elo=draft.rival.engine==='stockfish'?draft.rival.elo:null
      setEngineChoice(draft.rival.engine);setDepth(draft.rival.depth)
      setWhiteElo(color==='w'?null:elo);setBlackElo(color==='b'?null:elo)
    }
    setPendingStart({ai,color,series:ai&&draft.games>1})
    setSetupOpen(false);setActiveSection('game')
  }
  useEffect(()=>{
    if(!pendingStart)return
    setPendingStart(null)
    if(pendingStart.series){startSeries();return}
    reset(pendingStart.color)
    setAuto(pendingStart.ai)
  },[pendingStart])
  // Variantes en directo: siguen cada posición de la partida sin pausarla. Se reanudan solas
  // tras una nueva partida, una importación o una revisión; nunca durante un ejercicio.
  useEffect(()=>{
    if(!liveVariants||comparisonFollowRef.current||reviewing||historyPaused||importing||end.over||promotion||puzzleIndex!==null)return
    comparisonFollowRef.current=true;comparisonLiveRef.current=true
    setComparisonRevision(value=>value+1)
  },[liveVariants,pos,history,reviewing,historyPaused,importing,end.over,promotion,puzzleIndex])
  const toggleLiveVariants = () => {
    if(liveVariants){
      // Solo se cancelan las búsquedas de la comparación: stopComparison pararía también la jugada en curso de Stockfish.
      setLiveVariants(false);comparisonLiveRef.current=false;comparisonFollowRef.current=false
      comparisonJobRef.current++;cancelObsoleteStockfish()
      setComparison(null);setComparisonSnapshot(null);setVariantPreview(null)
      return
    }
    setLiveVariants(true)
    // Con la partida pausada o en revisión, las variantes se calculan al momento.
    if(historyPaused||reviewing)compareVariations()
  }
  return <div className="chess-app">
    <style>{prototypeStyles}</style>
    <div className="chess-top"><h2 className="chess-title">Ajedrez IA</h2><Enfrentamiento mode={mode} humanColor={humanColor} rival={{engine:engineChoice,depth,elo:rivalColor==='w'?whiteElo:blackElo}} white={{engine:whiteEngine,depth:whiteDepth,elo:whiteElo}} black={{engine:blackEngine,depth:blackDepth,elo:blackElo}} extra={series.active?' · serie '+Math.min(series.completed+1,series.total)+'/'+series.total:''} open={setupOpen} onToggle={setupOpen?()=>setSetupOpen(false):openSetup} /></div>
    <div className="chess-layout">

      <div className="board-column">
        <Tablero
          board={viewPos.board} boardRef={boardRef} orientation={orientation} order={order}
          selected={selected} destinations={destinations} lastMove={last} checkedKing={checked?check:null}
          focusSquare={focusSquare} onFocusSquare={setFocusSquare} onSquareKey={boardKey} onSquareClick={clickSquare}
          arrow={analysisArrow} arrowMove={arrowMove} arrowLabel={arrowLabel} squareName={sq} pieceSide={side}
        />
        <ControlesPartida
          status={status} recovered={recovered} notice={notice} clock={clock} clockShown={clockShown}
          clockRunning={clockRunning} turn={pos.turn}
          mode={mode} auto={auto} stepping={stepping} puzzleIndex={puzzleIndex} end={end} historyPaused={historyPaused}
          series={series} gamePaused={gamePaused} pauseLabel={pauseLabel} canUndo={canUndo} canFinish={canFinish}
          reset={openSetup} toggleGamePause={toggleGamePause} undo={undo} offerDraw={offerDraw} resign={resign} flip={flip}
          setStepping={setStepping}
        />
      </div>
      <aside className="side-panel">
        {setupOpen&&<NuevaPartida initial={setupDraft()} onStart={startGame} onCancel={()=>setSetupOpen(false)} />}
        <div className="side-sections" hidden={setupOpen}>
        <PestanasPartida activeSection={activeSection} onSelect={setActiveSection} />
        <PanelEntrenamiento
          activeSection={activeSection} trainingBusy={trainingBusy} trainingMessage={trainingMessage} mode={mode}
          turn={pos.turn} humanColor={humanColor} end={end} historyPaused={historyPaused} reviewing={reviewing}
          viewPly={viewPly}
          history={history} review={review} reviewDone={reviewDone} importing={importing} series={series}
          reviewGame={reviewGame} cancelReview={cancelReview} navigate={navigate} san={san}
          puzzleIndex={puzzleIndex} puzzleSolved={puzzleSolved} exercise={exercise} exerciseChecking={exerciseChecking}
          customExercise={customExercise} solvedExercises={solvedExercises} viewPos={viewPos} terminal={terminal}
          setTrainingResultTarget={setTrainingResultTarget} giveHint={giveHint} analyzeVisibleMove={analyzeVisibleMove}
          setPuzzleIndex={setPuzzleIndex} setPuzzleSolved={setPuzzleSolved} setCustomExercise={setCustomExercise}
          setTrainingMessage={setTrainingMessage} startPuzzle={startPuzzle} practicePosition={practicePosition}
        />
        <PanelAnalisis
          activeSection={activeSection} mode={mode} engineName={engineName}
          variantPreview={variantPreview} userLine={userLine} visibleComparison={visibleComparison} end={end}
          importing={importing} promotion={promotion} compareVariations={compareVariations}
          series={series} rematch={rematch} resumeSeries={resumeSeries} pauseSeries={pauseSeries} stopSeries={stopSeries}
          whiteDepth={whiteDepth} blackDepth={blackDepth}
          interGameDelay={interGameDelay} setInterGameDelay={setInterGameDelay} matchSeed={matchSeed} setMatchSeed={setMatchSeed}
          lastSearchStats={lastSearchStats} history={history} formatDuration={formatDuration}
          matchStartedAt={matchStartedAt} totalSearchNodes={totalSearchNodes} totalSearchMs={totalSearchMs}
          copy={copy} pgn={pgn} fen={fen} conservationOpen={conservationOpen} setConservationOpen={setConservationOpen}
          importOpen={importOpen} setImportOpen={setImportOpen} importText={importText} setImportText={setImportText}
          importGame={importGame} sessionOpen={sessionOpen} sessionText={sessionText} setSessionOpen={setSessionOpen}
          prepareSession={prepareSession}
        />
        <PanelHistorial
          activeSection={activeSection} history={history} historyRows={historyRows} viewPly={viewPly}
          reviewing={reviewing} navigate={navigate} copy={copy} pgn={pgn} fen={fen}
          variations={variations} variation={variation} userVariation={userVariation} viewVariation={viewVariation}
          variationLabel={variationLabel} clock={clock} series={series} promoteVariation={promoteVariation}
          deleteVariation={deleteVariation}
        />
        <AnalisisPartida
          history={history} viewPly={viewPly} reviewing={reviewing} historyPaused={historyPaused} status={status}
          navigate={navigate} showCalculation={showCalculation} setShowCalculation={setShowCalculation}
          mainViewPos={mainViewPos} viewPos={viewPos} terminal={terminal} keysFor={keysFor} importing={importing}
          promotion={promotion} san={san} fenFor={fenFor}
          activeComparison={activeComparison} visibleComparison={visibleComparison}
          comparisonUpdating={comparisonUpdating} comparisonLive={comparisonLiveRef.current}
          comparisonStale={comparisonStale} compareVariations={compareVariations} stopComparison={stopComparison}
          freezeComparison={freezeComparison}
          variantPreview={variantPreview} setVariantPreview={setVariantPreview} userLine={userLine}
          previewLine={previewLine} variantKey={variantKey} stepVariant={stepVariant} leaveVariant={leaveVariant}
          selectVariant={selectVariant} previewCalculation={previewCalculation} variantMoveNumber={variantMoveNumber}
          compactRows={compactRows}
          chartRef={chartRef} chartWidth={chartWidth} chartHeight={chartHeight} chartX={chartX} chartY={chartY}
          evaluationPoints={evaluationPoints} evaluationSegments={evaluationSegments} reviewMarks={reviewMarks}
          reviewDone={reviewDone}
          compactMetrics={compactMetrics} compactLine={compactLine} liveAnalysis={liveAnalysis}
          syzygyEligible={syzygyEligible} syzygyFen={syzygyFen} visibleSyzygy={visibleSyzygy}
          probabilityState={probabilityState} probabilityWdl={probabilityWdl} probabilitySource={probabilitySource}
          currentPositionAnalysis={currentPositionAnalysis}
          mode={mode} humanColor={humanColor} engineForColor={engineForColor} whiteElo={whiteElo} blackElo={blackElo}
          whiteDepth={whiteDepth} blackDepth={blackDepth} depth={depth} compactEngine={compactEngine}
          engineName={engineName} liveVariants={liveVariants} toggleLiveVariants={toggleLiveVariants}
        />
        </div>
        <details className="help-details"><summary>Reglas y ayuda</summary><p>Selecciona una pieza y después una casilla marcada. Se admiten enroque, captura al paso, promoción, jaque, mate, ahogado y finales básicos. Las tablas por triple repetición y 50 movimientos se aplican automáticamente. Stockfish se ejecuta localmente con profundidad limitada.</p></details>
      </aside>
    </div>
    {promotion&&<Coronacion
      color={(exploring?viewPos:pos).turn}
      dialogRef={promotionRef}
      onKeyDown={promotionKey}
      onChoose={piece=>playMove(promotion,piece)}
    />}
  </div>
}
