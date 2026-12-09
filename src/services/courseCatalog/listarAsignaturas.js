import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Asignaturas del catálogo: [{ id, nombre, codigos, programas: [{ id, nombre }] }]
export const listarAsignaturas = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/course-catalog/asignaturas`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudieron cargar las asignaturas', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
