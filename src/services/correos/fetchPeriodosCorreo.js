import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

export const fetchPeriodosCorreo = async (tipo) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/correos/periodos`, {
      headers: { Authorization: `Bearer ${token}` },
      params: { tipo },
    })
    return res.data?.body || []
  } catch (error) {
    throw new Error(error.response?.data?.body || 'Error al obtener los periodos', { cause: error })
  }
}
