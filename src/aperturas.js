// Libro local de aperturas para las series del Laboratorio.
// Cada apertura se juega dos veces seguidas con los colores invertidos; el orden depende de la semilla.
import { normalizeSan } from './tablero.js'

export const OPENINGS=[
  {id:'espanola',name:'Española',moves:['e4','e5','Nf3','Nc6','Bb5','a6']},
  {id:'italiana',name:'Italiana',moves:['e4','e5','Nf3','Nc6','Bc4','Bc5']},
  {id:'dos-caballos',name:'Dos caballos',moves:['e4','e5','Nf3','Nc6','Bc4','Nf6']},
  {id:'escocesa',name:'Escocesa',moves:['e4','e5','Nf3','Nc6','d4','exd4']},
  {id:'petrov',name:'Petrov',moves:['e4','e5','Nf3','Nf6','Nxe5','d6']},
  {id:'siciliana-abierta',name:'Siciliana abierta',moves:['e4','c5','Nf3','d6','d4','cxd4','Nxd4','Nf6']},
  {id:'siciliana-alapin',name:'Siciliana Alapin',moves:['e4','c5','c3','Nf6','e5','Nd5']},
  {id:'francesa',name:'Francesa Winawer',moves:['e4','e6','d4','d5','Nc3','Bb4']},
  {id:'caro-kann',name:'Caro-Kann',moves:['e4','c6','d4','d5','Nc3','dxe4','Nxe4','Bf5']},
  {id:'escandinava',name:'Escandinava',moves:['e4','d5','exd5','Qxd5','Nc3','Qa5']},
  {id:'pirc',name:'Pirc',moves:['e4','d6','d4','Nf6','Nc3','g6']},
  {id:'gambito-dama-rehusado',name:'Gambito de dama rehusado',moves:['d4','d5','c4','e6','Nc3','Nf6']},
  {id:'gambito-dama-aceptado',name:'Gambito de dama aceptado',moves:['d4','d5','c4','dxc4','Nf3','Nf6']},
  {id:'eslava',name:'Eslava',moves:['d4','d5','c4','c6','Nf3','Nf6']},
  {id:'india-rey',name:'India de rey',moves:['d4','Nf6','c4','g6','Nc3','Bg7','e4','d6']},
  {id:'nimzoindia',name:'Nimzoindia',moves:['d4','Nf6','c4','e6','Nc3','Bb4']},
  {id:'grunfeld',name:'Grünfeld',moves:['d4','Nf6','c4','g6','Nc3','d5']},
  {id:'holandesa',name:'Holandesa',moves:['d4','f5','g3','Nf6','Bg2','e6']},
  {id:'inglesa',name:'Inglesa',moves:['c4','e5','Nc3','Nf6','Nf3','Nc6']},
  {id:'reti',name:'Réti',moves:['Nf3','d5','g3','Nf6','Bg2','e6']}
]
export const openingById = id => OPENINGS.find(o=>o.id===id)||null

// Orden reproducible: barajado de Fisher-Yates con un generador derivado de la semilla.
export const openingOrder = (seed,count) => {
  let h=2166136261
  for(const char of String(seed))h=Math.imul(h^char.charCodeAt(0),16777619)>>>0
  const next=()=>{h^=h<<13;h>>>=0;h^=h>>>17;h^=h<<5;h>>>=0;return h}
  const ids=OPENINGS.map(o=>o.id)
  for(let i=ids.length-1;i>0;i--){const j=next()%(i+1);[ids[i],ids[j]]=[ids[j],ids[i]]}
  return ids.slice(0,Math.max(0,Math.min(ids.length,count)))
}
// Apertura de la partida `game` (1, 2, …) de la serie: la misma para cada par.
export const openingForGame = (openings,game) => openings?.[Math.floor((game-1)/2)]??null

// Juega la apertura desde `start` con las reglas dadas y devuelve la posición y sus entradas de historial.
export const playOpening = ({legal,san,apply,copyPos,positionKey},opening,start) => {
  let position=start
  const history=[]
  for(const token of opening.moves){
    const move=legal(position).find(m=>normalizeSan(san(position,m))===normalizeSan(token))
    if(!move)throw Error('Apertura '+opening.id+': jugada ilegal '+token)
    history.push({move:{...move},notation:san(position,move),full:position.full,color:position.turn,player:'Libro',before:copyPos(position),keyBefore:positionKey(position)})
    position=apply(position,move,move.promotion||'q')
  }
  return {position,history}
}
