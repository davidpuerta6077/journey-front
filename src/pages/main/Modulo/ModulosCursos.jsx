import { useState, useEffect, useMemo, useCallback, Fragment } from 'react'
import { useLocation } from 'react-router-dom'
import Paginacion from '../../../components/Paginacion'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'
import ExportMenu from '../../../components/ExportMenu'
import { ChevronDown, ChevronUp, ExternalLink, Search, RefreshCw, BookPlus, UploadCloud, FlagOff } from 'lucide-react'
import { fetchCourses } from '../../../services/cursos/fetchCourses'
import { createCourseManual } from '../../../services/cursos/createCourseManual'
import { pushCourseUpdate } from '../../../services/cursos/pushCourseUpdate'
import { finalizeCourseEnrollments } from '../../../services/cursos/finalizeCourseEnrollments'
import { fetchMoodleCategorias } from '../../../services/admin/fetchMoodleCategorias'
import { fetchMoodleSemillas } from '../../../services/admin/fetchMoodleSemillas'
import { listarDepartamentos } from '../../../services/courseCatalog/listarDepartamentos'
import { listarProgramas } from '../../../services/courseCatalog/listarProgramas'
import { listarAsignaturas } from '../../../services/courseCatalog/listarAsignaturas'
import { getCached, setCached } from '../../../services/swrCache'
import { alertError, confirmAccion, confirmGuardarCambios, toastExito } from '../../../services/alerts'
import { humanize } from '../Sync/novedadNombres'
import "../../../styles/main/Sync/SyncUsuariosP.css"
import SelectBuscable from '../../../components/SelectBuscable'

const CACHE_KEY = 'courses-list'

// El filtro de columna necesita el mismo texto que muestra el badge, así que el
// cálculo del estado va aparte del render.
function estadoTexto(row) {
  if (row.estado_sync === 'novedad')       return 'Novedad'
  if (row.estado_sync === 'sincronizando') return 'Actualizando...'
  if (row.estado_sync === 'historico')     return 'Histórico'
  return 'Sincronizado'
}

const ESTADO_CLASE = {
  'Novedad':         'badge-novedad',
  'Actualizando...': 'badge-pending',
  'Histórico':       'badge-pending',
  'Sincronizado':    'badge-synced',
}

function StatusBadge({ row }) {
  const estado = estadoTexto(row)
  const title = estado === 'Novedad' ? (row.ultimo_error_sync || '')
    : estado === 'Histórico' ? 'Historial del antiguo SIADI, no sincroniza con Moodle'
    : ''
  return <span className={`badge ${ESTADO_CLASE[estado]}`} title={title}>{estado}</span>
}

const COLUMNS = [
  { key: 'fullname',     label: 'Nombre Completo' },
  { key: 'shortname',    label: 'Nombre Corto' },
  { key: 'idnumber',     label: 'Código' },
  { key: 'nombre_profesor', label: 'Profesor' },
  { key: 'periodo',      label: 'Periodo' },
  { key: 'departamento', label: 'Departamento' },
  { key: 'programa',     label: 'Programa' },
  { key: 'moodle_id',    label: 'Moodle ID' },
]

// Texto de cada columna tal como se ve en la celda (para el filtro por columna).
const COL_GETTERS = {
  ...Object.fromEntries(COLUMNS.map(col => [col.key, r => r[col.key] || '-'])),
  estado: r => estadoTexto(r),
}

const EMPTY_FORM = {
  seed_shortname: '', categoryid: '', fullname: '', shortname: '', idnumber: '',
  nombre_profesor: '', periodo: '', grupo: '', departamento: '', programa: '',
  codigo_asignatura: '', nombre_asignatura: '', fecha_inicio: '', fecha_fin: ''
}

const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// Buscador de asignatura por nombre o código: al elegir una, llena nombre_asignatura
// y deja sus códigos disponibles para el <select> de Código Asignatura.
function AsignaturaBuscador({ asignaturas, nombre, onElegir, id }) {
  const [q, setQ] = useState('')
  const [abierto, setAbierto] = useState(false)
  const busca = sinTildes(q)
  const opciones = busca
    ? asignaturas.filter(a => sinTildes(a.nombre).includes(busca) || a.codigos.some(c => sinTildes(c).includes(busca))).slice(0, 15)
    : []
  return (
    <div className="asignia-reqsel">
      <input id={id} type="text" placeholder="Busca por nombre o código (ej. Base de Datos 1)..."
        value={q || nombre} onChange={(e) => { setQ(e.target.value); setAbierto(true) }} onFocus={() => setAbierto(true)}
        onBlur={() => setTimeout(() => setAbierto(false), 150)} />
      {abierto && opciones.length > 0 && (
        <ul className="asignia-reqsel-lista" role="listbox" aria-label="Asignaturas encontradas">
          {opciones.map(a => (
            <li key={a.id} role="option" aria-selected="false">
              <button type="button" onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onElegir(a); setQ(''); setAbierto(false) }}>
                {a.nombre} <span className="asignia-dato">({a.codigos.join(', ')})</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function CreateCourseModal({ onClose, onSave }) {
  const [form, setForm]         = useState(EMPTY_FORM)
  const [categorias, setCategorias] = useState([])
  const [semillas, setSemillas]     = useState([])
  const [departamentos, setDepartamentos] = useState([])
  const [programas, setProgramas] = useState([])
  const [asignaturas, setAsignaturas] = useState([])
  const [codigosDisponibles, setCodigosDisponibles] = useState([])
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState('')

  useEffect(() => {
    Promise.all([fetchMoodleCategorias(), fetchMoodleSemillas(), listarDepartamentos(), listarProgramas(), listarAsignaturas()])
      .then(([cats, seeds, deptos, progs, asigs]) => {
        setCategorias(cats); setSemillas(seeds); setDepartamentos(deptos); setProgramas(progs); setAsignaturas(asigs)
      })
      .catch(e => setError(e.message))
      .finally(() => setLoadingCatalog(false))
  }, [])

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  // El curso guarda departamento/programa como texto (igual que la Carga Masiva), no como id:
  // el catálogo solo se usa aquí para armar los desplegables y filtrar en cascada.
  const departamentoElegido = departamentos.find(d => d.nombre === form.departamento)

  // Cambiar el departamento limpia el programa si ya no pertenece a él.
  const handleDepartamento = (e) => {
    const nombreDepto = e.target.value
    const depto = departamentos.find(d => d.nombre === nombreDepto)
    setForm(f => {
      const progActual = programas.find(p => p.nombre === f.programa)
      const sigueValido = progActual && depto && progActual.departamento_id === depto.id
      return { ...f, departamento: nombreDepto, programa: sigueValido ? f.programa : '' }
    })
  }

  const programasDelDepartamento = departamentoElegido
    ? programas.filter(p => p.departamento_id === departamentoElegido.id)
    : []

  // Asignaturas visibles en el buscador: si hay programa elegido, solo las de ese programa.
  const asignaturasFiltradas = form.programa
    ? asignaturas.filter(a => a.programas.some(p => p.nombre === form.programa))
    : asignaturas

  const elegirAsignatura = (a) => {
    setCodigosDisponibles(a.codigos)
    setForm(f => ({ ...f, nombre_asignatura: a.nombre, codigo_asignatura: a.codigos.length === 1 ? a.codigos[0] : '' }))
  }

  const handleSubmit = async () => {
    if (!form.seed_shortname || !form.categoryid || !form.fullname || !form.shortname) {
      setError('Semilla, categoría, nombre completo y nombre corto son obligatorios.')
      return
    }
    const decision = await confirmGuardarCambios({ title: '¿Guardar el curso nuevo?' })
    if (decision === 'cancel') return
    if (decision === 'discard') { onClose(); return }
    setSaving(true)
    setError('')
    try {
      await createCourseManual({ ...form, categoryid: Number(form.categoryid) })
      onSave()
      onClose()
      toastExito('Curso creado')
    } catch (e) {
      setError(e.message)
    }
    setSaving(false)
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        <div className="modal-header">
          <h3>Crear Curso</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-form">
          {error && <div className="modal-error">{error}</div>}
          {loadingCatalog ? (
            <div className="loading-box"><span className="loader"></span>Consultando Moodle...</div>
          ) : (
            <>
              <div className="modal-section-title">Semilla y Categoría *</div>
              <div className="modal-row">
                <div className="modal-field">
                  <label>Curso semilla *</label>
                  <select name="seed_shortname" value={form.seed_shortname} onChange={handleChange}>
                    <option value="">Selecciona una semilla...</option>
                    {semillas.map(s => (
                      <option key={s.id} value={s.shortname}>{s.shortname} — {s.fullname}</option>
                    ))}
                  </select>
                </div>
                <div className="modal-field">
                  <label>Categoría destino *</label>
                  <select name="categoryid" value={form.categoryid} onChange={handleChange}>
                    <option value="">Selecciona una categoría...</option>
                    {categorias.map(c => (
                      <option key={c.id} value={c.id}>{c.name} (id {c.id})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="modal-section-title">Identificación del Curso *</div>
              <div className="modal-row">
                <div className="modal-field">
                  <label>Nombre completo *</label>
                  <input name="fullname" value={form.fullname} onChange={handleChange} placeholder="G105 Algebra Lineal (FB0010) - Profesor: ... (2026-1)" />
                </div>
                <div className="modal-field">
                  <label>Nombre corto *</label>
                  <input name="shortname" value={form.shortname} onChange={handleChange} placeholder="G105 Algebra Lineal (FB0010)(2026-1)" />
                </div>
              </div>
              <div className="modal-row">
                <div className="modal-field">
                  <label>Código (idnumber)</label>
                  <input name="idnumber" value={form.idnumber} onChange={handleChange} placeholder="FB001020261G105" />
                </div>
                <div className="modal-field">
                  <label>Profesor</label>
                  <input name="nombre_profesor" value={form.nombre_profesor} onChange={handleChange} />
                </div>
              </div>
              <div className="modal-section-title">Datos Académicos</div>
              <div className="modal-row">
                <div className="modal-field">
                  <label>Periodo</label>
                  <input name="periodo" value={form.periodo} onChange={handleChange} placeholder="20261" />
                </div>
                <div className="modal-field">
                  <label>Grupo</label>
                  <input name="grupo" value={form.grupo} onChange={handleChange} />
                </div>
              </div>
              <div className="modal-row">
                <div className="modal-field">
                  <label>Departamento</label>
                  <select value={form.departamento} onChange={handleDepartamento}>
                    <option value="">Elige un departamento</option>
                    {departamentos.map(d => <option key={d.id} value={d.nombre}>{d.nombre}</option>)}
                  </select>
                </div>
                <div className="modal-field">
                  <label>Programa</label>
                  <select name="programa" value={form.programa} onChange={handleChange} disabled={!form.departamento}>
                    <option value="">{form.departamento ? 'Elige un programa' : 'Elige primero un departamento'}</option>
                    {programasDelDepartamento.map(p => <option key={p.id} value={p.nombre}>{p.nombre}</option>)}
                  </select>
                </div>
              </div>
              <div className="modal-row">
                <div className="modal-field">
                  <label htmlFor="cc-buscar-asig">Nombre Asignatura</label>
                  <AsignaturaBuscador id="cc-buscar-asig" asignaturas={asignaturasFiltradas} nombre={form.nombre_asignatura} onElegir={elegirAsignatura} />
                </div>
              </div>
              <div className="modal-row">
                <div className="modal-field">
                  <label>Código Asignatura</label>
                  <select name="codigo_asignatura" value={form.codigo_asignatura} onChange={handleChange} disabled={!codigosDisponibles.length}>
                    <option value="">{codigosDisponibles.length ? 'Elige un código' : 'Busca primero la asignatura'}</option>
                    {codigosDisponibles.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="modal-section-title">Fechas</div>
              <div className="modal-row">
                <div className="modal-field">
                  <label>Fecha Inicio</label>
                  <input type="date" name="fecha_inicio" value={form.fecha_inicio} onChange={handleChange} />
                </div>
                <div className="modal-field">
                  <label>Fecha Fin</label>
                  <input type="date" name="fecha_fin" value={form.fecha_fin} onChange={handleChange} />
                </div>
              </div>
              <p className="modal-hint">El curso se duplica de la semilla elegida y queda sincronizado de inmediato.</p>
            </>
          )}
        </div>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSubmit} disabled={saving || loadingCatalog}>
            {saving ? 'Creando...' : 'Crear Curso'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ModulosCursos() {
  const location = useLocation()
  const [courses, setCourses]     = useState(() => getCached(CACHE_KEY) || [])
  const [loading, setLoading]     = useState(() => !getCached(CACHE_KEY))
  // Llega desde Búsqueda (navigate con state.q) para dejar el resultado elegido ya filtrado.
  const [search, setSearch]       = useState(() => location.state?.q || '')
  const [filterPeriodo, setFilterPeriodo] = useState('')
  const [filterDepto, setFilterDepto]     = useState('')
  const [sortKey, setSortKey]     = useState('fullname')
  const [sortDir, setSortDir]     = useState('asc')
  const [expandedRows, setExpandedRows] = useState({})
  const [page, setPage]           = useState(1)
  const [showCreate, setShowCreate] = useState(false)
  const [perPage, setPerPage] = useState(10)
  const [selected, setSelected]   = useState({})
  const refreshCourses = useCallback(async () => {
    try {
      const data = await fetchCourses()
      setCached(CACHE_KEY, data)
      setCourses(data)
    } catch (e) {
      console.error('Error cargando cursos:', e.message)
    }
  }, [])

  // Usada por el botón "Recargar": ahí sí se espera ver el spinner, es una
  // acción explícita del usuario.
  const loadCourses = useCallback(async () => {
    setLoading(true)
    await refreshCourses()
    setLoading(false)
  }, [refreshCourses])

  // Carga inicial: si ya hay caché no se muestra spinner, solo se refresca
  // por debajo.
  useEffect(() => { refreshCourses().then(() => setLoading(false)) }, [refreshCourses])

  // Mientras se empuja la actualización de un curso con "novedad" a Moodle,
  // se refresca solo para ver cuándo pasa a sincronizado, sin recargar todo.
  const hasSyncingRows = courses.some(c => c.estado_sync === 'sincronizando')
  useEffect(() => {
    if (!hasSyncingRows) return
    const interval = setInterval(refreshCourses, 4000)
    return () => clearInterval(interval)
  }, [hasSyncingRows, refreshCourses])

  const handlePushUpdate = async (course) => {
    setCourses(prev => prev.map(c => c.id === course.id ? { ...c, estado_sync: 'sincronizando' } : c))
    try {
      await pushCourseUpdate(course)
      toastExito('Curso actualizado en Moodle')
    } catch (e) {
      console.error('Error actualizando curso en Moodle:', e.message)
      alertError('Error al actualizar el curso en Moodle: ' + e.message)
    }
    refreshCourses()
  }

  const [finalizingId, setFinalizingId] = useState(null)
  const [finalizingBulk, setFinalizingBulk] = useState(false)

  const handleFinalizeEnrollments = async (course) => {
    const ok = await confirmAccion({
      title: '¿Cerrar el semestre de este curso?',
      text: `Las matrículas activas de "${course.fullname || course.shortname}" pasarán a Finalizado. Moodle las desmatricula sola en el próximo cron (vía BD externa); no se puede deshacer desde aquí.`,
      confirmButtonText: 'Sí, cerrar semestre',
    })
    if (!ok) return
    setFinalizingId(course.id)
    try {
      const result = await finalizeCourseEnrollments(course.id)
      toastExito(`${result.finalizadas} matrícula(s) finalizada(s)`)
    } catch (e) {
      console.error('Error cerrando el semestre del curso:', e.message)
      alertError(e.message)
    }
    setFinalizingId(null)
  }

  const baseFiltered = useMemo(() => {
    let data = [...courses]
    if (search) {
      const q = sinTildes(search)
      data = data.filter(c => Object.values(c).some(v =>
        (typeof v === 'string' || typeof v === 'number') && sinTildes(v).includes(q)
      ))
    }
    if (filterPeriodo) data = data.filter(c => c.periodo === filterPeriodo)
    if (filterDepto)   data = data.filter(c => c.departamento === filterDepto)
    data.sort((a, b) => {
      const av = a[sortKey] || ''
      const bv = b[sortKey] || ''
      return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av))
    })
    return data
  }, [courses, search, filterPeriodo, filterDepto, sortKey, sortDir])

  // Filtros por columna (estilo Excel) sobre lo que ya dejó pasar la barra de filtros.
  const { filtered, colProps, anyFilter, clearFilters } = useColumnFilters(baseFiltered, COL_GETTERS, () => setPage(1))

  const totalPages = Math.ceil(filtered.length / perPage)
  const paginated  = filtered.slice((page - 1) * perPage, page * perPage)
  const periodos   = [...new Set(courses.map(c => c.periodo).filter(Boolean))]
  const deptos     = [...new Set(courses.map(c => c.departamento).filter(Boolean))]

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const toggleExpand = (id) => setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }))

  const toggleSelect = (id) => setSelected(prev => ({ ...prev, [id]: !prev[id] }))
  const selectAll = () => {
    const allSelected = paginated.every(c => selected[c.id])
    const next = { ...selected }
    paginated.forEach(c => { next[c.id] = !allSelected })
    setSelected(next)
  }
  const allPageSelected = paginated.length > 0 && paginated.every(c => selected[c.id])
  const selectedCourses = filtered.filter(c => selected[c.id])

  // Cierre de semestre en masa. Solo con más de uno seleccionado: para un curso
  // suelto ya está el ícono de la fila.
  const handleBulkFinalize = async () => {
    if (selectedCourses.length <= 1) return
    const ok = await confirmAccion({
      title: `¿Cerrar el semestre de ${selectedCourses.length} cursos?`,
      text: 'Las matrículas activas de esos cursos pasarán a Finalizado. Moodle las desmatricula sola en el próximo cron (vía BD externa); no se puede deshacer desde aquí.',
      confirmButtonText: 'Sí, cerrar semestre',
    })
    if (!ok) return
    setFinalizingBulk(true)
    // De a 5: con una selección grande, mandar todas las peticiones juntas satura la API.
    const results = []
    for (let i = 0; i < selectedCourses.length; i += 5) {
      const lote = selectedCourses.slice(i, i + 5)
      results.push(...await Promise.allSettled(lote.map(c => finalizeCourseEnrollments(c.id))))
    }
    setFinalizingBulk(false)
    const fallidos = results.filter(r => r.status === 'rejected')
    const finalizadas = results
      .filter(r => r.status === 'fulfilled')
      .reduce((total, r) => total + (r.value?.finalizadas || 0), 0)
    setSelected({})
    if (fallidos.length) {
      alertError(`${fallidos.length} de ${selectedCourses.length} cursos no se pudieron cerrar. ${finalizadas} matrícula(s) finalizada(s).`)
    } else {
      toastExito(`${finalizadas} matrícula(s) finalizada(s) en ${selectedCourses.length} cursos`)
    }
    refreshCourses()
  }

  return (
    <div className="sync-page">
      <div className="sync-page-header">
        <h2>Módulo Cursos</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button className="btn-secondary" onClick={loadCourses} disabled={loading}>
            <RefreshCw size={15} /> Recargar
          </button>
          <button className="btn-primary" onClick={() => setShowCreate(true)}>
            <BookPlus size={15} /> Crear Curso
          </button>
          <button
            className="btn-secondary"
            onClick={handleBulkFinalize}
            disabled={selectedCourses.length <= 1 || finalizingBulk}
            title={selectedCourses.length <= 1
              ? 'Selecciona más de un curso para cerrar el semestre en masa (para uno solo usa el ícono de la fila)'
              : `Cerrar el semestre de ${selectedCourses.length} cursos`}
          >
            <FlagOff size={15} />
            {finalizingBulk ? 'Cerrando...' : `Cerrar semestre (${selectedCourses.length})`}
          </button>
        </div>
      </div>

      <p className="permisos-intro">
        Cursos ya creados en Moodle. Los pendientes o con error se gestionan en Sync Cursos. Si SICAU
        reporta un cambio (p.ej. de profesor) en un curso que ya existe aquí, aparece en amarillo como
        "Novedad" con un botón para empujar la actualización a Moodle.
      </p>

      <div className="filters-bar">
        <div className="filter-input-wrapper">
          <Search size={15} className="filter-icon" />
          <input
            className="filter-input"
            placeholder="Buscar por nombre, código, profesor..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
        <SelectBuscable className="filter-select" value={filterPeriodo} onChange={e => { setFilterPeriodo(e.target.value); setPage(1) }}>
          <option value="">Todos los periodos</option>
          {periodos.map(p => <option key={p} value={p}>{p}</option>)}
        </SelectBuscable>
        <SelectBuscable className="filter-select" value={filterDepto} onChange={e => { setFilterDepto(e.target.value); setPage(1) }}>
          <option value="">Todos los departamentos</option>
          {deptos.map(d => <option key={d} value={d}>{d}</option>)}
        </SelectBuscable>
        {anyFilter && <button className="btn-secondary" onClick={clearFilters}>Limpiar filtros</button>}
        <ExportMenu title="Módulo Cursos" columns={COLUMNS.map(c => ({ label: c.label, get: COL_GETTERS[c.key] }))} rows={filtered} allRows={courses} selectedRows={selectedCourses} />
        <span className="results-count">{filtered.length} resultado{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {loading ? (
        <div className="loading-box"><span className="loader"></span>Cargando cursos...</div>
      ) : (
        <>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th><input type="checkbox" checked={allPageSelected} onChange={selectAll} /></th>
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
                  <th><ColumnFilter label="Estado" {...colProps('estado')} /></th>
                  <th style={{ width: 140 }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 && (
                  <tr><td colSpan={COLUMNS.length + 3} style={{ textAlign: 'center', color: '#94a3b8' }}>No hay cursos sincronizados todavía.</td></tr>
                )}
                {paginated.map(course => (
                  <Fragment key={course.id}>
                    <tr className={selected[course.id] ? 'row-selected' : ''}>
                      <td data-label="Seleccionar"><input type="checkbox" checked={!!selected[course.id]} onChange={() => toggleSelect(course.id)} /></td>
                      {COLUMNS.map(col => <td data-label={col.label} key={col.key}>{course[col.key] || '-'}</td>)}
                      <td data-label="Estado"><StatusBadge row={course} /></td>
                      <td data-label="Acciones">
                        <div className="action-btns">
                          {course.estado_sync === 'novedad' && (
                            <button
                              className="btn-icon"
                              onClick={() => handlePushUpdate(course)}
                              title="Actualizar metadata en Moodle (fullname/profesor)"
                            >
                              <UploadCloud size={14} />
                            </button>
                          )}
                          <button
                            className="btn-icon"
                            onClick={() => handleFinalizeEnrollments(course)}
                            disabled={finalizingId === course.id}
                            title="Cerrar semestre: finaliza las matrículas activas de este curso"
                          >
                            <FlagOff size={14} />
                          </button>
                          <button className="btn-icon" onClick={() => toggleExpand(course.id)} title="Ver más">
                            {expandedRows[course.id] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expandedRows[course.id] && (
                      <tr className="expand-row">
                        <td colSpan={COLUMNS.length + 3}>
                          <div className="expand-content">
                            <div className="expand-grid">
                              <div className="expand-item">
                                <span className="expand-label">Código Asignatura</span>
                                <span className="expand-value">{course.codigo_asignatura || '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Grupo</span>
                                <span className="expand-value">{course.grupo || '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Link del curso en Moodle</span>
                                <span className="expand-value">
                                  {course.moodle_course_url
                                    ? <a href={course.moodle_course_url} target="_blank" rel="noopener noreferrer" className="expand-link">
                                        Abrir en Moodle <ExternalLink size={12} />
                                      </a>
                                    : '-'}
                                </span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Fecha sincronizado</span>
                                <span className="expand-value">{course.synced_at ? String(course.synced_at).split('T')[0] : '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Fecha Inicio</span>
                                <span className="expand-value">{course.fecha_inicio ? String(course.fecha_inicio).split('T')[0] : '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Fecha Fin</span>
                                <span className="expand-value">{course.fecha_fin ? String(course.fecha_fin).split('T')[0] : '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Categoría</span>
                                <span className="expand-value">{course.categoryid || '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Plantilla (semilla)</span>
                                <span className="expand-value">{course.templatecourse || '-'}</span>
                              </div>
                            </div>

                            {course.novedad_datos?.length > 0 && (
                              <div className="novedad-section">
                                <div className="novedad-section-title">Última novedad reportada por SICAU</div>
                                <ul className="novedad-datos-list">
                                  {course.novedad_datos.map((c, i) => (
                                    <li key={i}>{humanize(c.campo)}: {c.anterior ?? '—'} → {c.actual ?? '—'}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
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

      {showCreate && (
        <CreateCourseModal onClose={() => setShowCreate(false)} onSave={loadCourses} />
      )}
    </div>
  )
}
