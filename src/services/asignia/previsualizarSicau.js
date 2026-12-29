import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Qué cursos de los ids están completos para crearse en SICAU. No envía nada. Máximo 200 ids.
export const previsualizarSicau = async (periodo, ids) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/asignia/sicau/cursos/previa`, { periodo, ids }, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo revisar los cursos', { cause: error })
  }
}
