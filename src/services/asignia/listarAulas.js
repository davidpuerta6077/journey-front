import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Inventario de aulas: { aulas: [{ codigo, nombre, departamento_id, departamento, disponibilidad, recursos }], dias, bloques }.
export const listarAulas = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/asignia/aulas`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudieron cargar las aulas', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
