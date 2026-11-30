// Cliente de Stockfish (UCI en worker) y lectura de líneas `info`.
import { validChessElo } from './evaluacion.js'

export function createStockfishClient({loadAssets,makeWorker,setTimer,clearTimer,setPoll,clearPoll}) {
  let worker=null,phase='idle',active=null,queue=[],disposed=false,generation=0,gameToken=null,bootTimer=null,drainTimer=null,unavailable=null
  const settle=(job,error,value=null)=>{
    if(job.done)return
    job.done=true;clearTimer(job.deadline);clearPoll(job.poll)
    if(error)job.reject(error);else job.resolve(value)
  }
  const dropWorker=()=>{
    generation++;clearTimer(bootTimer);clearTimer(drainTimer);bootTimer=null;drainTimer=null
    if(worker){worker.onmessage=null;worker.onerror=null;worker.terminate()}
    worker=null;phase='idle';gameToken=null
  }
  const fail=error=>{
    // A failed start (blocked worker or WASM, as in a browser web link) is remembered: later searches reject at once instead of waiting again.
    if(phase==='loading'||phase==='uci'||phase==='initializing')error=unavailable=Error('Stockfish no pudo iniciarse en esta página y no se volverá a intentar hasta recargarla. '+String(error?.message||error))
    const jobs=[...(active?[active]:[]),...queue];active=null;queue=[];dropWorker()
    for(const job of jobs)settle(job,error)
  }
  const send=command=>worker.postMessage(command)
  const release=()=>{clearTimer(drainTimer);drainTimer=null;active=null;phase='idle';pump()}
  const cancel=job=>{
    if(job.done)return
    settle(job,null)
    if(job!==active){queue=queue.filter(j=>j!==job);return}
    if(phase==='searching'||phase==='preparing'){
      // Never reuse the channel until cancelled responses and readyok drain.
      drainTimer=setTimer(()=>{active=null;dropWorker();pump()},2000)
      if(phase==='searching'){phase='stopping';try{send('stop')}catch(error){fail(error)}}
    }
    // A cancellation during the pre-search readiness barrier drains its readyok.
  }
  const boot=()=>{
    phase='loading';const ticket=++generation
    bootTimer=setTimer(()=>fail(Error('Stockfish superó el límite de 20 segundos al iniciar.')),20000)
    ;(async()=>{
      try{
        const assets=await loadAssets()
        if(disposed||ticket!==generation)return
        worker=makeWorker(assets.sourceUrl+'#'+encodeURIComponent(assets.wasmUrl));phase='uci'
        worker.onerror=event=>{if(ticket===generation)fail(Error('El worker de Stockfish falló: '+(event.message||'error de ejecución')))}
        worker.onmessage=event=>{
          if(disposed||ticket!==generation)return
          const line=String(event.data||'')
          try{
            if(line==='uciok'&&phase==='uci'){
              phase='initializing';send('setoption name Threads value 1');send('setoption name Hash value 32');send('setoption name UCI_ShowWDL value true');send('isready')
            }else if(line==='readyok'){
              if(phase==='initializing'){clearTimer(bootTimer);bootTimer=null;phase='idle';pump()}
              else if(phase==='draining')release()
              else if(phase==='preparing'){
                if(active.done||active.cancelled()){settle(active,null);release();return}
                phase='searching';send('setoption name UCI_LimitStrength value '+(active.targetElo===null?'false':'true'));if(active.targetElo!==null)send('setoption name UCI_Elo value '+active.targetElo);send('setoption name MultiPV value '+active.multiPV);send(active.position);send(active.infinite?'go infinite':'go depth '+active.depth+(active.clock?' wtime '+Math.round(active.clock.wtime)+' btime '+Math.round(active.clock.btime)+' winc '+active.clock.winc+' binc '+active.clock.binc:''))
              }
            }else if(line.startsWith('bestmove ')){
              if(phase==='stopping'){phase='draining';send('isready')}
              else if(phase==='searching'){
                const job=active
                if(job.cancelled())settle(job,null);else settle(job,null,line.split(/\s+/)[1])
                release()
              }
            }else if(phase==='searching'&&!active.done&&!active.cancelled()){
              const info=line.match(/^info .*?\bnodes (\d+)/),depth=line.match(/\bdepth (\d+)/)
              if(info)active.onInfo(depth?Number(depth[1]):null,Number(info[1]))
              active.onAnalysis(line)
            }
          }catch(error){fail(error)}
        }
        send('uci')
      }catch(error){if(ticket===generation&&!disposed)fail(error)}
    })()
  }
  const pump=()=>{
    if(disposed||phase!=='idle')return
    queue=queue.filter(job=>{if(job.cancelled())settle(job,null);return !job.done})
    if(!queue.length)return
    if(!worker){boot();return}
    active=queue.shift();phase='preparing'
    try{
      if(gameToken!==active.gameToken){send('ucinewgame');gameToken=active.gameToken}
      send('isready')
    }catch(error){fail(error)}
  }
  return {
    // `clock` (opcional): {wtime,btime,winc,binc} en milisegundos para que Stockfish gestione su tiempo.
    search({position,depth,gameToken,cancelled,multiPV=1,targetElo=null,infinite=false,clock=null,onInfo=()=>{},onAnalysis=()=>{}}){
      if(disposed||cancelled())return Promise.resolve(null)
      if(unavailable)return Promise.reject(unavailable)
      if(!validChessElo(targetElo))return Promise.reject(Error('Objetivo Elo inválido.'))
      return new Promise((resolve,reject)=>{
        const job={position,depth,gameToken,cancelled,targetElo,infinite,clock,multiPV:Math.max(1,Math.min(3,multiPV)),onInfo,onAnalysis,resolve,reject,done:false,deadline:null,poll:null}
        if(!infinite)job.deadline=setTimer(()=>{
          const error=Error('Stockfish superó el límite de 60 segundos.')
          if(job===active||phase==='loading'||phase==='uci'||phase==='initializing')fail(error)
          else{queue=queue.filter(j=>j!==job);settle(job,error)}
        },60000)
        job.poll=setPoll(()=>{if(cancelled())cancel(job)},40)
        queue.push(job);pump()
      })
    },
    cancel(){for(const job of [...queue,...(active?[active]:[])])cancel(job)},
    cancelCancelled(){for(const job of [...queue,...(active?[active]:[])])if(job.cancelled())cancel(job)},
    invalidate:fail,
    dispose(){
      disposed=true;for(const job of [...queue,...(active?[active]:[])])settle(job,null)
      queue=[];active=null;dropWorker()
    }
  }
}

export const parseChessSearchInfo = (line,turn,maxPV=1) => {
  const rank=Number(line.match(/\bmultipv (\d+)/)?.[1]||1)
  if(!/^info\s/.test(line)||rank<1||rank>maxPV)return null
  const number=name=>{const m=line.match(new RegExp('\\b'+name+' (\\d+)'));return m?Number(m[1]):null}
  const score=line.match(/\bscore (cp|mate) (-?\d+)(?: (lowerbound|upperbound))?/)
  let evaluation=null
  if(score){
    const sign=turn==='w'?1:-1,bound=score[3]||'exact'
    evaluation={type:score[1],value:Number(score[2])*sign,bound:sign===-1?(bound==='lowerbound'?'upperbound':bound==='upperbound'?'lowerbound':bound):bound}
    if(score[1]==='mate')evaluation.winner=Number(score[2])>0?turn:(turn==='w'?'b':'w')
  }
  const values=line.match(/\bwdl (\d+) (\d+) (\d+)(?=\s|$)/)?.slice(1).map(Number)
  const valid=values&&values.every(n=>Number.isInteger(n)&&n>=0&&n<=1000)&&values.reduce((a,b)=>a+b,0)===1000
  const wdl=valid?{whiteWin:values[turn==='w'?0:2],draw:values[1],blackWin:values[turn==='w'?2:0]}:null
  return {wdl,rank,depth:number('depth'),seldepth:number('seldepth'),nodes:number('nodes'),nps:number('nps'),engineTimeMs:number('time'),evaluation}
}
