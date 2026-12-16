import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Actualizar asignatura ({ nombre, codigos: [], programa_ids: [] }).
export const actualizarAsignatura = async (id, datos) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.put(`${BASE}/course-catalog/asignaturas/${id}`, datos, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo actualizar la asignatura', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
