// Partida en una sala en vivo de Kunobi (useSession, modelo map). Funciones puras: leen el
// estado de la sala y preparan las operaciones que la página envía con apply(). No llaman a
// Kunobi, así que se prueban en Node (tests/en-linea.test.cjs).
//
// La página declara la sala en su front matter, con estas reglas:
//   rooms: { mesa: { model: map, rules: { turns: { seats: 2, moves: [jugada] }, own: [jugador, accion], host: [partida] } } }
//
// Claves de la sala:
//   seat.0, seat.1            quién ocupa cada asiento (regla turns)
//   turn                      a qué asiento le toca. Lo lleva Kunobi: empieza en 0, pasa al otro asiento
//                             con cada escritura de una clave jugada.* y nadie puede fijarlo («The turn passes
//                             by itself, after each move», denied, dev.74)
//   partida                   la partida en curso, solo el anfitrión (regla host):
//                             {id, blancas: 0|1 (asiento de las blancas), inicio?: FEN, previas?: [uci],
//                              actores?: {w, b} (quién lleva cada color al empezar; las acciones y los
//                              colores van con la persona, no con el asiento, que se puede liberar)}
//   jugada.<id>.<k>           la jugada k de la sala en esa partida, contada tras las previas: {uci, t}
//   jugada.<id>.cede<n>       {cede: true, t}: no es una jugada; solo pasa el turno de la sala. La escribe sola
//                             la página de quien tiene el turno de la sala sin tener la salida en la partida
//                             (al empezar con las blancas en el asiento 1, o al retomar)
//   jugador.<actorId>         {nombre} de cada participante (regla own): participants no trae el
//                             nombre de la otra cuenta
//   accion.<actorId>          {partida: id, lista: [{tipo, tras, vista?, t}]} con abandonar,
//                             ofrecer-tablas y aceptar-tablas (regla own)
//
// Las reglas de la sala no saben qué jugada es legal: la partida se rehace con reconstruir() de
// sala.js, convirtiendo la sala en los dos archivos del formato 2 de la correspondencia. Así las
// dos formas de jugar comparten las reglas, los finales, las tablas y los errores.
// La sala se pierde cuando el anfitrión la deja: `previas` permite retomar una partida guardada.
import { reconstruir, buscarJugada, uciDe, FORMATO, INICIO, COLOR_NOMBRE } from './sala.js'

export const SALA_MESA = 'mesa'
export const NOMBRE_JUGADOR_MAX = 40
export const ACCIONES_MAX = 60
export const TIPOS_SALA = ['abandonar','ofrecer-tablas','aceptar-tablas']
const ID_VALIDO = /^[A-Za-z0-9_-]{1,24}$/

export const claveJugadaSala = (id,k) => 'jugada.'+id+'.'+k
const esTexto = v => typeof v==='string'&&v.length>0

// Identificador corto para una partida nueva (no hace falta que sea secreto, solo distinto).
export const idPartidaNueva = (ahora=Date.now(),azar=Math.random()) => ahora.toString(36)+Math.floor(azar*1296).toString(36).padStart(2,'0')

function configDe(v) {
  if(!v||typeof v!=='object'||!ID_VALIDO.test(String(v.id))||(v.blancas!==0&&v.blancas!==1))return null
  const inicio=esTexto(v.inicio)?v.inicio:INICIO
  const previas=Array.isArray(v.previas)?v.previas.filter(u=>typeof u==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)):[]
  const actores=v.actores&&esTexto(v.actores.w)&&esTexto(v.actores.b)?{w:v.actores.w,b:v.actores.b}:null
  return {id:String(v.id),blancas:v.blancas,inicio,previas,actores}
}

// Lee la sala. Nunca lanza: lo que no tiene la forma esperada se ignora o se anota en `errores`.
export function leerMesa(estado) {
  const st=estado&&typeof estado==='object'?estado:{}
  const asientos=[0,1].map(i=>esTexto(st['seat.'+i])?st['seat.'+i]:null)
  const nombres={}
  for(const [k,v] of Object.entries(st))if(k.startsWith('jugador.')&&v&&typeof v.nombre==='string'&&v.nombre.trim())nombres[k.slice(8)]=v.nombre.trim().slice(0,NOMBRE_JUGADOR_MAX)
  const turnSala=Number.isInteger(st.turn)?st.turn:0
  const config=configDe(st.partida)
  const errores=[]
  if(st.partida!==undefined&&st.partida!==null&&!config)errores.push('La partida de la sala no tiene la forma esperada.')
  const base={asientos,nombres,turnSala,config,errores,colorDe:{},asientoDe:{w:null,b:null},actorDe:{w:null,b:null},asientosCambiados:false,jugadasSala:0,pendientesSala:0,estado:null}
  if(!config)return base
  const asientoDe={w:config.blancas,b:1-config.blancas}
  // Quién lleva cada color: el que se anotó al empezar (partidas de antes: quien ocupa el asiento).
  const actorDe={w:config.actores?.w??asientos[asientoDe.w],b:config.actores?.b??asientos[asientoDe.b]}
  const colorDe={}
  for(const c of ['w','b'])if(actorDe[c])colorDe[actorDe[c]]=c
  // Si otra persona ocupa ahora el asiento de un color, la partida no sigue hasta empezar otra o retomarla.
  const asientosCambiados=!!config.actores&&['w','b'].some(c=>asientos[asientoDe[c]]&&asientos[asientoDe[c]]!==actorDe[c])
  // Jugadas de la sala, seguidas: la primera que falta corta la lista.
  const ucis=[...config.previas]
  let k=0
  for(;;k++){
    const j=st[claveJugadaSala(config.id,k)]
    if(j===undefined)break
    if(!j||typeof j.uci!=='string'||typeof j.t!=='string'){errores.push('La jugada '+(k+1)+' de la sala no tiene la forma esperada.');break}
    ucis.push(j)
  }
  const prefijo='jugada.'+config.id+'.'
  const pendientesSala=Object.keys(st).filter(x=>x.startsWith(prefijo)&&Number(x.slice(prefijo.length))>k).length
  const cesiones=Object.keys(st).filter(x=>x.startsWith(prefijo+'cede')).length
  // Los archivos de la correspondencia: cada jugada va al color que la hizo.
  const turnoInicial=config.inicio.split(' ')[1]==='b'?'b':'w'
  const archivos={w:{formato:FORMATO,color:'blancas',jugador:'',acciones:[]},b:{formato:FORMATO,color:'negras',jugador:'',acciones:[]}}
  const uciDeJugada=j=>typeof j==='string'?j:j.uci
  ucis.forEach((j,tras)=>{
    const c=(tras%2===0)===(turnoInicial==='w')?'w':'b'
    archivos[c].acciones.push({tipo:'jugada',uci:uciDeJugada(j),tras,...(tras?{vista:uciDeJugada(ucis[tras-1])}:{}),t:typeof j==='string'?'':j.t})
  })
  // Cierres y tablas de quien lleva cada color, solo los de esta partida y bien formados.
  for(const c of ['w','b']){
    const actor=actorDe[c]
    if(!actor)continue
    archivos[c].jugador=nombres[actor]||''
    const a=st['accion.'+actor]
    if(!a||a.partida!==config.id||!Array.isArray(a.lista))continue
    for(const x of a.lista.slice(0,ACCIONES_MAX)){
      if(!x||!TIPOS_SALA.includes(x.tipo)||!Number.isInteger(x.tras)||x.tras<0||x.tras>ucis.length||typeof x.t!=='string')continue
      if(x.tras>0&&x.vista!==uciDeJugada(ucis[x.tras-1]))continue
      archivos[c].acciones.push({tipo:x.tipo,tras:x.tras,...(x.tras?{vista:x.vista}:{}),t:x.t})
    }
    // Orden por tras; a igual tras, lo que no es jugada va antes (se hizo viendo esa posición).
    archivos[c].acciones=archivos[c].acciones.map((x,i)=>[x,i]).sort((p,q)=>p[0].tras-q[0].tras||(p[0].tipo==='jugada')-(q[0].tipo==='jugada')||p[1]-q[1]).map(([x])=>x)
  }
  const estadoPartida=reconstruir(archivos.w,archivos.b,config.inicio)
  return {...base,colorDe,asientoDe,actorDe,asientosCambiados,jugadasSala:k,pendientesSala,cesiones,archivos,estado:estadoPartida,errores:[...errores,...estadoPartida.errores]}
}

// Asiento al que le toca según la partida (debe coincidir con `turn` de la sala).
export function asientoQueMueve(mesa) {
  if(!mesa.config||!mesa.estado||mesa.estado.fin)return null
  return mesa.asientoDe[mesa.estado.turno]
}

// ¿Coinciden el turno de la sala y el de la partida? Si no, quien tiene el turno de la sala lo cede (opCeder).
export const turnoDesfasado = mesa => {const a=asientoQueMueve(mesa);return a!==null&&mesa.turnSala!==a}

// --- Operaciones (cada función devuelve lo que se pasa a apply, o lanza un Error explicado) ---

export function opNombre(actorId,nombre) {
  if(!esTexto(actorId))throw Error('Aún no se sabe quién eres en la sala.')
  const n=String(nombre||'').trim().slice(0,NOMBRE_JUGADOR_MAX)
  if(!n)throw Error('Escribe un nombre.')
  return {type:'set',key:'jugador.'+actorId,value:{nombre:n}}
}

// Ocupa el primer asiento libre. null si ya tienes uno.
export function opAsiento(mesa,actorId) {
  if(!esTexto(actorId))throw Error('Aún no se sabe quién eres en la sala.')
  if(mesa.asientos.includes(actorId))return null
  const libre=mesa.asientos.indexOf(null)
  if(libre<0)throw Error('Los dos asientos están ocupados: puedes mirar la partida.')
  return {type:'set',key:'seat.'+libre,value:actorId}
}

function comprobarPartida(mesa,actorId) {
  if(!mesa.config)throw Error('Todavía no hay partida: el anfitrión tiene que empezarla.')
  if(mesa.asientos.some(a=>!a))throw Error('Falta un jugador por sentarse.')
  if(mesa.asientosCambiados)throw Error('Un asiento lo ocupa ahora otra persona: el anfitrión tiene que empezar otra partida o retomar esta.')
  const color=mesa.colorDe[actorId]
  if(!color)throw Error('No ocupas ningún asiento de esta partida: puedes mirarla.')
  if(mesa.errores.length)throw Error('La partida tiene problemas y no se puede continuar: '+mesa.errores.join(' '))
  if(mesa.estado.fin)throw Error('La partida ya terminó: '+mesa.estado.fin.texto+' ('+mesa.estado.fin.resultado+').')
  return color
}

// Jugada en SAN (española o inglesa) o UCI.
export function opJugada(mesa,actorId,texto,ahora=new Date().toISOString()) {
  const color=comprobarPartida(mesa,actorId)
  if(mesa.estado.turno!==color)throw Error('No es tu turno: mueven las '+COLOR_NOMBRE[mesa.estado.turno]+'.')
  if(mesa.pendientesSala)throw Error('Faltan jugadas por llegar: espera un momento.')
  if(mesa.turnSala!==mesa.asientoDe[color])throw Error('La sala aún no te ha pasado el turno: la página del rival lo cede sola en un momento.')
  const move=buscarJugada(mesa.estado.pos,texto)
  if(!move)throw Error('«'+texto+'» no es una jugada legal.')
  return {type:'set',key:claveJugadaSala(mesa.config.id,mesa.jugadasSala),value:{uci:uciDe(move),t:ahora}}
}

// abandonar, ofrecer-tablas o aceptar-tablas. `anterior` es el valor actual de accion.<actorId>.
export function opAccion(mesa,actorId,tipo,anterior,ahora=new Date().toISOString()) {
  const color=comprobarPartida(mesa,actorId)
  if(!TIPOS_SALA.includes(tipo))throw Error('Acción desconocida: '+tipo+'.')
  const e=mesa.estado,tras=e.jugadas.length
  if(tipo==='aceptar-tablas'&&!e.ofertas.some(o=>o.color!==color))throw Error('El rival no ha ofrecido tablas en esta posición.')
  if(tipo==='ofrecer-tablas'&&e.ofertas.some(o=>o.color===color))throw Error('Ya has ofrecido tablas en esta posición.')
  const previa=anterior&&anterior.partida===mesa.config.id&&Array.isArray(anterior.lista)?anterior.lista:[]
  if(previa.length>=ACCIONES_MAX)throw Error('Has llegado al máximo de '+ACCIONES_MAX+' acciones en esta partida.')
  const accion={tipo,tras,...(tras?{vista:e.jugadas[tras-1].uci}:{}),t:ahora}
  return {type:'set',key:'accion.'+actorId,value:{partida:mesa.config.id,lista:[...previa,accion]}}
}

// Solo el anfitrión: empieza una partida (o retoma una guardada con `previas`).
// blancas: asiento de las blancas (0 o 1). Devuelve las operaciones en orden. El turno de la sala
// no se fija: si no coincide, lo cede la página de quien lo tiene (opCeder).
export function opsNuevaPartida(mesa,{id=idPartidaNueva(),blancas=0,inicio=INICIO,previas=[]}={}) {
  const config=configDe({id,blancas,inicio,previas})
  if(!config)throw Error('La partida nueva no tiene la forma esperada.')
  if(config.previas.length!==previas.length)throw Error('Alguna jugada previa no está en UCI.')
  const prueba=leerMesa({...(mesa?.asientos||[]).reduce((o,a,i)=>a?{...o,['seat.'+i]:a}:o,{}),partida:config})
  if(prueba.errores.length)throw Error('Las jugadas previas no forman una partida válida: '+prueba.errores.join(' '))
  const a=mesa?.asientos||[],actores=a[0]&&a[1]?{w:a[config.blancas],b:a[1-config.blancas]}:null
  return [{type:'set',key:'partida',value:{id:config.id,blancas:config.blancas,...(inicio!==INICIO?{inicio}:{}),...(previas.length?{previas:[...previas]}:{}),...(actores?{actores}:{})}}]
}

// Solo el anfitrión: revancha con los colores cambiados.
export const opsRevancha = (mesa,id=idPartidaNueva()) => opsNuevaPartida(mesa,{id,blancas:mesa.config?1-mesa.config.blancas:0})

// La cesión que tiene que escribir actorId para que el turno de la sala llegue a quien tiene la
// salida, o null si no le toca a él cederlo (o no hace falta).
export function opCeder(mesa,actorId,ahora=new Date().toISOString()) {
  if(!mesa.config||!mesa.estado||mesa.estado.fin||mesa.errores.length||mesa.pendientesSala)return null
  if(mesa.asientos.some(a=>!a)||mesa.asientosCambiados||!turnoDesfasado(mesa))return null
  if(mesa.asientos[mesa.turnSala]!==actorId)return null
  return {type:'set',key:'jugada.'+mesa.config.id+'.cede'+mesa.cesiones,value:{cede:true,t:ahora}}
}

// --- Partidas guardadas en el LiveStore `partidas` (campo `partidas`, filas por id) ---
export const GUARDADAS_MAX = 30
export const filaGuardada = (g,ahora=new Date().toISOString()) => ({blancas:g.blancas,inicio:g.inicio,jugadas:g.jugadas.join(' '),
  blancasNombre:g.jugadores?.w||'',negrasNombre:g.jugadores?.b||'',blancasId:g.actores?.w||'',negrasId:g.actores?.b||'',
  resultado:g.fin?.resultado||'',texto:g.fin?.texto||'',actualizada:ahora})
export const guardadaDeFila = (id,f) => ({id,blancas:f.blancas===1?1:0,inicio:f.inicio||INICIO,jugadas:String(f.jugadas||'').split(' ').filter(Boolean),
  jugadores:{w:f.blancasNombre||'',b:f.negrasNombre||''},actores:{w:f.blancasId||'',b:f.negrasId||''},
  fin:f.resultado?{resultado:f.resultado,texto:f.texto||f.resultado}:null,actualizada:f.actualizada||''})
// ¿Se puede escribir `nueva` sobre `fila`? Nunca se borra un resultado ya guardado.
export const puedeGuardarFila = (fila,nueva) => !(fila&&fila.resultado&&!nueva.resultado)
// La más reciente sin terminar y con alguna jugada, o null.
export function ultimaSinTerminar(filas) {
  const g=Object.entries(filas&&typeof filas==='object'?filas:{}).filter(([,f])=>f&&typeof f==='object').map(([id,f])=>guardadaDeFila(id,f))
    .filter(x=>!x.fin&&x.jugadas.length).sort((p,q)=>q.actualizada.localeCompare(p.actualizada))
  return g[0]||null
}
// Ids de las filas que sobran (las más antiguas) para no pasar de GUARDADAS_MAX.
export const sobrantes = filas => Object.entries(filas||{}).sort((p,q)=>String(q[1]?.actualizada||'').localeCompare(String(p[1]?.actualizada||''))).slice(GUARDADAS_MAX).map(([id])=>id)

// Lo que hay que guardar fuera de la sala para retomar la partida (LiveStore o archivo).
export function partidaParaGuardar(mesa) {
  if(!mesa.config||!mesa.estado)return null
  const e=mesa.estado,nombre=c=>{const a=mesa.actorDe[c];return a?mesa.nombres[a]||'':''}
  return {id:mesa.config.id,blancas:mesa.config.blancas,inicio:mesa.config.inicio,
    jugadores:{w:nombre('w'),b:nombre('b')},actores:{w:mesa.actorDe.w||'',b:mesa.actorDe.b||''},jugadas:e.jugadas.map(j=>j.uci),
    fin:e.fin?{resultado:e.fin.resultado,texto:e.fin.texto,motivo:e.fin.motivo}:null}
}

// Asiento donde se sienta ahora quien llevaba las blancas en la partida guardada: por su id, por
// el de su rival o por los nombres; si no se reconoce a nadie, el asiento que tenía.
export function asientoBlancasAlRetomar(mesa,guardada) {
  const a=mesa.asientos,ids=guardada.actores||{},nom=guardada.jugadores||{}
  const sitio=id=>id?a.indexOf(id):-1,porNombre=n=>n?a.findIndex(x=>x&&mesa.nombres[x]===n):-1
  if(sitio(ids.w)>=0)return sitio(ids.w)
  if(sitio(ids.b)>=0)return 1-sitio(ids.b)
  if(porNombre(nom.w)>=0&&nom.w!==nom.b)return porNombre(nom.w)
  if(porNombre(nom.b)>=0&&nom.w!==nom.b)return 1-porNombre(nom.b)
  return guardada.blancas===1?1:0
}

// Las operaciones para retomar en una sala nueva una partida guardada con partidaParaGuardar.
// Cada persona conserva su color aunque al volver se siente en el otro asiento.
export function opsRetomar(mesa,guardada,id=idPartidaNueva()) {
  if(!guardada||!Array.isArray(guardada.jugadas))throw Error('No hay una partida guardada que retomar.')
  if(guardada.fin)throw Error('Esa partida ya terminó: '+guardada.fin.texto+'.')
  return opsNuevaPartida(mesa,{id,blancas:asientoBlancasAlRetomar(mesa,guardada),inicio:guardada.inicio||INICIO,previas:guardada.jugadas})
}
