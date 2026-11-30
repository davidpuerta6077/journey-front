import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Renombrar habilidad.
export const actualizarHabilidad = async (id, nombre) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.put(`${BASE}/asignia/habilidades/${id}`, { nombre }, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo renombrar la habilidad', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
