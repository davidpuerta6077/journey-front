import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Programas del catálogo: [{ id, nombre, departamento_id, departamento, asignaturas }]
export const listarProgramas = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/course-catalog/programas`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudieron cargar los programas', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
