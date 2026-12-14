import axios from 'axios'
import awsAuth from '../AwsAuthService'

// Todas las cargas masivas procesan el Excel por lotes (API Gateway corta cualquier
// petición a los 30 s): cada respuesta trae `procesadas`/`total` para la barra de avance
// y `siguiente` con la fila por donde continuar, o null si el archivo ya terminó.
// `ctl` (opcional) = { desde, detener }: retoma desde la fila `desde` y revisa `detener()`
// entre lotes. Si un lote falla o se detiene, el error lleva `desde` (para continuar) y
// `parcial` (el último acumulado que devolvió la API).
export async function procesarPorLotes(url, filePath, onProgreso, ctl) {
    let offset = ctl?.desde || 0
    let body
    try {
        do {
            if (ctl?.detener?.()) throw Object.assign(new Error('Detenido'), { detenido: true })
            const res = await axios.post(url, { filePath, offset }, { headers: { Authorization: `Bearer ${awsAuth.getToken()}` } })
            body = res.data.body
            onProgreso?.({ procesadas: body.procesadas, total: body.total })
            offset = body.siguiente
        } while (offset !== null && offset !== undefined)
        return body
    } catch (error) {
        if (ctl) Object.assign(error, { desde: offset, parcial: body })
        throw error
    }
}
