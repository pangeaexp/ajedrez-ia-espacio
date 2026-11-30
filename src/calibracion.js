// Calibración del motor local contra Stockfish con fuerza limitada (UCI_Elo).
// La estimación usa el modelo logístico de Elo: es relativa a la escala UCI_Elo de Stockfish en estas condiciones.

export const CALIBRATION_TARGETS=[1320,1500,1800]
export const CALIBRATION_MAX_PLIES=300

export const expectedScore = (rating,opponent) => 1/(1+10**((opponent-rating)/400))

// Máxima verosimilitud sobre una rejilla de 0 a 3500 e intervalo del 95 % por perfil de verosimilitud (caída de 1,92).
// Con todo derrotas o todo victorias no hay máximo: se devuelve solo la cota superior o inferior.
export const estimateElo = games => {
  const n=games.length
  if(!n)return null
  const score=games.reduce((sum,g)=>sum+g.score,0)
  const logLikelihood=rating=>games.reduce((sum,g)=>{const e=expectedScore(rating,g.opponent);return sum+g.score*Math.log(e)+(1-g.score)*Math.log(1-e)},0)
  const grid=[];for(let r=0;r<=3500;r++)grid.push([r,logLikelihood(r)])
  const bound=score===0?'upper':score===n?'lower':null
  // Sin máximo interior, el supremo de la verosimilitud es 0 (log 1) en el extremo.
  const best=bound?0:Math.max(...grid.map(([,l])=>l))
  const inside=grid.filter(([,l])=>l>=best-1.92).map(([r])=>r)
  const at=bound?null:grid.find(([,l])=>l===best)[0]
  return {games:n,score,elo:at,low:bound==='upper'?null:inside[0],high:bound==='lower'?null:inside[inside.length-1],bound}
}

// Partidas a partir de victorias, tablas y derrotas por rival.
export const gamesFromRecord = record => record.flatMap(({opponent,wins,draws,losses})=>[...Array(wins).fill(1),...Array(draws).fill(0.5),...Array(losses).fill(0)].map(score=>({opponent,score})))

export const formatEstimate = estimate => !estimate?'—':estimate.bound==='upper'?'< '+estimate.high:estimate.bound==='lower'?'> '+estimate.low:'≈ '+estimate.elo+' ('+estimate.low+'–'+estimate.high+')'

// Fuerza medida de un nivel del motor local a partir de los datos guardados, o null.
export const localStrength = (calibration,level) => {
  const record=calibration?.levels?.[level]
  if(!record?.length)return null
  return {...estimateElo(gamesFromRecord(record)),measuredAt:calibration.measuredAt}
}

// Juega una partida de calibración. `moveFor(color)` devuelve una función async (position, keys, history) → jugada.
// Termina por las reglas locales o, al llegar a CALIBRATION_MAX_PLIES, se adjudica como tablas.
export const playCalibrationGame = async ({rules,start,history:opening=[],moveFor,cancelled=()=>false,maxPlies=CALIBRATION_MAX_PLIES}) => {
  const {legal,apply,terminal,positionKey}=rules
  let position=start
  const history=[...opening],keys=history.map(h=>h.keyBefore||positionKey(h.before))
  while(!cancelled()){
    const state=terminal(position,[...keys,positionKey(position)])
    if(state.over)return {result:state.result,text:state.text,plies:history.length,history}
    if(history.length>=maxPlies)return {result:'1/2-1/2',text:'Tablas · adjudicadas al llegar a '+maxPlies+' medios movimientos',plies:history.length,history,adjudicated:true}
    const move=await moveFor(position.turn)(position,[...keys,positionKey(position)],history)
    if(cancelled())break
    if(!move||!legal(position).some(m=>m.from[0]===move.from[0]&&m.from[1]===move.from[1]&&m.to[0]===move.to[0]&&m.to[1]===move.to[1]))throw Error('El motor de '+(position.turn==='w'?'blancas':'negras')+' no devolvió una jugada legal.')
    keys.push(positionKey(position))
    history.push({move,color:position.turn,before:position,keyBefore:positionKey(position)})
    position=apply(position,move,move.promotion||'q')
  }
  return null
}
