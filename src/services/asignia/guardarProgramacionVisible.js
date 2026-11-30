import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Mostrar u ocultar la programación a los profesores (p. ej. mientras se carga).
export const guardarProgramacionVisible = async (visible) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.put(`${BASE}/asignia/programacion-visible`, { visible }, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo cambiar la visibilidad de la programación', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
