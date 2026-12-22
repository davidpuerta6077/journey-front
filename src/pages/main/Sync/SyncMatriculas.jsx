import { useState, useEffect, useMemo, useCallback, Fragment } from 'react'
import Paginacion from '../../../components/Paginacion'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'
import ExportMenu from '../../../components/ExportMenu'
import { ChevronDown, ChevronUp, RefreshCw, Search, UserX } from 'lucide-react'
import { fetchEnrollments } from '../../../services/matriculas/fetchEnrollments'
import { syncEnrollments } from '../../../services/matriculas/syncEnrollments'
import { getCached, setCached } from '../../../services/swrCache'
import { alertError } from '../../../services/alerts'
import "../../../styles/main/Sync/SyncMatriculas.css"
import { useNavigate } from 'react-router-dom'
import SelectBuscable from '../../../components/SelectBuscable'

// Misma key que Sync Novedades: las dos consultan exactamente el mismo
// preview de matrículas, así que lo que cargó una sirve de vista inicial
// instantánea en la otra.
const CACHE_KEY = 'enrollments-preview'

const ROLE_LABEL = {
  student:        'Estudiante',
  editingteacher: 'Profesor',
  teacher:        'Tutor'
}

const COLUMNS = [
  { key: 'codigo_journey',    label: 'Código Nexo' },
  { key: 'nombre_asignatura', label: 'Asignatura' },
  { key: 'nombre',            label: 'Nombre' },
  { key: 'email',             label: 'Email' },
  { key: 'periodo',           label: 'Período' },
  { key: 'grupo',             label: 'Grupo' },
  { key: 'role',              label: 'Rol' },
  { key: 'estado',            label: 'Estado' },
]

// Texto de cada columna tal como se ve en la celda (para el filtro por columna).
const COL_GETTERS = {
  ...Object.fromEntries(COLUMNS.map(col => [col.key, r =>
    col.key === 'role' ? (ROLE_LABEL[r.role] || r.role || '-') : (r[col.key] || '-')])),
  sync: r => estadoSyncTexto(r),
}

// El estado de sync no es un campo de la fila, se deduce aquí. El filtro de columna
// necesita ese mismo texto como getter, así que el cálculo va aparte del render.
function estadoSyncTexto(row) {
  if (row._syncing) return 'Sincronizando...'
  if (row._status === 'error' || row.estado_sync === 'error') return 'Error'
  if (!row.userExistsInMoodle) return 'Usuario no existe en Moodle'
  if (row.estado_sync === 'desmatriculando') return 'Desmatriculando...'
  if (row.estado_sync === 'traslado') return 'Duplicado'
  if (row._syncStatus?.inMoodle) return 'Sincronizado'
  if (row.sincronizado) return 'Solo en BD'
  return 'Pendiente'
}

const SYNC_CLASE = {
  'Sincronizando...':            'badge-syncing',
  'Error':                       'badge-error',
  'Usuario no existe en Moodle': 'badge-no-user',
  'Desmatriculando...':          'badge-syncing',
  'Duplicado':                   'badge-novedad',
  'Sincronizado':                'badge-synced',
  'Solo en BD':                  'badge-db',
  'Pendiente':                   'badge-pending',
}

const SYNC_TITLE = {
  'Desmatriculando...': 'Moodle puede tardar 1-2 min en aplicar la baja; vuelve a sincronizar en un momento',
  'Duplicado':          'El estudiante cambió de grupo/curso en SICAU; revisa esta matrícula',
}

function StatusBadge({ row }) {
  const estado = estadoSyncTexto(row)
  const title = estado === 'Error' ? (row.ultimo_error_sync || '') : (SYNC_TITLE[estado] || '')
  return <span className={`badge ${SYNC_CLASE[estado]}`} title={title}>{estado}</span>
}

export default function SyncMatriculas() {
  const navigate = useNavigate()

  const [enrollments, setEnrollments]       = useState(() => getCached(CACHE_KEY) || [])
  const [loading, setLoading]               = useState(() => !getCached(CACHE_KEY))
  const [syncing, setSyncing]               = useState(false)
  const [search, setSearch]                 = useState('')
  const [filterPeriodo, setFilterPeriodo]   = useState('')
  const [filterPrograma, setFilterPrograma] = useState('')
  const [filterEstado, setFilterEstado]     = useState('')
  const [filterSync, setFilterSync]         = useState('')
  const [filterRol, setFilterRol]           = useState('')
  const [sortKey, setSortKey]               = useState('codigo_journey')
  const [sortDir, setSortDir]               = useState('asc')
  const [expandedRows, setExpandedRows]     = useState({})
  const [selected, setSelected]             = useState({})
  const [page, setPage]                     = useState(1)
  const [perPage, setPerPage] = useState(10)
  const loadEnrollments = useCallback(async () => {
    // Si ya hay algo en caché, se queda visible tal cual (sin spinner) mientras
    // esto trae el dato fresco por debajo; si no hay nada, sí se muestra el
    // loader normal.
    try {
      const data = await fetchEnrollments()
      setCached(CACHE_KEY, data)
      setEnrollments(data)
    } catch (err) {
      console.error('Error cargando matrículas:', err.message)
      alertError(err.message)
    }
    setLoading(false)
  }, [])

  useEffect(() => { loadEnrollments() }, [loadEnrollments])

  const periodos  = [...new Set(enrollments.map(e => e.periodo).filter(Boolean))]
  const programas = [...new Set(enrollments.map(e => e.programa).filter(Boolean))]
  const estados   = [...new Set(enrollments.map(e => e.estado).filter(Boolean))]

  const baseFiltered = useMemo(() => {
    // Esta pantalla es la cola de trabajo: lo que todavía NO está sincronizado, más
    // las novedades en curso. Lo ya sincronizado se consulta en Módulo Matrículas,
    // y eso incluye todo lo que entra por Migraciones, que por definición ya existe
    // en Moodle y no hay que mandar a ninguna parte.
    //
    // Antes esto dependía de confirmar fila por fila contra el webservice de Moodle
    // (_syncStatus.inMoodle): cuando esa consulta no respondía o no devolvía el curso
    // -pasa con las matrículas suspendidas-, las migradas se colaban aquí como si
    // faltara sincronizarlas. Con `sincronizado` basta y no depende de la red.
    let data = enrollments.filter(e =>
      ['error', 'traslado', 'desmatriculando'].includes(e.estado_sync) || e.sincronizado !== true
    )
    if (search) {
      const q = search.toLowerCase()
      data = data.filter(e => Object.values(e).some(v =>
        (typeof v === 'string' || typeof v === 'number') && String(v).toLowerCase().includes(q)
      ))
    }
    if (filterPeriodo)  data = data.filter(e => e.periodo === filterPeriodo)
    if (filterPrograma) data = data.filter(e => e.programa === filterPrograma)
    if (filterEstado)   data = data.filter(e => e.estado === filterEstado)
    if (filterRol)      data = data.filter(e => e.role === filterRol)
    // "Solo en BD" se quitó: aquí ya nada llega sincronizado, así que la opción
    // siempre devolvía una lista vacía.
    if (filterSync === 'pendiente')      data = data.filter(e => !e.sincronizado)
    if (filterSync === 'sin_usuario')    data = data.filter(e => !e.userExistsInMoodle)
    if (filterSync === 'traslado')       data = data.filter(e => e.estado_sync === 'traslado')
    if (filterSync === 'desmatriculando') data = data.filter(e => e.estado_sync === 'desmatriculando')
    data.sort((a, b) => {
      const av = a[sortKey] || ''
      const bv = b[sortKey] || ''
      return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av))
    })
    return data
  }, [enrollments, search, filterPeriodo, filterPrograma, filterEstado, filterSync, filterRol, sortKey, sortDir])

  // Filtros por columna (estilo Excel) sobre lo que ya dejó pasar la barra de filtros.
  const { filtered, colProps, anyFilter, clearFilters } = useColumnFilters(baseFiltered, COL_GETTERS, () => setPage(1))

  const totalPages = Math.ceil(filtered.length / perPage)
  const paginated  = filtered.slice((page - 1) * perPage, page * perPage)

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const toggleExpand = (id) => setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }))
  const toggleSelect = (id) => setSelected(prev => ({ ...prev, [id]: !prev[id] }))

  const selectAll = () => {
    const allSelected = paginated.every(e => selected[e.id])
    const next = { ...selected }
    paginated.forEach(e => { next[e.id] = !allSelected })
    setSelected(next)
  }

  const selectedItems = enrollments.filter(e => selected[e.id])

  const handleSync = async () => {
    if (selectedItems.length === 0) return
    setSyncing(true)
    const syncingIds = new Set(selectedItems.map(e => e.id))
    setEnrollments(prev => prev.map(e => syncingIds.has(e.id) ? { ...e, _syncing: true } : e))
    try {
      await syncEnrollments(selectedItems)
      setEnrollments(prev => prev.map(e =>
        syncingIds.has(e.id) ? { ...e, _syncing: false, sincronizado: true } : e
      ))
      setSelected({})
    } catch (err) {
      console.error('Error sincronizando:', err.message)
      setEnrollments(prev => prev.map(e => syncingIds.has(e.id) ? { ...e, _syncing: false } : e))
    }
    setSyncing(false)
  }

  const allPageSelected = paginated.length > 0 && paginated.every(e => selected[e.id])

  return (
    <div className="sync-page">
      <div className="sync-page-header">
        <h2>Matrículas Plataforma</h2>
        <button className="btn-primary" onClick={handleSync} disabled={selectedItems.length === 0 || syncing}>
          <RefreshCw size={15} />
          {syncing ? 'Sincronizando...' : `Sincronizar (${selectedItems.length})`}
        </button>
      </div>

      <div className="filters-bar">
        <div className="filter-input-wrapper">
          <Search size={15} className="filter-icon" />
          <input
            className="filter-input"
            placeholder="Buscar por código, asignatura, estudiante..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
        <SelectBuscable className="filter-select" value={filterPeriodo} onChange={e => { setFilterPeriodo(e.target.value); setPage(1) }}>
          <option value="">Todos los períodos</option>
          {periodos.map(p => <option key={p} value={p}>{p}</option>)}
        </SelectBuscable>
        <SelectBuscable className="filter-select" value={filterPrograma} onChange={e => { setFilterPrograma(e.target.value); setPage(1) }}>
          <option value="">Todos los programas</option>
          {programas.map(p => <option key={p} value={p}>{p}</option>)}
        </SelectBuscable>
        <SelectBuscable className="filter-select" value={filterEstado} onChange={e => { setFilterEstado(e.target.value); setPage(1) }}>
          <option value="">Todos los estados</option>
          {estados.map(e => <option key={e} value={e}>{e}</option>)}
        </SelectBuscable>
        <SelectBuscable className="filter-select" value={filterRol} onChange={e => { setFilterRol(e.target.value); setPage(1) }}>
          <option value="">Todos los roles</option>
          <option value="student">Estudiante</option>
          <option value="editingteacher">Profesor</option>
          <option value="teacher">Tutor</option>
        </SelectBuscable>
        <SelectBuscable className="filter-select" value={filterSync} onChange={e => { setFilterSync(e.target.value); setPage(1) }}>
          <option value="">Todos</option>
          <option value="pendiente">Pendiente</option>
          <option value="sin_usuario">Sin usuario en Moodle</option>
          <option value="traslado">Duplicado (cambió de curso)</option>
          <option value="desmatriculando">Desmatriculando...</option>
        </SelectBuscable>
        {anyFilter && <button className="btn-secondary" onClick={clearFilters}>Limpiar filtros</button>}
        <ExportMenu title="Matrículas Plataforma" columns={COLUMNS.map(c => ({ label: c.label, get: COL_GETTERS[c.key] }))} rows={filtered} allRows={enrollments} selectedRows={enrollments.filter(r => selected[r.id])} />
        <span className="results-count">{filtered.length} resultado{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {loading ? (
        <div className="loading-box"><span className="loader"></span>Cargando matrículas...</div>
      ) : (
        <>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}><input type="checkbox" checked={allPageSelected} onChange={selectAll} /></th>
                  {COLUMNS.map(col => (
                    <th key={col.key} onClick={() => handleSort(col.key)} className="sortable">
                      <ColumnFilter {...colProps(col.key)}>
                        {col.label}
                        {sortKey === col.key
                          ? sortDir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />
                          : <span style={{ opacity: 0.3 }}><ChevronDown size={13} /></span>}
                      </ColumnFilter>
                    </th>
                  ))}
                  <th><ColumnFilter label="Sync" {...colProps('sync')} /></th>
                  <th style={{ width: 80 }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 && (
                  <tr><td colSpan={COLUMNS.length + 3} style={{ textAlign: 'center', color: '#64748b', padding: 24 }}>No hay matrículas con estos filtros.</td></tr>
                )}
                {paginated.map(enr => (
                  <Fragment key={enr.id}>
                    <tr className={selected[enr.id] ? 'row-selected' : ''}>
                      <td data-label="Seleccionar"><input type="checkbox" checked={!!selected[enr.id]} onChange={() => toggleSelect(enr.id)} /></td>
                      {COLUMNS.map(col => (
                        <td data-label={col.label} key={col.key}>
                          {col.key === 'codigo_journey'
                            ? <span className="codigo-journey">{enr[col.key] || '-'}</span>
                            : col.key === 'role'
                            ? ROLE_LABEL[enr.role] || enr.role || '-'
                            : enr[col.key] || '-'}
                        </td>
                      ))}
                      <td data-label="Sync"><StatusBadge row={enr} /></td>
                      <td data-label="Acciones">
                        <div className="action-btns">
                          <button className="btn-icon" onClick={() => toggleExpand(enr.id)} title="Ver más">
                            {expandedRows[enr.id] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          {!enr.userExistsInMoodle && (
                            <button
                              className="btn-icon btn-icon-warning"
                              title="Ir a sincronizar usuario"
                              onClick={() => navigate(`/sync/usuarios?documento=${enr.documento}`)}
                            >
                              <UserX size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expandedRows[enr.id] && (
                      <tr className="expand-row">
                        <td colSpan={COLUMNS.length + 3}>
                          <div className="expand-content">
                            <div className="expand-grid">
                              <div className="expand-item">
                                <span className="expand-label">Documento</span>
                                <span className="expand-value">{enr.documento || '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Programa</span>
                                <span className="expand-value">{enr.programa || '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Rol</span>
                                <span className="expand-value">{ROLE_LABEL[enr.role] || enr.role || '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Fecha Creación</span>
                                <span className="expand-value">{enr.fecha_creacion_journey ? String(enr.fecha_creacion_journey).split('T')[0] : '-'}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          <Paginacion page={page} totalPages={totalPages} total={filtered.length} perPage={perPage} onPage={setPage} onPerPage={n => { setPerPage(n); setPage(1) }} />
        </>
      )}
    </div>
  )
}