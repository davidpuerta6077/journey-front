import { useState } from 'react'
import { CloudAlert, CloudCheck, CloudOff, UserCheck, UserCog, UserX } from 'lucide-react'
import { resolverSicau } from '../../../services/asignia/resolverSicau'
import { resolverDocenteSicau } from '../../../services/asignia/resolverDocenteSicau'
import { alertError, confirmAccion, toastExito } from '../../../services/alerts'

// Estado del curso frente a SICAU; lo calcula la API (api/asignia/sicau.js).
const ESTADOS = {
  Sincronizado: [CloudCheck, 'aceptado', 'SICAU ya tiene este curso'],
  Modificado: [CloudAlert, 'responder', 'Cambió después de crearlo: elimínalo en SICAU antes de volver a enviarlo'],
  'Por confirmar': [CloudAlert, 'responder', 'SICAU no respondió con claridad: revisa allá si el grupo se creó'],
  'Sin sincronizar': [CloudOff, 'neutro', 'Este curso todavía no se ha creado en SICAU'],
}

// Estado del docente frente a SICAU (verde enviado, rojo sin enviar, amarillo modificado o por confirmar).
const ESTADOS_DOCENTE = {
  Enviado: [UserCheck, 'aceptado', 'SICAU ya tiene al docente de este curso'],
  'Sin enviar': [UserX, 'rechazado', 'El docente todavía no se ha asignado en SICAU'],
  Modificado: [UserCog, 'responder', 'Cambió el docente después de enviarlo: corrígelo en SICAU y vuelve a sincronizar'],
  'Por confirmar': [UserCog, 'responder', 'SICAU no respondió con claridad: revisa allá si el docente quedó asignado'],
}

export default function EstadoSicau({ curso, puedeEditar, onResuelto }) {
  const [numero, setNumero] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [Icono, tono, ayuda] = ESTADOS[curso.sicau]
  const docente = ESTADOS_DOCENTE[curso.sicau_docente]
  const IconoDocente = docente?.[0]

  const resolverDocente = async (asignado) => {
    const ok = await confirmAccion({
      title: asignado ? '¿El docente quedó asignado en SICAU?' : '¿El docente NO quedó asignado en SICAU?',
      text: asignado ? 'El docente quedará como enviado y no se volverá a enviar.'
        : 'El docente quedará disponible para enviarse otra vez. Si en SICAU sí está asignado, se duplicaría.',
      icon: 'warning',
      confirmButtonText: 'Sí, confirmo',
    })
    if (!ok) return
    setGuardando(true)
    try {
      await resolverDocenteSicau(curso.id, { asignado })
      toastExito('Guardado')
      onResuelto()
    } catch (e) {
      alertError(e.message)
    }
    setGuardando(false)
  }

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
      {docente && (
        <>
          <span className={`pc-sicau-estado marca-${docente[1]}`} title={docente[2]}>
            <IconoDocente size={16} aria-hidden="true" />
            <span><small>Docente en SICAU</small> {curso.sicau_docente}</span>
          </span>
          {curso.sicau_docente_mensaje && curso.sicau_docente !== 'Enviado' && (
            <span className="pc-linea pc-sec" title={curso.sicau_docente_mensaje}>{curso.sicau_docente_mensaje}</span>
          )}
          {curso.sicau_docente === 'Por confirmar' && puedeEditar && (
            <div className="sicau-celda pc-celda">
              <button type="button" className="btn-secondary" disabled={guardando} onClick={() => resolverDocente(true)}>Sí quedó asignado</button>
              <button type="button" className="btn-secondary" disabled={guardando} onClick={() => resolverDocente(false)}>No quedó asignado</button>
            </div>
          )}
        </>
      )}
    </>
  )
}
