import config from '../../config'
import { procesarPorLotes } from './porLotes'

const BASE = config.api_domain.url_base

export async function processExcelCursosExistentes(filePath, onProgreso) {
    try {
        return await procesarPorLotes(`${BASE}/courses/process-excel-existentes`, filePath, onProgreso)
    } catch (error) {
        console.error(error)
        throw new Error(error.response?.data?.body || error.response?.data?.message || 'Error al procesar el archivo', { cause: error })
    }
}
