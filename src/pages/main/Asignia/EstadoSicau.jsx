import { CloudAlert, CloudCheck, CloudOff } from 'lucide-react'

// Si SICAU ya recibió el curso y su profesor (ver estadoSicau en AsigniaAdmin.jsx).
const ESTADOS = {
  Sincronizado: [CloudCheck, 'aceptado', 'SICAU ya tiene este curso y su profesor'],
  'Falta profesor': [CloudAlert, 'responder', 'SICAU ya tiene el curso, pero falta enviarle el profesor'],
  'Con cambios': [CloudAlert, 'responder', 'El curso cambió después del último envío a SICAU'],
  'Sin sincronizar': [CloudOff, 'neutro', 'Este curso todavía no se ha enviado a SICAU'],
}

export default function EstadoSicau({ estado }) {
  const [Icono, tono, ayuda] = ESTADOS[estado]
  return (
    <span className={`pc-sicau-estado marca-${tono}`} title={ayuda}>
      <Icono size={16} aria-hidden="true" />
      <span><small>SICAU</small> {estado}</span>
    </span>
  )
}
