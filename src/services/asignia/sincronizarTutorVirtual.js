import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

export const sincronizarTutorVirtual = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/asignia/profesores/tutor-virtual/sincronizar`, {}, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo consultar Moodle', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
