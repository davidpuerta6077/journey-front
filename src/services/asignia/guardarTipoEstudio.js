import axios from 'axios'
import config from '../../config'

const BASE = config.api_domain.url_base

// Pantalla pública del profesor: actualiza su tipo de estudio (texto informativo).
export const guardarTipoEstudio = async ({ documento, correo, fecha_expedicion_cedula }, tipo_estudio) => {
  try {
    const res = await axios.post(`${BASE}/asignia-publico/tipo-estudio`, { documento, correo, fecha_expedicion_cedula, tipo_estudio }, { timeout: 30000 })
    return res.data?.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || 'No se pudo guardar tu tipo de estudio', { cause: error })
  }
}
