import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// { activo, configurado, conteos: { [tipo]: { pendiente, enviando, enviado, error } } }
export const fetchResumenCorreos = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/correos/resumen`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body || { activo: false, configurado: false, conteos: {} }
  } catch (error) {
    throw new Error(error.response?.data?.body || 'Error al obtener el estado de los correos', { cause: error })
  }
}
