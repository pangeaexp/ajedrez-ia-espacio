import { useEffect, useRef, useState } from 'react'
import { clockRemaining } from './partida.js'

export function useReloj({clock, pos, canRun, canChangeImmediately, dispatchGame, setNotice}) {
  const [timeControl, setTimeControl] = useState('none')
  const [clockNow, setClockNow] = useState(() => performance.now())
  const clockRef = useRef(null)
  const clockRunning = Boolean(clock) && canRun
  const clockPending = timeControl !== (clock?.control ?? 'none')
  clockRef.current = clock

  useEffect(() => {
    dispatchGame({type:'clockRun', running:clockRunning, now:performance.now()})
  }, [clockRunning, clock])

  useEffect(() => {
    if (!clockRunning) return
    const id = setInterval(() => setClockNow(performance.now()), 200)
    return () => clearInterval(id)
  }, [clockRunning])

  useEffect(() => {
    const turn = pos.turn
    if (clockRunning && clock.since !== null && clockRemaining(clock, turn, turn, clockNow) <= 0) {
      dispatchGame({type:'flag', now:clockNow})
    }
  }, [clockNow])

  const clockShown = color => clock ? clockRemaining(clock, color, pos.turn, clockNow) : 0
  const clockForNewGame = (control = timeControl) => control === 'none' ? null : {control}

  // Antes de la primera jugada, el control elegido se aplica al instante.
  const changeTimeControl = value => {
    setTimeControl(value)
    if (canChangeImmediately) {
      dispatchGame({type:'load', pos, clock:clockForNewGame(value)})
      setNotice('')
    } else if (value !== (clock?.control ?? 'none')) {
      setNotice((value === 'none' ? 'Sin reloj' : 'Reloj ' + value.replace('+', ' + ')) +
        ': pulsa Nueva partida para aplicarlo.')
    }
  }

  const clockSnapshot = () => clock ? {
    control:clock.control,
    w:clockRemaining(clock, 'w', pos.turn, performance.now()),
    b:clockRemaining(clock, 'b', pos.turn, performance.now()),
  } : null

  // Una búsqueda programada lee el reloj vigente cuando se ejecuta su temporizador.
  const searchClock = () => {
    const liveClock = clockRef.current
    const now = performance.now()
    if (!liveClock) return null
    return {
      wtime:clockRemaining(liveClock, 'w', pos.turn, now),
      btime:clockRemaining(liveClock, 'b', pos.turn, now),
      winc:liveClock.inc,
      binc:liveClock.inc,
    }
  }

  return {timeControl, setTimeControl, changeTimeControl, clockForNewGame, clockRunning, clockPending, clockShown, clockSnapshot, searchClock}
}
