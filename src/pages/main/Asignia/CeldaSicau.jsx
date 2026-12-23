import { useState } from 'react'
import { guardarDatosSicau } from '../../../services/asignia/guardarDatosSicau'
import { alertError, toastExito } from '../../../services/alerts'

// Tipo de grupo (lista de SICAU: se muestra el nombre y se guarda el id) y tipo de
// estudio de un curso. El gestor los llena en la misma fila.
export default function CeldaSicau({ curso, tiposGrupo, puedeEditar, onGuardado }) {
  const [estudio, setEstudio] = useState(curso.tipo_estudio)
  const [guardando, setGuardando] = useState(false)
  const nombre = `${curso.codigo} grupo ${curso.grupo || '—'}`
  const actual = tiposGrupo.find(t => t.id === curso.tipo_grupo_id)
  const textoGrupo = actual?.nombre || (curso.tipo_grupo_id ? `ID ${curso.tipo_grupo_id}` : 'Sin tipo de grupo')

  const guardar = async (datos) => {
    setGuardando(true)
    try {
      const c = await guardarDatosSicau(curso.id, datos)
      setEstudio(c.tipo_estudio)
      onGuardado(c)
      toastExito('Guardado')
    } catch (e) {
      setEstudio(curso.tipo_estudio)
      alertError(e.message)
    }
    setGuardando(false)
  }

  if (!puedeEditar) {
    return (
      <div className="pc-celda">
        <span className="pc-linea pc-principal">{textoGrupo}</span>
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
      <input type="text" list="sicau-tipos-estudio" maxLength={60} placeholder="Tipo de estudio" autoComplete="off" value={estudio} disabled={guardando}
        aria-label={`Tipo de estudio de ${nombre}`} onChange={(e) => setEstudio(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={() => estudio.trim().toUpperCase() !== curso.tipo_estudio && guardar({ tipo_estudio: estudio })} />
    </div>
  )
}
