import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Ocupación del periodo: { periodo, ocupacion: { CODIGO: { Lunes: { '06:00': [{ curso_id, codigo, curso, grupo, programa }] } } } }.
export const ocupacionAulas = async (periodo) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/asignia/aulas/ocupacion?periodo=${encodeURIComponent(periodo)}`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo cargar la ocupación de las aulas', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
