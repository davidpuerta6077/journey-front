import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Sin módulo se ejecutan todas.
export const ejecutarPruebas = async (modulo) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/admin/pruebas`, { modulo }, {
      headers: { Authorization: `Bearer ${token}` }
    })
    return res.data.body
  } catch (error) {
    console.error(error)
    const body = error.response?.data?.body
    throw new Error(typeof body === 'string' ? body : 'Error al iniciar las pruebas', { cause: error })
  }
}
