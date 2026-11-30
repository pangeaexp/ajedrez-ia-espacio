#!/usr/bin/env node
// Espera a que le toque a un color y termina en ese momento: es el aviso automático del turno.
//
//   node herramientas/esperar.cjs negras --carpeta "/ruta/a/la/copia/del/Space" [--cada 5] [--max 7200]
//
// Kunobi no despierta a un agente cuando cambia un archivo. En cambio, un agente puede lanzar
// esta orden en segundo plano después de publicar su jugada: cuando termina, el agente recibe
// el aviso y juega. Debe vigilar la copia sincronizada del Space (la carpeta principal), no
// la carpeta de trabajo de `spaces__join`, que no recibe las jugadas del rival.
//
// Códigos de salida, los mismos que `jugar.cjs turno`, más uno:
//   0 te toca · 4 terminada · 1 problema en la partida · 2 uso incorrecto · 5 tiempo agotado
const path=require('node:path')
const {main:jugar}=require('./jugar.cjs')

const espera=ms=>new Promise(r=>setTimeout(r,ms))

async function esperar(argv,{log=console.log,dormir=espera,ahora=()=>Date.now()}={}){
  const args=[...argv]
  const opcion=clave=>{const i=args.indexOf(clave);return i>=0?args.splice(i,2)[1]??'':null}
  const carpeta=opcion('--carpeta'),cada=Number(opcion('--cada')??5),max=Number(opcion('--max')??7200)
  const [color]=args
  if(!['blancas','negras'].includes(color)||!carpeta||!(cada>0)||!(max>0)){
    log('Uso: esperar.cjs blancas|negras --carpeta <copia sincronizada del Space> [--cada segundos] [--max segundos]')
    return 2
  }
  const base=path.resolve(carpeta),inicio=ahora()
  for(let intento=0;;intento++){
    const lineas=[]
    const codigo=await jugar(['turno',color],{base,log:l=>lineas.push(l)})
    if(codigo!==3){
      if(codigo===0){
        const estado=[];await jugar(['estado'],{base,log:l=>estado.push(l)})
        const pgn=estado.join('\n').split('\n\n')[1]||''
        log('Te toca con '+color+'. Partida: '+pgn.trim())
      }else log(lineas.join('\n'))
      return codigo
    }
    if(ahora()-inicio>=max*1000){log('Tiempo agotado tras '+max+' s sin cambios. '+lineas.join(' '));return 5}
    if(intento===0)log('Esperando a que le toque a las '+color+' (comprobación cada '+cada+' s, como mucho '+max+' s)…')
    await dormir(cada*1000)
  }
}

if(require.main===module)esperar(process.argv.slice(2)).then(codigo=>{process.exitCode=codigo})
module.exports={esperar}
