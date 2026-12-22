import { CopiarDato, CoincidenciaDetalle } from './PerfilProfesor'

// "Ruben Dario Fonnegra Tarazona" -> "RF": nombre y primer apellido (o las dos primeras palabras).
function iniciales(nombre) {
  const p = String(nombre || '').trim().split(/\s+/).filter(Boolean)
  const segunda = p.length >= 4 ? p[2] : p[1]
  return ((p[0]?.[0] || '') + (segunda?.[0] || '')).toUpperCase()
}

// Celda de profesor de las tablas de Mi cátedra (Programación y Postulaciones):
// iniciales, nombre, correo copiable, tipo de contratación, coincidencia de habilidades y lo que se agregue debajo.
export default function CeldaProfesor({ nombre, documento, correo, vinculacion, coincidencia, avatar, vacio = 'Vacante', children }) {
  if (!nombre) {
    return (
      <div className="pc-profesor pc-vacante">
        <span className="pc-iniciales" aria-hidden="true" />
        <div className="pc-celda"><span className="pc-linea pc-sec">{vacio}</span></div>
      </div>
    )
  }
  return (
    <div className="pc-profesor">
      {avatar || <span className="pc-iniciales" aria-hidden="true">{iniciales(nombre)}</span>}
      <div className="pc-celda">
        <span className="pc-linea pc-principal" title={[nombre, documento && `CC ${documento}`].filter(Boolean).join('\n')}>{nombre}</span>
        <span className="pc-linea pc-sec pc-contacto">
          {correo ? <CopiarDato texto={correo} etiqueta="Correo" />
            : documento ? <CopiarDato texto={documento} etiqueta="Documento" /> : 'Sin correo'}
        </span>
        {vinculacion && <span className="pc-linea pc-sec" title="Tipo de contratación">{vinculacion}</span>}
        {coincidencia && <span className="pc-linea-libre"><CoincidenciaDetalle m={coincidencia} /></span>}
        {children}
      </div>
    </div>
  )
}
