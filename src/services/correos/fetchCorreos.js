import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Nexo > Correos: matrículas listas para el aviso (tipo matricula_docente |
// matricula_estudiante) con su estado de envío. Paginado en el servidor.
export const fetchCorreos = async ({ tipo, search = '', periodo = '', estadoEnvio = '', page = 1, perPage = 10 }) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/correos`, {
      headers: { Authorization: `Bearer ${token}` },
      params: { tipo, search, periodo, estadoEnvio, page, perPage },
    })
    const body = res.data?.body || { rows: [], total: 0 }
    return { items: body.rows || [], total: body.total || 0 }
  } catch (error) {
    throw new Error(error.response?.data?.body || 'Error al obtener los correos', { cause: error })
  }
}
