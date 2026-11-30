import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Catálogo de cursos: [{ id, programa_id, programa, area_id, area, nombre, codigos, habilidades: [{ id, nombre }], req_anios, observacion }]
export const listarCatalogoCursos = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/asignia/catalogo-cursos`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo cargar el catálogo de cursos', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
