import config from '../../config'
import { procesarPorLotes } from './porLotes'

const BASE = config.api_domain.url_base

// `ctl` = { desde, detener } (ver porLotes): si un lote falla, la API conserva el archivo
// y lo acumulado, así que se puede continuar desde `error.cause.desde`.
export async function processExcelCursosExistentes(filePath, onProgreso, ctl) {
    try {
        return await procesarPorLotes(`${BASE}/courses/process-excel-existentes`, filePath, onProgreso, ctl || {})
    } catch (error) {
        console.error(error)
        const msg = error.response?.data?.body || error.response?.data?.message
        throw new Error(typeof msg === 'string' ? msg : (error.detenido ? 'Detenido' : 'Error al procesar el archivo'), { cause: error })
    }
}
