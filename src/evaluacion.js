// Presentación de evaluaciones, WDL, Elo y métricas de búsqueda.
export const chessEvaluationLabel = evaluation => {
  if(!evaluation)return 'Evaluación no disponible'
  const prefix=evaluation.bound==='lowerbound'?'≥ ':evaluation.bound==='upperbound'?'≤ ':''
  if(evaluation.type==='mate')return prefix+(evaluation.winner==='w'?'Blancas':'Negras')+(evaluation.value===0?' han dado mate':' dan mate en '+Math.abs(evaluation.value))
  const value=evaluation.value/100
  return prefix+(value>0?'+':'')+value.toFixed(2)+' · '+(value===0?'Equilibrio':value>0?'Ventaja de blancas':'Ventaja de negras')
}

export const chessChartValue = evaluation => evaluation.type==='mate'?(evaluation.winner==='w'?6.5:-6.5):Math.max(-5,Math.min(5,evaluation.value/100))

export const validChessElo = value => value===null||Number.isInteger(value)&&value>=1320&&value<=3190
export const chessWdlPercent = value => (value/10).toFixed(1).replace('.',',')+' %'
// `measured`: estimación de calibración del motor local para ese nivel (src/calibracion.js), o null.
export const chessStrengthSummary = (engine,depth,targetElo=null,measured=null) => ({
  state:engine==='stockfish'&&targetElo!==null?'configured':'uncalibrated',
  configured:engine==='stockfish'&&targetElo!==null?'Objetivo '+targetElo+' Elo de Stockfish':'Sin objetivo Elo',
  measured,
  depth:engine==='stockfish'?[6,9,12][depth-1]:depth
})

export const chessCompactScore = evaluation => {
  if(!evaluation)return '—'
  const bound=evaluation.bound==='lowerbound'?'≥':evaluation.bound==='upperbound'?'≤':''
  return bound+(evaluation.type==='mate'?(evaluation.winner==='w'?'+M':'−M')+Math.abs(evaluation.value):(evaluation.value>0?'+':'')+(evaluation.value/100).toFixed(2))
}
export const chessCompactNumber = value => !Number.isFinite(value)?'—':value>=1000000?(value/1000000).toFixed(1)+'M':value>=1000?(value/1000).toFixed(1)+'k':String(Math.round(value))
