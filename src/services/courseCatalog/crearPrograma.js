import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Crear programa ({ nombre, departamento_id }).
export const crearPrograma = async ({ nombre, departamento_id }) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/course-catalog/programas`, { nombre, departamento_id }, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo crear el programa', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
