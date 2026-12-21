import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Carga masiva del inventario de aulas (.xlsx "Distribución de aulas"). Crea o actualiza por sede + código.
// Devuelve { hoja, hojas, total, creadas, actualizadas, omitidas, conError, errores, avisos }.
export const cargarAulas = async (archivo, hoja = '') => {
  try {
    const token = awsAuth.getToken()
    const form = new FormData()
    form.append('archivo', archivo)
    if (hoja) form.append('hoja', hoja)
    const res = await axios.post(`${BASE}/asignia/aulas/cargar`, form, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo cargar el archivo', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
