import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Deja en cola el aviso: { tipo, ids } para los elegidos, o { tipo, todos: true,
// periodo, search, estadoEnvio } para todos los del filtro. La API los envía
// por lotes en segundo plano. Devuelve { encolados }.
export const encolarCorreos = async (payload) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/correos/encolar`, payload, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body || { encolados: 0 }
  } catch (error) {
    throw new Error(error.response?.data?.body || 'No se pudieron enviar los correos', { cause: error })
  }
}
