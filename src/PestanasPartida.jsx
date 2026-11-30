import React from 'react'
import { GameControlIcon } from './piezas.jsx'

const sections = [
  ['game', 'Partida', 'moves'],
  ['lab', 'Análisis', 'chart'],
  ['training', 'Entrenamiento', 'target'],
]

function moveFocus(event, index, onSelect) {
  const tabList = event.currentTarget.parentElement
  let next
  switch (event.key) {
    case 'ArrowRight':
      next = (index + 1) % sections.length
      break
    case 'ArrowLeft':
      next = (index + sections.length - 1) % sections.length
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = sections.length - 1
      break
  }
  if (next === undefined) return
  event.preventDefault()
  const [id] = sections[next]
  onSelect(id)
  tabList.querySelector('#tab-' + id)?.focus()
}

export function PestanasPartida({ activeSection, onSelect }) {
  return (
    <div className="section-tabs" role="tablist" aria-label="Secciones de la partida">
      {sections.map(([id, label, icon], index) => (
        <button
          key={id}
          type="button"
          role="tab"
          tabIndex={activeSection === id ? 0 : -1}
          onKeyDown={(event) => moveFocus(event, index, onSelect)}
          id={'tab-' + id}
          aria-selected={activeSection === id}
          aria-controls={'section-' + id}
          className="section-tab"
          aria-label={label}
          title={label}
          onClick={() => onSelect(id)}
        >
          <GameControlIcon name={icon} />
          <span className="section-tab-label">{label}</span>
        </button>
      ))}
    </div>
  )
}
