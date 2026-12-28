import { useState, useEffect, useMemo, useCallback } from 'react'
import { Search, Pencil, Trash2, Save, Plus, X, Upload, Download, Layers, Check, Sparkles } from 'lucide-react'
import Paginacion from '../../../components/Paginacion'
import ExportMenu from '../../../components/ExportMenu'
import useSeleccionLote from '../../../components/useSeleccionLote'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'

const COL_GETTERS_CAT = {
  curso: c => c.nombre,
  codigos: c => c.codigos.join(', ') || '—',
  programa: c => c.programa || '—',
  area: c => c.area || '—',
  habilidades: c => { const n = c.habilidades.length; return (n === 0 ? 'Sin habilidades' : `${n} habilidad${n > 1 ? 'es' : ''}`) },
  anios: c => String(c.req_anios ?? '—'),
}
import { listarCatalogoCursos } from '../../../services/asignia/listarCatalogoCursos'
import { crearCatalogoCurso } from '../../../services/asignia/crearCatalogoCurso'
import { actualizarCatalogoCurso } from '../../../services/asignia/actualizarCatalogoCurso'
import { borrarCatalogoCurso } from '../../../services/asignia/borrarCatalogoCurso'
import { cargarCatalogoCursos } from '../../../services/asignia/cargarCatalogoCursos'
import { listarProgramas } from '../../../services/asignia/listarProgramas'
import { listarAsignaturas } from '../../../services/courseCatalog/listarAsignaturas'
import { listarAreas } from '../../../services/asignia/listarAreas'
import { crearArea } from '../../../services/asignia/crearArea'
import { actualizarArea } from '../../../services/asignia/actualizarArea'
import { borrarArea } from '../../../services/asignia/borrarArea'
import { listarRequerimientos } from '../../../services/asignia/listarRequerimientos'
import { listarHabilidades } from '../../../services/asignia/listarHabilidades'
import { crearHabilidad } from '../../../services/asignia/crearHabilidad'
import { actualizarHabilidad } from '../../../services/asignia/actualizarHabilidad'
import { borrarHabilidad } from '../../../services/asignia/borrarHabilidad'
import { alertError, confirmAccion, toastExito } from '../../../services/alerts'
import '../../../styles/main/Asignia/CursosCatalogo.css'
import SelectBuscable from '../../../components/SelectBuscable'

const FORMATO_CURSOS = '/formatos/asignia/formato-cursos-asignia.xlsx'
const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
const HAB_VISIBLES = 3
const MAX_SUGERENCIAS = 8

const COLUMNAS_EXPORT = [
  { label: 'Programa', get: c => c.programa },
  { label: 'Área', get: c => c.area },
  { label: 'Curso', get: c => c.nombre },
  { label: 'Habilidades o aptitudes', get: c => c.habilidades.map(h => h.nombre).join(' · ') },
  { label: 'Código de asignatura', get: c => c.codigos.join(' / ') },
  { label: 'Años mínimos', get: c => c.req_anios },
  { label: 'Observación', get: c => c.observacion || '' },
]

function HabilidadesCurso({ habilidades }) {
  const [abierto, setAbierto] = useState(false)
  const visibles = abierto ? habilidades : habilidades.slice(0, HAB_VISIBLES)
  const resto = habilidades.length - HAB_VISIBLES
  return (
    <ul className="cat-habs" aria-label="Habilidades del curso">
      {visibles.map(h => <li key={h.id} className="cat-hab">{h.nombre}</li>)}
      {resto > 0 && (
        <li>
          <button type="button" className="cat-hab-mas" onClick={() => setAbierto(a => !a)} aria-expanded={abierto}>
            {abierto ? 'Ver menos' : `+${resto} más`}
          </button>
        </li>
      )}
    </ul>
  )
}

// Habilidades por nombre: chips + buscador sobre el catálogo; permite crear una nueva.
function HabilidadesSelector({ catalogo, valor, onChange, id }) {
  const [q, setQ] = useState('')
  const [abierto, setAbierto] = useState(false)
  const elegidas = new Set(valor.map(sinTildes))
  const busca = sinTildes(q)
  const opciones = catalogo.filter(r => !elegidas.has(sinTildes(r.nombre)) && (!busca || sinTildes(r.nombre).includes(busca)))
  const exacta = busca && catalogo.some(r => sinTildes(r.nombre) === busca)
  const agregar = (nombre) => {
    const n = nombre.replace(/\s+/g, ' ').trim()
    if (n && !elegidas.has(sinTildes(n))) onChange([...valor, n])
    setQ('')
  }
  return (
    <div className="asignia-reqsel">
      {valor.length > 0 && (
        <ul className="asignia-chips cat-chips-form" aria-label="Habilidades elegidas">
          {valor.map(n => (
            <li key={n} className="asignia-chip">
              {n}
              <button type="button" onClick={() => onChange(valor.filter(x => x !== n))} aria-label={`Quitar ${n}`}><X size={13} /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="filter-input-wrapper asignia-reqsel-buscar">
        <Search size={15} className="filter-icon" />
        <input id={id} className="filter-input" type="search" placeholder="Buscar una habilidad o escribir una nueva y presionar Enter"
          value={q} onChange={(e) => { setQ(e.target.value); setAbierto(true) }} onFocus={() => setAbierto(true)}
          onBlur={() => setTimeout(() => setAbierto(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); agregar(opciones.find(r => sinTildes(r.nombre) === busca)?.nombre || q) }
            if (e.key === 'Escape') setAbierto(false)
          }} />
      </div>
      {abierto && (busca || opciones.length > 0) && (
        <ul className="asignia-reqsel-lista" role="listbox" aria-label="Habilidades para agregar">
          {busca && !exacta && !elegidas.has(busca) && (
            <li role="option" aria-selected="false">
              <button type="button" className="cat-hab-nueva" onMouseDown={(e) => e.preventDefault()} onClick={() => agregar(q)}>
                <Plus size={13} /> Agregar «{q.trim()}» como habilidad nueva
              </button>
            </li>
          )}
          {opciones.slice(0, MAX_SUGERENCIAS).map(r => (
            <li key={r.id} role="option" aria-selected="false">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => agregar(r.nombre)}><Plus size={13} /> {r.nombre}</button>
            </li>
          ))}
          {opciones.length > MAX_SUGERENCIAS && <li className="asignia-dato">…y {opciones.length - MAX_SUGERENCIAS} más: escribe para filtrar.</li>}
        </ul>
      )}
    </div>
  )
}

// Nombre y códigos son los de la asignatura del catálogo global (Asignaturas y Programas):
// aquí se elige la asignatura y se le pone el perfil de Mi cátedra para ese programa.
function CursoCatalogoModal({ curso, programas, areas, habilidades, asignaturas, onClose, onGuardado }) {
  const [f, setF] = useState(() => ({
    programa_id: curso?.programa_id ? String(curso.programa_id) : '',
    area_id: curso?.area_id ? String(curso.area_id) : '',
    asignatura_id: curso?.asignatura_id ? String(curso.asignatura_id) : '',
    req_anios: String(curso?.req_anios ?? 0),
    habilidades: (curso?.habilidades || []).map(h => h.nombre),
    observacion: curso?.observacion || '',
  }))
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }))
  const listo = f.programa_id && f.area_id && f.asignatura_id && f.req_anios !== ''
  // Primero las asignaturas del programa elegido; luego el resto del catálogo.
  const opciones = useMemo(() => {
    const delPrograma = (a) => a.programas.some(p => String(p.id) === f.programa_id)
    return [...asignaturas.filter(delPrograma), ...asignaturas.filter(a => !delPrograma(a))]
  }, [asignaturas, f.programa_id])
  const elegida = asignaturas.find(a => String(a.id) === f.asignatura_id)

  const guardar = async (e) => {
    e.preventDefault()
    if (!listo) return
    setGuardando(true)
    const datos = { ...f, programa_id: Number(f.programa_id), area_id: Number(f.area_id), asignatura_id: Number(f.asignatura_id), req_anios: Number(f.req_anios) }
    try {
      if (curso) await actualizarCatalogoCurso(curso.id, datos)
      else await crearCatalogoCurso(datos)
      toastExito(curso ? 'Curso actualizado' : 'Curso creado')
      onGuardado()
      onClose()
    } catch (err) {
      alertError(err.message)
      setGuardando(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !guardando && onClose()}>
      <div className="modal-box asignia-modal cat-modal" role="dialog" aria-modal="true" aria-labelledby="cat-modal-titulo">
        <div className="modal-header">
          <h3 id="cat-modal-titulo">{curso ? 'Editar curso' : 'Nuevo curso'}</h3>
          <button className="modal-close" onClick={onClose} disabled={guardando} aria-label="Cerrar">✕</button>
        </div>
        <form className="modal-form" onSubmit={guardar}>
          <div className="cat-form-grid">
            <div className="modal-field">
              <label htmlFor="cat-programa">Programa <span className="cat-req" aria-hidden="true">*</span></label>
              <SelectBuscable id="cat-programa" required value={f.programa_id} onChange={set('programa_id')}>
                <option value="">Elige un programa</option>
                {programas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </SelectBuscable>
            </div>
            <div className="modal-field">
              <label htmlFor="cat-area">Área <span className="cat-req" aria-hidden="true">*</span></label>
              <SelectBuscable id="cat-area" required value={f.area_id} onChange={set('area_id')}>
                <option value="">Elige un área</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </SelectBuscable>
            </div>
            <div className="modal-field cat-ancho">
              <label htmlFor="cat-asignatura">Asignatura <span className="cat-req" aria-hidden="true">*</span></label>
              <SelectBuscable id="cat-asignatura" required value={f.asignatura_id} onChange={set('asignatura_id')}>
                <option value="">Elige la asignatura</option>
                {opciones.map(a => <option key={a.id} value={a.id}>{a.nombre} ({a.codigos.join(' / ')})</option>)}
              </SelectBuscable>
              <span className="asignia-ayuda">
                {elegida ? <>Códigos: <b>{elegida.codigos.join(' / ')}</b>. </> : null}
                El nombre y los códigos se editan en <a href="/admin/configuracion?seccion=catalogo" target="_blank" rel="noreferrer">Configuración de Bravo Hub &gt; Asignaturas y programas</a> (o en Nexo).
              </span>
            </div>
            <div className="modal-field">
              <label htmlFor="cat-anios">Años mínimos de experiencia <span className="cat-req" aria-hidden="true">*</span></label>
              <input id="cat-anios" type="number" required min={0} max={80} step={1} value={f.req_anios} onChange={set('req_anios')} />
              <span className="asignia-ayuda">Años como profesor que pide el curso para que un profesor sea elegible.</span>
            </div>
            <div className="modal-field cat-ancho">
              <label htmlFor="cat-habilidad">Habilidades o aptitudes <span className="asignia-dato">(opcional)</span></label>
              <HabilidadesSelector id="cat-habilidad" catalogo={habilidades} valor={f.habilidades} onChange={(h) => setF(x => ({ ...x, habilidades: h }))} />
              <span className="asignia-ayuda">Sin habilidades, el curso no se ofrece a los profesores para postularse.</span>
            </div>
            <div className="modal-field cat-ancho">
              <label htmlFor="cat-obs">Observación <span className="asignia-dato">(opcional)</span></label>
              <textarea id="cat-obs" rows={2} maxLength={500} value={f.observacion} onChange={set('observacion')} />
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={guardando}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={!listo || guardando}><Save size={15} /> {guardando ? 'Guardando...' : 'Guardar curso'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

// Lista editable (programas, áreas o habilidades): agregar, renombrar en línea y borrar.
// f = sustantivo femenino (área, habilidad); buscable = buscador para listas largas.
function ListaSimple({ titulo, singular, items, crear, renombrar, borrar, onCambio, f = false, buscable = false, textoBorrar = 'Dejará de aparecer en el desplegable.' }) {
  const [nuevo, setNuevo] = useState('')
  const [editando, setEditando] = useState(null) // { id, nombre }
  const [ocupado, setOcupado] = useState(false)
  const [q, setQ] = useState('')
  const o = f ? 'a' : 'o'
  const busca = sinTildes(q)
  const visibles = busca ? items.filter(it => sinTildes(it.nombre).includes(busca)) : items
  // Devuelve true si salió bien: solo entonces se limpia el campo (si falla, se conserva lo escrito).
  const correr = async (fn, ok) => {
    setOcupado(true)
    let exito = false
    try { await fn(); toastExito(ok); onCambio(); exito = true } catch (e) { alertError(e.message) }
    setOcupado(false)
    return exito
  }
  const agregar = async (e) => { e.preventDefault(); if (nuevo.trim() && await correr(() => crear(nuevo.trim()), `${singular} agregad${o}`)) setNuevo('') }
  const guardar = async (e) => { e.preventDefault(); if (editando.nombre.trim() && await correr(() => renombrar(editando.id, editando.nombre.trim()), `${singular} renombrad${o}`)) setEditando(null) }
  const quitar = async (it) => {
    if (it.cursos) return alertError(`No se puede borrar: ${it.cursos} curso(s) usan "${it.nombre}". Cámbialos primero.`)
    const deProfes = it.profesores ? ` ${it.profesores} profesor(es) la tienen marcada y la perderán.` : ''
    const ok = await confirmAccion({ title: `¿Borrar "${it.nombre}"?`, text: `${textoBorrar}${deProfes}`, icon: 'warning', confirmButtonText: 'Sí, borrar' })
    if (ok) correr(() => borrar(it.id), `${singular} borrad${o}`)
  }
  const idLista = `cat-lista-${titulo.toLowerCase().replace(/\W+/g, '')}`
  return (
    <section className="cat-lista" aria-labelledby={idLista}>
      <h4 id={idLista} className="modal-section-title">{titulo} <span className="asignia-dato">({items.length})</span></h4>
      <form className="cat-lista-agregar" onSubmit={agregar}>
        <input type="text" maxLength={150} placeholder={`Nuev${o} ${singular.toLowerCase()}`} aria-label={`Nombre de${f ? ' la nueva' : 'l nuevo'} ${singular.toLowerCase()}`}
          value={nuevo} onChange={(e) => setNuevo(e.target.value)} disabled={ocupado} />
        <button type="submit" className="btn-secondary" disabled={!nuevo.trim() || ocupado}><Plus size={15} /> Agregar</button>
      </form>
      {buscable && (
        <div className="filter-input-wrapper">
          <Search size={15} className="filter-icon" />
          <input className="filter-input" type="search" placeholder={`Buscar en ${items.length} ${titulo.toLowerCase()}...`}
            aria-label={`Buscar ${titulo.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}
      <ul className="cat-lista-items">
        {visibles.length === 0 && <li className="asignia-dato cat-lista-vacia">{busca ? 'Ninguna coincide con la búsqueda.' : 'Aún no hay ninguna.'}</li>}
        {visibles.map(it => (
          <li key={it.id}>
            {editando?.id === it.id ? (
              <form className="cat-lista-editar" onSubmit={guardar}>
                <input type="text" maxLength={150} autoFocus aria-label={`Nuevo nombre de ${it.nombre}`} value={editando.nombre}
                  onChange={(e) => setEditando({ id: it.id, nombre: e.target.value })} onKeyDown={(e) => e.key === 'Escape' && setEditando(null)} />
                <button type="submit" className="btn-icon asignia-accion asignia-tip" data-tip="Guardar" aria-label="Guardar nombre" disabled={ocupado}><Check size={15} /></button>
                <button type="button" className="btn-icon asignia-accion asignia-tip" data-tip="Cancelar" aria-label="Cancelar" onClick={() => setEditando(null)}><X size={15} /></button>
              </form>
            ) : (
              <>
                <span className="cat-lista-nombre">{it.nombre}</span>
                <span className="asignia-dato cat-lista-uso">
                  {it.cursos} curso{it.cursos === 1 ? '' : 's'}{it.profesores != null && ` · ${it.profesores} profesor${it.profesores === 1 ? '' : 'es'}`}
                </span>
                <span className="asignia-acciones">
                  <button type="button" className="btn-icon asignia-accion asignia-tip" data-tip="Renombrar" aria-label={`Renombrar ${it.nombre}`}
                    onClick={() => setEditando({ id: it.id, nombre: it.nombre })}><Pencil size={15} /></button>
                  <button type="button" className="btn-icon asignia-accion asignia-btn-peligro asignia-tip" data-tip="Borrar" aria-label={`Borrar ${it.nombre}`}
                    onClick={() => quitar(it)}><Trash2 size={15} /></button>
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

// Habilidades del catálogo: se crean aquí para luego asociarlas a los cursos (o desde el curso).
function HabilidadesModal({ onCambio, onClose }) {
  const [lista, setLista] = useState(null)
  const cargar = useCallback(() => listarHabilidades().then(setLista).catch((e) => { setLista([]); alertError(e.message) }), [])
  useEffect(() => { cargar() }, [cargar])
  const cambio = () => { cargar(); onCambio() }
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box asignia-modal cat-modal-hab" role="dialog" aria-modal="true" aria-labelledby="cat-hab-titulo">
        <div className="modal-header">
          <h3 id="cat-hab-titulo">Habilidades</h3>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <div className="modal-form">
          <p className="asignia-ayuda">Crea aquí las habilidades y luego asócialas a los cursos desde "Editar curso". Son las mismas que marcan los profesores. Una habilidad que usa algún curso no se puede borrar.</p>
          {lista === null ? <div className="loading-box"><span className="loader"></span>Cargando habilidades...</div> : (
            <ListaSimple titulo="Habilidades" singular="Habilidad" f buscable items={lista} onCambio={cambio}
              crear={crearHabilidad} renombrar={actualizarHabilidad} borrar={borrarHabilidad}
              textoBorrar="Dejará de aparecer para los cursos y los profesores." />
          )}
        </div>
        <div className="modal-actions">
          <button className="btn-primary" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  )
}

function ProgramasAreasModal({ areas, onCambio, onClose }) {
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box asignia-modal cat-modal" role="dialog" aria-modal="true" aria-labelledby="cat-pa-titulo">
        <div className="modal-header">
          <h3 id="cat-pa-titulo">Áreas</h3>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <div className="modal-form">
          <p className="asignia-ayuda">Son las opciones del desplegable de área y los nombres válidos en la carga masiva.
            Los programas y las asignaturas son los del catálogo global: se editan en <a href="/admin/configuracion?seccion=catalogo" target="_blank" rel="noreferrer">Configuración de Bravo Hub &gt; Asignaturas y programas</a>.</p>
          <div className="cat-listas">
            <ListaSimple titulo="Áreas" singular="Área" f items={areas} onCambio={onCambio}
              crear={crearArea} renombrar={actualizarArea} borrar={borrarArea} />
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn-primary" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  )
}

function CargaCursosModal({ onClose, onCargado }) {
  const [archivo, setArchivo] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [resumen, setResumen] = useState(null)
  const cargar = async () => {
    setEnviando(true)
    try {
      const r = await cargarCatalogoCursos(archivo)
      setResumen(r)
      onCargado()
    } catch (e) { alertError(e.message) }
    setEnviando(false)
  }
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !enviando && onClose()}>
      <div className="modal-box asignia-modal" role="dialog" aria-modal="true" aria-labelledby="cat-carga-titulo">
        <div className="modal-header">
          <h3 id="cat-carga-titulo">{resumen ? 'Cursos cargados' : 'Cargar cursos'}</h3>
          <button className="modal-close" onClick={onClose} disabled={enviando} aria-label="Cerrar">✕</button>
        </div>
        {resumen ? (
          <div className="modal-form">
            <p className="asignia-ayuda">Hoja "{resumen.hoja}": {resumen.total} cursos con código leídos.</p>
            <dl className="asignia-resumen-carga">
              <div><dt>Nuevos</dt><dd>{resumen.creados}</dd></div>
              <div><dt>Actualizados</dt><dd>{resumen.actualizados}</dd></div>
              <div><dt>Sin código</dt><dd>{resumen.omitidas}</dd></div>
              <div><dt>Habilidades nuevas</dt><dd>{resumen.habilidadesNuevas}</dd></div>
            </dl>
            {resumen.omitidas > 0 && <p className="asignia-ayuda">Las filas sin código de asignatura no se cargan.</p>}
            {resumen.conError > 0 && (
              <div className="asignia-aviso" role="alert">
                <strong>{resumen.conError} fila(s) no se cargaron:</strong>
                <ul className="asignia-cruces-carga">{resumen.errores.map((e, i) => <li key={i}>{e}</li>)}</ul>
                {resumen.conError > resumen.errores.length && <span>… y {resumen.conError - resumen.errores.length} más.</span>}
              </div>
            )}
          </div>
        ) : (
          <div className="modal-form">
            <p className="asignia-ayuda">
              Sube el Excel (.xlsx) con las columnas Programa, Área, Curso y Código de asignatura; Habilidades o aptitudes,
              Años mínimos y Observación son opcionales. Separa las habilidades con punto y coma (;). Va una fila por código: si un curso
              tiene dos códigos, repite la fila con el otro y quedan como un solo curso con las mismas habilidades. Si el curso ya
              existe se actualiza; ningún curso se borra. El programa debe existir en el catálogo global y el área en "Áreas"; si un código no está en el catálogo global, la asignatura se crea allá.
            </p>
            <a className="asignia-enlace-formato" href={FORMATO_CURSOS} download><Download size={15} /> Descargar formato guía</a>
            <div className="modal-field">
              <label htmlFor="cat-archivo">Archivo</label>
              <input id="cat-archivo" type="file" accept=".xlsx" onChange={(e) => setArchivo(e.target.files?.[0] || null)} />
            </div>
          </div>
        )}
        <div className="modal-actions">
          {resumen ? <button className="btn-primary" onClick={onClose}>Cerrar</button> : (
            <>
              <button className="btn-secondary" onClick={onClose} disabled={enviando}>Cancelar</button>
              <button className="btn-primary" onClick={cargar} disabled={!archivo || enviando}><Upload size={15} /> {enviando ? 'Cargando...' : 'Cargar'}</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// Pestaña "Cursos": catálogo de cursos con sus códigos, habilidades y años mínimos.
// Es la única fuente de habilidades de Mi cátedra (coincidencias con los profesores).
// onCambio: avisa a Mi cátedra para refrescar las habilidades de los otros formularios.
export default function CursosCatalogo({ puedeEditar, puedeConfig, onCambio }) {
  const [cursos, setCursos] = useState(null)
  const [programas, setProgramas] = useState([])
  const [areas, setAreas] = useState([])
  const [habilidades, setHabilidades] = useState([])
  const [asignaturas, setAsignaturas] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [programa, setPrograma] = useState('')
  const [area, setArea] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [editando, setEditando] = useState(null)
  const [listasAbiertas, setListasAbiertas] = useState(false)
  const [habAbiertas, setHabAbiertas] = useState(false)
  const [accion, setAccion] = useState(null) // 'nuevo' | 'cargar'
  const [borrando, setBorrando] = useState(false)

  const cargarListas = useCallback(() => Promise.all([listarProgramas(), listarAreas(), listarAsignaturas().then(setAsignaturas)])
    .then(([p, a]) => { setProgramas(p); setAreas(a) }).catch(e => alertError(e.message)), [])
  const cargar = useCallback(() => Promise.all([listarCatalogoCursos(), listarRequerimientos()])
    .then(([c, h]) => { setCursos(c); setHabilidades(h) })
    .catch(e => { setCursos([]); alertError(e.message) }), [])
  useEffect(() => { cargar(); cargarListas() }, [cargar, cargarListas])
  const recargar = () => { cargar(); cargarListas(); onCambio?.() }

  const filtrados = useMemo(() => {
    const q = sinTildes(busqueda)
    return (cursos || []).filter(c => (!programa || String(c.programa_id) === programa) && (!area || String(c.area_id) === area)
      && (!q || [c.nombre, c.programa, c.area, c.observacion, ...c.codigos, ...c.habilidades.map(h => h.nombre)].some(v => sinTildes(v).includes(q))))
  }, [cursos, busqueda, programa, area])
  const { filtered: porColumna, colProps, anyFilter, clearFilters } = useColumnFilters(filtrados, COL_GETTERS_CAT, () => setPage(1))
  const totalPages = Math.max(1, Math.ceil(porColumna.length / perPage))
  const visibles = porColumna.slice((page - 1) * perPage, page * perPage)
  const conFiltro = busqueda || programa || area || anyFilter
  const sel = useSeleccionLote(visibles)

  // Borrado en lote: una llamada por curso (no hay endpoint masivo); se recarga una
  // sola vez y se avisa si alguno quedó sin borrar.
  const borrarLote = async () => {
    const cuantos = sel.cuantas
    const ok = await confirmAccion({
      title: `¿Borrar ${cuantos} curso${cuantos !== 1 ? 's' : ''} del catálogo?`,
      text: 'Los cursos de la programación con esos códigos se quedan sin habilidades para las coincidencias.',
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    })
    if (!ok) return
    setBorrando(true)
    const fallos = []
    for (const id of sel.ids) {
      try { await borrarCatalogoCurso(id) } catch (e) { fallos.push(e.message) }
    }
    sel.limpiar()
    cargar()
    cargarListas()
    setBorrando(false)
    if (fallos.length) alertError(`No se pudieron borrar ${fallos.length} de ${cuantos}: ${fallos[0]}`)
    else toastExito(`${cuantos} curso${cuantos !== 1 ? 's borrados' : ' borrado'}`)
  }

  const borrar = async (c) => {
    const ok = await confirmAccion({
      title: '¿Borrar el curso?',
      text: `${c.nombre} (${c.codigos.join(' / ')}) de ${c.programa} saldrá del catálogo. Los cursos de la programación con esos códigos se quedan sin habilidades para las coincidencias.`,
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    })
    if (!ok) return
    try {
      await borrarCatalogoCurso(c.id)
      toastExito('Curso borrado')
      cargar()
      cargarListas()
    } catch (e) { alertError(e.message) }
  }

  const modalCurso = (editando || accion === 'nuevo') && (
    <CursoCatalogoModal curso={editando} programas={programas} areas={areas} habilidades={habilidades} asignaturas={asignaturas}
      onClose={() => { setEditando(null); setAccion(null) }} onGuardado={recargar} />
  )
  const modales = (
    <>
      {modalCurso}
      {accion === 'cargar' && <CargaCursosModal onClose={() => setAccion(null)} onCargado={recargar} />}
      {habAbiertas && <HabilidadesModal onCambio={recargar} onClose={() => setHabAbiertas(false)} />}
      {listasAbiertas && <ProgramasAreasModal areas={areas} onCambio={recargar} onClose={() => setListasAbiertas(false)} />}
    </>
  )

  if (cursos === null) return <div className="loading-box"><span className="loader"></span>Cargando cursos...</div>

  const acciones = (
    <div className="cat-acciones">
      <a className="btn-secondary" href={FORMATO_CURSOS} download><Download size={15} /> Formato guía</a>
      {puedeConfig && <button className="btn-secondary" onClick={() => setListasAbiertas(true)}><Layers size={15} /> Áreas</button>}
      {puedeEditar && <button className="btn-secondary" onClick={() => setHabAbiertas(true)}><Sparkles size={15} /> Habilidades</button>}
      {puedeEditar && (
        <>
          <button className="btn-secondary" onClick={() => setAccion('cargar')}><Upload size={15} /> Cargar cursos</button>
          <button className="btn-primary" onClick={() => setAccion('nuevo')}><Plus size={15} /> Nuevo curso</button>
        </>
      )}
    </div>
  )

  return (
    <div className="cat-pagina">
      <div className="cat-barra">
        <div>
          <h3 className="cat-titulo">Catálogo de cursos</h3>
          <p className="asignia-ayuda">Código, programa, área y habilidades de cada curso. Las habilidades de aquí son las que se comparan con las de los profesores.</p>
        </div>
        {acciones}
      </div>
      <div className="filters-bar cat-filtros">
        <div className="filter-input-wrapper cat-buscar">
          <Search size={15} className="filter-icon" />
          <input className="filter-input" placeholder="Buscar curso, código, habilidad u observación..."
            value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setPage(1) }} aria-label="Buscar en el catálogo de cursos" />
        </div>
        <SelectBuscable className="filter-select" value={programa} onChange={(e) => { setPrograma(e.target.value); setPage(1) }} aria-label="Programa">
          <option value="">Todos los programas</option>
          {programas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </SelectBuscable>
        {puedeEditar && sel.hay && (
          <button type="button" className="btn-secondary asignia-btn-peligro" onClick={borrarLote} disabled={borrando}>
            <Trash2 size={15} /> {borrando ? 'Borrando...' : `Borrar ${sel.cuantas}`}
          </button>
        )}
        <SelectBuscable className="filter-select" value={area} onChange={(e) => { setArea(e.target.value); setPage(1) }} aria-label="Área">
          <option value="">Todas las áreas</option>
          {areas.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </SelectBuscable>
        {conFiltro && <button className="btn-secondary" onClick={() => { setBusqueda(''); setPrograma(''); setArea(''); clearFilters(); setPage(1) }}><X size={14} /> Limpiar</button>}
        <div className="cat-filtros-fin">
          <ExportMenu title="Mi cátedra cursos" columns={COLUMNAS_EXPORT} rows={porColumna} allRows={cursos} />
          <span className="results-count">{porColumna.length} curso{porColumna.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {!cursos.length ? (
        <div className="asignia-vacio">
          <p>Aún no hay cursos en el catálogo. Sube el Excel con "Cargar cursos" ("Formato guía" trae un ejemplo){puedeEditar ? ' o crea uno con "Nuevo curso".' : '.'}</p>
          {puedeEditar && (
            <div className="cat-vacio-acciones">
              <button className="btn-secondary" onClick={() => setAccion('cargar')}><Upload size={15} /> Cargar cursos</button>
              <button className="btn-primary" onClick={() => setAccion('nuevo')}><Plus size={15} /> Nuevo curso</button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="table-wrapper">
            <table className="data-table asignia-tabla cat-tabla">
              <thead>
                <tr>
                  {puedeEditar && (
                    <th className="asignia-col-check">
                      <input type="checkbox" aria-label="Seleccionar la página" checked={sel.todas}
                        disabled={visibles.length === 0} onChange={sel.toggleTodas} />
                    </th>
                  )}
                  <th className="cat-col-curso"><ColumnFilter label="Curso" {...colProps('curso')} /></th>
                  <th className="cat-col-codigos"><ColumnFilter label="Códigos" {...colProps('codigos')} /></th>
                  <th className="cat-col-programa"><span className="pc-th-filtros"><ColumnFilter label="Programa" {...colProps('programa')} /><ColumnFilter label="Área" {...colProps('area')} /></span></th>
                  <th><ColumnFilter label="Habilidades" {...colProps('habilidades')} /></th>
                  <th className="cat-col-num"><ColumnFilter label="Años mín." {...colProps('anios')} /></th>
                  {puedeEditar && <th className="asignia-col-acciones">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {visibles.length === 0 ? (
                  <tr><td colSpan={puedeEditar ? 7 : 5} className="asignia-sin-filas">No hay cursos con estos filtros.</td></tr>
                ) : visibles.map(c => (
                  <tr key={c.id} className={sel.tiene(c.id) ? 'asignia-fila-elegida' : undefined}>
                    {puedeEditar && (
                      <td data-label="Seleccionar" className="asignia-col-check">
                        <input type="checkbox" aria-label={`Seleccionar ${c.nombre}`} checked={sel.tiene(c.id)} onChange={() => sel.toggle(c.id)} />
                      </td>
                    )}
                    <td data-label="Curso">
                      <div className="asignia-celda">
                        <strong>{c.nombre}</strong>
                        {c.observacion && <span className="asignia-dato cat-obs" title={c.observacion}>{c.observacion}</span>}
                      </div>
                    </td>
                    <td data-label="Códigos">
                      <ul className="cat-codigos-lista" title={c.codigos.join(', ')}>
                        {c.codigos.slice(0, 3).map(cod => <li key={cod} className="cat-codigo">{cod}</li>)}
                        {c.codigos.length > 3 && <li className="cat-codigo-mas">+{c.codigos.length - 3} más</li>}
                      </ul>
                    </td>
                    <td data-label="Programa y área">
                      <div className="asignia-celda">
                        <span>{c.programa}</span>
                        <span className="asignia-dato">{c.area}</span>
                      </div>
                    </td>
                    <td data-label="Habilidades"><HabilidadesCurso habilidades={c.habilidades} /></td>
                    <td data-label="Años mín." className="cat-col-num">{c.req_anios}</td>
                    {puedeEditar && (
                      <td data-label="Acciones" className="asignia-col-acciones">
                        <div className="asignia-acciones">
                          <button className="btn-icon asignia-accion asignia-tip" onClick={() => setEditando(c)}
                            data-tip="Editar curso" aria-label={`Editar ${c.nombre}`}><Pencil size={15} /></button>
                          <button className="btn-icon asignia-accion asignia-btn-peligro asignia-tip" onClick={() => borrar(c)}
                            data-tip="Borrar del catálogo" aria-label={`Borrar ${c.nombre}`}><Trash2 size={15} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion page={page} totalPages={totalPages} total={porColumna.length} perPage={perPage} onPage={setPage} onPerPage={n => { setPerPage(n); setPage(1) }} />
        </>
      )}
      {modales}
    </div>
  )
}
