import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Envía un correo de prueba con lo guardado en Configuración > Correo.
export const probarCorreo = async (para) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/admin/correo/probar`, { para }, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 30000,
    })
    return res.data?.body
  } catch (error) {
    throw new Error(error.response?.data?.body || 'No se pudo enviar el correo de prueba', { cause: error })
  }
}
