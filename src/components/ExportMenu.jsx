import { useState, useEffect, useRef } from 'react'
import { Download } from 'lucide-react'
import { exportTable } from '../services/exportTable'
import { alertError } from '../services/alerts'
import '../styles/main/Sync/SyncUsuariosP.css'

const FORMATS = [
  { key: 'xlsx', label: 'Excel (.xlsx)' },
  { key: 'xls',  label: 'Excel 97-2003 (.xls)' },
  { key: 'pdf',  label: 'PDF' },
  { key: 'html', label: 'HTML' },
]

// Botón "Exportar" de las tablas de Nexo: deja elegir entre las filas
// seleccionadas con checkbox (`selectedRows`, opcional), las filtradas (`rows`,
// lo que pasó la barra de filtros + filtros por columna) o todas (`allRows`) y
// el formato. `columns` = [{ label, get: row => texto }].
// En las tablas que paginan en el servidor, `rows`/`allRows` son solo la pagina
// cargada: ahi se pasa `fetchServidor` (async () => ({ filas, total, recortado }))
// y `totalServidor`, y la opcion "todo el filtro" trae las demas paginas antes de
// exportar, en vez de mentir con el conteo de la pagina.
export default function ExportMenu({ title, columns, rows, allRows, selectedRows = [], fetchServidor, totalServidor }) {
  const [open, setOpen] = useState(false)
  const [scope, setScope] = useState('filtered')
  const [preparando, setPreparando] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const ref = useRef(null)
  const btnRef = useRef(null)

  const openMenu = () => {
    const rect = btnRef.current.getBoundingClientRect()
    setPos({ top: rect.bottom + 4, left: Math.max(8, Math.min(rect.right - 250, window.innerWidth - 262)) })
    // Si hay filas marcadas, lo natural es exportar esas.
    setScope(selectedRows.length ? 'selected' : 'filtered')
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const onScroll = (e) => { if (!ref.current || !ref.current.contains(e.target)) setOpen(false) }
    const onResize = () => setOpen(false)
    document.addEventListener('mousedown', onDoc)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  const doExport = async (format) => {
    if (scope === 'servidor') {
      setPreparando(true)
      try {
        const { filas, total, recortado } = await fetchServidor()
        exportTable(format, { title, columns, rows: filas })
        if (recortado) alertError(`Se exportaron las primeras ${filas.length.toLocaleString('es-CO')} filas de ${total.toLocaleString('es-CO')}. Filtra un poco mas para llevarte el resto.`)
      } catch (e) {
        alertError(e.message || 'No se pudo traer el listado completo para exportar')
      }
      setPreparando(false)
      setOpen(false)
      return
    }
    const data = scope === 'all' ? allRows : scope === 'selected' ? selectedRows : rows
    exportTable(format, { title, columns, rows: data })
    setOpen(false)
  }

  return (
    <div ref={ref} style={{ display: 'inline-flex' }}>
      <button ref={btnRef} type="button" className="btn-secondary" onClick={() => open ? setOpen(false) : openMenu()}>
        <Download size={15} /> Exportar
      </button>
      {open && (
        <div className="col-filter-menu" style={{ top: pos.top, left: pos.left }}>
          {selectedRows.length > 0 && (
            <label className="col-filter-opt">
              <input type="radio" name="export-scope" checked={scope === 'selected'} onChange={() => setScope('selected')} />
              <span>Seleccionados ({selectedRows.length})</span>
            </label>
          )}
          <label className="col-filter-opt">
            <input type="radio" name="export-scope" checked={scope === 'filtered'} onChange={() => setScope('filtered')} />
            <span>Filtrados ({rows.length})</span>
          </label>
          <label className="col-filter-opt">
            <input type="radio" name="export-scope" checked={scope === 'all'} onChange={() => setScope('all')} />
            <span>{fetchServidor ? `Todos los cargados (${allRows.length})` : `Todos, sin filtrar (${allRows.length})`}</span>
          </label>
          {fetchServidor && (
            <label className="col-filter-opt">
              <input type="radio" name="export-scope" checked={scope === 'servidor'} onChange={() => setScope('servidor')} />
              <span>Todo el filtro, todas las paginas ({(totalServidor ?? 0).toLocaleString('es-CO')})</span>
            </label>
          )}
          <div className="col-filter-list" style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
            {preparando
              ? <span className="col-filter-empty">Trayendo todas las paginas...</span>
              : FORMATS.map(f => (
                  <button key={f.key} type="button" className="btn-secondary" onClick={() => doExport(f.key)}>{f.label}</button>
                ))}
          </div>
        </div>
      )}
    </div>
  )
}
