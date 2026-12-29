import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// datos: { tipo_estudio?, tipo_grupo_id?, capacidad?, sicau_jornada?, sicau_vinculacion?, tipo_intensidad? }
export const guardarDatosSicau = async (id, datos) => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.put(`${BASE}/asignia/cursos/${id}/sicau`, datos, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudo guardar el dato', { cause: error })
  }
}
