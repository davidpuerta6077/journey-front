import { CloudAlert, CloudCheck, CloudOff } from 'lucide-react'

// Estado del curso frente a SICAU; lo calcula la API (api/asignia/sicau.js).
const ESTADOS = {
  Sincronizado: [CloudCheck, 'aceptado', 'SICAU ya tiene este curso'],
  Modificado: [CloudAlert, 'responder', 'Cambió después de crearlo: elimínalo en SICAU antes de volver a enviarlo'],
  'Por confirmar': [CloudAlert, 'responder', 'SICAU no respondió: revisa allá si el grupo se creó'],
  'Sin sincronizar': [CloudOff, 'neutro', 'Este curso todavía no se ha creado en SICAU'],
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
