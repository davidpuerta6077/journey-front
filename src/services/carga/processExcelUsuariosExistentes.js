import axios from 'axios'
import * as XLSX from 'xlsx'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base
// Filas por petición: suficientes para que cada llamada resuelva el lote con una consulta
// a la BD y una o dos a Moodle, y lo bastante pocas para no acercarse a los 30 s que
// aguanta API Gateway.
const TAMANO_LOTE = 150

export async function processExcelUsuariosExistentes({ filas }, onProgreso) {
    try {
        let vinculados = 0
        let pendientes = 0
        const errores = []

        for (let i = 0; i < filas.length; i += TAMANO_LOTE) {
            const lote = filas.slice(i, i + TAMANO_LOTE)
            const res = await axios.post(`${BASE}/users/process-excel-migrar`,
                { filas: lote, desde: i + 2 },
                { headers: { Authorization: `Bearer ${awsAuth.getToken()}` } })
            const b = res.data.body
            vinculados += b.vinculados
            pendientes += b.pendientes
            errores.push(...b.errores)
            onProgreso?.({ procesadas: Math.min(i + TAMANO_LOTE, filas.length), total: filas.length })
        }

        return { vinculados, pendientes, errorCount: errores.length, errorFileUrl: errores.length ? archivoDeErrores(errores) : null }
    } catch (error) {
        console.error(error)
        throw new Error(error.response?.data?.body || error.response?.data?.message || 'Error al procesar el archivo', { cause: error })
    }
}

// El reporte de errores se arma en el navegador con los errores de todos los lotes; la
// API ya no guarda nada en disco.
function archivoDeErrores(errores) {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(errores), 'Errores de Carga')
    const datos = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
    return URL.createObjectURL(new Blob([datos], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
}
