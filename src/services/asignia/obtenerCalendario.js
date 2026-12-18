import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// { periodo, periodos, semestre, semanas, noLaborables, sesiones, invalidas, cruces, carga, sesionesRelacionadas? }
// criterios: lo que debe coincidir TODO para reportar el cruce (vacío = todos los cruces).
// campos: qué define la cohorte.
export const obtenerCalendario = async ({ periodo, documento, criterios, campos } = {}) => {
  try {
    const token = awsAuth.getToken()
    const params = new URLSearchParams()
    if (periodo) params.set('periodo', periodo)
    if (documento) params.set('documento', documento)
    if (criterios?.length) params.set('criterios', criterios.join(','))
    if (campos) params.set('campos', campos.join(','))
    const res = await axios.get(`${BASE}/asignia/calendario${params.size ? `?${params}` : ''}`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo cargar el calendario', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
