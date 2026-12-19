import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Lleva timeout: sin él, una API colgada deja la app en el loader para siempre.
// Quien llama distingue con error.cause?.response?.status: 401 = token
// rechazado; sin response = la API no respondió.
export const fetchPermissions = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/auth/permissions`, {
      timeout: 15000,
      headers: { Authorization: `Bearer ${token}` }
    })
    return res.data?.body?.user_permissions || null
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.message || 'Error al obtener los permisos', { cause: error })
  }
}
