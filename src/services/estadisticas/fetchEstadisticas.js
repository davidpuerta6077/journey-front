import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// programa/departamento solo los usa Nexo (recortan usuarios, cursos y matrículas).
export const fetchEstadisticas = async ({ app, dias, programa = '', departamento = '' }) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/statistics`, {
      params: { app, dias, programa, departamento },
      headers: { Authorization: `Bearer ${token}` }
    })
    return res.data?.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || 'Error al cargar las estadísticas', { cause: error })
  }
}
