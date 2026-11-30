// Página de la partida en sala en vivo (en-linea.mdx). Toda la lógica de la partida está en
// src/en-linea.js; aquí solo se muestra la sala y se envían sus operaciones con apply().
import React, { useEffect, useMemo, useState } from 'react'
import { useSession, useStore, useStoreStatus, edit } from 'kunobi'
import { leerMesa, turnoDesfasado, opNombre, opAsiento, opJugada, opAccion, opsNuevaPartida, opsRevancha, opCeder, partidaParaGuardar, opsRetomar, filaGuardada, puedeGuardarFila, ultimaSinTerminar, sobrantes, SALA_MESA } from './en-linea.js'
import { legal, san, sanEs, sq, uciDe, inCheck, COLOR_NOMBRE, pgn, INICIO } from './sala.js'
import { parseChessFen } from './tablero.js'
import { ChessPiece } from './piezas.jsx'

// El anfitrión (dueño del Space, en su Mac) actúa como «Me» en la sala, como en Castillos.
const ANFITRION = 'Me'
const CLAVE_GUARDADA = 'ajedrez-ia.en-linea.guardada'
// LiveStore del Space donde el anfitrión guarda las partidas: sobrevive a la sala y a Kunobi.
const STORE = 'partidas'
const POS_INICIAL = parseChessFen(INICIO)
const CLAVE_NOMBRE = 'ajedrez-ia.en-linea.nombre'
const PROMOCIONES = [['q', 'D'], ['r', 'T'], ['b', 'A'], ['n', 'C']]

// localStorage puede no existir (enlace web, ventana privada): todo va con try/catch.
const leerLocal = clave => { try { return JSON.parse(window.localStorage.getItem(clave) ?? 'null') } catch { return null } }
const guardarLocal = (clave, valor) => { try { window.localStorage.setItem(clave, JSON.stringify(valor)) } catch {} }

const CSS = `
.enlinea{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start}
.enlinea .tablero{display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);width:min(88vw,440px);aspect-ratio:1;border:2px solid #263d31;border-radius:4px;overflow:hidden}
.enlinea .casilla{position:relative;border:0;padding:6%;margin:0;cursor:default;display:flex;aspect-ratio:1;min-width:0;min-height:0}
.enlinea .clara{background:#efe6cf}.enlinea .oscura{background:#7a9a7e}
.enlinea .ultima.clara{background:#e8d98a}.enlinea .ultima.oscura{background:#a9b45f}
.enlinea .sel{outline:3px solid #2d6cdf;outline-offset:-3px}
.enlinea .jaque{box-shadow:inset 0 0 0 3px #c0392b}
.enlinea .jugable{cursor:pointer}
.enlinea .destino::after{content:'';position:absolute;inset:38%;border-radius:50%;background:rgba(20,40,30,.35)}
.enlinea .coord{position:absolute;left:3px;bottom:1px;font-size:10px;opacity:.6;color:#183126}
.enlinea .panel{flex:1;min-width:260px;max-width:520px;display:flex;flex-direction:column;gap:12px}
.enlinea .caja{border:1px solid hsl(var(--border));border-radius:8px;padding:12px;background:hsl(var(--card))}
.enlinea .caja h3{margin:0 0 6px;font-size:14px}
.enlinea .caja p{margin:4px 0;font-size:13px}
.enlinea .error{border-color:#c0392b;color:#c0392b}
.enlinea .botones{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.enlinea button.op{border:1px solid hsl(var(--border));border-radius:6px;padding:4px 10px;background:hsl(var(--background));color:inherit;cursor:pointer;font-size:13px}
.enlinea button.op:disabled{opacity:.5;cursor:default}
.enlinea button.op[aria-pressed=true]{background:hsl(var(--primary));color:hsl(var(--primary-foreground))}
.enlinea input{border:1px solid hsl(var(--border));border-radius:6px;padding:4px 8px;font-size:13px;background:hsl(var(--background));color:inherit;min-width:0;width:12em}
.enlinea .lista{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:14px}.enlinea .lista b{font-weight:600;opacity:.6}
.enlinea code.bloque{display:block;padding:6px 8px;margin:4px 0;background:hsl(var(--muted));border-radius:4px;font-size:12px;white-space:pre-wrap;word-break:break-all}
.enlinea .jugador{display:flex;gap:8px;align-items:center;font-size:14px}
.enlinea .ficha{width:14px;height:14px;border-radius:50%;border:1px solid #263d31;flex:none}
`

export function EnLinea() {
  const sesion = useSession(SALA_MESA)
  const status = sesion?.status ?? 'refused'
  const legible = status === 'open' || status === 'paused'
  const estadoSala = legible && sesion.state ? sesion.state : {}
  const yo = legible ? (sesion.actor?.id ?? sesion.state?.actor?.id ?? null) : null
  const puedoEscribir = status === 'open' && !!yo
  const anfitrion = yo === ANFITRION
  // El estado puede llegar como objeto nuevo en cada render: la partida se rehace solo si cambia.
  const firma = JSON.stringify(estadoSala)
  const mesa = useMemo(() => leerMesa(estadoSala), [firma])
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [nombre, setNombre] = useState('')
  const [origen, setOrigen] = useState(null)
  const [coronar, setCoronar] = useState(null)
  const [abandonar, setAbandonar] = useState(false)
  const [colorNueva, setColorNueva] = useState('anfitrion')
  const [guardada, setGuardada] = useState(() => leerLocal(CLAVE_GUARDADA))

  // Envía operaciones en orden; para en la primera que no se aplica y explica por qué.
  const enviar = async (ops, que) => {
    setEnviando(true)
    try {
      for (const op of [ops].flat()) {
        if (!op) continue
        const r = await Promise.resolve(sesion.apply(op))
        if (r && r.status && r.status !== 'applied' && r.status !== 'duplicate') {
          setAviso(que + ': la sala respondió «' + r.status + '»' + (r.reason ? ' (' + r.reason + ')' : '') + '.')
          return false
        }
      }
      setAviso('')
      return true
    } catch (e) {
      setAviso(que + ': ' + (e instanceof Error ? e.message : String(e)))
      return false
    } finally { setEnviando(false) }
  }
  // Prepara una operación con en-linea.js; si lanza, lo que dice es el aviso.
  const hacer = (preparar, que) => {
    let ops
    try { ops = preparar() } catch (e) { setAviso(e instanceof Error ? e.message : String(e)); return Promise.resolve(false) }
    return enviar(ops, que)
  }

  // El nombre se guarda por participante (dos pestañas del mismo navegador comparten localStorage)
  // y se vuelve a poner solo cuando falta en la sala: la sala se pierde y participants no lo trae.
  const claveNombre = yo ? CLAVE_NOMBRE + '.' + yo : null
  const sinNombre = puedoEscribir && mesa.nombres[yo] === undefined
  useEffect(() => { if (claveNombre && !nombre) setNombre(leerLocal(claveNombre) || '') }, [claveNombre])
  useEffect(() => {
    const recordado = claveNombre ? leerLocal(claveNombre) : null
    if (sinNombre && recordado) hacer(() => opNombre(yo, recordado), 'Nombre')
  }, [sinNombre, claveNombre])
  const guardarNombre = () => { if (claveNombre) guardarLocal(claveNombre, nombre.trim()); hacer(() => opNombre(yo, nombre), 'Nombre') }

  // El anfitrión guarda la partida para retomarla si la sala se pierde: en el LiveStore `partidas`
  // (se guarda con el Space) y, por si el store no se abre, en su equipo.
  const datosStore = useStore(STORE)
  const store = useStoreStatus(STORE)
  const storeListo = store?.status === 'open' && store.canEdit !== false && datosStore !== undefined
  const filas = storeListo ? datosStore?.partidas ?? {} : null
  const guardadaRetomable = filas ? ultimaSinTerminar(filas) : (guardada && !guardada.fin && guardada.jugadas?.length ? guardada : null)
  const escribirFila = (id, cambia) => edit(STORE, d => {
    if (!d.partidas) d.partidas = {}
    cambia(d.partidas)
    for (const viejo of sobrantes(d.partidas)) delete d.partidas[viejo]
  })
  useEffect(() => {
    if (!anfitrion || !mesa.config || !mesa.estado || mesa.errores.length) return
    const g = partidaParaGuardar(mesa)
    if (!g.jugadas.length && !g.fin) return
    if (JSON.stringify(g) !== JSON.stringify(guardada)) { guardarLocal(CLAVE_GUARDADA, g); setGuardada(g) }
    const fila = filas?.[g.id], nueva = filaGuardada(g)
    if (filas && puedeGuardarFila(fila, nueva) && (!fila || ['jugadas', 'resultado', 'blancasNombre', 'negrasNombre', 'blancasId', 'negrasId'].some(k => fila[k] !== nueva[k])))
      Promise.resolve(escribirFila(g.id, p => { p[g.id] = nueva })).catch(() => {})
  }, [anfitrion, mesa, storeListo, filas && JSON.stringify(filas[mesa.config?.id] ?? null)])
  const retomar = async () => {
    const vieja = guardadaRetomable
    if (!(await hacer(() => opsRetomar(mesa, vieja), 'Retomar'))) return
    // La fila vieja queda cerrada para no ofrecerla otra vez: la partida sigue con otro id.
    if (filas?.[vieja.id]) Promise.resolve(escribirFila(vieja.id, p => { p[vieja.id] = { ...p[vieja.id], resultado: '*', texto: 'Retomada en otra sala' } })).catch(() => {})
    else { guardarLocal(CLAVE_GUARDADA, null); setGuardada(null) }
  }

  const e = mesa.estado
  const miColor = yo ? mesa.colorDe[yo] ?? null : null
  const lado = miColor || 'w'
  const pos = e?.pos ?? POS_INICIAL
  const enJuego = !!(e && !e.fin && !mesa.errores.length && mesa.asientos.every(Boolean) && !mesa.asientosCambiados)
  const miTurno = enJuego && puedoEscribir && miColor === e.turno && !mesa.pendientesSala && mesa.turnSala === mesa.asientoDe[miColor]
  const movs = useMemo(() => (miTurno ? legal(pos) : []), [miTurno, pos])
  const destinos = origen ? movs.filter(m => m.from[0] === origen[0] && m.from[1] === origen[1]) : []
  const ultima = e?.jugadas.at(-1)?.uci || ''
  const orden = lado === 'b' ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]
  const nombreDe = c => {
    const actor = mesa.config ? mesa.actorDe[c] : null
    return actor ? (actor === yo ? 'Tú' : mesa.nombres[actor] || 'Asiento ' + (mesa.asientoDe[c] + 1)) : 'libre'
  }
  const presentes = new Set((legible ? sesion.participants ?? [] : []).map(p => p.id))

  useEffect(() => { setOrigen(null); setCoronar(null); setAbandonar(false) }, [e?.jugadas.length, mesa.config?.id])

  // Kunobi lleva el turno de la sala y nadie puede fijarlo: si lo tiene este asiento sin tener la
  // salida (blancas en el otro asiento, o al retomar), la página lo cede sola con una cesión.
  const cesion = puedoEscribir ? opCeder(mesa, yo) : null
  useEffect(() => { if (cesion && !enviando) enviar(cesion, 'Ceder la salida') }, [cesion?.key, enviando])
  const esperandoCesion = enJuego && turnoDesfasado(mesa) && !cesion
  // Mientras nadie ha movido, el anfitrión aún puede cambiar los colores (empieza otra partida).
  const sinMover = enJuego && e.jugadas.length === 0

  const mover = m => hacer(() => opJugada(mesa, yo, uciDe(m)), 'Jugada').then(() => { setOrigen(null); setCoronar(null) })
  const pulsar = (r, c) => {
    if (!miTurno || enviando) return
    const aqui = destinos.filter(m => m.to[0] === r && m.to[1] === c)
    if (aqui.length) { if (aqui.some(m => m.promote)) setCoronar(aqui); else mover(aqui[0]); return }
    setCoronar(null)
    setOrigen(movs.some(m => m.from[0] === r && m.from[1] === c) ? [r, c] : null)
  }
  const accion = tipo => hacer(() => opAccion(mesa, yo, tipo, estadoSala['accion.' + yo]), 'Acción')

  const empezar = () => {
    const blancas = colorNueva === 'azar' ? (Math.random() < 0.5 ? 0 : 1) : colorNueva === 'anfitrion' ? Math.max(0, mesa.asientos.indexOf(yo)) : 1 - Math.max(0, mesa.asientos.indexOf(yo))
    return hacer(() => opsNuevaPartida(mesa, { blancas }), 'Empezar')
  }

  if (!legible) return <div className="enlinea"><style>{CSS}</style>
    <div className="caja" data-sala={status}>
      <h3>{status === 'opening' ? 'Conectando con la sala…' : status === 'closed' ? 'La sala se cerró' : 'La sala en vivo no está disponible aquí'}</h3>
      <p>Estado de la sala: <code>{status}</code>{sesion?.refusal?.reason ? ' · ' + sesion.refusal.reason : sesion?.reason ? ' · ' + sesion.reason : ''}</p>
      {status === 'opening' && <p>La sala la aloja el equipo del dueño del Space: Kunobi y esta página tienen que estar abiertos allí.</p>}
      {status !== 'opening' && <p>Ábrela en Kunobi, en el Space Ajedrez IA, con la edición en vivo activada. Las vistas previas no abren salas.</p>}
    </div>
  </div>

  const estadoTexto = !mesa.config ? (mesa.asientos.every(Boolean) ? 'Esperando a que el anfitrión empiece la partida' : 'Esperando jugadores')
    : mesa.errores.length ? 'La partida tiene un problema'
    : e.fin ? e.fin.texto + ' · ' + e.fin.resultado
    : !mesa.asientos.every(Boolean) ? 'Falta un jugador por sentarse'
    : mesa.asientosCambiados ? 'Un asiento lo ocupa ahora otra persona'
    : (miTurno ? 'Te toca' : 'Juegan las ' + COLOR_NOMBRE[e.turno]) + (inCheck(pos, pos.turn) ? ' · jaque' : '')

  return <div className="enlinea" data-estado={e?.fin ? 'fin' : mesa.errores.length ? 'error' : mesa.config ? 'en-curso' : 'sin-partida'}>
    <style>{CSS}</style>
    <div>
      {<div className="tablero" role="grid" aria-label="Tablero" data-sin-partida={e ? undefined : ''}>
        {orden.map(r => orden.map(c => {
          const p = pos.board[r][c], nombreCasilla = sq([r, c]), clara = (r + c) % 2 === 0
          const esDestino = destinos.some(m => m.to[0] === r && m.to[1] === c)
          const esOrigen = origen && origen[0] === r && origen[1] === c
          const jugable = miTurno && (esDestino || movs.some(m => m.from[0] === r && m.from[1] === c))
          const reyEnJaque = p && p.toLowerCase() === 'k' && (p === 'K' ? 'w' : 'b') === pos.turn && enJuego && inCheck(pos, pos.turn)
          return <button key={nombreCasilla} type="button" aria-label={nombreCasilla + (p ? ' ' + p : '')} data-casilla={nombreCasilla} onClick={() => pulsar(r, c)}
            className={'casilla ' + (clara ? 'clara' : 'oscura') + (ultima.slice(0, 2) === nombreCasilla || ultima.slice(2, 4) === nombreCasilla ? ' ultima' : '') + (esOrigen ? ' sel' : '') + (esDestino ? ' destino' : '') + (jugable ? ' jugable' : '') + (reyEnJaque ? ' jaque' : '')}>
            {p && <ChessPiece piece={p} />}
            {c === orden[0] && <span className="coord">{8 - r}</span>}
          </button>
        }))}
      </div>}
      {coronar && <div className="botones" style={{ marginTop: 8 }} role="group" aria-label="Coronar en">
        <span style={{ fontSize: 13 }}>Coronar en:</span>
        {PROMOCIONES.map(([p, letra]) => { const m = coronar.find(x => x.promotion === p); return m && <button key={p} type="button" className="op" onClick={() => mover(m)}>{letra}</button> })}
        <button type="button" className="op" onClick={() => setCoronar(null)}>Cancelar</button>
      </div>}
    </div>

    <div className="panel">
      <div className={'caja' + (mesa.errores.length ? ' error' : '')}>
        <h3 data-titulo>{estadoTexto}</h3>
        {status === 'paused' && <p>⏸ El anfitrión no está conectado: la partida se ve, pero no se puede jugar hasta que vuelva.</p>}
        {mesa.errores.map((x, i) => <p key={i}>{x}</p>)}
        {mesa.pendientesSala > 0 && <p>Faltan jugadas por llegar.</p>}
        {e && !e.fin && e.ofertas.map(o => <p key={o.color}>Las {COLOR_NOMBRE[o.color]} ofrecen tablas.</p>)}
        {miTurno && !origen && <p>Pulsa una pieza y después su casilla de destino.</p>}
        {cesion && <p>Pasando el turno de la sala al rival, que tiene la salida…</p>}
        {esperandoCesion && <p>Esperando a que la página de {nombreDe(mesa.estado.turno === 'w' ? 'b' : 'w')} pase el turno de la sala (lo hace sola si está abierta).</p>}
        {aviso && <p role="alert" data-aviso style={{ color: '#c0392b' }}>{aviso}</p>}
      </div>

      <div className="caja">
        <h3>Jugadores</h3>
        {mesa.config ? ['w', 'b'].map(c => {
          const asiento = mesa.asientoDe[c], actor = mesa.actorDe[c], ocupante = mesa.asientos[asiento]
          return <div className="jugador" key={c} data-jugador={c}>
            <span className="ficha" style={{ background: c === 'w' ? '#fffaf0' : '#183126' }} />
            <span>{COLOR_NOMBRE[c][0].toUpperCase() + COLOR_NOMBRE[c].slice(1)}: <b>{nombreDe(c)}</b>{actor && actor !== yo && legible && sesion.participants && !presentes.has(actor) ? ' · no está en la sala' : ''}{ocupante && ocupante !== actor ? ' · su asiento lo ocupa otra persona' : ''}{enJuego && e.turno === c ? ' ←' : ''}</span>
            {anfitrion && ocupante && ocupante !== yo && !presentes.has(ocupante) && puedoEscribir && <button type="button" className="op" onClick={() => enviar({ type: 'delete', key: 'seat.' + asiento }, 'Liberar asiento')}>Liberar asiento</button>}
          </div>
        }) : <p>Asientos: {mesa.asientos.map((a, i) => a ? (a === yo ? 'tú' : mesa.nombres[a] || 'ocupado') : 'libre').join(' · ')}</p>}
        {puedoEscribir && !mesa.asientos.includes(yo) && mesa.asientos.includes(null) && <div className="botones" style={{ marginTop: 8 }}>
          <button type="button" className="op" disabled={enviando} onClick={() => hacer(() => opAsiento(mesa, yo), 'Sentarse')}>Sentarme a jugar</button>
        </div>}
        {puedoEscribir && !mesa.asientos.includes(yo) && !mesa.asientos.includes(null) && <p>Los dos asientos están ocupados: estás mirando.</p>}
        {puedoEscribir && <div className="botones" style={{ marginTop: 8 }}>
          <label style={{ fontSize: 13 }} htmlFor="enlinea-nombre">Tu nombre</label>
          <input id="enlinea-nombre" value={nombre} maxLength={40} placeholder="Cómo te verá el rival" onChange={ev => setNombre(ev.target.value)}
            onKeyDown={ev => { if (ev.key === 'Enter') guardarNombre() }} />
          <button type="button" className="op" disabled={!nombre.trim() || mesa.nombres[yo] === nombre.trim()} onClick={guardarNombre}>Guardar</button>
        </div>}
      </div>

      {enJuego && miColor && puedoEscribir && <div className="caja">
        <h3>Acciones</h3>
        <div className="botones">
          {e.ofertas.some(o => o.color !== miColor)
            ? <button type="button" className="op" onClick={() => accion('aceptar-tablas')}>Aceptar tablas</button>
            : <button type="button" className="op" disabled={e.ofertas.some(o => o.color === miColor)} onClick={() => accion('ofrecer-tablas')}>{e.ofertas.some(o => o.color === miColor) ? 'Tablas ofrecidas' : 'Ofrecer tablas'}</button>}
          {abandonar
            ? <><button type="button" className="op" onClick={() => accion('abandonar')}>Sí, abandono</button><button type="button" className="op" onClick={() => setAbandonar(false)}>No</button></>
            : <button type="button" className="op" onClick={() => setAbandonar(true)}>Abandonar</button>}
        </div>
      </div>}

      {anfitrion && puedoEscribir && mesa.asientos.every(Boolean) && (!mesa.config || e?.fin || mesa.errores.length > 0 || sinMover || mesa.asientosCambiados) && <div className="caja" data-anfitrion>
        <h3>{!mesa.config ? 'Empezar la partida' : sinMover ? 'Colores (hasta la primera jugada)' : 'Otra partida'}</h3>
        {mesa.config && !mesa.errores.length && !sinMover && <div className="botones"><button type="button" className="op" disabled={enviando} onClick={() => hacer(() => opsRevancha(mesa), 'Revancha')}>Revancha (cambian los colores)</button></div>}
        <div className="botones" role="group" aria-label="Blancas" style={{ marginTop: 8 }}>
          <span style={{ fontSize: 13 }}>Blancas:</span>
          {[['anfitrion', 'yo'], ['rival', 'el rival'], ['azar', 'al azar']].map(([k, t]) => <button key={k} type="button" className="op" aria-pressed={colorNueva === k} onClick={() => setColorNueva(k)}>{t}</button>)}
          <button type="button" className="op" disabled={enviando} onClick={empezar}>{!mesa.config ? 'Empezar' : sinMover ? 'Empezar con estos colores' : 'Partida nueva'}</button>
        </div>
        {guardadaRetomable && guardadaRetomable.id !== mesa.config?.id && <div className="botones" style={{ marginTop: 8 }}>
          <button type="button" className="op" disabled={enviando} onClick={retomar}>Retomar la partida guardada ({guardadaRetomable.jugadas.length} medias jugadas{guardadaRetomable.jugadores?.w || guardadaRetomable.jugadores?.b ? ', ' + (guardadaRetomable.jugadores.w || 'blancas') + ' – ' + (guardadaRetomable.jugadores.b || 'negras') : ''})</button>
        </div>}
        <p style={{ fontSize: 12, opacity: .75 }}>{storeListo ? 'Las partidas se guardan en el Space (LiveStore «partidas»).' : 'Las partidas solo se guardan en este equipo: el LiveStore «partidas» no está disponible (' + (store?.status ?? 'sin estado') + (store?.reason ? ': ' + store.reason : '') + ').'}</p>
      </div>}
      {!anfitrion && puedoEscribir && mesa.asientos.every(Boolean) && (!mesa.config || e?.fin) && <p style={{ fontSize: 13, margin: 0 }}>El anfitrión empieza la partida{e?.fin ? ' o la revancha' : ''}.</p>}

      {e && <div className="caja">
        <h3>Jugadas</h3>
        {e.jugadas.length ? <div className="lista" data-jugadas={e.jugadas.map(j => j.uci).join(' ')}>{e.jugadas.filter(j => j.color === 'w' || j.ply === 0).map(j => {
          const resp = e.jugadas[j.ply + 1]
          return <span key={j.ply}><b>{j.antes.full}.</b> {j.color === 'w' ? sanEs(j.san) : '… ' + sanEs(j.san)}{j.color === 'w' && resp ? ' ' + sanEs(resp.san) : ''}</span>
        })}</div> : <p>Todavía no hay jugadas.</p>}
      </div>}

      {e && <details className="caja"><summary style={{ cursor: 'pointer', fontSize: 14 }}>PGN</summary><code className="bloque">{pgn(e).replace('Ajedrez en línea · piloto', 'Ajedrez IA · sala en vivo')}</code></details>}

      {legible && (sesion.participants ?? []).length > 0 && <p style={{ fontSize: 12, opacity: .75, margin: 0 }}>
        En la sala: {sesion.participants.map(p => (p.self ? 'tú' : mesa.nombres[p.id] || p.name || 'otra persona') + (p.role === 'reader' ? ' (mirando)' : '')).join(', ')}.
      </p>}
    </div>
  </div>
}
