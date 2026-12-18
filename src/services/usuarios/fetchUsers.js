import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Con ~22k usuarios reales el backend pagina en BD (ver journey-api
// previewStudents): search/jornada se resuelven en el servidor, page/perPage
// traen solo esa porción. flaggedOnly trae TODA la cola de novedades/correo
// pendiente de SICAU (siempre chica, no necesita paginar).
// pendingOnly: solo los que aún no están en Moodle (pantalla de Sync).
export const fetchUsers = async ({ search = '', jornada = '', flaggedOnly = false, pendingOnly = false, page = 1, perPage = 10, sort, dir, estado } = {}) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/users/sync/preview/`, { search, jornada, flaggedOnly, pendingOnly, page, perPage, sort, dir, estado }, {
      headers: { Authorization: `Bearer ${token}` }
    })
    const body = res.data?.body || { items: [], total: 0 }
    return {
      items: (body.items || []).map(u => ({
        ...u,
        nombre: `${u.firstname || ''} ${u.lastname || ''}`.trim(),
        departamento: u.departamento_academico || '-',
      })),
      total: body.total || 0,
    }
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || 'Error al obtener usuarios', { cause: error })
  }
}