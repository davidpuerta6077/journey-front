import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Con el historial de SIADI la tabla pasó de ~1k a ~150k matrículas: el
// backend pagina en BD (ver journey-api listEnrollmentsWithUsersPage),
// search/periodo/programa/role se resuelven en el servidor.
export const fetchEnrollmentsList = async ({ search = '', periodo = '', programa = '', role = '', page = 1, perPage = 10, sort, dir, estado } = {}) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/enrollments/list`, {
      headers: { Authorization: `Bearer ${token}` },
      params: { search, periodo, programa, role, page, perPage, sort, dir, estado }
    })
    const body = res.data?.body || { rows: [], total: 0 }
    return {
      items: (body.rows || []).map(e => ({
        ...e,
        nombre_estudiante: `${e.firstname || ''} ${e.lastname || ''}`.trim()
      })),
      total: body.total || 0,
    }
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || 'Error al obtener matrículas', { cause: error })
  }
}
