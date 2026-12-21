import { useState, useEffect, useCallback, useRef } from 'react'
import { BookOpen, Pencil, Trash2, Plus, ChevronDown, SlidersHorizontal, RefreshCw, FileText, Palette, House, Menu, Server, GraduationCap, School, AtSign, Sparkles, CalendarDays, Globe, Puzzle, Database, Loader2, Search, Bell, Users, Settings, Mail } from 'lucide-react'
import { fetchSettings } from '../../../services/settings/fetchSettings'
import { saveSetting } from '../../../services/settings/saveSetting'
import { uploadLogo } from '../../../services/settings/uploadLogo'
import { finalizePeriodo } from '../../../services/settings/finalizePeriodo'
import config from '../../../config'
import { fetchMenuLinks } from '../../../services/settings/fetchMenuLinks'
import { createMenuLink } from '../../../services/settings/createMenuLink'
import { updateMenuLink } from '../../../services/settings/updateMenuLink'
import { deleteMenuLink } from '../../../services/settings/deleteMenuLink'
import { applyAppearance } from '../../../services/settings/applyAppearance'
import { fetchIAConfig } from '../../../services/settings/fetchIAConfig'
import { saveIAConfig } from '../../../services/settings/saveIAConfig'
import { probarIA } from '../../../services/settings/probarIA'
import { fetchEstadoMoodle } from '../../../services/settings/fetchEstadoMoodle'
import { fetchMoodleCategorias } from '../../../services/admin/fetchMoodleCategorias'
import TabGoogle from './TabGoogle'
import TabCorreo from './TabCorreo'
import CatalogoCursos from '../CatalogoCursos/CatalogoCursos'
import { clearCache } from '../../../services/swrCache'
import { confirmEliminar, confirmAccion, alertError, toastExito } from '../../../services/alerts'
import '../../../styles/main/Sync/SyncUsuariosP.css'
import '../../../styles/main/Sync/SyncMatriculas.css'
import '../../../styles/main/Integracion/IntegracionApis.css'
import SelectBuscable from '../../../components/SelectBuscable'

const asMap = (settings) => Object.fromEntries((settings || []).map(s => [s.clave, s.valor]))

// ─── APARIENCIA ─────────────────────────────────────────────────────────────

// Colores de íconos por defecto (los mismos de los degradados en SideNavMain.jsx).
const ICONOS_POR_DEFECTO = { icono_modo: 'degradado', icono_color: '#5b7cfa', icono_color_2: '#9b6cff', icono_oscuro_color: '#ffffff', icono_oscuro_color_2: '#f9ec8f' }
const ICONOS_MUESTRA = [Search, Bell, Users, FileText, Settings, House]

// Vista previa con su propio degradado (no toca los íconos del resto de la app hasta guardar).
function MuestraIconos({ id, desde, hasta, oscuro }) {
  return (
    <div className={`apariencia-muestra${oscuro ? ' es-oscura' : ''}`}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="24" x2="24" y2="0">
            <stop offset="0" stopColor={desde} />
            <stop offset="1" stopColor={hasta} />
          </linearGradient>
        </defs>
      </svg>
      <span className="apariencia-muestra-etiqueta">{oscuro ? 'Modo oscuro' : 'Modo claro'}</span>
      {ICONOS_MUESTRA.map((Icono, i) => <Icono key={i} size={20} aria-hidden="true" style={{ stroke: `url(#${id})` }} />)}
    </div>
  )
}

function TabApariencia() {
  const [form, setForm] = useState({ logo_texto: '', logo_url: '', color_primario: '', color_secundario: '', color_menu: '', tipografia: '', ...ICONOS_POR_DEFECTO })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)

  useEffect(() => {
    fetchSettings('apariencia')
      .then(settings => setForm(f => ({ ...f, ...asMap(settings) })))
      .catch(e => console.error('Error cargando apariencia:', e.message))
      .finally(() => setLoading(false))
  }, [])

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleLogoFile = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploadingLogo(true)
    try {
      await uploadLogo(file)
      const settings = await fetchSettings('apariencia')
      setForm(f => ({ ...f, ...asMap(settings) }))
      toastExito('Logo actualizado')
    } catch (err) {
      alertError(err.message)
    }
    setUploadingLogo(false)
    e.target.value = ''
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const entries = Object.entries(form).filter(([clave, v]) => clave !== 'logo_url' && v !== '')
      await Promise.all(entries.map(([clave, valor]) => saveSetting('apariencia', clave, valor)))
      applyAppearance(entries.map(([clave, valor]) => ({ clave, valor })))
      toastExito('Apariencia guardada')
    } catch (e) {
      alertError(e.message)
    }
    setSaving(false)
  }

  if (loading) return <div className="loading-box"><span className="loader"></span>Cargando...</div>

  return (
    <div className="modal-form" style={{ maxWidth: 480 }}>
      <div className="modal-field">
        <label>Logo (imagen) — opcional, reemplaza el de Bravo Hub por defecto</label>
        {form.logo_url && <img src={`${config.api_domain.url_base}${form.logo_url}`} alt="Logo actual" style={{ height: 40, objectFit: 'contain', marginBottom: 8 }} />}
        <input type="file" accept="image/*" onChange={handleLogoFile} disabled={uploadingLogo} />
        {uploadingLogo && <span className="modal-hint">Subiendo...</span>}
      </div>
      <div className="modal-field">
        <label>Nombre / logo (texto alternativo del logo, accesibilidad)</label>
        <input name="logo_texto" value={form.logo_texto || ''} onChange={handleChange} placeholder="Bravo Hub" />
      </div>
      <div className="modal-row">
        <div className="modal-field">
          <label>Color primario</label>
          <input type="color" name="color_primario" value={form.color_primario || '#5b84ff'} onChange={handleChange} />
        </div>
        <div className="modal-field">
          <label>Color secundario</label>
          <input type="color" name="color_secundario" value={form.color_secundario || '#f1f5f9'} onChange={handleChange} />
        </div>
      </div>
      <div className="modal-field">
        <label>Color del menú (sidebar)</label>
        <input type="color" name="color_menu" value={form.color_menu || '#1e3a6e'} onChange={handleChange} />
      </div>
      <div className="modal-field">
        <label>Tipografía (familia de fuente)</label>
        <input name="tipografia" value={form.tipografia || ''} onChange={handleChange} placeholder="Segoe UI" />
      </div>
      <p className="modal-hint">El color primario se aplica a los botones principales. La barra superior (nav) usa el color fijo de la marca Bravo Hub y no es configurable.</p>

      <fieldset className="apariencia-iconos">
        <legend>Color de los íconos</legend>
        <div className="apariencia-modo" role="radiogroup" aria-label="Tipo de color de los íconos">
          {[['degradado', 'Degradado'], ['solido', 'Un solo color']].map(([valor, texto]) => (
            <label key={valor} className={form.icono_modo === valor ? 'activo' : ''}>
              <input type="radio" name="icono_modo" value={valor} checked={form.icono_modo === valor} onChange={handleChange} /> {texto}
            </label>
          ))}
        </div>
        <div className="modal-row">
          <div className="modal-field">
            <label>{form.icono_modo === 'solido' ? 'Color (modo claro)' : 'Desde (modo claro)'}</label>
            <input type="color" name="icono_color" value={form.icono_color} onChange={handleChange} />
          </div>
          {form.icono_modo !== 'solido' && (
            <div className="modal-field">
              <label>Hasta (modo claro)</label>
              <input type="color" name="icono_color_2" value={form.icono_color_2} onChange={handleChange} />
            </div>
          )}
        </div>
        <div className="modal-row">
          <div className="modal-field">
            <label>{form.icono_modo === 'solido' ? 'Color (modo oscuro y botones oscuros)' : 'Desde (modo oscuro y botones oscuros)'}</label>
            <input type="color" name="icono_oscuro_color" value={form.icono_oscuro_color} onChange={handleChange} />
          </div>
          {form.icono_modo !== 'solido' && (
            <div className="modal-field">
              <label>Hasta (modo oscuro)</label>
              <input type="color" name="icono_oscuro_color_2" value={form.icono_oscuro_color_2} onChange={handleChange} />
            </div>
          )}
        </div>
        <MuestraIconos id="muestra-iconos-claro" desde={form.icono_color} hasta={form.icono_modo === 'solido' ? form.icono_color : form.icono_color_2} />
        <MuestraIconos id="muestra-iconos-oscuro" oscuro desde={form.icono_oscuro_color} hasta={form.icono_modo === 'solido' ? form.icono_oscuro_color : form.icono_oscuro_color_2} />
        <p className="modal-hint">
          Los íconos de alertas, errores, avisos, etiquetas de estado y acciones de peligro (como eliminar) conservan su propio color.
          El menú lateral sigue en color plano.
        </p>
        <button type="button" className="btn-secondary" onClick={() => setForm(f => ({ ...f, ...ICONOS_POR_DEFECTO }))}>
          <RefreshCw size={15} /> Restablecer colores de íconos
        </button>
      </fieldset>
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
        <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
      </div>
    </div>
  )
}

// ─── HOME ───────────────────────────────────────────────────────────────────

function TabHome() {
  const [frase, setFrase] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchSettings('home')
      .then(settings => setFrase(asMap(settings).frase_bienvenida || ''))
      .catch(e => console.error('Error cargando home:', e.message))
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      await saveSetting('home', 'frase_bienvenida', frase)
      toastExito('Frase guardada')
    } catch (e) {
      alertError(e.message)
    }
    setSaving(false)
  }

  if (loading) return <div className="loading-box"><span className="loader"></span>Cargando...</div>

  return (
    <div className="modal-form" style={{ maxWidth: 480 }}>
      <div className="modal-field">
        <label>Frase de bienvenida (Home)</label>
        <textarea rows={3} value={frase} onChange={e => setFrase(e.target.value)} />
      </div>
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
        <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
      </div>
    </div>
  )
}

// ─── ACADÉMICO ──────────────────────────────────────────────────────────────

function TabAcademico() {
  const [periodo, setPeriodo] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [cerrando, setCerrando] = useState(false)

  useEffect(() => {
    fetchSettings('academico')
      .then(settings => setPeriodo(asMap(settings).periodo_actual || ''))
      .catch(e => console.error('Error cargando académico:', e.message))
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      await saveSetting('academico', 'periodo_actual', periodo)
      toastExito('Periodo actual guardado')
    } catch (e) {
      alertError(e.message)
    }
    setSaving(false)
  }

  const handleCerrarPeriodo = async () => {
    const ok = await confirmAccion({
      title: '¿Cerrar el periodo completo?',
      text: `Todas las matrículas activas (Matriculado) del periodo "${periodo}" pasarán a Finalizado, en cualquier curso. Moodle las desmatricula sola en el próximo cron (vía BD externa); no se puede deshacer desde aquí.`,
      confirmButtonText: 'Sí, cerrar periodo',
    })
    if (!ok) return
    setCerrando(true)
    try {
      const result = await finalizePeriodo()
      toastExito(`${result.finalizadas} matrícula(s) finalizada(s) en el periodo ${result.periodo}`)
    } catch (e) {
      alertError(e.message)
    }
    setCerrando(false)
  }

  if (loading) return <div className="loading-box"><span className="loader"></span>Cargando...</div>

  return (
    <div className="modal-form" style={{ maxWidth: 480 }}>
      <div className="modal-field">
        <label>Periodo académico actual</label>
        <input value={periodo} onChange={e => setPeriodo(e.target.value)} placeholder="2026-1" />
      </div>
      <p className="modal-hint">Referencia global del periodo vigente (ej. "2026-1"), para usarse como default en los filtros de Módulos/Sync de Cursos y Matrículas.</p>
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
        <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
      </div>
      <div className="modal-field" style={{ marginTop: 16 }}>
        <label>Cierre de semestre</label>
        <p className="modal-hint" style={{ marginTop: 0 }}>Finaliza de una sola vez todas las matrículas activas del periodo "{periodo}", en todos los cursos. Para cerrar un solo curso, usa el botón de "Cerrar semestre" en Módulo Cursos.</p>
      </div>
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
        <button className="btn-secondary" onClick={handleCerrarPeriodo} disabled={cerrando || !periodo}>{cerrando ? 'Cerrando...' : 'Cerrar periodo'}</button>
      </div>
    </div>
  )
}

// ─── MENÚ (accesos externos) ───────────────────────────────────────────────

const EMPTY_LINK = { nombre: '', url: '', nueva_pestana: true, orden: 0, activo: true }

function MenuLinkModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async () => {
    if (!form.nombre || !form.url) { setError('Nombre y URL son obligatorios.'); return }
    setSaving(true)
    setError('')
    try {
      await onSave(form)
      onClose()
    } catch (e) {
      setError(e.message)
    }
    setSaving(false)
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        <div className="modal-header">
          <h3>{initial.id ? 'Editar acceso' : 'Crear acceso'}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-form">
          {error && <div className="modal-error">{error}</div>}
          <div className="modal-field">
            <label>Nombre *</label>
            <input value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. Mesa de ayuda" />
          </div>
          <div className="modal-field">
            <label>URL *</label>
            <input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://..." />
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label>Orden</label>
              <input type="number" value={form.orden} onChange={e => setForm({ ...form, orden: Number(e.target.value) })} />
            </div>
            <div className="modal-field" style={{ justifyContent: 'center' }}>
              <label><input type="checkbox" checked={form.nueva_pestana} onChange={e => setForm({ ...form, nueva_pestana: e.target.checked })} /> Abrir en pestaña nueva</label>
            </div>
          </div>
          {initial.id && (
            <div className="modal-field">
              <label><input type="checkbox" checked={form.activo} onChange={e => setForm({ ...form, activo: e.target.checked })} /> Activo (visible en el menú)</label>
            </div>
          )}
        </div>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSubmit} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  )
}

function TabMenu() {
  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalData, setModalData] = useState(null)

  const load = useCallback(() => {
    fetchMenuLinks()
      .then(setLinks)
      .catch(e => console.error('Error cargando accesos:', e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const handleDelete = async (link) => {
    const ok = await confirmEliminar({ text: `Se eliminará el acceso "${link.nombre}" del menú.` })
    if (!ok) return
    try {
      await deleteMenuLink(link.id)
      await load()
      toastExito('Acceso eliminado')
    } catch (e) {
      alertError(e.message)
    }
  }

  const handleSaveModal = async (form) => {
    if (modalData.id) await updateMenuLink(modalData.id, form)
    else await createMenuLink(form)
    await load()
    toastExito(modalData.id ? 'Acceso actualizado' : 'Acceso creado')
  }

  if (loading) return <div className="loading-box"><span className="loader"></span>Cargando...</div>

  return (
    <>
      <div className="sync-page-header" style={{ padding: 0, marginBottom: 16 }}>
        <p className="modal-hint" style={{ margin: 0 }}>Accesos externos que se muestran en el menú lateral, después del acceso a Administrador.</p>
        <button className="btn-primary" onClick={() => setModalData({ ...EMPTY_LINK })}>
          <Plus size={15} /> Crear acceso
        </button>
      </div>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>URL</th>
              <th>Pestaña nueva</th>
              <th>Orden</th>
              <th>Activo</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {links.length === 0 && (
              <tr><td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: 24 }}>No hay accesos creados.</td></tr>
            )}
            {links.map(link => (
              <tr key={link.id}>
                <td data-label="Nombre">{link.nombre}</td>
                <td data-label="URL">{link.url}</td>
                <td data-label="Pestaña nueva">{link.nueva_pestana ? 'Sí' : 'No'}</td>
                <td data-label="Orden">{link.orden}</td>
                <td data-label="Activo"><span className={`badge ${link.activo ? 'badge-synced' : 'badge-pending'}`}>{link.activo ? 'Activo' : 'Inactivo'}</span></td>
                <td data-label="Acciones">
                  <div className="action-btns">
                    <button className="btn-icon btn-icon-edit" onClick={() => setModalData(link)} title="Editar"><Pencil size={14} /></button>
                    <button className="btn-icon btn-icon-delete" onClick={() => handleDelete(link)} title="Eliminar"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {modalData && <MenuLinkModal initial={modalData} onClose={() => setModalData(null)} onSave={handleSaveModal} />}
    </>
  )
}

// ─── MOODLE (conexión) ──────────────────────────────────────────────────────

const ICONO_CONEXION = { webservice: Globe, plugin: Puzzle, bd_externa: RefreshCw, mysql: Database }
const ETIQUETA_ESTADO = { ok: 'Funcionando', advertencia: 'Revisar', error: 'Falla', sin_configurar: 'Sin configurar' }

// Prueba en vivo cada vía por la que Nexo habla con Moodle; si una falla, las demás se siguen mostrando.
function EstadoConexionesMoodle() {
  const [conexiones, setConexiones] = useState(null)
  const [error, setError] = useState('')
  const [probando, setProbando] = useState(true)

  const probar = useCallback(async () => {
    setProbando(true)
    setError('')
    try {
      setConexiones(await fetchEstadoMoodle())
    } catch (e) {
      setError(e.message)
    }
    setProbando(false)
  }, [])

  // Primera prueba al abrir la pestaña (probando ya arranca en true).
  useEffect(() => {
    fetchEstadoMoodle()
      .then(setConexiones)
      .catch(e => setError(e.message))
      .finally(() => setProbando(false))
  }, [])

  const fallas = (conexiones || []).filter(c => c.estado === 'error').length

  return (
    <section className="moodle-estado" aria-labelledby="moodle-estado-titulo">
      <div className="moodle-estado-cabecera">
        <div>
          <h3 id="moodle-estado-titulo">Estado de las conexiones</h3>
          <p className="modal-hint" role="status">
            {probando ? 'Probando cada conexión...' : error ? error
              : fallas ? `${fallas} conexión${fallas === 1 ? '' : 'es'} con falla.` : 'Todas las conexiones responden.'}
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={probar} disabled={probando}>
          <RefreshCw size={15} /> {probando ? 'Probando...' : 'Volver a probar'}
        </button>
      </div>

      <div className="api-status-grid">
        {(conexiones || [{ clave: 'webservice' }, { clave: 'plugin' }, { clave: 'bd_externa' }, { clave: 'mysql' }]).map(c => {
          const cargando = probando || !c.estado
          const estado = cargando ? 'loading' : c.estado
          const Icono = ICONO_CONEXION[c.clave] || Server
          return (
            <article key={c.clave} className={`api-status-card is-${estado}`}>
              <header className="api-status-card-header">
                <span className="api-status-icon"><Icono size={20} /></span>
                <div className="api-status-titles">
                  <h3>{c.nombre || 'Conexión'}</h3>
                  {c.uso && <p className="moodle-estado-uso">{c.uso}</p>}
                </div>
                <span className={`api-status-badge is-${estado}`}>
                  {cargando ? <Loader2 size={13} className="api-status-spin" /> : <span className="api-status-dot" />}
                  {cargando ? 'Probando' : ETIQUETA_ESTADO[c.estado] || c.estado}
                </span>
              </header>
              {cargando ? (
                <div className="api-status-skeleton"><span /><span /></div>
              ) : (
                <>
                  <p className="api-status-message">{c.detalle}</p>
                  <footer className="api-status-meta"><span>{c.ms} ms</span></footer>
                </>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}

function TabMoodle() {
  const [form, setForm] = useState({ moodle_url: '', moodle_token: '', categoria_semillas: '' })
  const [token, setToken] = useState({ configurado: false }) // la API nunca devuelve el token
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [categorias, setCategorias] = useState(null) // null = no se pudieron leer de Moodle

  useEffect(() => {
    fetchMoodleCategorias()
      .then(cats => setCategorias([...cats].sort((a, b) => a.name.localeCompare(b.name, 'es'))))
      .catch(e => console.error('Error cargando categorías de Moodle:', e.message))
  }, [])

  useEffect(() => {
    fetchSettings('moodle')
      .then(settings => {
        setForm(f => ({ ...f, ...asMap(settings) }))
        const t = (settings || []).find(s => s.clave === 'moodle_token')
        if (t?.secreto) setToken(t.secreto)
      })
      .catch(e => console.error('Error cargando moodle:', e.message))
      .finally(() => setLoading(false))
  }, [])

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSave = async () => {
    setSaving(true)
    try {
      const entries = Object.entries(form).filter(([, v]) => v !== '' && v !== null && v !== undefined)
      await Promise.all(entries.map(([clave, valor]) => saveSetting('moodle', clave, clave === 'categoria_semillas' ? Number(valor) : valor)))
      toastExito('Configuración de Moodle guardada')
      if (form.moodle_token) {
        setToken({ configurado: true, ultimos: form.moodle_token.slice(-4) })
        setForm(f => ({ ...f, moodle_token: '' }))
      }
    } catch (e) {
      alertError(e.message)
    }
    setSaving(false)
  }

  if (loading) return <div className="loading-box"><span className="loader"></span>Cargando...</div>

  return (
    <>
    <EstadoConexionesMoodle />
    <h3 className="moodle-datos-titulo">Datos del servicio web</h3>
    <div className="modal-form" style={{ maxWidth: 480 }}>
      <div className="modal-field">
        <label>URL del webservice de Moodle</label>
        <input name="moodle_url" value={form.moodle_url || ''} onChange={handleChange} placeholder="https://.../webservice/rest/server.php" />
      </div>
      <div className="modal-field">
        <label>Token</label>
        <input name="moodle_token" type="password" autoComplete="off" value={form.moodle_token || ''} onChange={handleChange}
          placeholder={token.configurado ? `Configurado (termina en ${token.ultimos}) — dejar vacío para no cambiarlo` : 'Token del webservice'} />
      </div>
      <p className="modal-hint">Si se deja vacío, se usa el valor por defecto configurado en el servidor. El cambio tarda hasta 1 minuto en aplicar (caché interna).</p>
      <div className="modal-field">
        <label htmlFor="moodle-categoria-semillas">Categoría de cursos semilla</label>
        {categorias ? (
          <SelectBuscable id="moodle-categoria-semillas" name="categoria_semillas" value={String(form.categoria_semillas ?? '')} onChange={handleChange}>
            <option value="">Sin configurar (usa la categoría 1)</option>
            {categorias.map(c => <option key={c.id} value={String(c.id)}>{c.name} (id {c.id})</option>)}
          </SelectBuscable>
        ) : (
          <input id="moodle-categoria-semillas" name="categoria_semillas" type="number" min={1} value={form.categoria_semillas ?? ''} onChange={handleChange} placeholder="ID de la categoría en Moodle" />
        )}
      </div>
      <p className="modal-hint">Categoría de Moodle (y sus subcategorías) donde Nexo busca las semillas para duplicar cursos: la usan Reglas, Plantillas y Módulo Cursos.</p>
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
        <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
      </div>
    </div>
    </>
  )
}

// ─── INTELIGENCIA ARTIFICIAL ────────────────────────────────────────────────

// Proveedores de IA: openai sirve para cualquier API compatible con OpenAI.
const PROVEEDORES_IA = {
  ollama: { nombre: 'Ollama (IA local de la institución)', modelo: 'qwen2.5:7b (por defecto)' },
  claude: { nombre: 'Claude (API de Anthropic)', modelo: 'claude-opus-5-5 (por defecto)', key: 'sk-ant-...', ayuda: 'Se obtiene en console.anthropic.com.' },
  gemini: { nombre: 'Gemini (API de Google)', modelo: 'Ej. gemini-2.5-flash', key: 'AIza...', ayuda: 'Se obtiene gratis en aistudio.google.com (Get API key).' },
  openai: { nombre: 'OpenAI o compatible (Groq, DeepSeek, Mistral, OpenRouter...)', modelo: 'Ej. gpt-4o-mini, llama-3.3-70b-versatile', key: 'sk-...', ayuda: 'La key del servicio que pongas en la URL.' },
}

function TabIA() {
  const [form, setForm] = useState({ proveedor: 'ollama', modelo: '', ollama_url: '', openai_url: '', api_key: '', prompt_informes: '' })
  const [promptDefecto, setPromptDefecto] = useState('')
  const [keys, setKeys] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [probando, setProbando] = useState(false)
  const [prueba, setPrueba] = useState(null) // { ok, texto }

  const cargar = useCallback(async () => {
    try {
      const c = await fetchIAConfig()
      setForm({ proveedor: c.proveedor, modelo: c.modelo, ollama_url: c.ollama_url, openai_url: c.openai_url, api_key: '', prompt_informes: c.prompt_informes || '' })
      setPromptDefecto(c.prompt_defecto || '')
      setKeys(c.keys || {})
    } catch (e) {
      alertError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { cargar() }, [cargar])

  // Al cambiar de proveedor se limpian modelo y key escritos: son de otro servicio.
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value, ...(e.target.name === 'proveedor' && { modelo: '', api_key: '' }) })

  const guardar = async (extra = {}) => {
    setSaving(true)
    setPrueba(null)
    try {
      await saveIAConfig({ ...form, ...extra })
      toastExito('Configuración de IA guardada')
      await cargar()
    } catch (e) {
      alertError(e.message)
    }
    setSaving(false)
  }

  const quitarKey = async () => {
    const ok = await confirmAccion({ title: '¿Quitar la API key?', text: `${PROVEEDORES_IA[form.proveedor].nombre} dejará de funcionar hasta que se ingrese otra (salvo que el servidor tenga una en su .env).`, confirmButtonText: 'Sí, quitar' })
    if (ok) guardar({ api_key: '', quitar_key: true })
  }

  const probar = async () => {
    setProbando(true)
    setPrueba(null)
    try {
      const r = await probarIA()
      setPrueba({ ok: true, texto: `Conexión correcta con ${r.proveedor} (${r.modelo}). Respuesta: "${r.respuesta}"` })
    } catch (e) {
      setPrueba({ ok: false, texto: e.message })
    }
    setProbando(false)
  }

  if (loading) return <div className="loading-box"><span className="loader"></span>Cargando...</div>

  const prov = PROVEEDORES_IA[form.proveedor] || PROVEEDORES_IA.ollama
  const key = keys[form.proveedor] || { configurada: false }
  const conKey = !!prov.key

  return (
    <div className="modal-form" style={{ maxWidth: 520 }}>
      <div className="modal-field">
        <label htmlFor="ia-proveedor">Proveedor</label>
        <select id="ia-proveedor" name="proveedor" value={form.proveedor} onChange={handleChange}>
          {Object.entries(PROVEEDORES_IA).map(([v, p]) => <option key={v} value={v}>{p.nombre}</option>)}
        </select>
      </div>
      <div className="modal-field">
        <label htmlFor="ia-modelo">Modelo</label>
        <input id="ia-modelo" name="modelo" value={form.modelo} onChange={handleChange} placeholder={prov.modelo} required={['gemini', 'openai'].includes(form.proveedor)} />
      </div>
      {form.proveedor === 'ollama' && (
        <div className="modal-field">
          <label htmlFor="ia-url">URL de Ollama</label>
          <input id="ia-url" name="ollama_url" value={form.ollama_url} onChange={handleChange} placeholder="http://10.0.17.77:11434" />
        </div>
      )}
      {form.proveedor === 'openai' && (
        <div className="modal-field">
          <label htmlFor="ia-openai-url">URL de la API</label>
          <input id="ia-openai-url" name="openai_url" value={form.openai_url} onChange={handleChange} placeholder="https://api.openai.com/v1" />
          <p className="modal-hint">Ej. Groq: https://api.groq.com/openai/v1 · DeepSeek: https://api.deepseek.com/v1 · OpenRouter: https://openrouter.ai/api/v1</p>
        </div>
      )}
      {conKey && (
        <div className="modal-field">
          <label htmlFor="ia-key">API key</label>
          <input id="ia-key" name="api_key" type="password" autoComplete="off" value={form.api_key} onChange={handleChange}
            placeholder={key.configurada ? 'Dejar vacío para no cambiarla' : prov.key} />
          <p className="modal-hint">
            {prov.ayuda}{' '}
            {key.configurada
              ? `Configurada (termina en ${key.ultimos})${key.origen === 'servidor' ? ' — tomada del .env del servidor' : ''}. Se guarda cifrada y nunca se vuelve a mostrar.`
              : 'Sin API key. Se guarda cifrada y nunca se vuelve a mostrar.'}
          </p>
        </div>
      )}
      <div className="modal-field">
        <label htmlFor="ia-prompt">Instrucciones para redactar informes (Onix)</label>
        <textarea id="ia-prompt" name="prompt_informes" rows={10} maxLength={8000} value={form.prompt_informes} onChange={handleChange} />
        <p className="modal-hint">
          Rol, tono y reglas con las que la IA redacta el párrafo y el documento de evidencia de cada subactividad. El formato de respuesta (JSON) lo agrega el sistema y no se edita aquí.{' '}
          {form.prompt_informes !== promptDefecto && (
            <button type="button" className="btn-secondary" onClick={() => setForm({ ...form, prompt_informes: promptDefecto })}>Restaurar instrucciones de fábrica</button>
          )}
        </p>
      </div>
      <p className="modal-hint">Los cambios aplican de inmediato en la siguiente generación (no hace falta reiniciar).</p>
      {prueba && (
        <p className="modal-hint" role="status" style={{ color: prueba.ok ? 'var(--success)' : 'var(--danger)' }}>{prueba.texto}</p>
      )}
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0, flexWrap: 'wrap' }}>
        <button className="btn-primary" onClick={() => guardar()} disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
        <button className="btn-secondary" onClick={probar} disabled={probando || saving}>{probando ? 'Probando...' : 'Probar conexión'}</button>
        {conKey && key.configurada && key.origen === 'hub' && (
          <button className="btn-secondary" onClick={quitarKey} disabled={saving}>Quitar API key</button>
        )}
      </div>
    </div>
  )
}

// ─── SISTEMA ────────────────────────────────────────────────────────────────

const ZONAS_HORARIAS = [
  { value: 'America/Bogota',    label: 'Bogotá (UTC-5)' },
  { value: 'America/Lima',      label: 'Lima (UTC-5)' },
  { value: 'America/Guayaquil', label: 'Quito (UTC-5)' },
]

function TabSistema() {
  const [zonaHoraria, setZonaHoraria] = useState('')
  const [sesionMaxHoras, setSesionMaxHoras] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchSettings('sistema')
      .then(settings => {
        const m = asMap(settings)
        setZonaHoraria(m.zona_horaria || 'America/Bogota')
        setSesionMaxHoras(m.sesion_max_horas || '')
      })
      .catch(e => console.error('Error cargando sistema:', e.message))
      .finally(() => setLoading(false))
  }, [])

  const handleSaveZona = async () => {
    setSaving(true)
    try {
      await Promise.all([
        saveSetting('sistema', 'zona_horaria', zonaHoraria),
        saveSetting('sistema', 'sesion_max_horas', sesionMaxHoras),
      ])
      toastExito('Configuración guardada')
    } catch (e) {
      alertError(e.message)
    }
    setSaving(false)
  }

  const handlePurgar = () => {
    clearCache()
    toastExito('Caché purgada. Los módulos pedirán datos frescos al volver a entrar.')
  }

  return (
    <div className="modal-form" style={{ maxWidth: 480 }}>
      {loading ? <div className="loading-box"><span className="loader"></span>Cargando...</div> : (
        <>
          <div className="modal-field">
            <label>Zona horaria</label>
            <SelectBuscable className="filter-select" value={zonaHoraria} onChange={e => setZonaHoraria(e.target.value)}>
              {ZONAS_HORARIAS.map(z => <option key={z.value} value={z.value}>{z.label}</option>)}
            </SelectBuscable>
          </div>
          <div className="modal-field">
            <label>Tiempo máximo de sesión (horas)</label>
            <input
              type="number"
              min="1"
              value={sesionMaxHoras}
              onChange={e => setSesionMaxHoras(e.target.value)}
              placeholder="Sin límite"
            />
            <p className="modal-hint" style={{ marginTop: 4 }}>
              Pasadas estas horas desde el inicio de sesión, el usuario se desconecta solo (sin necesidad de borrar cookies/localStorage a mano). Vacío = sin límite.
            </p>
          </div>
          <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
            <button className="btn-primary" onClick={handleSaveZona} disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
          </div>
        </>
      )}
      <div className="modal-field">
        <label>Caché de pantallas (Sync Usuarios, Módulos, etc.)</label>
        <p className="modal-hint" style={{ marginTop: 0 }}>Borra los datos que quedaron en memoria de esta sesión para forzar que se vuelvan a pedir al servidor.</p>
      </div>
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
        <button className="btn-secondary" onClick={handlePurgar}>Purgar caché</button>
      </div>
    </div>
  )
}

// ─── NEXO: DOMINIO DE CORREO INSTITUCIONAL ─────────────────────────────────
// Sigue viviendo en settings.sistema/dominio_correo (no se migra la fila en BD,
// solo se reubica en la UI): es Nexo quien la usa (valida el correo de
// usuarios creados a mano, por Carga Masiva o desde SICAU), no es transversal
// al resto del Hub.
function TabDominioCorreo() {
  const [dominioCorreo, setDominioCorreo] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchSettings('sistema')
      .then(settings => setDominioCorreo(asMap(settings).dominio_correo || ''))
      .catch(e => console.error('Error cargando dominio de correo:', e.message))
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const limpio = dominioCorreo.trim().toLowerCase().replace(/^@/, '')
      await saveSetting('sistema', 'dominio_correo', limpio)
      setDominioCorreo(limpio)
      toastExito('Dominio de correo guardado')
    } catch (e) {
      alertError(e.message)
    }
    setSaving(false)
  }

  if (loading) return <div className="loading-box"><span className="loader"></span>Cargando...</div>

  return (
    <div className="modal-form" style={{ maxWidth: 480 }}>
      <div className="modal-field">
        <label>Dominio de correo institucional</label>
        <input value={dominioCorreo} onChange={e => setDominioCorreo(e.target.value)} placeholder="pascualbravovirtual.edu.co" />
        <p className="modal-hint" style={{ marginTop: 4 }}>
          Si se llena, al crear usuarios a mano, por Carga Masiva o desde SICAU se exige que el correo termine en "@{dominioCorreo || 'dominio.edu.co'}" —
          si no coincide, no se crea el usuario (en SICAU queda como error en Sync &gt; Novedades). Vacío = sin validar.
        </p>
      </div>
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
        <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
      </div>
    </div>
  )
}

// ─── PÁGINA ─────────────────────────────────────────────────────────────────
// Dos niveles: primero la herramienta (General / Nexo / Informes Onix-IA...),
// luego sus propias categorías. General es lo transversal a todo el Hub; cada
// herramienta nueva (Formularios de Asistencia pendiente) trae su propio grupo
// en vez de sumarse a una lista plana de tabs sin relación entre sí.
const GRUPOS = [
  { key: 'general', label: 'General', Icon: SlidersHorizontal, tabs: [
      { key: 'apariencia', label: 'Apariencia', Icon: Palette, desc: 'Logo, colores y tipografía de Bravo Hub.' },
      { key: 'home',       label: 'Home', Icon: House, desc: 'La frase de bienvenida que ve cada persona al entrar.' },
      { key: 'menu',        label: 'Menú', Icon: Menu, desc: 'Accesos a sitios externos que aparecen en el menú lateral.' },
      { key: 'sistema',     label: 'Sistema', Icon: Server, desc: 'Zona horaria, duración de la sesión y caché de pantallas.' },
      { key: 'correo',      label: 'Correo', Icon: Mail, desc: 'Servicio con el que el sitio envía correos (SMTP o Amazon SES) y correo de prueba.' },
      { key: 'catalogo',    label: 'Asignaturas y programas', Icon: BookOpen, desc: 'Departamentos, programas y asignaturas (con sus códigos) que usan Nexo y Mi cátedra.' },
  ]},
  { key: 'nexo', label: 'Nexo', Icon: RefreshCw, tabs: [
      { key: 'academico',      label: 'Académico', Icon: GraduationCap, desc: 'Periodo académico vigente y cierre de semestre.' },
      { key: 'moodle',         label: 'Moodle', Icon: School, desc: 'Estado de cada conexión con Moodle y datos del servicio web.' },
      { key: 'dominio_correo', label: 'Dominio de correo', Icon: AtSign, desc: 'Dominio de correo institucional que usa Nexo.' },
  ]},
  { key: 'onix', label: 'Informes (Onix-IA)', Icon: FileText, tabs: [
      { key: 'ia',     label: 'Inteligencia artificial', Icon: Sparkles, desc: 'Proveedor, modelo e instrucciones que usa Onix para redactar los informes.' },
      { key: 'google', label: 'Google', Icon: CalendarDays, desc: 'Credenciales de Google para traer Calendar y correos enviados a Onix.' },
  ]},
]

// Una sola barra (como la de Nexo): cada grupo abre un desplegable con sus secciones.
export default function Configuracion() {
  // ?seccion=<tab> abre directo esa sección (p. ej. el enlace "Asignaturas y programas" de Mi cátedra).
  const inicial = (() => {
    const s = new URLSearchParams(window.location.search).get('seccion')
    const g = GRUPOS.find(x => x.tabs.some(t => t.key === s))
    return g ? { grupo: g.key, tab: s } : { grupo: GRUPOS[0].key, tab: GRUPOS[0].tabs[0].key }
  })()
  const [grupo, setGrupo] = useState(inicial.grupo)
  const [tab, setTab] = useState(inicial.tab)
  const [abierto, setAbierto] = useState(null)
  const navRef = useRef(null)
  const grupoActivo = GRUPOS.find(g => g.key === grupo) || GRUPOS[0]
  const tabActiva = grupoActivo.tabs.find(t => t.key === tab) || grupoActivo.tabs[0]

  useEffect(() => {
    if (!abierto) return
    const cerrar = (e) => { if (!navRef.current?.contains(e.target)) setAbierto(null) }
    const esc = (e) => { if (e.key === 'Escape') setAbierto(null) }
    document.addEventListener('mousedown', cerrar)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', cerrar); document.removeEventListener('keydown', esc) }
  }, [abierto])

  const elegir = (g, t) => {
    setGrupo(g.key)
    setTab(t.key)
    setAbierto(null)
  }

  return (
    <div className="sync-page">
      <div className="sync-page-header">
        <h2>Configuración</h2>
      </div>

      <nav ref={navRef} className="section-nav" aria-label="Configuración">
        {GRUPOS.map(g => {
          const estaAbierto = abierto === g.key
          return (
            <div key={g.key} className="section-nav-group">
              <button type="button" className={`section-nav-tab${grupo === g.key ? ' active' : ''}${estaAbierto ? ' open' : ''}`}
                aria-expanded={estaAbierto} aria-haspopup="true" onClick={() => setAbierto(estaAbierto ? null : g.key)}>
                <g.Icon size={15} aria-hidden="true" /> {g.label}
                <ChevronDown size={14} className={estaAbierto ? 'chevron open' : 'chevron'} aria-hidden="true" />
              </button>
              {estaAbierto && (
                <ul className="section-nav-dropdown">
                  {g.tabs.map(t => (
                    <li key={t.key}>
                      <button type="button" className={`section-nav-link config-nav-link${grupo === g.key && tab === t.key ? ' active' : ''}`} onClick={() => elegir(g, t)}>
                        <t.Icon size={15} aria-hidden="true" /> {t.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </nav>

      <section className="config-seccion" aria-labelledby="config-seccion-titulo">
        <header className="config-seccion-cabeza">
          <span className="config-seccion-icono" aria-hidden="true"><tabActiva.Icon size={20} /></span>
          <div>
            <span className="config-seccion-ruta">{grupoActivo.label}</span>
            <h3 id="config-seccion-titulo">{tabActiva.label}</h3>
            <p>{tabActiva.desc}</p>
          </div>
        </header>
        <div className="config-seccion-cuerpo">
          {tab === 'apariencia' && <TabApariencia />}
          {tab === 'home' && <TabHome />}
          {tab === 'menu' && <TabMenu />}
          {tab === 'sistema' && <TabSistema />}
          {tab === 'correo' && <TabCorreo />}
          {tab === 'catalogo' && <CatalogoCursos incrustado />}
          {tab === 'academico' && <TabAcademico />}
          {tab === 'moodle' && <TabMoodle />}
          {tab === 'dominio_correo' && <TabDominioCorreo />}
          {tab === 'ia' && <TabIA />}
          {tab === 'google' && <TabGoogle />}
        </div>
      </section>
    </div>
  )
}
