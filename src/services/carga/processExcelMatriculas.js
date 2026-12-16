import config from '../../config'
import { procesarPorLotes } from './porLotes'

const BASE = config.api_domain.url_base

export async function processExcelMatriculas(filePath, onProgreso) {
    try {
        return await procesarPorLotes(`${BASE}/enrollments/process-excel`, filePath, onProgreso)
    } catch (error) {
        console.error(error)
        throw new Error(error.response?.data?.body || 'Error al procesar el archivo', { cause: error })
    }
}
