import { useState, useEffect, useMemo, useCallback, useRef, Fragment } from 'react'
import { useLocation } from 'react-router-dom'
import Paginacion from '../../../components/Paginacion'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'
import ExportMenu from '../../../components/ExportMenu'
import { fetchTodasLasPaginas } from '../../../services/fetchTodasLasPaginas'
import { ChevronDown, ChevronUp, Pencil, Trash2, RefreshCw, Search, UserPlus, BookOpen } from 'lucide-react'
import { fetchEnrollmentsList } from '../../../services/matriculas/fetchEnrollmentsList'
import { syncEnrollments } from '../../../services/matriculas/syncEnrollments'
import { createEnrollment } from '../../../services/matriculas/createEnrollment'
import { updateEnrollment } from '../../../services/matriculas/updateEnrollment'
import { deleteEnrollment } from '../../../services/matriculas/deleteEnrollment'
import { searchUsers } from '../../../services/usuarios/searchUsers'
import { fetchCourses } from '../../../services/cursos/fetchCourses'
import { confirmAccion, confirmGuardarCambios, alertError, toastExito } from '../../../services/alerts'
import "../../../styles/main/Sync/SyncUsuariosP.css"
import "../../../styles/main/Modulo/ModulosMatriculas.css"
import SelectBuscable from '../../../components/SelectBuscable'

const ROLE_OPTIONS = [
  { value: 'gestor',         label: 'Gestor' },
  { value: 'editingteacher', label: 'Editing Teacher' },
  { value: 'teacher',        label: 'Teacher' },
  { value: 'student',        label: 'Student' },
  { value: 'revisor',        label: 'Revisor' },
]

// Equivalencia con los roles reales de Moodle (roleid que espera el sync:
// student=5, editingteacher=3, teacher=4 = "Non-editing Teacher"). "Gestor"
// y "Revisor" son roles internos de Journey sin equivalente en Moodle.
const ROLE_MOODLE_HINT = {
  gestor:         'Sin rol en Moodle (uso interno)',
  editingteacher: 'Moodle: Editing Teacher',
  teacher:        'Moodle: Teacher / Non-editing Teacher',
  student:        'Moodle: Student',
  revisor:        'Sin rol en Moodle (uso interno)',
}

// 4 estados operativos a mano: Matriculado (Active en Moodle), Cancelado
// (equivale al Suspended de Moodle -- con BD externa no hay diferencia real,
// ambos desmatriculan igual, así que "Suspendido" quedó redundante),
// Finalizado (lo pone el cierre de semestre, por curso o global, ver Módulo
// Cursos / Configuración > Académico; también se puede elegir a mano) y
// Desmatriculado (mismo estado que pone el botón "Desmatricular" de la fila
// -- elegirlo aquí a mano tiene el mismo efecto en Moodle, solo que sin el
// updateEnrollmentSyncStatus(false) ni el estado_anterior/fecha_cambio_estado
// que sí guarda ese botón; ver deleteElement en api/enrollments/controller.js).
// "Pendiente" se quitó de las opciones: no es un estado académico real, se
// confundía con el estado de sincronización ("Pendiente"/"Solo en BD" en el
// badge). "Trasladado" sigue fuera a propósito: lo calcula Nexo solo al
// detectar el traslado (ver saveEnrollmentConNovedades en
// api/enrollments/controller.js), no tiene sentido elegirlo a mano.
// Si una matrícula vieja o de SICAU ya tiene "Suspendido"/"Pendiente"/otro
// valor, el modal lo sigue mostrando como opción extra (ver el fallback en
// el <select> más abajo); solo se quitan de la lista para crear/corregir.
const ESTADO_ACADEMICO_OPTIONS = ['Matriculado', 'Cancelado', 'Finalizado', 'Desmatriculado']

// Con el sync por BD externa (ver database/seeds/fixMoodleExternalDbViews.js)
// cualquier estado que no sea "Matriculado" simplemente desaparece de la vista
// moodle_enrol, y Moodle aplica su unenrolaction configurada ("Desmatricular
// al usuario del curso") -- no hay un Suspended real intermedio, Cancelado y
// Finalizado desmatriculan igual que el viejo "Suspendido".
const ESTADO_MOODLE_HINT = {
  Matriculado:    'Moodle: Active. Se matricula por BD externa en el próximo cron.',
  Cancelado:      'Moodle: equivalente a Suspended. Se desmatricula por BD externa en el próximo cron.',
  Finalizado:     'Moodle: se desmatricula por BD externa en el próximo cron.',
  Desmatriculado: 'Moodle: se desmatricula por BD externa en el próximo cron, mismo efecto que el botón "Desmatricular".',
  Suspendido:     'Moodle: se desmatricula por BD externa en el próximo cron. (estado legado, usa Cancelado)',
  Pendiente:   'Aún no se sincroniza con Moodle. (estado legado)',
}

const EMPTY_FORM = {
  userid: '', studentLabel: '', role: 'student',
  codigo_asignatura: '', nombre_asignatura: '', grupo: '', periodo: '', programa: '',
  estado: 'Matriculado', codigo_journey: ''
}

// Texto de cada columna tal como se ve en la celda (para el filtro por columna).
const COL_GETTERS = {
  estudiante:     e => e.nombre_estudiante || e.documento || '-',
  asignatura:     e => e.nombre_asignatura || '-',
  codigo_journey: e => e.codigo_journey || '-',
  programa:       e => e.programa || '-',
  periodo_grupo:  e => `${e.periodo || '-'} / Grupo ${e.grupo || '-'}`,
  created_at:     e => e.created_at ? String(e.created_at).split('T')[0] : '-',
}
// Columnas para exportar (mismo texto de la celda, con el título del encabezado).
const EXPORT_COLUMNS = Object.entries({ estudiante: 'Estudiante / Usuario', asignatura: 'Asignatura', codigo_journey: 'Código Curso', programa: 'Programa', periodo_grupo: 'Periodo / Grupo', created_at: 'Fecha Matrícula' }).map(([k, label]) => ({ label, get: COL_GETTERS[k] }))

// El estado se deduce de la fila y del resultado de sync que solo vive en el cliente.
// El filtro de columna necesita ese mismo texto, así que el cálculo va aparte del render.
function estadoTexto(row, syncResult) {
  if (row._syncing) return 'Sincronizando...'
  if (syncResult?.status === 'error' || row.estado_sync === 'error') return 'Error'
  if (syncResult?.status === 'usuario_no_existe') return 'Usuario no existe en Moodle'
  if (syncResult?.status === 'pendiente') return 'Pendiente'
  if (syncResult?.status === 'desmatriculando' || row.estado_sync === 'desmatriculando') return 'Desmatriculando...'
  if (row.estado_sync === 'traslado') return 'Duplicado'
  if (row.estado === 'Suspendido') return 'Suspendido'
  return row.sincronizado ? 'Sincronizado' : 'Solo en BD'
}

const ESTADO_CLASE = {
  'Sincronizando...':            'badge-syncing',
  'Error':                       'badge-error',
  'Usuario no existe en Moodle': 'badge-no-user',
  'Pendiente':                   'badge-pending',
  'Desmatriculando...':          'badge-syncing',
  'Duplicado':                   'badge-novedad',
  'Suspendido':                  'badge-suspended',
  'Sincronizado':                'badge-synced',
  'Solo en BD':                  'badge-db',
}

function StatusBadge({ row, syncResult }) {
  const estado = estadoTexto(row, syncResult)
  const title = estado === 'Error' ? (row.ultimo_error_sync || '')
    : estado === 'Desmatriculando...' ? (syncResult?.message || 'Moodle puede tardar 1-2 min en aplicar la baja')
    : estado === 'Duplicado' ? 'El estudiante cambió de grupo/curso en SICAU; revisa esta matrícula'
    : ''
  return <span className={`badge ${ESTADO_CLASE[estado]}`} title={title}>{estado}</span>
}

function StudentSearchSelect({ value, disabled, onSelect }) {
  const [query, setQuery] = useState(value || '')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const timerRef = useRef(null)

  const handleChange = (e) => {
    const val = e.target.value
    setQuery(val)
    onSelect(null, val)
    if (timerRef.current) clearTimeout(timerRef.current)
    if (val.trim().length < 2) { setResults([]); setOpen(false); return }
    timerRef.current = setTimeout(async () => {
      try {
        const data = await searchUsers(val)
        setResults(data)
        setOpen(true)
      } catch (e) {
        console.error('Error buscando estudiantes:', e.message)
      }
    }, 300)
  }

  const pick = (u) => {
    const label = `${u.firstname || ''} ${u.lastname || ''} — ${u.documento || ''}`.trim()
    setQuery(label)
    setResults([])
    setOpen(false)
    onSelect(u, label)
  }

  return (
    <div className="searchable-select">
      <input
        value={query}
        disabled={disabled}
        onChange={handleChange}
        onFocus={() => results.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Buscar por nombre o documento..."
      />
      {open && (
        <div className="searchable-select-dropdown">
          {results.length === 0
            ? <div className="searchable-select-empty">Sin resultados</div>
            : results.map(u => (
              <div key={u.id} className="searchable-select-option" onMouseDown={() => pick(u)}>
                {u.firstname} {u.lastname} — {u.documento}
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

// Cursos que existen en Nexo para matricular a mano: se elige uno y de él salen
// asignatura, grupo, periodo y programa. "historico" (antiguo SIADI) no se
// ofrece porque nunca llega a Moodle.
function CourseSearchSelect({ value, onSelect }) {
  const [cursos, setCursos] = useState(null)
  const [query, setQuery] = useState(value || '')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    fetchCourses()
      .then(list => setCursos(list.filter(c => c.estado_sync !== 'historico' && c.idnumber)))
      .catch(e => { console.error('Error cargando cursos:', e.message); setCursos([]) })
  }, [])

  const resultados = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!cursos || !q) return []
    return cursos.filter(c => [c.idnumber, c.nombre_asignatura, c.fullname, c.codigo_asignatura, c.nombre_profesor]
      .some(v => String(v || '').toLowerCase().includes(q))).slice(0, 30)
  }, [cursos, query])

  const pick = (c) => {
    setQuery(cursoLabel(c))
    setOpen(false)
    onSelect(c)
  }

  return (
    <div className="searchable-select">
      <input
        value={query}
        onChange={e => { setQuery(e.target.value); setOpen(true); onSelect(null) }}
        onFocus={() => query && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={cursos === null ? 'Cargando cursos...' : 'Buscar por código Nexo, asignatura o profesor...'}
        disabled={cursos === null}
        aria-label="Buscar curso"
      />
      {open && query.trim() && (
        <div className="searchable-select-dropdown">
          {resultados.length === 0
            ? <div className="searchable-select-empty">Sin resultados</div>
            : resultados.map(c => (
              <div key={c.id} className="searchable-select-option" onMouseDown={() => pick(c)}>
                <strong>{c.idnumber}</strong> — {c.nombre_asignatura || c.fullname}
                <span className="asignatura-code">Grupo {c.grupo || '-'} · {c.periodo || '-'}{c.nombre_profesor ? ` · ${c.nombre_profesor}` : ''}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

const cursoLabel = (c) => `${c.idnumber} — ${c.nombre_asignatura || c.fullname || ''}`

function EnrollmentFormFields({ form, setForm, studentDisabled, courseLocked }) {
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const elegirCurso = (c) => setForm(f => ({
    ...f,
    codigo_journey:    c?.idnumber || '',
    codigo_asignatura: c?.codigo_asignatura || '',
    nombre_asignatura: c?.nombre_asignatura || c?.fullname || '',
    grupo:             c?.grupo || '',
    periodo:           c?.periodo || '',
    programa:          c?.programa || '',
  }))

  return (
    <>
      <div className="modal-section-title">Datos del Estudiante *</div>
      <div className="modal-field">
        <label>Estudiante / Usuario *</label>
        <StudentSearchSelect
          value={form.studentLabel}
          disabled={studentDisabled}
          onSelect={(u, label) => setForm(f => ({ ...f, userid: u ? u.id : '', studentLabel: label }))}
        />
      </div>
      <div className="modal-field">
        <label>Rol *</label>
        <select name="role" value={form.role} onChange={handleChange}>
          {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        <span className="badge badge-moodle moodle-hint">{ROLE_MOODLE_HINT[form.role] || ''}</span>
      </div>

      <div className="modal-section-title">Curso *</div>
      {!courseLocked && (
        <div className="modal-field">
          <label>Curso (código Nexo) *</label>
          <CourseSearchSelect value={form.codigo_journey ? cursoLabel({ idnumber: form.codigo_journey, nombre_asignatura: form.nombre_asignatura }) : ''} onSelect={elegirCurso} />
          <p className="modal-hint">Elige un curso que ya exista en Nexo: la matrícula se hace con su código Nexo (idnumber en Moodle).</p>
        </div>
      )}
      {form.codigo_journey && (
        <dl className="matricula-curso-resumen">
          <div><dt>Código Nexo</dt><dd>{form.codigo_journey}</dd></div>
          <div><dt>Asignatura</dt><dd>{form.nombre_asignatura || '-'}{form.codigo_asignatura ? ` (${form.codigo_asignatura})` : ''}</dd></div>
          <div><dt>Grupo</dt><dd>{form.grupo || '-'}</dd></div>
          <div><dt>Periodo</dt><dd>{form.periodo || '-'}</dd></div>
          <div><dt>Programa</dt><dd>{form.programa || '-'}</dd></div>
        </dl>
      )}
      {courseLocked && <p className="modal-hint">Para pasar al estudiante a otro curso, desmatricúlalo y créale una matrícula nueva.</p>}

      <div className="modal-field">
        <label>Estado Académico *</label>
        <select name="estado" value={form.estado} onChange={handleChange}>
          {ESTADO_ACADEMICO_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)}
          {form.estado && !ESTADO_ACADEMICO_OPTIONS.includes(form.estado) && (
            <option value={form.estado}>{form.estado} (actual, gestionado desde Sync)</option>
          )}
        </select>
        <span className="badge badge-moodle moodle-hint">{ESTADO_MOODLE_HINT[form.estado] || 'Cambios de estado distintos de "Matriculado" se gestionan desde Sync > Novedades.'}</span>
      </div>
      <p className="modal-hint">El estado inicial de la matrícula será "Solo en BD" hasta que se ejecute la sincronización.</p>
    </>
  )
}

function CreateEnrollmentModal({ onClose, onSave }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async () => {
    if (!form.userid || !form.role || !form.codigo_journey) {
      setError('Elige el estudiante, el rol y el curso.')
      return
    }
    const decision = await confirmGuardarCambios({ title: '¿Guardar la matrícula nueva?' })
    if (decision === 'cancel') return
    if (decision === 'discard') { onClose(); return }
    setSaving(true)
    setError('')
    try {
      await createEnrollment({
        userid: Number(form.userid),
        role: form.role,
        codigo_asignatura: form.codigo_asignatura,
        nombre_asignatura: form.nombre_asignatura,
        grupo: form.grupo,
        periodo: form.periodo,
        programa: form.programa,
        estado: form.estado,
        codigo_journey: form.codigo_journey
      })
      onSave()
      onClose()
      toastExito('Matrícula creada')
    } catch (e) {
      setError(e.message)
    }
    setSaving(false)
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        <div className="modal-header">
          <h3>Crear Matrícula</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-form">
          {error && <div className="modal-error">{error}</div>}
          <EnrollmentFormFields form={form} setForm={setForm} studentDisabled={false} />
        </div>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Guardando...' : 'Crear Matrícula'}
          </button>
        </div>
      </div>
    </div>
  )
}

function EditEnrollmentModal({ enrollment, onClose, onSave }) {
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    userid: enrollment.userid,
    studentLabel: `${enrollment.firstname || ''} ${enrollment.lastname || ''} — ${enrollment.documento || ''}`.trim(),
    role: enrollment.role || 'student',
    codigo_asignatura: enrollment.codigo_asignatura || '',
    nombre_asignatura: enrollment.nombre_asignatura || '',
    grupo: enrollment.grupo || '',
    periodo: enrollment.periodo || '',
    programa: enrollment.programa || '',
    estado: enrollment.estado || 'Matriculado',
    codigo_journey: enrollment.codigo_journey || ''
  })
  const [error, setError] = useState('')

  const handleSubmit = async () => {
    if (!form.role) {
      setError('El rol es obligatorio.')
      return
    }
    try {
      await updateEnrollment(enrollment.id, {
        userid: form.userid,
        role: form.role,
        codigo_asignatura: form.codigo_asignatura,
        nombre_asignatura: form.nombre_asignatura,
        grupo: form.grupo,
        periodo: form.periodo,
        programa: form.programa,
        estado: form.estado,
        courseid: enrollment.courseid || null
      })
      onSave()
      onClose()
      toastExito('Matrícula actualizada')
    } catch (e) {
      console.error('Error actualizando matrícula:', e.message)
      setError('Error al actualizar matrícula.')
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        <div className="modal-header">
          <h3>Editar Matrícula</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-form">
          {error && <div className="modal-error">{error}</div>}
          <EnrollmentFormFields form={form} setForm={setForm} studentDisabled={true} courseLocked />
        </div>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSubmit}>Guardar Cambios</button>
        </div>
      </div>
    </div>
  )
}

export default function ModulosMatriculas() {
  const location = useLocation()
  const [items, setItems]             = useState([])
  const [total, setTotal]              = useState(0)
  const [loading, setLoading]         = useState(true)
  const [syncing, setSyncing]         = useState(false)
  const [deleting, setDeleting]       = useState(false)
  // Llega desde Búsqueda (navigate con state.q) para dejar el resultado elegido ya filtrado.
  const [search, setSearch]           = useState(() => location.state?.q || '')
  const [searchDebounced, setSearchDebounced] = useState(search)
  const [filterPeriodo, setFilterPeriodo] = useState('')
  const [filterPrograma, setFilterPrograma] = useState('')
  const [filterRol, setFilterRol]     = useState('')
  const [filterEstado, setFilterEstado]     = useState('')
  const [sortKey, setSortKey]         = useState('nombre_estudiante')
  const [sortDir, setSortDir]         = useState('asc')
  const [expandedRows, setExpandedRows] = useState({})
  const [selected, setSelected]       = useState({})
  const [page, setPage]               = useState(1)
  const [showCreate, setShowCreate]   = useState(false)
  const [editEnrollment, setEditEnrollment] = useState(null)
  const [syncResults, setSyncResults] = useState({}) // { [enrollmentId]: { status, message } }
  const [retryingId, setRetryingId]   = useState(null)
  const [perPage, setPerPage] = useState(10)

  // Búsqueda con debounce: con ~150k matrículas ahora es una consulta al
  // servidor (ya no un filtro en memoria), sin esto se mandaría una petición
  // por cada tecla.
  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(search), 400)
    return () => clearTimeout(t)
  }, [search])

  // Sin setLoading(true) al principio a propósito: esto se llama también
  // después de crear/editar/eliminar/sincronizar una fila, y forzar el
  // spinner de página completa cada vez volaba la tabla a blanco por una
  // sola fila cambiada. La tabla se queda visible (con el dato de antes)
  // hasta que llega el dato fresco.
  // Solo cuenta la respuesta de la última petición: una búsqueda anterior más lenta
  // no puede pisar el resultado de la actual.
  const ultimaCarga = useRef(0)
  const loadEnrollments = useCallback(async () => {
    const id = ++ultimaCarga.current
    try {
      const { items: data, total: count } = await fetchEnrollmentsList({
        search: searchDebounced, periodo: filterPeriodo, programa: filterPrograma, role: filterRol, page, perPage,
        sort: sortKey, dir: sortDir, estado: filterEstado,
      })
      if (id !== ultimaCarga.current) return
      setItems(data)
      setTotal(count)
    } catch (e) {
      console.error('Error cargando matrículas:', e.message)
    }
    setLoading(false)
  }, [searchDebounced, filterPeriodo, filterPrograma, filterRol, page, perPage, sortKey, sortDir, filterEstado])

  useEffect(() => { loadEnrollments() }, [loadEnrollments])

  // search/periodo/programa/rol/página ya los resolvió el servidor (incluye
  // excluir Desmatriculadas, que siguen existiendo para historial/Sync
  // Novedades). estado (depende de syncResults, solo conocido en el cliente)
  // y orden siguen en memoria, pero solo sobre la página actual.
  const baseFiltered = useMemo(() => {
    let data = [...items]
    if (filterEstado === 'sincronizado')      data = data.filter(e => e.sincronizado && !syncResults[e.id])
    else if (filterEstado === 'solo_bd')      data = data.filter(e => !e.sincronizado && !syncResults[e.id])
    else if (filterEstado === 'pendiente')    data = data.filter(e => syncResults[e.id]?.status === 'pendiente')
    else if (filterEstado === 'usuario_no_existe') data = data.filter(e => syncResults[e.id]?.status === 'usuario_no_existe')
    else if (filterEstado === 'error')        data = data.filter(e => syncResults[e.id]?.status === 'error')
    else if (filterEstado === 'traslado')     data = data.filter(e => e.estado_sync === 'traslado')
    else if (filterEstado === 'desmatriculando') data = data.filter(e => syncResults[e.id]?.status === 'desmatriculando' || e.estado_sync === 'desmatriculando')
    // El orden (y sincronizado/solo_bd/traslado) ya lo aplicó el servidor sobre
    // todas las matrículas; aquí solo se refinan los estados del sync de esta sesión.
    return data
  }, [items, filterEstado, syncResults])

  // El estado depende de syncResults (solo existe en el cliente), así que ese getter
  // se arma aquí y no en COL_GETTERS, que es constante a nivel módulo.
  const colGetters = useMemo(() => ({ ...COL_GETTERS, estado: e => estadoTexto(e, syncResults[e.id]) }), [syncResults])

  // Filtros por columna (estilo Excel): ahora refinan dentro de la página actual, no de todo el dataset.
  const { filtered, colProps, anyFilter, clearFilters } = useColumnFilters(baseFiltered, colGetters, () => setPage(1))

  const totalPages = Math.ceil(total / perPage)
  const paginated  = filtered
  // Ya no se derivan de todo el dataset (no cabe en memoria): catálogo fijo conocido.
  const periodos   = [...new Set(items.map(e => e.periodo).filter(Boolean))]
  const programas  = [...new Set(items.map(e => e.programa).filter(Boolean))]
  const roles      = ROLE_OPTIONS.map(r => r.value)

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
    setPage(1)
  }

  const toggleExpand = (id) => setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }))
  const toggleSelect = (id) => setSelected(prev => ({ ...prev, [id]: !prev[id] }))

  const selectAll = () => {
    const allSelected = paginated.every(e => selected[e.id])
    const next = { ...selected }
    paginated.forEach(e => { next[e.id] = !allSelected })
    setSelected(next)
  }

  // Antes podía abarcar todo el dataset cargado; ahora solo la página actual.
  const selectedEnrollments = items.filter(e => selected[e.id])

  const applySyncResults = (results) => {
    setSyncResults(prev => {
      const next = { ...prev }
      results.forEach(r => {
        if (r.status === 'success') delete next[r.id]
        else next[r.id] = { status: r.status, message: r.message || r.error }
      })
      return next
    })
  }

  const handleSync = async () => {
    if (selectedEnrollments.length === 0) return
    setSyncing(true)
    const syncingIds = new Set(selectedEnrollments.map(e => e.id))
    setItems(prev => prev.map(e => syncingIds.has(e.id) ? { ...e, _syncing: true } : e))
    try {
      const res = await syncEnrollments(selectedEnrollments)
      const results = res?.body?.results || []
      const failed = results.filter(r => r.status === 'error')
      applySyncResults(results)
      await loadEnrollments()
      setSelected({})
      if (failed.length > 0) {
        alertError(
          `${failed.length} matrícula(s) no se pudieron sincronizar.`,
          failed.map(f => `ID ${f.id}: ${f.error}`).join('<br>')
        )
      } else {
        toastExito('Matrículas sincronizadas')
      }
    } catch (e) {
      console.error('Error sincronizando:', e.message)
      alertError('Error al sincronizar matrículas: ' + e.message)
      setItems(prev => prev.map(e => syncingIds.has(e.id) ? { ...e, _syncing: false } : e))
    }
    setSyncing(false)
  }

  const handleRetry = async (enrollment) => {
    setRetryingId(enrollment.id)
    setItems(prev => prev.map(e => e.id === enrollment.id ? { ...e, _syncing: true } : e))
    try {
      const res = await syncEnrollments([enrollment])
      const results = res?.body?.results || []
      applySyncResults(results)
      await loadEnrollments()
      const failed = results.find(r => r.status === 'error')
      if (failed) alertError(`No se pudo sincronizar: ${failed.error}`)
      else toastExito('Matrícula sincronizada')
    } catch (e) {
      console.error('Error reintentando:', e.message)
      alertError('Error al reintentar: ' + e.message)
      setItems(prev => prev.map(e => e.id === enrollment.id ? { ...e, _syncing: false } : e))
    }
    setRetryingId(null)
  }

  const handleDelete = async (enrollment) => {
    const ok = await confirmAccion({
      title: '¿Estás seguro?',
      text: `Se desmatriculará a ${enrollment.nombre_estudiante} de ${enrollment.nombre_asignatura}. No se borra de la base de datos (se conserva el historial): se desmatriculará de Moodle (vía BD externa) y quedará registrado en Sync > Novedades.`,
      confirmButtonText: 'Sí, desmatricular',
    })
    if (!ok) return
    try {
      await deleteEnrollment(enrollment.id)
      await loadEnrollments()
      toastExito('Estudiante desmatriculado')
    } catch (e) {
      console.error('Error desmatriculando:', e.message)
      alertError(e.message)
    }
  }

  // Solo tiene sentido con más de una seleccionada: para una sola ya está el
  // ícono de desmatricular individual en la fila.
  const handleBulkDelete = async () => {
    if (selectedEnrollments.length <= 1) return
    const ok = await confirmAccion({
      title: '¿Estás seguro?',
      text: `Se desmatricularán ${selectedEnrollments.length} matrículas. No se borran de la base de datos (se conserva el historial): se desmatricularán de Moodle (vía BD externa) y quedarán registradas en Sync > Novedades.`,
      confirmButtonText: 'Sí, desmatricular',
    })
    if (!ok) return
    setDeleting(true)
    const results = await Promise.allSettled(selectedEnrollments.map(e => deleteEnrollment(e.id)))
    const failed = results.filter(r => r.status === 'rejected')
    await loadEnrollments()
    setSelected({})
    setDeleting(false)
    if (failed.length > 0) {
      alertError(
        `${failed.length} de ${selectedEnrollments.length} matrículas no se pudieron desmatricular.`,
        failed.map(f => f.reason?.message || 'Error desconocido').join('<br>')
      )
    } else {
      toastExito(`${selectedEnrollments.length} matrículas desmatriculadas`)
    }
  }

  const allPageSelected = paginated.length > 0 && paginated.every(e => selected[e.id])

  return (
    <div className="sync-page">
      <div className="sync-page-header">
        <h2>Módulo Matrículas</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-secondary" onClick={() => setShowCreate(true)}>
            <UserPlus size={15} /> Crear Matrícula
          </button>
          <button className="btn-primary" onClick={handleSync} disabled={selectedEnrollments.length === 0 || syncing}>
            <RefreshCw size={15} />
            {syncing ? 'Sincronizando...' : `Sincronizar (${selectedEnrollments.length})`}
          </button>
          <button
            className="btn-secondary"
            onClick={handleBulkDelete}
            disabled={selectedEnrollments.length <= 1 || deleting}
            title={selectedEnrollments.length <= 1 ? 'Selecciona más de una matrícula para desmatricular en masa (para una sola usa el ícono de la fila)' : `Desmatricular ${selectedEnrollments.length} matrículas`}
          >
            <Trash2 size={15} />
            {deleting ? 'Desmatriculando...' : `Desmatricular (${selectedEnrollments.length})`}
          </button>
        </div>
      </div>

      <div className="filters-bar">
        <div className="filter-input-wrapper">
          <Search size={15} className="filter-icon" />
          <input
            className="filter-input"
            placeholder="Buscar por estudiante, documento, código de asignatura..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
        <SelectBuscable className="filter-select" value={filterPeriodo} onChange={e => { setFilterPeriodo(e.target.value); setPage(1) }}>
          <option value="">Todos los periodos</option>
          {periodos.map(p => <option key={p} value={p}>{p}</option>)}
        </SelectBuscable>
        <SelectBuscable className="filter-select" value={filterPrograma} onChange={e => { setFilterPrograma(e.target.value); setPage(1) }}>
          <option value="">Todos los programas</option>
          {programas.map(p => <option key={p} value={p}>{p}</option>)}
        </SelectBuscable>
        <SelectBuscable className="filter-select" value={filterRol} onChange={e => { setFilterRol(e.target.value); setPage(1) }}>
          <option value="">Todos los roles</option>
          {roles.map(r => <option key={r} value={r}>{ROLE_OPTIONS.find(o => o.value === r)?.label || r}</option>)}
        </SelectBuscable>
        <SelectBuscable className="filter-select" value={filterEstado} onChange={e => { setFilterEstado(e.target.value); setPage(1) }}>
          <option value="">Todos los estados</option>
          <option value="sincronizado">Sincronizado</option>
          <option value="solo_bd">Solo en BD</option>
          <option value="pendiente">Pendiente</option>
          <option value="usuario_no_existe">Usuario no existe en Moodle</option>
          <option value="error">Error</option>
          <option value="traslado">Duplicado (cambió de curso)</option>
          <option value="desmatriculando">Desmatriculando...</option>
        </SelectBuscable>
        {anyFilter && <button className="btn-secondary" onClick={clearFilters}>Limpiar filtros</button>}
        {/* allRows ya no es "todo el dataset" (no cabe en memoria): exporta solo la página cargada. */}
        <ExportMenu title="Módulo Matrículas" columns={EXPORT_COLUMNS} rows={filtered} allRows={items} selectedRows={selectedEnrollments}
          totalServidor={total}
          fetchServidor={() => fetchTodasLasPaginas((page, perPage) => fetchEnrollmentsList({
            search: searchDebounced, periodo: filterPeriodo, programa: filterPrograma, role: filterRol, page, perPage
          }))} />
        <span className="results-count">{total} resultado{total !== 1 ? 's' : ''}</span>
      </div>

      {loading ? (
        <div className="loading-box"><span className="loader"></span>Cargando matrículas...</div>
      ) : (
        <>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th><input type="checkbox" checked={allPageSelected} onChange={selectAll} /></th>
                  <th onClick={() => handleSort('nombre_estudiante')} className="sortable">
                    <ColumnFilter {...colProps('estudiante')}>
                      Estudiante / Usuario
                      {sortKey === 'nombre_estudiante'
                        ? sortDir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />
                        : <span style={{ opacity: 0.3 }}><ChevronDown size={13} /></span>}
                    </ColumnFilter>
                  </th>
                  <th><ColumnFilter label="Asignatura" {...colProps('asignatura')} /></th>
                  <th onClick={() => handleSort('codigo_journey')} className="sortable">
                    <ColumnFilter {...colProps('codigo_journey')}>
                      Código Curso
                      {sortKey === 'codigo_journey'
                        ? sortDir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />
                        : <span style={{ opacity: 0.3 }}><ChevronDown size={13} /></span>}
                    </ColumnFilter>
                  </th>
                  <th onClick={() => handleSort('programa')} className="sortable">
                    <ColumnFilter {...colProps('programa')}>
                      Programa
                      {sortKey === 'programa'
                        ? sortDir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />
                        : <span style={{ opacity: 0.3 }}><ChevronDown size={13} /></span>}
                    </ColumnFilter>
                  </th>
                  <th><ColumnFilter label="Periodo / Grupo" {...colProps('periodo_grupo')} /></th>
                  <th onClick={() => handleSort('created_at')} className="sortable">
                    <ColumnFilter {...colProps('created_at')}>
                      Fecha Matrícula
                      {sortKey === 'created_at'
                        ? sortDir === 'asc' ? <ChevronUp size={13} /> : <ChevronDown size={13} />
                        : <span style={{ opacity: 0.3 }}><ChevronDown size={13} /></span>}
                    </ColumnFilter>
                  </th>
                  <th><ColumnFilter label="Estado" {...colProps('estado')} /></th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 && (
                  <tr><td colSpan={9} style={{ textAlign: 'center', color: '#64748b', padding: 24 }}>No hay matrículas con estos filtros.</td></tr>
                )}
                {paginated.map(enrollment => (
                  <Fragment key={enrollment.id}>
                    <tr className={selected[enrollment.id] ? 'row-selected' : ''}>
                      <td data-label="Seleccionar"><input type="checkbox" checked={!!selected[enrollment.id]} onChange={() => toggleSelect(enrollment.id)} /></td>
                      <td data-label="Estudiante / Usuario">{enrollment.nombre_estudiante || enrollment.documento || '-'}</td>
                      <td data-label="Asignatura">
                        {enrollment.nombre_asignatura || '-'}
                        <span className="asignatura-code">{enrollment.codigo_asignatura || '-'}</span>
                      </td>
                      <td data-label="Código Curso"><span className="codigo-journey">{enrollment.codigo_journey || '-'}</span></td>
                      <td data-label="Programa">{enrollment.programa || '-'}</td>
                      <td data-label="Periodo / Grupo">{enrollment.periodo || '-'} / Grupo {enrollment.grupo || '-'}</td>
                      <td data-label="Fecha Matrícula">{enrollment.created_at ? String(enrollment.created_at).split('T')[0] : '-'}</td>
                      <td data-label="Estado"><StatusBadge row={enrollment} syncResult={syncResults[enrollment.id]} /></td>
                      <td data-label="Acciones">
                        <div className="action-btns">
                          {['pendiente', 'usuario_no_existe', 'error', 'desmatriculando'].includes(syncResults[enrollment.id]?.status) && (
                            <button
                              className="btn-icon"
                              onClick={() => handleRetry(enrollment)}
                              disabled={retryingId === enrollment.id}
                              title={syncResults[enrollment.id]?.message || 'Reintentar sincronización'}
                            >
                              <RefreshCw size={14} />
                            </button>
                          )}
                          <button className="btn-icon" onClick={() => toggleExpand(enrollment.id)} title="Desplegar opciones">
                            {expandedRows[enrollment.id] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          <button className="btn-icon" onClick={() => toggleExpand(enrollment.id)} title="Ver detalles">
                            <BookOpen size={14} />
                          </button>
                          <button className="btn-icon btn-icon-edit" onClick={() => setEditEnrollment(enrollment)} title="Editar">
                            <Pencil size={14} />
                          </button>
                          <button className="btn-icon btn-icon-delete" onClick={() => handleDelete(enrollment)} title="Desmatricular">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expandedRows[enrollment.id] && (
                      <tr className="expand-row">
                        <td colSpan={9}>
                          <div className="expand-content">
                            <div className="expand-grid">
                              <div className="expand-item">
                                <span className="expand-label">Rol</span>
                                <span className="expand-value">
                                  {ROLE_OPTIONS.find(r => r.value === enrollment.role)?.label || enrollment.role || '-'}
                                  {' '}<span className="badge badge-moodle moodle-hint">{ROLE_MOODLE_HINT[enrollment.role] || ''}</span>
                                </span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Estado Académico</span>
                                <span className="expand-value">
                                  {enrollment.estado || '-'}
                                  {' '}<span className="badge badge-moodle moodle-hint">{ESTADO_MOODLE_HINT[enrollment.estado] || ''}</span>
                                </span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Código Nexo</span>
                                <span className="expand-value">{enrollment.codigo_journey || '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Documento</span>
                                <span className="expand-value">{enrollment.documento || '-'}</span>
                              </div>
                              <div className="expand-item">
                                <span className="expand-label">Email</span>
                                <span className="expand-value">{enrollment.email || '-'}</span>
                              </div>
                            </div>

                            {enrollment.estado_anterior && (
                              <div className="novedad-section">
                                <div className="novedad-section-title">Último cambio de estado aplicado</div>
                                <ul className="novedad-datos-list">
                                  <li>
                                    Estado: {enrollment.estado_anterior} → {enrollment.estado || '—'}
                                    {enrollment.fecha_cambio_estado && ` · ${String(enrollment.fecha_cambio_estado).split('T')[0]}`}
                                  </li>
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

          <Paginacion page={page} totalPages={totalPages} total={total} perPage={perPage} onPage={setPage} onPerPage={n => { setPerPage(n); setPage(1) }} />
        </>
      )}

      {showCreate && (
        <CreateEnrollmentModal onClose={() => setShowCreate(false)} onSave={loadEnrollments} />
      )}
      {editEnrollment && (
        <EditEnrollmentModal enrollment={editEnrollment} onClose={() => setEditEnrollment(null)} onSave={loadEnrollments} />
      )}
    </div>
  )
}
