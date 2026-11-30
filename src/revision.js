// Revisión de la partida: probabilidad de victoria, clasificación de jugadas y precisión por color.
// Las evaluaciones son desde blancas: {type:'cp', value} en centipeones o {type:'mate', winner}.

// Umbrales de pérdida en puntos de probabilidad de victoria (0–100) de quien mueve.
export const REVIEW_THRESHOLDS = {inaccuracy:10, mistake:20, blunder:30}
export const REVIEW_SYMBOLS = {inaccuracy:'?!', mistake:'?', blunder:'??'}
export const REVIEW_LABELS = {inaccuracy:'Imprecisión', mistake:'Error', blunder:'Error grave'}

// Probabilidad de victoria de blancas a partir de centipeones, con una curva logística.
// El coeficiente es el que publica Lichess para su modelo de precisión; aquí es una estimación local.
export const whiteWinPercent = evaluation => {
  if(!evaluation)return null
  if(evaluation.type==='mate')return evaluation.winner==='w'?100:0
  const cp=Math.max(-1000,Math.min(1000,evaluation.value))
  return 50+50*(2/(1+Math.exp(-0.00368208*cp))-1)
}

export const moveAccuracy = loss => Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*loss)-3.1669))

export const classifyLoss = loss => loss>=REVIEW_THRESHOLDS.blunder?'blunder':loss>=REVIEW_THRESHOLDS.mistake?'mistake':loss>=REVIEW_THRESHOLDS.inaccuracy?'inaccuracy':null

// `evaluations[i]` evalúa la posición antes de la jugada i; `evaluations[entries.length]`, la final.
// Una jugada sin evaluación antes o después queda sin clasificar y no cuenta en la precisión.
export const reviewMoves = (entries,evaluations) => {
  const moves=entries.map((entry,ply)=>{
    const before=whiteWinPercent(evaluations[ply]),after=whiteWinPercent(evaluations[ply+1])
    if(before===null||after===null)return {ply,color:entry.color,loss:null,accuracy:null,classification:null}
    const loss=Math.max(0,entry.color==='w'?before-after:after-before)
    return {ply,color:entry.color,loss,accuracy:moveAccuracy(loss),classification:classifyLoss(loss)}
  })
  const summary=Object.fromEntries(['w','b'].map(color=>{
    const own=moves.filter(m=>m.color===color&&m.accuracy!==null)
    const count=kind=>own.filter(m=>m.classification===kind).length
    return [color,{moves:own.length,accuracy:own.length?own.reduce((sum,m)=>sum+m.accuracy,0)/own.length:null,inaccuracy:count('inaccuracy'),mistake:count('mistake'),blunder:count('blunder')}]
  }))
  return {moves,summary}
}
