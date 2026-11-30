// Carga los módulos de src/ en Node sin depender de la versión de Node:
// quita import/export y los evalúa juntos en un contexto aislado.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const raiz=path.resolve(__dirname,'..')
const MODULOS=['src/tablero.js','src/motor.js','src/sala.js']
function cargarSala(base=raiz){
  const fuente=MODULOS.map(rel=>fs.readFileSync(path.join(base,rel),'utf8').replace(/^import [^\n]*\n/gm,'').replace(/^export \{[^}]*\}\n/gm,'').replace(/^export /gm,'')).join('\n')
  return vm.runInNewContext(fuente+';({FORMATO,INICIO,COLOR_NOMBRE,COLOR_LETRA,archivoVacio,problemasArchivo,reconstruir,buscarJugada,actuar,pgn,uciDe,sanEs,legal,apply,san,NIVELES,NIVEL_NOMBRE,jugadaMotor,MODOS,COMENTARIO_MAX,nombreAgente,fen,posicionAgente,FORMATO_1,TIPOS,accionesDe,empezada})',{performance,setTimeout})
}
module.exports={cargarSala,raiz}
