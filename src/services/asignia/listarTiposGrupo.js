import axios from 'axios'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base

// { configurado, tipos: [{ id, nombre }] }
export const listarTiposGrupo = async () => {
  try {
    const token = awsAuth.getToken()
    const res = await axios.get(`${BASE}/asignia/sicau/tipos-grupo`, { headers: { Authorization: `Bearer ${token}` } })
    return res.data?.body
  } catch (error) {
    console.error(error)
    throw new Error(error.response?.data?.body || error.response?.data?.message || 'No se pudieron cargar los tipos de grupo de SICAU', { cause: error })
  }
}
