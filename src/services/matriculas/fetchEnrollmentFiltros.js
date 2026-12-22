import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Periodos y programas que existen en toda la tabla de matrículas (opciones de los filtros).
export const fetchEnrollmentFiltros = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/enrollments/filtros`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    return res.data.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || 'Error al obtener los filtros de matrículas', { cause: error })
  }
}
