import { useState } from 'react'
import { guardarDatosSicau } from '../../../services/asignia/guardarDatosSicau'
import { alertError, toastExito } from '../../../services/alerts'

// Tipo de grupo (lista de SICAU; su id es el nombre), capacidad y tipo de estudio de un
// curso. Sin capacidad propia se usa la máxima del tipo.
export default function CeldaSicau({ curso, tiposGrupo, tiposEstudio, puedeEditar, onGuardado }) {
  const [guardando, setGuardando] = useState(false)
  const nombre = `${curso.codigo} grupo ${curso.grupo || '—'}`
  const actual = tiposGrupo.find(t => t.id === curso.tipo_grupo_id)
  const capacidad = curso.capacidad ?? actual?.capacidad ?? ''
  const textoGrupo = actual?.nombre || (curso.tipo_grupo_id ? `ID ${curso.tipo_grupo_id}` : 'Sin tipo de grupo')

  const guardar = async (datos) => {
    setGuardando(true)
    try {
      const c = await guardarDatosSicau(curso.id, datos)
      onGuardado(c)
      toastExito('Guardado')
    } catch (e) {
      alertError(e.message)
    }
    setGuardando(false)
  }

  if (!puedeEditar) {
    return (
      <div className="pc-celda">
        <span className="pc-linea pc-principal">{textoGrupo}</span>
        {capacidad !== '' && <span className="pc-linea pc-sec">Capacidad {capacidad}</span>}
        <span className="pc-linea pc-sec">{curso.tipo_estudio || 'Sin tipo de estudio'}</span>
      </div>
    )
  }
  return (
    <div className="pc-celda sicau-celda">
      <select value={curso.tipo_grupo_id} disabled={guardando || !tiposGrupo.length} aria-label={`Tipo de grupo de ${nombre}`}
        title={tiposGrupo.length ? textoGrupo : 'La lista se habilita cuando SICAU entregue su endpoint'} onChange={(e) => guardar({ tipo_grupo_id: e.target.value })}>
        <option value="">Sin tipo de grupo</option>
        {curso.tipo_grupo_id && !actual && <option value={curso.tipo_grupo_id}>{textoGrupo}</option>}
        {tiposGrupo.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
      </select>
      <input key={capacidad} type="number" min={1} max={1000} defaultValue={capacidad} placeholder="Capacidad" disabled={guardando || !curso.tipo_grupo_id}
        aria-label={`Capacidad de ${nombre}`} title="Capacidad; vacía vuelve a la máxima del tipo de grupo"
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => e.target.value !== String(capacidad) && guardar({ capacidad: e.target.value })} />
      <select value={curso.tipo_estudio || ''} disabled={guardando} aria-label={`Tipo de estudio de ${nombre}`} onChange={(e) => guardar({ tipo_estudio: e.target.value })}>
        <option value="">Sin tipo de estudio</option>
        {curso.tipo_estudio && !tiposEstudio.includes(curso.tipo_estudio) && <option value={curso.tipo_estudio}>{curso.tipo_estudio}</option>}
        {tiposEstudio.map(t => <option key={t} value={t}>{t}</option>)}
      </select>
    </div>
  )
}
