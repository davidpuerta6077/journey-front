import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Indicadores reales de Nexo: { serie: [{ dia, usuarios, cursos, matriculas }] (acumulado
// por día, últimos `dias`), pendientes: { usuarios, cursos, matriculas } (sin sincronizar) }.
// `filtros` = { periodo, departamento, programa }: recortan la serie y los pendientes.
// La respuesta trae además `filtros` con las opciones disponibles de cada desplegable.
export const fetchIndicadoresNexo = async (dias = 30, filtros = {}) => {
  try {
    const res = await axios.get(`${BASE}/admin/nexo-indicadores`, {
      params: { dias, periodo: filtros.periodo || '', departamento: filtros.departamento || '', programa: filtros.programa || '' },
      headers: { Authorization: `Bearer ${awsAuth.getToken()}` },
    })
    return res.data.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || 'Error al obtener los indicadores de Nexo', { cause: error })
  }
}
