import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Estado de cada conexión con Moodle: [{ clave, nombre, uso, estado, detalle, ms }].
export const fetchEstadoMoodle = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/admin/moodle-estado`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body || []
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || 'No se pudo consultar el estado de Moodle', { cause: error })
  }
}
