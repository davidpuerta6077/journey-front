import * as XLSX from 'xlsx'

// Migrar Matrículas no sube el archivo a la API: el Excel se lee aquí y las filas viajan
// por lotes en el body (la API corre en varias tasks y un archivo guardado en el disco
// de una no lo encuentra la que atiende el lote siguiente).
// Devuelve lo que CargaMasiva le pasará luego a `procesar`.
export async function uploadExcelMatriculasExistentes(file) {
    try {
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
        const hoja = wb.Sheets[wb.SheetNames[0]]
        const crudas = XLSX.utils.sheet_to_json(hoja, { defval: '', raw: false })
        // Encabezados sin importar mayúsculas, tildes ni espacios ("Correo Institucional"
        // -> correo_institucional), igual que las demás cargas masivas.
        const filas = crudas.map((cruda) => {
            const fila = {}
            for (const [k, v] of Object.entries(cruda)) {
                fila[String(k).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '_')] = v
            }
            return fila
        })
        if (!filas.length) throw new Error('El archivo no tiene filas')
        return { nombre: file.name, filas }
    } catch (error) {
        console.error(error)
        throw new Error(error.message === 'El archivo no tiene filas' ? error.message : 'No se pudo leer el archivo Excel', { cause: error })
    }
}
