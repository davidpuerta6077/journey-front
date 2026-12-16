import axios from 'axios'
import * as XLSX from 'xlsx'
import config from '../../config'
import awsAuth from '../AwsAuthService'

const BASE = config.api_domain.url_base
// Filas por petición: cada lote resuelve curso, usuario y matrículas con una consulta a
// la BD y una llamada a Moodle por curso distinto, y son pocas para no acercarse a los
// 30 s que aguanta API Gateway.
const TAMANO_LOTE = 150

// `ctl` = { desde, previo, detener }: retoma desde la fila `desde` sumando lo acumulado en
// `previo` y revisa `detener()` entre lotes. Si un lote falla o se detiene, el error
// (en `cause`) lleva `desde` y `parcial` para mostrar lo hecho y poder continuar.
export async function processExcelMatriculasExistentes({ filas }, onProgreso, ctl = {}) {
    let vinculadas = ctl.previo?.vinculadas || 0
    let pendientes = ctl.previo?.pendientes || 0
    const errores = [...(ctl.previo?.errores || [])]
    let i = ctl.desde || 0
    try {
        for (; i < filas.length; i += TAMANO_LOTE) {
            if (ctl.detener?.()) throw Object.assign(new Error('Detenido'), { detenido: true })
            const lote = filas.slice(i, i + TAMANO_LOTE)
            const res = await axios.post(`${BASE}/enrollments/process-excel-migrar`,
                { filas: lote, desde: i + 2 },
                { headers: { Authorization: `Bearer ${awsAuth.getToken()}` } })
            const b = res.data.body
            vinculadas += b.vinculadas
            pendientes += b.pendientes
            errores.push(...b.errores)
            onProgreso?.({ procesadas: Math.min(i + TAMANO_LOTE, filas.length), total: filas.length })
        }

        return { vinculadas, pendientes, errores, errorCount: errores.length, errorFileUrl: errores.length ? archivoDeErrores(errores) : null }
    } catch (error) {
        console.error(error)
        Object.assign(error, { desde: i, parcial: { vinculadas, pendientes, errores, errorCount: errores.length, procesadas: i } })
        const msg = error.response?.data?.body || error.response?.data?.message
        throw new Error(typeof msg === 'string' ? msg : (error.detenido ? 'Detenido' : 'Error al procesar el archivo'), { cause: error })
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
