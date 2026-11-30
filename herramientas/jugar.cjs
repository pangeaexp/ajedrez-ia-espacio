#!/usr/bin/env node
// Herramienta para jugar por correspondencia desde la línea de órdenes.
// La usa el agente de cada jugador (o la propia persona) dentro de su copia del Space.
//
//   node herramientas/jugar.cjs estado
//   node herramientas/jugar.cjs blancas e4 [--nombre "Ana"]
//   node herramientas/jugar.cjs negras Cf6
//   node herramientas/jugar.cjs blancas abandonar | detener | ofrecer-tablas | aceptar-tablas
//   (detener: termina sin resultado y muestra los comentarios del agente)
//   node herramientas/jugar.cjs nueva            (archiva la partida y empieza otra)
//   node herramientas/jugar.cjs negras motor [--nivel rapida|media|profunda] [--semilla texto]
//   node herramientas/jugar.cjs turno negras     (código 0: te toca · 3: esperando · 4: terminada · 1: problema)
//
// Asiento ocupado por un agente de IA (persona contra agente):
//   node herramientas/jugar.cjs negras declarar --agente Claude --modo B   (antes de su primera jugada)
//   node herramientas/jugar.cjs negras posicion  (FEN, tablero y jugadas legales; no escribe nada)
//   node herramientas/jugar.cjs negras Cf6 --agente Claude [--modo B] [--comentario "Desarrollo y presiono e4"]
// En los modos A y B el agente no puede usar «motor».
//
// Solo escribe el archivo del color que juega. Después hay que publicar el Space
// para que la jugada llegue al rival.
const fs=require('node:fs'),path=require('node:path')
const {cargarSala,raiz}=require('./cargar.cjs')
const sala=cargarSala()

async function main(argv,{base=raiz,ahora=new Date().toISOString(),log=console.log}={}){
  const dir=path.join(base,'partida'),ruta=color=>path.join(dir,color+'.json')
  const leer=color=>fs.existsSync(ruta(color))?JSON.parse(fs.readFileSync(ruta(color),'utf8')):sala.archivoVacio(color)
  const escribir=(color,datos)=>{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(ruta(color),JSON.stringify(datos,null,2)+'\n')}
  const args=[...argv]
  const opcion=clave=>{const i=args.indexOf(clave);return i>=0?args.splice(i,2)[1]??'':null}
  const nombre=opcion('--nombre'),nivel=opcion('--nivel')||'media',semilla=opcion('--semilla')||'piloto'
  const modelo=opcion('--agente'),modo=(opcion('--modo')||'B').toUpperCase(),comentario=opcion('--comentario')
  const [orden,...resto]=args
  const mostrar=()=>{
    const e=sala.reconstruir(leer('blancas'),leer('negras'))
    log(sala.pgn(e).trim())
    log('')
    log(tablero(e.pos))
    if(e.errores.length)log('\nProblemas: '+e.errores.join(' '))
    else if(e.fin)log('\nFin: '+e.fin.texto+' ('+e.fin.resultado+')')
    else log('\nTurno: '+sala.COLOR_NOMBRE[e.turno]+e.ofertas.map(o=>' · las '+sala.COLOR_NOMBRE[o.color]+' ofrecen tablas').join(''))
    return e
  }
  if(!orden||orden==='estado'){mostrar();return 0}
  if(orden==='nueva'){
    const sello=ahora.replace(/[:.]/g,'-'),archivo=path.join(base,'archivo','partida-'+sello)
    const empezada=['blancas','negras'].some(c=>sala.empezada(leer(c)))
    if(empezada){fs.mkdirSync(path.dirname(archivo),{recursive:true});fs.renameSync(dir,archivo);log('Partida anterior archivada en archivo/partida-'+sello+'/')}
    escribir('blancas',sala.archivoVacio('blancas'));escribir('negras',sala.archivoVacio('negras'))
    log('Nueva partida preparada. Publica el Space para que el rival la reciba.');return 0
  }
  if(orden==='turno'){
    const c=sala.COLOR_LETRA[resto[0]]
    if(!c){log('Indica el color: turno blancas o turno negras.');return 2}
    const e=sala.reconstruir(leer('blancas'),leer('negras'))
    if(e.errores.length){log('Problema: '+e.errores.join(' '));return 1}
    if(e.fin){log('Terminada: '+e.fin.texto+' ('+e.fin.resultado+')');return 4}
    if(e.turno===c){log('Te toca con '+resto[0]+'. Medias jugadas hechas: '+e.jugadas.length+'.');return 0}
    log('Esperando a las '+sala.COLOR_NOMBRE[e.turno]+'. Medias jugadas hechas: '+e.jugadas.length+'.');return 3
  }
  if(!(orden in sala.COLOR_LETRA)){log('Orden desconocida: '+orden+'. Usa estado, turno, nueva, blancas o negras.');return 2}
  const accion=resto.join(' ').trim()
  if(accion==='posicion'){
    const e=sala.reconstruir(leer('blancas'),leer('negras'))
    if(e.errores.length){log('Problema: '+e.errores.join(' '));return 1}
    const p=sala.posicionAgente(e)
    log(sala.pgn(e).trim()+'\n')
    log(tablero(e.pos)+'\n')
    log('FEN: '+p.fen)
    if(p.fin){log('Terminada: '+p.fin.texto+' ('+p.fin.resultado+')');return 4}
    if(e.turno!==sala.COLOR_LETRA[orden]){log('No es tu turno: juegan las '+p.turno+'.');return 3}
    log('Juegan las '+p.turno+(p.jaque?', en jaque':'')+(p.ultima?'. Última jugada del rival: '+p.ultima:'')+'.')
    if(e.ofertas.some(o=>o.color!==sala.COLOR_LETRA[orden]))log('El rival ofrece tablas: puedes «aceptar-tablas» o jugar (la oferta caduca).')
    log('Jugadas legales ('+p.legales.length+'): '+p.legales.map(m=>m.ambigua?m.san+'('+m.uci+')':m.san).join(' '))
    if(p.legales.some(m=>m.ambigua))log('Las marcadas con UCI son ambiguas en SAN («R» es rey en español y torre en inglés): juégalas con la UCI.')
    const capturas=p.legales.filter(m=>m.captura).map(m=>m.san),jaques=p.legales.filter(m=>m.jaque).map(m=>m.san)
    log('Capturas: '+(capturas.join(' ')||'ninguna')+' · Jaques: '+(jaques.join(' ')||'ninguno'))
    return 0
  }
  if(!accion){log('Falta la jugada o la acción para las '+orden+'.');return 2}
  try{
    let jugada=accion,quien=nombre
    const declarado=leer(orden).agente
    if(accion==='motor'&&(modelo&&modo!=='C'||declarado&&declarado.modo!=='C'))throw Error('Este asiento es de un agente en modo '+(declarado?.modo||modo)+': no puede jugar la jugada del motor.')
    if(accion==='motor'){
      const e=sala.reconstruir(leer('blancas'),leer('negras'))
      if(!e.errores.length&&!e.fin&&e.turno!==sala.COLOR_LETRA[orden])throw Error('No es el turno de las '+orden+'. Espera la jugada de las '+sala.COLOR_NOMBRE[e.turno]+' (puede que aún no se haya sincronizado).')
      jugada=await sala.jugadaMotor(e,nivel,semilla)
      if(quien===null&&!leer(orden).jugador)quien='Motor local · '+(sala.NIVEL_NOMBRE[nivel]||nivel)
      const enPos=sala.reconstruir(leer('blancas'),leer('negras')).pos
      log('El motor ('+nivel+') elige '+sala.sanEs(sala.san(enPos,sala.buscarJugada(enPos,jugada)))+' ('+jugada+').')
    }
    const nuevo=sala.actuar(leer('blancas'),leer('negras'),orden,jugada,ahora,quien,{comentario,agente:modelo?{modelo,modo}:null})
    escribir(orden,nuevo)
  }catch(error){log('No se ha escrito nada. '+error.message);return 1}
  log('Escrito partida/'+orden+'.json. Publica el Space para enviar la jugada.\n')
  mostrar()
  return 0
}

function tablero(pos){
  const filas=pos.board.map((fila,r)=>(8-r)+' '+fila.map(p=>p||'·').join(' '))
  return [...filas,'  a b c d e f g h'].join('\n')
}

if(require.main===module)main(process.argv.slice(2)).then(codigo=>{process.exitCode=codigo})
module.exports={main}
