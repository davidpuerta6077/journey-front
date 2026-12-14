import { useState, useRef, useEffect } from 'react'
import {
  Download, RefreshCw, FileSpreadsheet, FileUp, FolderOpen, Info, ChevronDown, ChevronUp,
  AlertTriangle, Settings, ClipboardCheck, FileText, X, Play, Square,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import config from '../config'
import ColumnFilter from './ColumnFilter'
import useColumnFilters from './useColumnFilters'
import '../styles/main/CargaMasiva/CargaMasiva.css'

const API_BASE = config.api_domain.url_base
const TAMANO_MAX_MB = 50 // límite de express-fileupload en la API
const MAX_FILAS_TABLA = 300 // la tabla de errores en pantalla; el Excel trae todos

// Encabezados sin importar mayúsculas, tildes ni espacios ("Correo Institucional" -> correo_institucional).
const normalizarCol = (k) => String(k).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '_')

// Pantalla común de Carga Masiva (usuarios, cursos, matrículas, cancelaciones).
// Cada página solo pasa su configuración:
//  - titulo, descripcion, icono (componente lucide)
//  - plantillas: [{ nombre, descripcion, archivo, filas: [[encabezados], ...ejemplos], campos: [{ col, desc }] }]
//  - nota: texto/JSX extra en el panel de información (opcional)
//  - subir(file) -> filePath, procesar(filePath, onProgreso, ctl) -> resultado de la API
//    (onProgreso({ procesadas, total }) es opcional: lo usan las cargas que van por lotes)
//  - resumen(resultado) -> [{ label, valor, tono: 'ok' | 'error' | 'info' | 'marca' }] (opcional;
//    por defecto procesados / correctos / con errores a partir de successCount y errorCount)
//  - obligatorias: columnas que debe traer el archivo; si se pasan, se revisan antes de procesar
//    y se muestra cuántas filas trae (opcional)
//  - textoProcesar(filas) -> texto del botón, p. ej. "Migrar 3.000 usuarios" (opcional)
//  - textoSubiendo: estado mientras se carga el archivo (por defecto "Subiendo...")
//  - reanudable: `procesar` acepta ctl = { desde, previo, detener } y, si falla o se detiene,
//    lanza un error cuyo `cause` trae `desde` y `parcial`; habilita Detener y Continuar
//  - columnasError: [{ key, label }] columnas extra de la tabla de errores en pantalla
//    (se muestra si el resultado trae `errores`)
export default function CargaMasiva({
  titulo, descripcion, icono: Icono, plantillas, nota, subir, procesar, resumen, accept = '.xlsx,.xls',
  obligatorias, textoProcesar, textoSubiendo = 'Subiendo...', reanudable = false, columnasError = [],
}) {
  const [archivo, setArchivo] = useState(null)
  const [filePath, setFilePath] = useState(null)
  const [estado, setEstado] = useState('idle') // idle | subiendo | listo | procesando | pausado | hecho | error
  const [resultado, setResultado] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [progreso, setProgreso] = useState(null) // { procesadas, total } si la carga va por lotes
  const [vista, setVista] = useState(null) // { filas, faltan: [] } si la página pasa `obligatorias`
  const [reanudar, setReanudar] = useState(null) // { desde, parcial, detenido } tras un fallo o una pausa
  const [deteniendo, setDeteniendo] = useState(false)
  const [camposAbiertos, setCamposAbiertos] = useState(null)
  const [arrastrando, setArrastrando] = useState(false)
  const inputRef = useRef(null)
  const detenerRef = useRef(false)

  // Salir de la pantalla a mitad de un proceso lo detiene al terminar el lote en curso
  // (si no, seguiría mandando lotes sin que nadie vea el resultado).
  useEffect(() => () => { detenerRef.current = true }, [])
  useEffect(() => {
    if (estado !== 'procesando') return
    const avisar = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [estado])

  const r = resultado || {}
  const esBlob = !!r.errorFileUrl?.startsWith('blob:')

  const reiniciar = () => {
    if (esBlob) URL.revokeObjectURL(r.errorFileUrl)
    setArchivo(null); setFilePath(null); setEstado('idle'); setResultado(null); setErrorMsg(''); setProgreso(null)
    setVista(null); setReanudar(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const descargarPlantilla = (p) => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(p.filas), 'Plantilla')
    XLSX.writeFile(wb, p.archivo)
  }

  // Cuenta las filas y revisa los encabezados antes de procesar.
  const revisar = async (f) => {
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' })
    const filas = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', blankrows: false })
    const cols = new Set((filas[0] || []).map(normalizarCol))
    return { filas: Math.max(filas.length - 1, 0), faltan: obligatorias.filter(c => !cols.has(c)) }
  }

  // Al elegir el archivo se sube de una vez; queda listo para procesar.
  const elegir = async (f) => {
    if (!f) return
    reiniciar()
    const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase()
    if (!accept.split(',').includes(ext)) {
      setEstado('error'); setErrorMsg(`Formato no permitido. Usa ${accept.replaceAll(',', ', ')}.`); return
    }
    if (f.size > TAMANO_MAX_MB * 1024 * 1024) {
      setEstado('error'); setErrorMsg(`El archivo supera ${TAMANO_MAX_MB} MB.`); return
    }
    setArchivo(f); setEstado('subiendo')
    try {
      if (obligatorias) {
        const v = await revisar(f)
        setVista(v)
        if (v.faltan.length) { setEstado('listo'); return } // no se sube: el botón queda bloqueado
      }
      setFilePath(await subir(f))
      setEstado('listo')
    } catch (e) {
      setErrorMsg(e.message || 'No se pudo leer el archivo Excel'); setEstado('error')
    }
  }

  const procesarArchivo = async (continuar = false) => {
    if (!filePath) return
    detenerRef.current = false
    setDeteniendo(false); setEstado('procesando'); setErrorMsg('')
    if (!continuar) { setProgreso(null); setResultado(null) }
    const ctl = { detener: () => detenerRef.current }
    if (continuar && reanudar) Object.assign(ctl, { desde: reanudar.desde, previo: reanudar.parcial })
    setReanudar(null)
    try {
      setResultado(await procesar(filePath, setProgreso, ctl))
      setEstado('hecho')
      setFilePath(null) // la API borra el archivo al terminar
    } catch (e) {
      const c = e.cause || {}
      if (reanudable && c.desde !== undefined && c.desde !== null) {
        // Lo hecho hasta el último lote quedó guardado: se muestra y se puede continuar.
        setReanudar({ desde: c.desde, parcial: c.parcial, detenido: !!c.detenido })
        setResultado(c.parcial || null)
        setErrorMsg(c.detenido ? '' : e.message)
        setEstado('pausado')
      } else {
        setErrorMsg(e.message); setEstado('error'); setFilePath(null)
      }
    }
  }

  const detener = () => { detenerRef.current = true; setDeteniendo(true) }

  const onDrop = (e) => {
    e.preventDefault(); setArrastrando(false)
    if (estado === 'subiendo' || estado === 'procesando') return
    elegir(e.dataTransfer.files?.[0])
  }

  const tarjetas = resumen ? resumen(r) : [
    { label: 'Registros procesados', valor: (r.successCount || 0) + (r.errorCount || 0), tono: 'marca' },
    { label: 'Registros correctos', valor: r.successCount || 0, tono: 'ok' },
    { label: 'Registros con errores', valor: r.errorCount || 0, tono: 'error' },
  ]
  const ocupado = estado === 'subiendo' || estado === 'procesando'
  const pctProgreso = progreso?.total ? Math.round((progreso.procesadas / progreso.total) * 100) : 0
  const faltan = vista?.faltan || []
  const nFilas = vista ? vista.filas.toLocaleString('es-CO') : null
  const filaExcel = reanudar ? reanudar.desde + 2 : null // fila 1 = encabezados

  const errores = Array.isArray(r.errores) ? r.errores : []
  const { filtered: erroresFiltrados, colProps } = useColumnFilters(errores, { error: (e) => e.error })

  const textoEstado =
    estado === 'subiendo' ? textoSubiendo
      : estado === 'listo' ? (faltan.length ? 'Faltan columnas obligatorias' : 'Listo para procesar')
        : estado === 'procesando' ? (progreso ? `Procesando ${progreso.procesadas} de ${progreso.total} filas...` : 'Procesando...')
          : estado === 'pausado' ? (reanudar?.detenido ? 'Detenido' : 'Interrumpido')
            : estado === 'hecho' ? 'Procesado' : 'No se pudo cargar'

  return (
    <div className="cm-page estilo-hub">
      <header className="cm-header">
        <div className="cm-header-titulo">
          <span className="cm-header-icono" aria-hidden="true"><Icono size={26} /></span>
          <div>
            <h2>{titulo}</h2>
            <p>{descripcion}</p>
          </div>
        </div>
        <div className="cm-header-acciones">
          <button type="button" className="btn-secondary" onClick={reiniciar} disabled={ocupado || (estado === 'idle' && !archivo)}>
            <RefreshCw size={15} /> Reiniciar
          </button>
        </div>
      </header>

      <div className="cm-grid">
        <section className="cm-panel" aria-labelledby="cm-cargar-titulo">
          <div className="cm-panel-titulo">
            <FileText size={20} />
            <div>
              <h3 id="cm-cargar-titulo">Cargar archivo</h3>
              <p>Arrastra tu archivo Excel aquí o selecciónalo desde tu equipo.</p>
            </div>
          </div>

          <div
            className={`cm-zona${arrastrando ? ' arrastrando' : ''}${archivo ? ' con-archivo' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setArrastrando(true) }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setArrastrando(false) }}
            onDrop={onDrop}
          >
            <input ref={inputRef} type="file" accept={accept} className="cm-input" tabIndex={-1} aria-hidden="true"
              onChange={(e) => elegir(e.target.files?.[0])} disabled={ocupado} />
            {archivo ? (
              <div className="cm-archivo">
                <FileSpreadsheet size={40} />
                <div className="cm-archivo-info">
                  <strong>{archivo.name}</strong>
                  <span role="status">
                    {(archivo.size / 1024).toFixed(0)} KB{nFilas !== null && ` · ${nFilas} filas`} · {textoEstado}
                  </span>
                </div>
                {!ocupado && (
                  <button type="button" className="btn-icon cm-quitar" onClick={reiniciar} aria-label="Quitar archivo"><X size={16} /></button>
                )}
              </div>
            ) : (
              <>
                <FileUp size={44} className="cm-zona-icono" />
                <strong className="cm-zona-titulo">Arrastra tu archivo aquí</strong>
                <span className="cm-zona-o">o</span>
                <button type="button" className="btn-primary cm-btn-elegir" onClick={() => inputRef.current?.click()} disabled={ocupado}>
                  <FolderOpen size={16} /> Seleccionar archivo
                </button>
              </>
            )}
            <span className="cm-zona-formatos">Formatos permitidos: {accept.replaceAll(',', ', ')} &nbsp;|&nbsp; Tamaño máximo: {TAMANO_MAX_MB} MB</span>
          </div>

          {faltan.length > 0 && (
            <p className="cm-error" role="alert">
              <AlertTriangle size={15} /> Faltan columnas obligatorias: {faltan.join(', ')}. Revisa los encabezados con la plantilla.
            </p>
          )}

          <div className="cm-procesar">
            {estado === 'pausado' ? (
              <button type="button" className="btn-primary" onClick={() => procesarArchivo(true)}>
                <Play size={16} /> Continuar desde la fila {filaExcel}
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={() => procesarArchivo(false)} disabled={estado !== 'listo' || !filePath}>
                <Settings size={16} className={estado === 'procesando' ? 'cm-spin' : ''} />
                {estado === 'procesando' ? 'Procesando...' : (textoProcesar && vista ? textoProcesar(vista.filas) : 'Procesar archivo')}
              </button>
            )}
            {estado === 'procesando' && reanudable && (
              <button type="button" className="btn-secondary" onClick={detener} disabled={deteniendo}>
                <Square size={15} /> {deteniendo ? 'Deteniendo al terminar el lote...' : 'Detener'}
              </button>
            )}
            {(estado === 'procesando' || estado === 'pausado') && progreso && (
              <div className="cm-progreso">
                <div className="cm-progreso-riel" role="progressbar" aria-valuemin={0} aria-valuemax={progreso.total} aria-valuenow={progreso.procesadas}
                  aria-label={`Procesadas ${progreso.procesadas} de ${progreso.total} filas`}>
                  <div className="cm-progreso-barra" style={{ width: `${pctProgreso}%` }} />
                </div>
                <span className="cm-progreso-texto">{progreso.procesadas} de {progreso.total} filas ({pctProgreso}%)</span>
              </div>
            )}
          </div>

          {estado === 'pausado' && (
            <div className="cm-aviso" role="alert">
              <AlertTriangle size={16} />
              <p>
                {reanudar.detenido
                  ? <>Detuviste el proceso. Lo procesado hasta la fila {filaExcel - 1} quedó guardado.</>
                  : <>Se interrumpió en el lote que empieza en la fila {filaExcel}{errorMsg ? ` (${errorMsg})` : ''}. Lo anterior quedó guardado.</>}
                {' '}Puedes continuar desde la fila {filaExcel}; si ese lote alcanzó a guardar algunas filas, saldrán en el reporte como ya existentes.
              </p>
            </div>
          )}
          {estado === 'error' && <p className="cm-error" role="alert"><AlertTriangle size={15} /> {errorMsg}</p>}
        </section>

        <aside className="cm-panel" aria-labelledby="cm-info-titulo">
          <div className="cm-panel-titulo">
            <Info size={20} />
            <h3 id="cm-info-titulo">Información</h3>
          </div>
          {plantillas.map((p, i) => (
            <div key={p.archivo} className="cm-plantilla">
              <div className="cm-plantilla-cab">
                <span className="cm-plantilla-icono" aria-hidden="true"><FileSpreadsheet size={34} /></span>
                <div>
                  <strong>{p.nombre}</strong>
                  <p>{p.descripcion}</p>
                </div>
              </div>
              <div className="cm-plantilla-acciones">
                <button type="button" className="btn-secondary" onClick={() => descargarPlantilla(p)}><Download size={14} /> Descargar plantilla</button>
                <button type="button" className="btn-secondary" aria-expanded={camposAbiertos === i} onClick={() => setCamposAbiertos(camposAbiertos === i ? null : i)}>
                  {camposAbiertos === i ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Descripción de los campos
                </button>
              </div>
              {camposAbiertos === i && (
                <dl className="cm-campos">
                  {p.campos.map(c => (
                    <div key={c.col}><dt>{c.col}</dt><dd>{c.desc}</dd></div>
                  ))}
                </dl>
              )}
            </div>
          ))}
          {nota && <div className="cm-nota">{nota}</div>}
        </aside>
      </div>

      {resultado && (
        <section className="cm-panel cm-resultado" aria-labelledby="cm-res-titulo">
          <div className="cm-panel-titulo">
            <ClipboardCheck size={20} />
            <h3 id="cm-res-titulo">{estado === 'hecho' ? 'Resultado del proceso' : 'Resultado parcial'}</h3>
            {r.errorFileUrl && (
              // Las cargas que mandan las filas en el body (sin subir el Excel) arman el
              // reporte en el navegador y pasan un blob; las demás, una ruta de la API.
              <a className="btn-secondary cm-res-descarga" href={esBlob ? r.errorFileUrl : `${API_BASE}${r.errorFileUrl}`}
                download={esBlob ? `errores_${archivo?.name || 'carga.xlsx'}` : undefined}><Download size={15} /> Descargar reporte de errores</a>
            )}
          </div>
          <dl className="cm-cifras">
            {tarjetas.map(t => (
              <div key={t.label} className={`cm-cifra cm-cifra-${t.tono}`}>
                <dd>{Number(t.valor).toLocaleString('es-CO')}</dd>
                <dt>{t.label}</dt>
              </div>
            ))}
          </dl>

          {errores.length > 0 && (
            <div className="cm-errores">
              <h4>Filas con error</h4>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 70 }}>Fila</th>
                      {columnasError.map(c => <th key={c.key}>{c.label}</th>)}
                      <th><ColumnFilter label="Error" {...colProps('error')} /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {erroresFiltrados.slice(0, MAX_FILAS_TABLA).map((e, i) => (
                      <tr key={`${e.fila}-${i}`}>
                        <td data-label="Fila">{e.fila}</td>
                        {columnasError.map(c => <td key={c.key} data-label={c.label}>{e[c.key]}</td>)}
                        <td data-label="Error">{e.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {erroresFiltrados.length > MAX_FILAS_TABLA && (
                <p className="cm-errores-nota">
                  Se muestran {MAX_FILAS_TABLA} de {erroresFiltrados.length.toLocaleString('es-CO')}. El reporte de errores trae todas.
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
