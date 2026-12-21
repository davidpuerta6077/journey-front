import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Actualizar aula (el código no cambia).
export const actualizarAula = async (codigo, aula) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.put(`${BASE}/asignia/aulas/${encodeURIComponent(codigo)}`, aula, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo actualizar el aula', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
