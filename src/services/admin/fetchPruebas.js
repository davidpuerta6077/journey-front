import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Con `desde` (consultado_en de la respuesta anterior), los módulos sin cambios llegan sin sus pruebas.
export const fetchPruebas = async (desde) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/admin/pruebas`, {
      params: { desde },
      headers: { Authorization: `Bearer ${token}` }
    })
    return res.data.body
  } catch (error) {
    console.error(error)
    const body = error.response?.data?.body
    throw new Error(typeof body === 'string' ? body : 'Error al consultar las pruebas', { cause: error })
  }
}
