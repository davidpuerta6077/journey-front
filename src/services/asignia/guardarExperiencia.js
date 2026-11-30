import axios from 'axios'
import config from '../../config'

const BASE = config.api_domain.url_base

// Pantalla pública del profesor: actualiza sus años de experiencia como docente (0 a 80).
export const guardarExperiencia = async ({ documento, correo, fecha_expedicion_cedula }, anios_experiencia) => {
  try {
    const res = await axios.post(`${BASE}/asignia-publico/experiencia`, { documento, correo, fecha_expedicion_cedula, anios_experiencia }, { timeout: 30000 })
    return res.data?.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || 'No se pudieron guardar tus años de experiencia', { cause: error })
  }
}
