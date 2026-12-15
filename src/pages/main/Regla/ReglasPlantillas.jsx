import { useState, useEffect, useCallback, useMemo } from 'react'
import { Copy, Check, RefreshCw, Search, FolderTree, BookCopy } from 'lucide-react'
import Paginacion from '../../../components/Paginacion'
import usePaginacion from '../../../components/usePaginacion'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'
import ExportMenu from '../../../components/ExportMenu'
import { fetchMoodleCategorias } from '../../../services/admin/fetchMoodleCategorias'
import { fetchMoodleSemillas } from '../../../services/admin/fetchMoodleSemillas'
import "../../../styles/main/Sync/SyncUsuariosP.css"
import "../../../styles/main/Sync/SyncMatriculas.css"
import SelectBuscable from '../../../components/SelectBuscable'

// navigator.clipboard requiere un contexto seguro (HTTPS o localhost): si la
// app se sirve por HTTP en un dominio interno, navigator.clipboard es
// undefined y el `?.` hacía que el botón no copiara NADA sin avisar — parecía
// "no funciona" porque fallaba en silencio. Este fallback con un textarea
// oculto + execCommand('copy') funciona igual en esos casos.
function copyToClipboard(value) {
  const text = String(value)
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).catch(() => copyToClipboardFallback(text))
  }
  return Promise.resolve(copyToClipboardFallback(text))
}

function copyToClipboardFallback(text) {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  try { document.execCommand('copy') } catch { /* nada más que intentar */ }
  document.body.removeChild(textarea)
}

function CopyButton({ value, title }) {
  const [copied, setCopied] = useState(false)
  const handleClick = async () => {
    await copyToClipboard(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button className="btn-icon" onClick={handleClick} title={copied ? 'Copiado' : title}>
      {copied ? <Check size={14} color="#15803d" /> : <Copy size={14} />}
    </button>
  )
}

// Texto de cada columna tal como se ve en la celda (para el filtro por columna).
const CAT_GETTERS = {
  id:          c => c.id,
  name:        c => c.name,
  parent:      c => c.parentname || c.parent || '-',
  coursecount: c => c.coursecount ?? '-',
}
const SEMILLA_GETTERS = {
  id:        s => s.id,
  shortname: s => s.shortname,
  fullname:  s => s.fullname,
  categoria: s => s.categoryname || s.categoryid || '-',
}
// Columnas para exportar (mismo texto de la celda, con el título del encabezado).
const CAT_EXPORT = Object.entries({ id: 'ID', name: 'Nombre', parent: 'Padre', coursecount: 'Cursos' }).map(([k, label]) => ({ label, get: CAT_GETTERS[k] }))
const SEMILLA_EXPORT = Object.entries({ id: 'ID', shortname: 'Shortname', fullname: 'Nombre completo', categoria: 'Categoría' }).map(([k, label]) => ({ label, get: SEMILLA_GETTERS[k] }))

function buscarEn(filas, getters, texto) {
  const q = texto.trim().toLowerCase()
  if (!q) return filas
  return filas.filter(f => Object.values(getters).some(get => String(get(f) ?? '').toLowerCase().includes(q)))
}

export default function ReglasPlantillas() {
  const [categorias, setCategorias]           = useState([])
  const [semillas, setSemillas]               = useState([])
  const [semillasCategoryId, setSemillasCategoryId] = useState('')
  const [loading, setLoading]                 = useState(true)
  const [loadingSemillas, setLoadingSemillas]  = useState(false)
  const [error, setError]                     = useState('')
  const [tab, setTab]                         = useState('categorias')
  const [buscarCat, setBuscarCat]             = useState('')
  const [buscarSem, setBuscarSem]             = useState('')
  // Búsqueda general (barra de filtros) antes de los filtros por columna.
  const categoriasBuscadas = useMemo(() => buscarEn(categorias, CAT_GETTERS, buscarCat), [categorias, buscarCat])
  const semillasBuscadas = useMemo(() => buscarEn(semillas, SEMILLA_GETTERS, buscarSem), [semillas, buscarSem])
  const catFiltro = useColumnFilters(categoriasBuscadas, CAT_GETTERS)
  const semFiltro = useColumnFilters(semillasBuscadas, SEMILLA_GETTERS)
  const catPag = usePaginacion(catFiltro.filtered)
  const semPag = usePaginacion(semFiltro.filtered)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [cats, seeds] = await Promise.all([
        fetchMoodleCategorias(),
        fetchMoodleSemillas(semillasCategoryId || undefined)
      ])
      // El padre llega como id: se muestra su nombre (0 = categoría raíz).
      const nombrePorId = Object.fromEntries(cats.map(c => [c.id, c.name]))
      setCategorias(cats.map(c => ({ ...c, parentname: nombrePorId[c.parent] })))
      setSemillas(seeds)
    } catch (e) {
      console.error('Error cargando plantillas de Moodle:', e.message)
      setError(e.message)
    }
    setLoading(false)
  }, [semillasCategoryId])

  useEffect(() => { loadData() }, [loadData])

  const handleCategoriaSemillasChange = async (e) => {
    const value = e.target.value
    setSemillasCategoryId(value)
    setLoadingSemillas(true)
    setError('')
    try {
      setSemillas(await fetchMoodleSemillas(value || undefined))
    } catch (e) {
      console.error('Error cargando cursos semilla:', e.message)
      setError(e.message)
    }
    setLoadingSemillas(false)
  }

  return (
    <div className="sync-page">
      <div className="sync-page-header">
        <h2>Plantillas de reglas</h2>
        <button className="btn-secondary" onClick={loadData} disabled={loading}>
          <RefreshCw size={15} /> {loading ? 'Cargando...' : 'Recargar'}
        </button>
      </div>
      <p className="permisos-intro">
        Catálogo en vivo, leído directo de Moodle: no se crea ni edita nada aquí. Úsalo como
        referencia para llenar <code>categoryid</code> y <code>seed_shortname</code> al crear
        una regla en <strong>Reglas Activas</strong>.
      </p>

      {error && <div className="modal-error permisos-save-error">{error}</div>}

      <div className="novedades-tabs" role="tablist" aria-label="Catálogo de Moodle">
        <button type="button" role="tab" aria-selected={tab === 'categorias'} className={tab === 'categorias' ? 'active' : ''} onClick={() => setTab('categorias')}>
          <FolderTree size={15} aria-hidden="true" /> Categorías de Moodle
        </button>
        <button type="button" role="tab" aria-selected={tab === 'semillas'} className={tab === 'semillas' ? 'active' : ''} onClick={() => setTab('semillas')}>
          <BookCopy size={15} aria-hidden="true" /> Cursos semilla
        </button>
      </div>

      {loading ? (
        <div className="loading-box"><span className="loader"></span>Consultando Moodle...</div>
      ) : tab === 'categorias' ? (
        <>
          <div className="filters-bar">
            <div className="filter-input-wrapper">
              <Search size={15} className="filter-icon" />
              <input
                className="filter-input"
                placeholder="Buscar por ID, nombre o padre..."
                aria-label="Buscar categorías"
                value={buscarCat}
                onChange={e => setBuscarCat(e.target.value)}
              />
            </div>
            {(buscarCat || catFiltro.anyFilter) && (
              <button className="btn-secondary" onClick={() => { setBuscarCat(''); catFiltro.clearFilters() }}>Limpiar filtros</button>
            )}
            <ExportMenu title="Categorías de Moodle" columns={CAT_EXPORT} rows={catFiltro.filtered} allRows={categorias} />
            <span className="results-count">{catFiltro.filtered.length} resultado{catFiltro.filtered.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th><ColumnFilter label="ID" {...catFiltro.colProps('id')} /></th>
                  <th><ColumnFilter label="Nombre" {...catFiltro.colProps('name')} /></th>
                  <th><ColumnFilter label="Padre" {...catFiltro.colProps('parent')} /></th>
                  <th><ColumnFilter label="Cursos" {...catFiltro.colProps('coursecount')} /></th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {catFiltro.filtered.length === 0 && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: '#94a3b8' }}>No se encontraron categorías.</td></tr>
                )}
                {catPag.visibles.map(cat => (
                  <tr key={cat.id}>
                    <td data-label="ID"><code>{cat.id}</code></td>
                    <td data-label="Nombre">{cat.name}</td>
                    <td data-label="Padre">{CAT_GETTERS.parent(cat)}</td>
                    <td data-label="Cursos">{cat.coursecount ?? '-'}</td>
                    <td data-label="Copiar">
                      <CopyButton value={cat.id} title="Copiar categoryid" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion {...catPag.props} />
        </>
      ) : (
        <>
          <div className="filters-bar">
            <div className="filter-input-wrapper">
              <Search size={15} className="filter-icon" />
              <input
                className="filter-input"
                placeholder="Buscar por ID, shortname o nombre..."
                aria-label="Buscar cursos semilla"
                value={buscarSem}
                onChange={e => setBuscarSem(e.target.value)}
              />
            </div>
            <SelectBuscable className="filter-select" value={semillasCategoryId} onChange={handleCategoriaSemillasChange} disabled={loadingSemillas} aria-label="Categoría de los cursos semilla">
              <option value="">Categoría configurada (Configuración &gt; Moodle)</option>
              {categorias.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name} (id {cat.id})</option>
              ))}
            </SelectBuscable>
            {(buscarSem || semFiltro.anyFilter) && (
              <button className="btn-secondary" onClick={() => { setBuscarSem(''); semFiltro.clearFilters() }}>Limpiar filtros</button>
            )}
            <ExportMenu title="Cursos semilla" columns={SEMILLA_EXPORT} rows={semFiltro.filtered} allRows={semillas} />
            <span className="results-count">{semFiltro.filtered.length} resultado{semFiltro.filtered.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th><ColumnFilter label="ID" {...semFiltro.colProps('id')} /></th>
                  <th><ColumnFilter label="Shortname" {...semFiltro.colProps('shortname')} /></th>
                  <th><ColumnFilter label="Nombre completo" {...semFiltro.colProps('fullname')} /></th>
                  <th><ColumnFilter label="Categoría" {...semFiltro.colProps('categoria')} /></th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {loadingSemillas && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: '#94a3b8' }}>Consultando Moodle...</td></tr>
                )}
                {!loadingSemillas && semFiltro.filtered.length === 0 && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: '#94a3b8' }}>No se encontraron cursos semilla en esta categoría.</td></tr>
                )}
                {!loadingSemillas && semPag.visibles.map(s => (
                  <tr key={s.id}>
                    <td data-label="ID"><code>{s.id}</code></td>
                    <td data-label="Shortname"><code>{s.shortname}</code></td>
                    <td data-label="Nombre completo">{s.fullname}</td>
                    <td data-label="Categoría">{s.categoryname || s.categoryid || '-'}</td>
                    <td data-label="Copiar">
                      <CopyButton value={s.shortname} title="Copiar shortname" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion {...semPag.props} />
        </>
      )}
    </div>
  )
}
