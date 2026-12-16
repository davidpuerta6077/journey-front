import config from '../../config'
import { procesarPorLotes } from './porLotes'

const BASE = config.api_domain.url_base

export async function processExcelNovedades(filePath, onProgreso) {
    try {
        return await procesarPorLotes(`${BASE}/enrollments/process-novedades`, filePath, onProgreso)
    } catch (error) {
        console.error(error)
        throw new Error(error.response?.data?.body || 'Error al procesar el archivo', { cause: error })
    }
}
