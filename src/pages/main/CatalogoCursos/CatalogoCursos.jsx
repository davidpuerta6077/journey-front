import { useState, useEffect, useMemo, useCallback } from 'react'
import { Search, Pencil, Trash2, Save, Plus, X, Check, Layers } from 'lucide-react'
import Paginacion from '../../../components/Paginacion'
import { listarDepartamentos } from '../../../services/courseCatalog/listarDepartamentos'
import { crearDepartamento } from '../../../services/courseCatalog/crearDepartamento'
import { actualizarDepartamento } from '../../../services/courseCatalog/actualizarDepartamento'
import { borrarDepartamento } from '../../../services/courseCatalog/borrarDepartamento'
import { listarProgramas } from '../../../services/courseCatalog/listarProgramas'
import { crearPrograma } from '../../../services/courseCatalog/crearPrograma'
import { actualizarPrograma } from '../../../services/courseCatalog/actualizarPrograma'
import { borrarPrograma } from '../../../services/courseCatalog/borrarPrograma'
import { listarAsignaturas } from '../../../services/courseCatalog/listarAsignaturas'
import { crearAsignatura } from '../../../services/courseCatalog/crearAsignatura'
import { actualizarAsignatura } from '../../../services/courseCatalog/actualizarAsignatura'
import { borrarAsignatura } from '../../../services/courseCatalog/borrarAsignatura'
import { alertError, confirmAccion, toastExito } from '../../../services/alerts'
import '../../../styles/main/CatalogoCursos/CatalogoCursos.css'
import SelectBuscable from '../../../components/SelectBuscable'
import useSeleccionLote from '../../../components/useSeleccionLote'

const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()

// Lista editable simple (departamentos): agregar, renombrar en línea y borrar.
// Mismo patrón que el catálogo de Mi cátedra (clases .cat-lista ya existentes).
function ListaSimple({ titulo, singular, items, crear, renombrar, borrar, onCambio, textoBorrar = 'Dejará de aparecer en el desplegable.' }) {
  const [nuevo, setNuevo] = useState('')
  const [editando, setEditando] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const correr = async (fn, ok) => {
    setOcupado(true)
    let exito = false
    try { await fn(); toastExito(ok); onCambio(); exito = true } catch (e) { alertError(e.message) }
    setOcupado(false)
    return exito
  }
  const agregar = async (e) => { e.preventDefault(); if (nuevo.trim() && await correr(() => crear(nuevo.trim()), `${singular} agregado`)) setNuevo('') }
  const guardar = async (e) => { e.preventDefault(); if (editando.nombre.trim() && await correr(() => renombrar(editando.id, editando.nombre.trim()), `${singular} renombrado`)) setEditando(null) }
  const quitar = async (it) => {
    if (it.programas) return alertError(`No se puede borrar: ${it.programas} programa(s) usan "${it.nombre}". Cámbialos primero.`)
    const ok = await confirmAccion({ title: `¿Borrar "${it.nombre}"?`, text: textoBorrar, icon: 'warning', confirmButtonText: 'Sí, borrar' })
    if (ok) correr(() => borrar(it.id), `${singular} borrado`)
  }
  return (
    <section className="cat-lista" aria-labelledby={`ccat-lista-${singular}`}>
      <h4 id={`ccat-lista-${singular}`} className="modal-section-title">{titulo} <span className="asignia-dato">({items.length})</span></h4>
      <form className="cat-lista-agregar" onSubmit={agregar}>
        <input type="text" maxLength={150} placeholder={`Nuevo ${singular.toLowerCase()}`} aria-label={`Nombre del nuevo ${singular.toLowerCase()}`}
          value={nuevo} onChange={(e) => setNuevo(e.target.value)} disabled={ocupado} />
        <button type="submit" className="btn-secondary" disabled={!nuevo.trim() || ocupado}><Plus size={15} /> Agregar</button>
      </form>
      <ul className="cat-lista-items">
        {items.length === 0 && <li className="asignia-dato cat-lista-vacia">Aún no hay ninguno.</li>}
        {items.map(it => (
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
                <span className="asignia-dato cat-lista-uso">{it.programas} programa{it.programas === 1 ? '' : 's'}</span>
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

// Programas: igual que ListaSimple pero cada fila lleva también su departamento.
function ListaProgramas({ programas, departamentos, onCambio }) {
  const [nuevo, setNuevo] = useState({ nombre: '', departamento_id: '' })
  const [editando, setEditando] = useState(null) // { id, nombre, departamento_id }
  const [ocupado, setOcupado] = useState(false)
  const correr = async (fn, ok) => {
    setOcupado(true)
    let exito = false
    try { await fn(); toastExito(ok); onCambio(); exito = true } catch (e) { alertError(e.message) }
    setOcupado(false)
    return exito
  }
  const agregar = async (e) => {
    e.preventDefault()
    if (!nuevo.nombre.trim() || !nuevo.departamento_id) return
    if (await correr(() => crearPrograma({ nombre: nuevo.nombre.trim(), departamento_id: Number(nuevo.departamento_id) }), 'Programa agregado')) setNuevo({ nombre: '', departamento_id: '' })
  }
  const guardar = async (e) => {
    e.preventDefault()
    if (!editando.nombre.trim() || !editando.departamento_id) return
    if (await correr(() => actualizarPrograma(editando.id, { nombre: editando.nombre.trim(), departamento_id: Number(editando.departamento_id) }), 'Programa actualizado')) setEditando(null)
  }
  const quitar = async (p) => {
    if (p.asignaturas) return alertError(`No se puede borrar: ${p.asignaturas} asignatura(s) usan "${p.nombre}". Cámbialas primero.`)
    const ok = await confirmAccion({ title: `¿Borrar "${p.nombre}"?`, text: 'Dejará de aparecer en el desplegable.', icon: 'warning', confirmButtonText: 'Sí, borrar' })
    if (ok) correr(() => borrarPrograma(p.id), 'Programa borrado')
  }
  return (
    <section className="cat-lista" aria-labelledby="ccat-lista-programas">
      <h4 id="ccat-lista-programas" className="modal-section-title">Programas <span className="asignia-dato">({programas.length})</span></h4>
      <form className="ccat-programa-form" onSubmit={agregar}>
        <input type="text" maxLength={150} placeholder="Nuevo programa" aria-label="Nombre del nuevo programa"
          value={nuevo.nombre} onChange={(e) => setNuevo(x => ({ ...x, nombre: e.target.value }))} disabled={ocupado} />
        <SelectBuscable className="filter-select" aria-label="Departamento del nuevo programa" value={nuevo.departamento_id}
          onChange={(e) => setNuevo(x => ({ ...x, departamento_id: e.target.value }))} disabled={ocupado}>
          <option value="">Departamento...</option>
          {departamentos.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </SelectBuscable>
        <button type="submit" className="btn-secondary" disabled={!nuevo.nombre.trim() || !nuevo.departamento_id || ocupado}><Plus size={15} /> Agregar</button>
      </form>
      <ul className="cat-lista-items">
        {programas.length === 0 && <li className="asignia-dato cat-lista-vacia">Aún no hay ninguno.</li>}
        {programas.map(p => (
          <li key={p.id}>
            {editando?.id === p.id ? (
              <form className="cat-lista-editar ccat-programa-editar" onSubmit={guardar}>
                <input type="text" maxLength={150} autoFocus aria-label={`Nuevo nombre de ${p.nombre}`} value={editando.nombre}
                  onChange={(e) => setEditando(x => ({ ...x, nombre: e.target.value }))} onKeyDown={(e) => e.key === 'Escape' && setEditando(null)} />
                <SelectBuscable className="filter-select" aria-label={`Departamento de ${p.nombre}`} value={editando.departamento_id}
                  onChange={(e) => setEditando(x => ({ ...x, departamento_id: e.target.value }))}>
                  {departamentos.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
                </SelectBuscable>
                <button type="submit" className="btn-icon asignia-accion asignia-tip" data-tip="Guardar" aria-label="Guardar" disabled={ocupado}><Check size={15} /></button>
                <button type="button" className="btn-icon asignia-accion asignia-tip" data-tip="Cancelar" aria-label="Cancelar" onClick={() => setEditando(null)}><X size={15} /></button>
              </form>
            ) : (
              <>
                <div className="asignia-celda">
                  <span className="cat-lista-nombre">{p.nombre}</span>
                  <span className="asignia-dato">{p.departamento} · {p.asignaturas} asignatura{p.asignaturas === 1 ? '' : 's'}</span>
                </div>
                <span className="asignia-acciones">
                  <button type="button" className="btn-icon asignia-accion asignia-tip" data-tip="Editar" aria-label={`Editar ${p.nombre}`}
                    onClick={() => setEditando({ id: p.id, nombre: p.nombre, departamento_id: String(p.departamento_id) })}><Pencil size={15} /></button>
                  <button type="button" className="btn-icon asignia-accion asignia-btn-peligro asignia-tip" data-tip="Borrar" aria-label={`Borrar ${p.nombre}`}
                    onClick={() => quitar(p)}><Trash2 size={15} /></button>
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

// `vista` decide cuál de las dos listas se abre: cada una tiene su propio botón,
// porque "Departamentos y programas" no dejaba claro qué se iba a editar.
function DepartamentosProgramasModal({ vista, departamentos, programas, onCambio, onClose }) {
  const esDepartamentos = vista === 'departamentos'
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box asignia-modal cat-modal" role="dialog" aria-modal="true" aria-labelledby="ccat-dp-titulo">
        <div className="modal-header">
          <h3 id="ccat-dp-titulo">{esDepartamentos ? 'Departamentos' : 'Programas'}</h3>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <div className="modal-form">
          <p className="asignia-ayuda">
            {esDepartamentos
              ? 'Cada programa pertenece a un departamento. Son los nombres válidos en la Carga Masiva de Cursos.'
              : 'Un programa pertenece a un solo departamento. Son las opciones del desplegable de las asignaturas.'}
          </p>
          <div className="cat-listas cat-listas-una">
            {esDepartamentos
              ? <ListaSimple titulo="Departamentos" singular="Departamento" items={departamentos} onCambio={onCambio}
                  crear={crearDepartamento} renombrar={actualizarDepartamento} borrar={borrarDepartamento} />
              : <ListaProgramas programas={programas} departamentos={departamentos} onCambio={onCambio} />}
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn-primary" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  )
}

// Códigos de asignatura: uno o varios (todos conviven; la carga masiva trae uno u otro).
function CodigosSelector({ valor, onChange, id }) {
  const [q, setQ] = useState('')
  const agregar = () => {
    const nuevos = q.split(/[/,;\s]+/).map(c => c.trim().toUpperCase()).filter(c => c && !valor.includes(c))
    if (nuevos.length) onChange([...valor, ...nuevos])
    setQ('')
  }
  return (
    <div className="cat-codigos">
      <div className="cat-codigos-entrada">
        <input id={id} type="text" maxLength={40} placeholder="Ej. ET0113" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregar() } }} />
        <button type="button" className="btn-secondary" onClick={agregar} disabled={!q.trim()}><Plus size={15} /> Agregar</button>
      </div>
      {valor.length > 0 && (
        <ul className="asignia-chips cat-chips-form" aria-label="Códigos de la asignatura">
          {valor.map(c => (
            <li key={c} className="asignia-chip cat-chip-codigo">
              {c}
              <button type="button" onClick={() => onChange(valor.filter(x => x !== c))} aria-label={`Quitar el código ${c}`}><X size={13} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Programas de la asignatura: elegidos de la lista existente (no se crean desde aquí).
function ProgramasSelector({ programas, valor, onChange, id }) {
  const [q, setQ] = useState('')
  const [abierto, setAbierto] = useState(false)
  const elegidos = new Set(valor)
  const busca = sinTildes(q)
  const opciones = programas.filter(p => !elegidos.has(p.id) && (!busca || sinTildes(p.nombre).includes(busca)))
  const agregar = (p) => { onChange([...valor, p.id]); setQ('') }
  const nombreDe = (id) => programas.find(p => p.id === id)?.nombre || '—'
  return (
    <div className="asignia-reqsel">
      {valor.length > 0 && (
        <ul className="asignia-chips cat-chips-form" aria-label="Programas elegidos">
          {valor.map(id => (
            <li key={id} className="asignia-chip">
              {nombreDe(id)}
              <button type="button" onClick={() => onChange(valor.filter(x => x !== id))} aria-label={`Quitar ${nombreDe(id)}`}><X size={13} /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="filter-input-wrapper asignia-reqsel-buscar">
        <Search size={15} className="filter-icon" />
        <input id={id} className="filter-input" type="search" placeholder="Buscar un programa..."
          value={q} onChange={(e) => { setQ(e.target.value); setAbierto(true) }} onFocus={() => setAbierto(true)}
          onBlur={() => setTimeout(() => setAbierto(false), 150)} />
      </div>
      {abierto && opciones.length > 0 && (
        <ul className="asignia-reqsel-lista" role="listbox" aria-label="Programas para agregar">
          {opciones.map(p => (
            <li key={p.id} role="option" aria-selected="false">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => agregar(p)}><Plus size={13} /> {p.nombre}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AsignaturaModal({ asignatura, programas, onClose, onGuardado }) {
  const [f, setF] = useState(() => ({
    nombre: asignatura?.nombre || '',
    codigos: asignatura?.codigos || [],
    programa_ids: (asignatura?.programas || []).map(p => p.id),
  }))
  const [guardando, setGuardando] = useState(false)
  const listo = f.nombre.trim() && f.codigos.length && f.programa_ids.length

  const guardar = async (e) => {
    e.preventDefault()
    if (!listo) return
    setGuardando(true)
    try {
      if (asignatura) await actualizarAsignatura(asignatura.id, f)
      else await crearAsignatura(f)
      toastExito(asignatura ? 'Asignatura actualizada' : 'Asignatura creada')
      onGuardado()
      onClose()
    } catch (err) {
      alertError(err.message)
      setGuardando(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !guardando && onClose()}>
      <div className="modal-box asignia-modal cat-modal" role="dialog" aria-modal="true" aria-labelledby="ccat-modal-titulo">
        <div className="modal-header">
          <h3 id="ccat-modal-titulo">{asignatura ? 'Editar asignatura' : 'Nueva asignatura'}</h3>
          <button className="modal-close" onClick={onClose} disabled={guardando} aria-label="Cerrar">✕</button>
        </div>
        <form className="modal-form" onSubmit={guardar}>
          <div className="cat-form-grid">
            <div className="modal-field cat-ancho">
              <label htmlFor="ccat-nombre">Nombre de la asignatura <span className="cat-req" aria-hidden="true">*</span></label>
              <input id="ccat-nombre" type="text" required maxLength={200} placeholder="Ej. Álgebra lineal" value={f.nombre}
                onChange={(e) => setF(x => ({ ...x, nombre: e.target.value }))} />
            </div>
            <div className="modal-field">
              <label htmlFor="ccat-codigo">Códigos de asignatura <span className="cat-req" aria-hidden="true">*</span></label>
              <CodigosSelector id="ccat-codigo" valor={f.codigos} onChange={(codigos) => setF(x => ({ ...x, codigos }))} />
              <span className="asignia-ayuda">Si tiene dos códigos, agrega ambos.</span>
            </div>
            <div className="modal-field cat-ancho">
              <label htmlFor="ccat-programas">Programas a los que pertenece <span className="cat-req" aria-hidden="true">*</span></label>
              <ProgramasSelector id="ccat-programas" programas={programas} valor={f.programa_ids} onChange={(programa_ids) => setF(x => ({ ...x, programa_ids }))} />
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={guardando}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={!listo || guardando}><Save size={15} /> {guardando ? 'Guardando...' : 'Guardar asignatura'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

// Catálogo académico global: el mismo dato se ve y se edita en Nexo y en
// Configuración (incrustado = sin título propio, la sección de Configuración lo pone).
export default function CatalogoCursos({ incrustado = false }) {
  const [departamentos, setDepartamentos] = useState([])
  const [programas, setProgramas] = useState([])
  const [asignaturas, setAsignaturas] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [programa, setPrograma] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [editando, setEditando] = useState(null)
  const [nueva, setNueva] = useState(false)
  const [listasAbiertas, setListasAbiertas] = useState(null) // 'departamentos' | 'programas'
  const [borrando, setBorrando] = useState(false)

  const cargarListas = useCallback(() => Promise.all([listarDepartamentos(), listarProgramas()])
    .then(([d, p]) => { setDepartamentos(d); setProgramas(p) }).catch(e => alertError(e.message)), [])
  const cargar = useCallback(() => listarAsignaturas()
    .then(setAsignaturas).catch(e => { setAsignaturas([]); alertError(e.message) }), [])
  useEffect(() => { cargar(); cargarListas() }, [cargar, cargarListas])
  const recargar = () => { cargar(); cargarListas() }

  const filtradas = useMemo(() => {
    const q = sinTildes(busqueda)
    return (asignaturas || []).filter(a => (!programa || a.programas.some(p => String(p.id) === programa))
      && (!q || [a.nombre, ...a.codigos, ...a.programas.map(p => p.nombre)].some(v => sinTildes(v).includes(q))))
  }, [asignaturas, busqueda, programa])
  const conFiltro = busqueda || programa
  const totalPages = Math.max(1, Math.ceil(filtradas.length / perPage))
  const visibles = filtradas.slice((page - 1) * perPage, page * perPage)
  const sel = useSeleccionLote(visibles)

  // Borrado en lote: una llamada por asignatura (no hay endpoint masivo). Si alguna
  // falla -p. ej. está en uso-, se avisa y se recarga igual para ver qué sí salió.
  const borrarLote = async () => {
    const cuantas = sel.cuantas
    const ok = await confirmAccion({
      title: `¿Borrar ${cuantas} asignatura${cuantas !== 1 ? 's' : ''}?`,
      text: 'Saldrán del catálogo con todos sus códigos. Esta acción no se puede deshacer.',
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    })
    if (!ok) return
    setBorrando(true)
    const fallos = []
    for (const id of sel.ids) {
      try { await borrarAsignatura(id) } catch (e) { fallos.push(e.message) }
    }
    sel.limpiar()
    recargar()
    setBorrando(false)
    if (fallos.length) alertError(`No se pudieron borrar ${fallos.length} de ${cuantas}: ${fallos[0]}`)
    else toastExito(`${cuantas} asignatura${cuantas !== 1 ? 's borradas' : ' borrada'}`)
  }

  const borrar = async (a) => {
    const ok = await confirmAccion({
      title: '¿Borrar la asignatura?',
      text: `${a.nombre} (${a.codigos.join(' / ')}) saldrá del catálogo.`,
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    })
    if (!ok) return
    try {
      await borrarAsignatura(a.id)
      toastExito('Asignatura borrada')
      recargar()
    } catch (e) { alertError(e.message) }
  }

  if (asignaturas === null) return <div className="loading-box"><span className="loader"></span>Cargando catálogo...</div>

  return (
    <div className="cat-pagina cat-nexo">
      <div className="cat-barra">
        <div>
          {!incrustado && <h2 className="cat-titulo">Asignaturas y Programas</h2>}
          <p className="asignia-ayuda">Catálogo único del sitio: lo usan Nexo (Carga Masiva, cursos, usuarios) y Mi cátedra (cursos, programación, aulas). Lo que cambies aquí cambia en todos lados.</p>
        </div>
        <div className="cat-acciones">
          <button className="btn-secondary" onClick={() => setListasAbiertas('departamentos')}><Layers size={15} /> Crear o revisar departamentos</button>
          <button className="btn-secondary" onClick={() => setListasAbiertas('programas')}><Layers size={15} /> Crear o revisar programas</button>
          <button className="btn-primary" onClick={() => setNueva(true)}><Plus size={15} /> Nueva asignatura</button>
        </div>
      </div>

      <div className="filters-bar cat-filtros">
        <div className="filter-input-wrapper cat-buscar">
          <Search size={15} className="filter-icon" />
          <input className="filter-input" placeholder="Buscar asignatura, código o programa..."
            value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setPage(1) }} aria-label="Buscar en el catálogo" />
        </div>
        <SelectBuscable className="filter-select" value={programa} onChange={(e) => { setPrograma(e.target.value); setPage(1) }} aria-label="Programa">
          <option value="">Todos los programas</option>
          {programas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </SelectBuscable>
        {sel.hay && (
          <button type="button" className="btn-secondary asignia-btn-peligro" onClick={borrarLote} disabled={borrando}>
            <Trash2 size={15} /> {borrando ? 'Borrando...' : `Borrar ${sel.cuantas}`}
          </button>
        )}
        {conFiltro && <button className="btn-secondary" onClick={() => { setBusqueda(''); setPrograma(''); setPage(1) }}><X size={14} /> Limpiar</button>}
        <div className="cat-filtros-fin">
          <span className="results-count">{filtradas.length} asignatura{filtradas.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {!asignaturas.length ? (
        <div className="asignia-vacio">
          <p>Aún no hay asignaturas en el catálogo. Crea primero los departamentos y programas, luego agrega asignaturas con "Nueva asignatura".</p>
          <div className="cat-vacio-acciones">
            <button className="btn-secondary" onClick={() => setListasAbiertas('departamentos')}><Layers size={15} /> Crear o revisar departamentos</button>
          <button className="btn-secondary" onClick={() => setListasAbiertas('programas')}><Layers size={15} /> Crear o revisar programas</button>
            <button className="btn-primary" onClick={() => setNueva(true)}><Plus size={15} /> Nueva asignatura</button>
          </div>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table asignia-tabla cat-tabla">
            <thead>
              <tr>
                <th className="asignia-col-check">
                  <input type="checkbox" aria-label="Seleccionar la página" checked={sel.todas}
                    disabled={visibles.length === 0} onChange={sel.toggleTodas} />
                </th>
                <th className="ccat-col-asignatura">Asignatura</th>
                <th className="ccat-col-codigos">Códigos</th>
                <th className="ccat-col-programas">Programas</th>
                <th className="asignia-col-acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visibles.length === 0 ? (
                <tr><td colSpan={5} className="asignia-sin-filas">No hay asignaturas con estos filtros.</td></tr>
              ) : visibles.map(a => (
                <tr key={a.id} className={sel.tiene(a.id) ? 'asignia-fila-elegida' : undefined}>
                  <td data-label="Seleccionar" className="asignia-col-check">
                    <input type="checkbox" aria-label={`Seleccionar ${a.nombre}`} checked={sel.tiene(a.id)} onChange={() => sel.toggle(a.id)} />
                  </td>
                  <td data-label="Asignatura" className="ccat-nombre">{a.nombre}</td>
                  <td data-label="Códigos">
                    <ul className="cat-codigos-lista">{a.codigos.map(c => <li key={c} className="cat-codigo">{c}</li>)}</ul>
                  </td>
                  <td data-label="Programas">
                    {a.programas.length ? (
                      <ul className="cat-habs" aria-label="Programas de la asignatura">
                        {a.programas.map(p => <li key={p.id} className="cat-hab">{p.nombre}</li>)}
                      </ul>
                    ) : <span className="ccat-sin-programa">Sin programa</span>}
                  </td>
                  <td data-label="Acciones" className="asignia-col-acciones">
                    <span className="asignia-acciones">
                      <button type="button" className="btn-icon asignia-accion asignia-tip" data-tip="Editar" aria-label={`Editar ${a.nombre}`}
                        onClick={() => setEditando(a)}><Pencil size={15} /></button>
                      <button type="button" className="btn-icon asignia-accion asignia-btn-peligro asignia-tip" data-tip="Borrar" aria-label={`Borrar ${a.nombre}`}
                        onClick={() => borrar(a)}><Trash2 size={15} /></button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Paginacion page={page} totalPages={totalPages} total={filtradas.length} perPage={perPage}
        onPage={setPage} onPerPage={(n) => { setPerPage(n); setPage(1) }} />

      {(editando || nueva) && (
        <AsignaturaModal asignatura={editando} programas={programas}
          onClose={() => { setEditando(null); setNueva(false) }} onGuardado={recargar} />
      )}
      {listasAbiertas && (
        <DepartamentosProgramasModal vista={listasAbiertas} departamentos={departamentos} programas={programas} onCambio={recargar} onClose={() => setListasAbiertas(null)} />
      )}
    </div>
  )
}
