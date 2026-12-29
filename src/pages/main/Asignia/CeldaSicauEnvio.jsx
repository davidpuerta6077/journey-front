import useGuardarSicau from './useGuardarSicau'
import { JORNADAS_SICAU, VINCULACIONES_SICAU, INTENSIDADES_SICAU, nombreDe } from './sicauCatalogos'

// Jornada, tipo de vinculación y tipo de intensidad con que se envía el curso a SICAU.
export default function CeldaSicauEnvio({ curso, puedeEditar, onGuardado }) {
  const { guardando, guardar } = useGuardarSicau(curso, onGuardado)
  const nombre = `${curso.codigo} grupo ${curso.grupo || '—'}`
  const { jornada, vinculacion, intensidad } = curso.datos_sicau

  if (!puedeEditar) {
    return (
      <div className="pc-celda">
        <span className="pc-linea pc-principal">{nombreDe(JORNADAS_SICAU, jornada) || 'Sin jornada'}</span>
        <span className="pc-linea pc-sec">{nombreDe(VINCULACIONES_SICAU, vinculacion) || 'Sin vinculación'}</span>
        <span className="pc-linea pc-sec">{intensidad}</span>
      </div>
    )
  }
  return (
    <div className="pc-celda sicau-celda">
      <select value={jornada} disabled={guardando} title="Jornada" aria-label={`Jornada para SICAU de ${nombre}`} onChange={(e) => guardar({ sicau_jornada: e.target.value })}>
        {!jornada && <option value="">Sin jornada</option>}
        {JORNADAS_SICAU.map(j => <option key={j.id} value={j.id}>{j.nombre}</option>)}
      </select>
      <select value={vinculacion} disabled={guardando} title="Tipo de vinculación" aria-label={`Tipo de vinculación de ${nombre}`} onChange={(e) => guardar({ sicau_vinculacion: e.target.value })}>
        {!vinculacion && <option value="">Sin vinculación</option>}
        {VINCULACIONES_SICAU.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
      </select>
      <select value={intensidad} disabled={guardando} title={`Tipo de intensidad: ${intensidad}`} aria-label={`Tipo de intensidad de ${nombre}`} onChange={(e) => guardar({ tipo_intensidad: e.target.value })}>
        {INTENSIDADES_SICAU.map(t => <option key={t} value={t}>{t}</option>)}
      </select>
    </div>
  )
}
