import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

export const cambiarEstadoProfesor = async (id, activo, motivo) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.put(`${BASE}/asignia/profesores/${id}/estado`, { activo, motivo }, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo cambiar el estado del profesor', { cause: error })
  }
}
