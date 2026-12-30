import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// tipo: 'cursos' (los docentes van por asignarDocentesSicau). La API crea uno por llamada, el que
// esté completo; extra = { eliminado: true } para reenviar uno modificado.
export const sincronizarSicau = async (tipo, periodo, ids, extra = {}) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/asignia/sicau/${tipo}`, { periodo, ids, ...extra }, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo enviar el lote a SICAU', { cause: error })
  }
}
