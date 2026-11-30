// Tablas Syzygy de hasta cuatro piezas: decodificación y cliente del worker.
export const chessSyzygyEligible = p => p.board.flat().filter(Boolean).length<=4&&!Object.values(p.castle).some(Boolean)
export const chessSyzygyOutcome = wdl => wdl===2?1:wdl===-2?-1:0
export const chessSyzygyLabel = result => {
  if(result.terminal)return result.terminal.text
  const outcome=result.outcome??chessSyzygyOutcome(result.wdl50)
  const winner=outcome===0?null:outcome>0?result.turn:result.turn==='w'?'b':'w'
  return winner?(winner==='w'?'Ganan blancas':'Ganan negras'):result.outcome===0&&chessSyzygyOutcome(result.wdl50)!==0?'Tablas con el historial actual':'Tablas con la regla de 50 movimientos'
}
export const decodeChessSyzygy = (raw,fen) => {
  const turn=fen.split(' ')[1],square=n=>String.fromCharCode(97+n%8)+(1+Math.floor(n/8))
  const unpack=value=>{
    if(!Number.isInteger(value)||value<0||value>=0xffffffff||(value&15)>4)throw Error('Respuesta Syzygy inválida.')
    const promotion=['','q','r','b','n'][(value>>>16)&7]
    if(promotion===undefined)throw Error('Promoción Syzygy inválida.')
    return {uci:square((value>>>10)&63)+square((value>>>4)&63)+promotion,wdl50:(value&15)-2,dtz:value>>>20}
  }
  if(!raw||![-2,-1,0,1,2].includes(raw.wdl)||!Array.isArray(raw.moves)||raw.moves.length>192)throw Error('Respuesta Syzygy incompleta.')
  const root=unpack(raw.root),moves=raw.moves.map(unpack)
  // Fathom uses root=4 for checkmate and root=2 for stalemate. These are
  // sentinels, not a winning a1a1 move for the side whose turn it is.
  const mate=!moves.length&&raw.root===4&&raw.wdl===-2
  const stalemate=!moves.length&&raw.root===2&&raw.wdl===0
  if(!moves.length&&!mate&&!stalemate)throw Error('Respuesta Syzygy sin jugadas ni final válido.')
  const terminal=mate?{over:true,result:turn==='w'?'0-1':'1-0',text:turn==='w'?'Jaque mate · ganan negras':'Jaque mate · ganan blancas'}:stalemate?{over:true,result:'1/2-1/2',text:'Tablas · ahogado'}:null
  return {source:'syzygy',fen,turn,wdl:raw.wdl,wdl50:mate?-2:root.wdl50,whiteWdl:raw.wdl*(turn==='w'?1:-1),dtz:terminal?0:root.dtz*(raw.wdl<0?-1:1),bestUci:terminal?null:root.uci,moves,...(terminal?{terminal}:{})}
}
export function createSyzygyClient({makeWorker,loadAssets,setTimer=setTimeout,clearTimer=clearTimeout}) {
  let worker=null,ready=null,next=0,disposed=false,generation=0,rejectBoot=null,bootTimer=null
  const pending=new Map(),cache=new Map(),inflight=new Map()
  const fail=error=>{
    generation++;worker?.terminate();worker=null;ready=null
    clearTimer(bootTimer);bootTimer=null
    const reject=rejectBoot;rejectBoot=null;reject?.(error)
    for(const job of pending.values()){clearTimer(job.timer);job.reject(error)}
    pending.clear();inflight.clear()
  }
  const request=data=>new Promise((resolve,reject)=>{
    const id=++next,timer=setTimer(()=>fail(Error('La consulta Syzygy agotó el tiempo de espera.')),30000)
    pending.set(id,{resolve,reject,timer})
    try{worker.postMessage({...data,id})}catch(error){fail(error)}
  })
  const boot=()=>{
    if(ready)return ready
    const ticket=generation
    const aborted=new Promise((_,reject)=>{rejectBoot=reject})
    bootTimer=setTimer(()=>fail(Error('El lector Syzygy agotó el tiempo de inicio.')),30000)
    ready=Promise.race([(async()=>{
      const assets=await loadAssets()
      if(disposed||ticket!==generation)throw Error('Lector Syzygy cerrado.')
      worker=makeWorker(assets.source)
      worker.onmessage=({data})=>{
        if(ticket!==generation)return
        const job=pending.get(data.id);if(!job)return
        pending.delete(data.id);clearTimer(job.timer)
        if(data.error)job.reject(Error(data.error));else job.resolve(data.result)
      }
      worker.onerror=()=>{if(ticket===generation)fail(Error('Falló el worker Syzygy local.'))}
      await request({type:'init',tables:assets.tables,manifest:assets.manifest})
    })(),aborted]).then(()=>{if(ticket===generation){clearTimer(bootTimer);bootTimer=null;rejectBoot=null}}).catch(error=>{if(ticket===generation)fail(error);throw error})
    return ready
  }
  return {
    probe(fen){
      if(disposed)return Promise.reject(Error('Lector Syzygy cerrado.'))
      if(cache.has(fen))return Promise.resolve(cache.get(fen))
      if(inflight.has(fen))return inflight.get(fen)
      const ticket=generation
      const job=(async()=>{
        await boot()
        if(disposed||ticket!==generation)throw Error('Consulta Syzygy de un lector anterior.')
        const raw=await request({type:'probe',fen})
        if(disposed||ticket!==generation)throw Error('Consulta Syzygy de un lector anterior.')
        const result=decodeChessSyzygy(raw,fen)
        cache.set(fen,result);if(cache.size>64)cache.delete(cache.keys().next().value)
        return result
      })().finally(()=>{if(inflight.get(fen)===job)inflight.delete(fen)})
      inflight.set(fen,job);return job
    },
    dispose(){disposed=true;fail(Error('Lector Syzygy cerrado.'));cache.clear()}
  }
}
