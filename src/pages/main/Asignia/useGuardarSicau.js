import { useState } from 'react'
import { guardarDatosSicau } from '../../../services/asignia/guardarDatosSicau'
import { alertError, toastExito } from '../../../services/alerts'

// Guarda un dato para SICAU de un curso apenas se elige.
export default function useGuardarSicau(curso, onGuardado) {
  const [guardando, setGuardando] = useState(false)
  const guardar = async (datos) => {
    setGuardando(true)
    try {
      onGuardado(await guardarDatosSicau(curso.id, datos))
      toastExito('Guardado')
    } catch (e) {
      alertError(e.message)
    }
    setGuardando(false)
  }
  return { guardando, guardar }
}
