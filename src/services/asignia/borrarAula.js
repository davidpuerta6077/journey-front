import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Borrar aula (falla si tiene clases en la programación).
export const borrarAula = async (codigo) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.delete(`${BASE}/asignia/aulas/${encodeURIComponent(codigo)}`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo borrar el aula', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
