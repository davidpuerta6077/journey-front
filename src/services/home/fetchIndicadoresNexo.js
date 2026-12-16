import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Indicadores reales de Nexo: { serie: [{ dia, usuarios, cursos, matriculas }] (acumulado
// por día, últimos `dias`), pendientes: { usuarios, cursos, matriculas } (sin sincronizar) }.
export const fetchIndicadoresNexo = async (dias = 30) => {
  try {
    const res = await axios.get(`${BASE}/admin/nexo-indicadores`, {
      params: { dias },
      headers: { Authorization: `Bearer ${awsAuth.getToken()}` },
    })
    return res.data.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || 'Error al obtener los indicadores de Nexo', { cause: error })
  }
}
