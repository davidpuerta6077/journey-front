import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Asigna en SICAU el docente de cada curso (un POST por docente, con course_id). Pocos cursos por llamada:
// la API los envía uno tras otro. extra = { corregido: true } para reenviar los que cambiaron de docente.
export const asignarDocentesSicau = async (periodo, ids, extra = {}) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/asignia/sicau/profesores`, { periodo, ids, ...extra }, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudieron enviar los docentes a SICAU', { cause: error })
  }
}
