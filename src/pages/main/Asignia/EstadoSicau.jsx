import { useState } from 'react'
import { CloudAlert, CloudCheck, CloudOff } from 'lucide-react'
import { resolverSicau } from '../../../services/asignia/resolverSicau'
import { alertError, confirmAccion, toastExito } from '../../../services/alerts'

// Estado del curso frente a SICAU; lo calcula la API (api/asignia/sicau.js).
const ESTADOS = {
  Sincronizado: [CloudCheck, 'aceptado', 'SICAU ya tiene este curso'],
  Modificado: [CloudAlert, 'responder', 'Cambió después de crearlo: elimínalo en SICAU antes de volver a enviarlo'],
  'Por confirmar': [CloudAlert, 'responder', 'SICAU no respondió con claridad: revisa allá si el grupo se creó'],
  'Sin sincronizar': [CloudOff, 'neutro', 'Este curso todavía no se ha creado en SICAU'],
}

export default function EstadoSicau({ curso, puedeEditar, onResuelto }) {
  const [numero, setNumero] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [Icono, tono, ayuda] = ESTADOS[curso.sicau]

  const resolver = async (creado) => {
    const ok = await confirmAccion({
      title: creado ? `¿El grupo ${numero} existe en SICAU?` : '¿El grupo NO se creó en SICAU?',
      text: creado ? 'El curso quedará como sincronizado y no se volverá a enviar.'
        : 'El curso quedará disponible para enviarse otra vez. Si el grupo sí existe, se duplicaría.',
      icon: 'warning',
      confirmButtonText: 'Sí, confirmo',
    })
    if (!ok) return
    setGuardando(true)
    try {
      await resolverSicau(curso.id, creado ? { creado, numero } : { creado })
      toastExito('Guardado')
      onResuelto()
    } catch (e) {
      alertError(e.message)
    }
    setGuardando(false)
  }

  return (
    <>
      <span className={`pc-sicau-estado marca-${tono}`} title={ayuda}>
        <Icono size={16} aria-hidden="true" />
        <span><small>SICAU</small> {curso.sicau}</span>
      </span>
      {curso.sicau_numero && <span className="pc-linea pc-sec">Grupo SICAU {curso.sicau_numero}</span>}
      {curso.sicau_error && <span className="pc-linea pc-sec" title={curso.sicau_error}>{curso.sicau_error}</span>}
      {curso.sicau === 'Por confirmar' && puedeEditar && (
        <div className="sicau-celda pc-celda">
          <input type="text" inputMode="numeric" maxLength={6} placeholder="Número de grupo" value={numero} disabled={guardando}
            aria-label={`Número de grupo en SICAU de ${curso.codigo}`} onChange={(e) => setNumero(e.target.value.replace(/\D/g, ''))} />
          <button type="button" className="btn-secondary" disabled={guardando || !numero} onClick={() => resolver(true)}>Sí se creó</button>
          <button type="button" className="btn-secondary" disabled={guardando} onClick={() => resolver(false)}>No se creó</button>
        </div>
      )}
    </>
  )
}
