// Sala de correspondencia: reconstruye una partida a partir de dos archivos,
// uno por color, y prepara la siguiente versión del archivo de quien juega.
// Cada archivo tiene un solo autor, así la sincronización del Space nunca
// mezcla ediciones de dos personas en el mismo archivo.
//
// Formato 2: cada archivo es una lista de acciones de solo añadir. Cada acción lleva
// `tras`, el número de medias jugadas que su autor había visto al hacerla:
//   {tipo:'jugada', uci, tras, vista, t, comentario?} · {tipo:'abandonar'|'detener'|'ofrecer-tablas'|'aceptar-tablas', tras, vista, t}
// `vista` es la UCI de la última jugada que veía su autor (se omite con tras 0): ata la acción
// a una posición concreta, no solo a un número de jugadas.
// Como las dos copias se sincronizan con retraso, las acciones de los dos colores pueden
// cruzarse. Tres reglas generales lo resuelven, en lugar de casos sueltos:
//   1. Partida terminada en la media jugada F: toda acción con tras ≥ F se ignora (cruzada).
//   2. Partida abierta con L medias jugadas: una acción con tras > L aún no tiene la
//      jugada que la precede (falta sincronizar): queda pendiente, sin error.
//   3. Solo es error lo incoherente con el pasado: una jugada ilegal, fuera de orden o de
//      quien no tenía el turno, una acción hecha viendo otra partida (vista distinta), o un
//      archivo mal formado. Ofrecer y aceptar tablas solo tienen efecto juntos: sueltos, no
//      cambian nada.
// Además, actuar nunca escribe una acción anterior a las que ya tiene el propio archivo.
// Los archivos del formato 1 (un campo por acción) se leen convirtiéndolos al formato 2.
import { createLocalEngine } from './motor.js'
import { uciToLegalMove, normalizeSan, parseChessFen } from './tablero.js'

export const FORMATO = 'ajedrez-correspondencia-2'
export const FORMATO_1 = 'ajedrez-correspondencia-1'
export const INICIO = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
export const COLOR_NOMBRE = {w:'blancas',b:'negras'}
export const COLOR_LETRA = {blancas:'w',negras:'b'}
export const TIPOS = ['jugada','abandonar','detener','ofrecer-tablas','aceptar-tablas']

const reglas = createLocalEngine({depth:1})
const {legal,apply,san,sq,terminal,positionKey,inCheck} = reglas
export {legal,apply,san,sq,inCheck}

export const uciDe = m => sq(m.from)+sq(m.to)+(m.promote?(m.promotion||'q'):'')

// Asiento ocupado por un agente de IA conversacional (no un motor). El modo se declara
// en el archivo y no cambia durante la partida.
export const MODOS = {A:'decide sin motor ni ayudas',B:'decide sin motor, con la lista de jugadas legales',C:'elige entre las candidatas de un motor'}
export const COMENTARIO_MAX = 280
export const nombreAgente = a => a ? a.modelo+' · agente, modo '+a.modo : ''

export const archivoVacio = color => ({formato:FORMATO,color,jugador:'',acciones:[]})

const marca = v => v!==null&&v!==undefined
const marcaValida = v => v&&typeof v==='object'&&Number.isInteger(v.tras)&&v.tras>=0&&typeof v.t==='string'
const comentarioValido = c => c===undefined||(typeof c==='string'&&c.length<=COMENTARIO_MAX)

// Comprueba la forma de un archivo (formato 1 o 2). Devuelve una lista de problemas.
export function problemasArchivo(archivo,color) {
  const p=[]
  if(!archivo||typeof archivo!=='object'||Array.isArray(archivo))return ['El archivo de '+color+' no es un objeto JSON.']
  if(archivo.color!==color)p.push('El archivo de '+color+' dice ser de '+String(archivo.color)+'.')
  const a=archivo.agente
  if(marca(a)&&(typeof a!=='object'||typeof a.modelo!=='string'||!a.modelo||!(a.modo in MODOS)))p.push('El campo agente de '+color+' debe ser null o {modelo, modo} con modo A, B o C.')
  if(archivo.formato===FORMATO_1){
    if(!Array.isArray(archivo.jugadas))p.push('El archivo de '+color+' no tiene una lista de jugadas.')
    else archivo.jugadas.forEach((j,i)=>{
      if(!j||typeof j.uci!=='string'||typeof j.t!=='string')p.push('La jugada '+(i+1)+' de '+color+' no tiene uci y t.')
      else if(!comentarioValido(j.comentario))p.push('El comentario de la jugada '+(i+1)+' de '+color+' debe ser texto de hasta '+COMENTARIO_MAX+' caracteres.')
    })
    for(const campo of ['abandona','ofreceTablas','aceptaTablas','detiene'])if(marca(archivo[campo])&&!marcaValida(archivo[campo]))p.push('El campo '+campo+' de '+color+' debe ser null o {tras, t}.')
    const prev=archivo.ofertasAnteriores
    if(marca(prev)&&(!Array.isArray(prev)||!prev.every(marcaValida)))p.push('El campo ofertasAnteriores de '+color+' debe ser una lista de {tras, t}.')
    return p
  }
  if(archivo.formato!==FORMATO)return [...p,'El archivo de '+color+' no tiene el formato '+FORMATO+'.']
  if(!Array.isArray(archivo.acciones))return [...p,'El archivo de '+color+' no tiene una lista de acciones.']
  let anterior=0
  archivo.acciones.forEach((x,i)=>{
    const n='La acción '+(i+1)+' de '+color
    if(!x||!TIPOS.includes(x.tipo)||!marcaValida(x))return p.push(n+' debe tener tipo ('+TIPOS.join(', ')+'), tras y t.')
    if(x.tipo==='jugada'&&typeof x.uci!=='string')p.push(n+' es una jugada sin uci.')
    if(x.tras>0&&typeof x.vista!=='string')p.push(n+' no indica la última jugada que veía (vista).')
    if(!comentarioValido(x.comentario))p.push(n+' tiene un comentario de más de '+COMENTARIO_MAX+' caracteres.')
    // Su autor solo ve avanzar la partida: tras nunca disminuye.
    if(x.tras<anterior)p.push(n+' retrocede (tras '+x.tras+' después de '+anterior+').')
    anterior=Math.max(anterior,x.tras)
  })
  return p
}

// Acciones de un archivo válido, en el formato 2. Convierte el formato 1: la jugada k de un
// color se hizo tras 2k medias jugadas (o 2k+1 si ese color no empieza).
export function accionesDe(archivo,color,inicio=INICIO) {
  if(archivo.formato!==FORMATO_1)return archivo.acciones
  const desfase=(inicio.split(' ')[1]==='w')===(color==='blancas')?0:1
  const acciones=archivo.jugadas.map((j,k)=>({tipo:'jugada',uci:j.uci,tras:2*k+desfase,t:j.t,...(j.comentario?{comentario:j.comentario}:{})}))
  const marcas=[['ofrecer-tablas',...(archivo.ofertasAnteriores||[]),archivo.ofreceTablas],['aceptar-tablas',archivo.aceptaTablas],['abandonar',archivo.abandona],['detener',archivo.detiene]]
  for(const [tipo,...vs] of marcas)for(const v of vs)if(marca(v))acciones.push({tipo,tras:v.tras,t:v.t})
  // A igual tras, las acciones sin jugada van antes: se hicieron viendo la misma posición.
  return acciones.map((x,i)=>[x,i]).sort((a,b)=>a[0].tras-b[0].tras||(a[0].tipo==='jugada')-(b[0].tipo==='jugada')||a[1]-b[1]).map(([x])=>x)
}

const CIERRES = {abandonar:'abandono',detener:'detenida'}

// Reconstruye la partida. Nunca lanza: los problemas se devuelven en `errores`
// y la partida se detiene en la última posición válida.
export function reconstruir(blancas,negras,inicio=INICIO) {
  const archivos={w:blancas,b:negras},errores=[]
  for(const c of ['w','b'])errores.push(...problemasArchivo(archivos[c],COLOR_NOMBRE[c]))
  let pos=parseChessFen(inicio)
  const keys=[positionKey(pos)],jugadas=[]
  const base={inicio,jugadores:{w:blancas?.jugador||'',b:negras?.jugador||''},agentes:{w:blancas?.agente||null,b:negras?.agente||null}}
  if(errores.length)return {...base,pos,jugadas,turno:pos.turn,fin:null,errores,ofertas:[],ignoradas:0,pendientes:0}
  const acc={w:accionesDe(blancas,'blancas',inicio),b:accionesDe(negras,'negras',inicio)}
  const usadas=new Set(),otro=c=>c==='w'?'b':'w'
  const en=(c,tipo,tras)=>acc[c].find(x=>x.tipo===tipo&&x.tras===tras)
  const jugadasDe={w:acc.w.filter(x=>x.tipo==='jugada'),b:acc.b.filter(x=>x.tipo==='jugada')},leidas={w:0,b:0}
  // Los turnos se alternan: la jugada k de un color se hace siempre tras 2k (o 2k+1) medias jugadas.
  for(const c of ['w','b']){
    const desfase=inicio.split(' ')[1]===c?0:1,mal=jugadasDe[c].findIndex((x,k)=>x.tras!==2*k+desfase)
    if(mal>=0)errores.push('La jugada '+(mal+1)+' de '+COLOR_NOMBRE[c]+' ('+jugadasDe[c][mal].uci+') dice hacerse tras '+jugadasDe[c][mal].tras+' medias jugadas; le corresponde '+(2*mal+desfase)+'.')
  }
  if(errores.length)return {...base,pos,jugadas,turno:pos.turn,fin:null,errores,ofertas:[],ignoradas:0,pendientes:0}
  // Una acción con vista solo vale si su autor veía la misma partida.
  const coherente=x=>x.vista===undefined||x.tras===0||jugadas[x.tras-1]?.uci===x.vista
  const incoherente=(c,x)=>errores.push('La acción «'+(x.tipo==='jugada'?x.uci:x.tipo)+'» de las '+COLOR_NOMBRE[c]+' se hizo viendo otra partida: esperaba '+x.vista+' como jugada '+x.tras+' y la partida tiene '+(jugadas[x.tras-1]?.uci||'otra')+'.')
  let fin=null
  for(let ply=0;;ply++){
    // Cierres en esta posición: abandonar antes que detener; a igualdad, primero quien mueve.
    for(const tipo of ['abandonar','detener']){
      const c=[pos.turn,otro(pos.turn)].find(x=>en(x,tipo,ply))
      if(!c)continue
      if(!coherente(en(c,tipo,ply))){incoherente(c,en(c,tipo,ply));break}
      usadas.add(en(c,tipo,ply))
      fin=tipo==='abandonar'?{texto:'Abandonan las '+COLOR_NOMBRE[c],resultado:c==='w'?'0-1':'1-0',motivo:'abandono',color:c}
        :{texto:'Partida detenida por las '+COLOR_NOMBRE[c]+', sin resultado',resultado:'*',motivo:'detenida',color:c}
      break
    }
    if(fin||errores.length)break
    // Tablas: una oferta y una aceptación hechas viendo la misma posición.
    const oferente=['w','b'].find(x=>en(x,'ofrecer-tablas',ply)&&en(otro(x),'aceptar-tablas',ply))
    if(oferente&&![en(oferente,'ofrecer-tablas',ply),en(otro(oferente),'aceptar-tablas',ply)].every(coherente)){errores.push('La oferta o la aceptación de tablas tras '+ply+' medias jugadas se hizo viendo otra partida.');break}
    if(oferente){usadas.add(en(oferente,'ofrecer-tablas',ply));usadas.add(en(otro(oferente),'aceptar-tablas',ply));fin={texto:'Tablas de mutuo acuerdo',resultado:'1/2-1/2',motivo:'acuerdo'};break}
    const end=terminal(pos,keys)
    if(end.over){fin={texto:end.text,resultado:end.result,motivo:'reglas'};break}
    const c=pos.turn,entrada=jugadasDe[c][leidas[c]]
    if(!entrada)break // aún no ha llegado
    if(!coherente(entrada)){incoherente(c,entrada);break}
    const move=uciToLegalMove(entrada.uci,legal(pos))
    if(!move){errores.push('La jugada '+entrada.uci+' de '+COLOR_NOMBRE[c]+' (media jugada '+(ply+1)+') no es legal.');break}
    usadas.add(entrada);leidas[c]++
    jugadas.push({ply,color:c,uci:entrada.uci,san:san(pos,move),t:entrada.t,antes:pos,...(entrada.comentario?{comentario:entrada.comentario}:{})})
    pos=apply(pos,move);keys.push(positionKey(pos))
  }
  // Acciones no usadas: cruzadas (tras el final), pendientes (posteriores a lo visto) o errores.
  const L=jugadas.length
  let ignoradas=0,pendientes=0
  if(!errores.length)for(const c of ['w','b'])for(const x of acc[c]){
    if(usadas.has(x))continue
    if(x.tras<=L&&!coherente(x)){incoherente(c,x);continue}
    if(fin){if(x.tras>=L){if(x.tipo==='jugada')ignoradas++;continue}}
    else if(x.tras>L){
      // Sin vista (formato 1) no se puede saber qué posición veía: se trata como adelantada.
      if(x.vista===undefined){errores.push('Las '+COLOR_NOMBRE[c]+' tienen una acción adelantada («'+(x.tipo==='jugada'?x.uci:x.tipo)+'» tras '+x.tras+' medias jugadas, y la partida tiene '+L+').');continue}
      pendientes++;continue
    }
    // Las ofertas y aceptaciones de tablas solo tienen efecto juntas: una oferta sin aceptar caduca,
    // y una aceptación sin su oferta (aún no recibida, o inexistente) no cambia nada.
    if(x.tipo==='ofrecer-tablas'||x.tipo==='aceptar-tablas')continue
    if(x.tipo==='jugada')errores.push('La jugada '+x.uci+' de '+COLOR_NOMBRE[c]+' (hecha tras '+x.tras+' medias jugadas) no corresponde: no era su turno.')
    else if(!fin)errores.push('El cierre de las '+COLOR_NOMBRE[c]+' tras '+x.tras+' medias jugadas no se ha aplicado.')
  }
  // Ofertas vigentes: las hechas viendo la posición actual. Pueden ser de los dos colores.
  const ofertas=fin||errores.length?[]:['w','b'].map(c=>[c,en(c,'ofrecer-tablas',L)]).filter(([,o])=>o).map(([color,o])=>({color,tras:o.tras,t:o.t}))
  return {...base,pos,jugadas,turno:pos.turn,fin,errores,ofertas,ignoradas,pendientes}
}

// Notación española (C, A, T, D, R) a partir de la SAN inglesa del motor.
const PIEZA_EN={N:'C',B:'A',R:'T',Q:'D',K:'R'}
export const sanEs = s => s.replace(/^[NBRQK]/,x=>PIEZA_EN[x]).replace(/=([NBRQ])/,(_,x)=>'='+PIEZA_EN[x])

// Busca una jugada legal por SAN («Cf3», «Nf3», «O-O», «e8=D») o UCI («g1f3»).
// «R» es rey en español y torre en inglés: se prueban las dos lecturas y, si las dos
// son legales y distintas, la jugada es ambigua y se pide otra notación.
const PIEZA_ES={C:'N',A:'B',T:'R',D:'Q',R:'K'}
export function buscarJugada(pos,texto) {
  const t=String(texto||'').trim(),ms=legal(pos)
  const porUci=uciToLegalMove(t.toLowerCase(),ms)
  if(porUci)return porUci
  const original=normalizeSan(t)
  const espanol=original.replace(/^[CATDR]/,x=>PIEZA_ES[x]).replace(/=([CATD])$/,(_,x)=>'='+PIEZA_ES[x])
  const candidatas=[...new Set([original,espanol])].map(n=>ms.find(m=>normalizeSan(san(pos,m))===n)).filter(Boolean)
  const distintas=[...new Set(candidatas)]
  if(distintas.length>1)throw Error('«'+t+'» es ambigua: puede ser '+distintas.map(m=>sanEs(san(pos,m))+' ('+uciDe(m)+')').join(' o ')+'. Usa T para la torre y R para el rey, o la notación UCI.')
  return distintas[0]||null
}

// Devuelve el archivo nuevo de `color` tras una acción, o lanza un Error explicado.
// accion: una jugada (SAN o UCI), 'abandonar', 'detener', 'ofrecer-tablas' o 'aceptar-tablas'.
// opciones.comentario: texto breve que acompaña a la jugada (lo muestra la página al terminar).
// opciones.agente: {modelo, modo} para declarar que el asiento lo ocupa un agente.
export function actuar(blancas,negras,color,accion,ahora=new Date().toISOString(),jugador=null,opciones={}) {
  const c=COLOR_LETRA[color]
  if(!c)throw Error('El color debe ser blancas o negras.')
  const estado=reconstruir(blancas,negras)
  if(estado.errores.length)throw Error('La partida tiene problemas y no se puede continuar: '+estado.errores.join(' '))
  if(estado.fin)throw Error('La partida ya terminó: '+estado.fin.texto+' ('+estado.fin.resultado+').')
  // El archivo propio se reescribe siempre en el formato 2, conservando sus acciones.
  const propio=c==='w'?blancas:negras,{jugadas:_j,abandona:_a,ofreceTablas:_o,aceptaTablas:_x,detiene:_d,ofertasAnteriores:_p,...resto}=propio
  // Al migrar del formato 1, las acciones antiguas reciben su vista desde la partida reconstruida.
  const acciones=accionesDe(propio,color).map(x=>x.tras>0&&x.vista===undefined?{...x,vista:estado.jugadas[x.tras-1].uci}:x),nuevo={...resto,formato:FORMATO,acciones}
  const jugo=acciones.some(x=>x.tipo==='jugada')
  // Una acción nueva nunca puede ser anterior a las que ya tiene el archivo: si el archivo propio
  // va por delante de la copia del rival que se tiene, hay que esperar a que se sincronice.
  const ultimoPropio=Math.max(0,...acciones.map(x=>x.tras))
  if(ultimoPropio>estado.jugadas.length)throw Error('Tu archivo va por delante de la partida que ves (tus acciones llegan a '+ultimoPropio+' medias jugadas y ves '+estado.jugadas.length+'): espera a recibir el archivo actualizado del rival.')
  if(jugador!==null)nuevo.jugador=String(jugador).slice(0,40)
  const {comentario=null,agente=null}=opciones||{}
  if(agente){
    if(!(agente.modo in MODOS))throw Error('Modo de agente desconocido: '+agente.modo+'. Usa A, B o C.')
    if(propio.agente&&(propio.agente.modelo!==agente.modelo||propio.agente.modo!==agente.modo)&&jugo)throw Error('El asiento ya está declarado como '+nombreAgente(propio.agente)+'; el modo no cambia durante la partida.')
    nuevo.agente={modelo:String(agente.modelo).slice(0,30),modo:agente.modo}
    if(jugador===null&&!propio.jugador)nuevo.jugador=nombreAgente(nuevo.agente)
  }
  if(comentario!==null&&String(comentario).length>COMENTARIO_MAX)throw Error('El comentario tiene más de '+COMENTARIO_MAX+' caracteres.')
  const tras=estado.jugadas.length,vista=tras?{vista:estado.jugadas[tras-1].uci}:{}
  const anota=tipo=>{acciones.push({tipo,tras,...vista,t:ahora});return nuevo}
  if(accion==='declarar'){
    if(!agente)throw Error('Para declarar el asiento hace falta --agente (y --modo).')
    if(jugo)throw Error('El asiento solo se declara antes de la primera jugada de su color.')
    return nuevo
  }
  if(accion==='abandonar'||accion==='detener'||accion==='ofrecer-tablas')return anota(accion)
  if(accion==='aceptar-tablas'){
    if(!estado.ofertas.some(o=>o.color!==c))throw Error('No hay una oferta de tablas del rival pendiente en esta posición.')
    return anota(accion)
  }
  if(estado.turno!==c)throw Error('No es el turno de las '+color+'. Espera la jugada de las '+COLOR_NOMBRE[estado.turno]+' (puede que aún no se haya sincronizado).')
  const move=buscarJugada(estado.pos,accion)
  if(!move)throw Error('«'+accion+'» no es una jugada legal. Jugadas legales: '+legal(estado.pos).map(m=>san(estado.pos,m)).join(', ')+'.')
  acciones.push({tipo:'jugada',uci:uciDe(move),tras,...vista,t:ahora,...(comentario?{comentario:String(comentario)}:{})})
  return nuevo
}

// ¿Tiene el archivo alguna acción? (para archivar una partida empezada)
export const empezada = archivo => !problemasArchivo(archivo,archivo?.color).length&&accionesDe(archivo,archivo.color).length>0

// Texto PGN de la partida reconstruida.
export function pgn(estado) {
  const cab=[['Event','Ajedrez en línea · piloto'],['White',estado.jugadores.w||'Blancas'],['Black',estado.jugadores.b||'Negras'],['Result',estado.fin?.resultado||'*']]
  for(const c of ['w','b'])if(estado.agentes?.[c])cab.push([(c==='w'?'White':'Black')+'Type','agente, modo '+estado.agentes[c].modo+': '+MODOS[estado.agentes[c].modo]])
  // Los comentarios del agente solo se escriben al terminar, para no dar información durante la partida.
  const nota=j=>estado.fin&&j.comentario?' {'+j.comentario.replace(/[{}]/g,'')+'}':''
  const cuerpo=estado.jugadas.map((j,i)=>(j.color==='w'?Math.floor(j.antes.full)+'. ':i===0||estado.fin&&estado.jugadas[i-1].comentario?Math.floor(j.antes.full)+'... ':'')+j.san+nota(j)).join(' ')
  return cab.map(([k,v])=>'['+k+' "'+String(v).replace(/"/g,"'")+'"]').join('\n')+'\n\n'+(cuerpo?cuerpo+' ':'')+(estado.fin?.resultado||'*')+'\n'
}

// Motor local reforzado de Ajedrez IA, con los mismos niveles que el prototipo.
export const NIVELES = {rapida:1,media:2,profunda:3}
export const NIVEL_NOMBRE = {rapida:'Rápida',media:'Media',profunda:'Profunda'}

// Elige la jugada del motor para el bando que mueve y la devuelve en UCI, que nunca es
// ambigua (en SAN española «Rf4» puede leerse también como torre). Para mostrarla,
// sanEs(san(pos, buscarJugada(pos, uci))). Con la misma semilla y la misma partida,
// la elección es siempre la misma.
export async function jugadaMotor(estado,nivel='media',semilla='piloto') {
  const depth=NIVELES[nivel]
  if(!depth)throw Error('Nivel desconocido: '+nivel+'. Usa rapida, media o profunda.')
  if(estado.fin||estado.errores.length)throw Error('La partida no admite más jugadas.')
  const keys=[...estado.jugadas.map(j=>positionKey(j.antes)),positionKey(estado.pos)]
  const move=await reglas.bestMove(estado.pos,keys,()=>false,depth,String(semilla))
  if(!move)throw Error('El motor no encontró ninguna jugada.')
  return uciDe(move)
}

// FEN de una posición del motor.
export function fen(pos) {
  const filas=pos.board.map(f=>{let t='',n=0;for(const p of f){if(p){if(n){t+=n;n=0}t+=p}else n++}return t+(n||'')}).join('/')
  const enroque=['K','Q','k','q'].filter(k=>pos.castle[k]).join('')||'-'
  return filas+' '+pos.turn+' '+enroque+' '+(pos.ep?sq(pos.ep):'-')+' '+pos.half+' '+pos.full
}

// Lo que recibe un agente en modo B: la posición y sus jugadas legales, sin evaluación ni
// sugerencias de un motor. Las capturas y los jaques se marcan porque se leen en la SAN.
export function posicionAgente(estado) {
  if(estado.errores.length)throw Error('La partida tiene problemas: '+estado.errores.join(' '))
  const pos=estado.pos
  const legales=estado.fin?[]:legal(pos).map(m=>{const s=san(pos,m),es=sanEs(s);let ambigua=false;try{buscarJugada(pos,es)}catch{ambigua=true};return {san:es,uci:uciDe(m),captura:s.includes('x'),jaque:/[+#]$/.test(s),ambigua}})
  return {fen:fen(pos),turno:COLOR_NOMBRE[pos.turn],jaque:!estado.fin&&inCheck(pos,pos.turn),fin:estado.fin,
    ultima:estado.jugadas.length?sanEs(estado.jugadas.at(-1).san):null,legales}
}
