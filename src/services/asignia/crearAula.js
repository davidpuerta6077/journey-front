import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// Crear aula ({ codigo, nombre, departamento_id, disponibilidad: { Lunes: ['06:00'] }, recursos }).
export const crearAula = async (aula) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.post(`${BASE}/asignia/aulas`, aula, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    const e = new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo crear el aula', { cause: error })
    e.status = error.response?.status
    throw e
  }
}
