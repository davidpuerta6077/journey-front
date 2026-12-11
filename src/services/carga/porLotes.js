import axios from 'axios'
import awsAuth from '../AwsAuthService'

// Todas las cargas masivas procesan el Excel por lotes (API Gateway corta cualquier
// petición a los 30 s): cada respuesta trae `procesadas`/`total` para la barra de avance
// y `siguiente` con la fila por donde continuar, o null si el archivo ya terminó.
export async function procesarPorLotes(url, filePath, onProgreso) {
    let offset = 0
    let body
    do {
        const res = await axios.post(url, { filePath, offset }, { headers: { Authorization: `Bearer ${awsAuth.getToken()}` } })
        body = res.data.body
        onProgreso?.({ procesadas: body.procesadas, total: body.total })
        offset = body.siguiente
    } while (offset !== null && offset !== undefined)
    return body
}
