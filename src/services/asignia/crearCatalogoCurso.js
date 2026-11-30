import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Crear curso del catálogo ({ programa_id, area_id, nombre, codigos, habilidades: [nombres], req_anios, observacion }).
export const crearCatalogoCurso = async (datos) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/asignia/catalogo-cursos`, datos, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo crear el curso', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
