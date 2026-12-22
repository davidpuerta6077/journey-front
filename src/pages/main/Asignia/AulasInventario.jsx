import { useState, useEffect, useMemo, useCallback } from 'react'
import { Search, Pencil, Trash2, Save, Plus, X, Eye, DoorOpen, Upload } from 'lucide-react'
import { listarAulas } from '../../../services/asignia/listarAulas'
import { crearAula } from '../../../services/asignia/crearAula'
import { actualizarAula } from '../../../services/asignia/actualizarAula'
import { borrarAula } from '../../../services/asignia/borrarAula'
import { ocupacionAulas } from '../../../services/asignia/ocupacionAulas'
import { cargarAulas } from '../../../services/asignia/cargarAulas'
import { listarDepartamentos } from '../../../services/courseCatalog/listarDepartamentos'
import { obtenerPeriodos } from '../../../services/asignia/obtenerPeriodos'
import { alertError, confirmEliminar, toastExito } from '../../../services/alerts'
import SelectBuscable from '../../../components/SelectBuscable'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'
import { finBloque, etiquetaBloque } from './aulasUtil'
import '../../../styles/main/Asignia/CursosCatalogo.css'
import '../../../styles/main/Asignia/Aulas.css'

const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const cuentaBloques = (disp) => Object.values(disp || {}).reduce((n, l) => n + l.length, 0)
const ocupadosDe = (oc) => Object.values(oc || {}).reduce((n, d) => n + Object.keys(d).length, 0)
const COL_GETTERS_AULA = {
  aula: a => a.codigo,
  sede: a => a.sede || '—',
  tipo: a => a.tipo || '—',
  capacidad: a => (a.capacidad == null ? '—' : String(a.capacidad)),
  departamento: a => a.departamento || 'Compartida',
  disponibles: a => String(a.disp),
  ocupados: a => (!a.ocup ? 'Libre' : a.ocup >= a.disp ? 'Lleno' : 'Con clases'),
  recursos: a => a.observaciones || (a.recursos ? 'Con recursos' : 'Sin notas'),
}

// Cuadrícula día x bloque. Modo edición: casillas marcables (disponibilidad).
// Modo ocupación: libre / ocupado (curso y grupo) / no disponible.
export function CuadriculaAula({ dias, bloques, disponibilidad, onCambio, ocupacion, idBase = 'aula' }) {
  const editable = Boolean(onCambio)
  const marcado = (d, b) => (disponibilidad?.[d] || []).includes(b)
  const cambiar = (d, b) => {
    const lista = new Set(disponibilidad?.[d] || [])
    if (lista.has(b)) lista.delete(b); else lista.add(b)
    onCambio({ ...disponibilidad, [d]: bloques.filter(x => lista.has(x)) })
  }
  const filaCompleta = (d) => bloques.every(b => marcado(d, b))
  const alternarFila = (d) => onCambio({ ...disponibilidad, [d]: filaCompleta(d) ? [] : [...bloques] })
  const columnaCompleta = (b) => dias.every(d => marcado(d, b))
  const alternarColumna = (b) => {
    const poner = !columnaCompleta(b)
    const nueva = {}
    for (const d of dias) {
      const s = new Set(disponibilidad?.[d] || [])
      if (poner) s.add(b); else s.delete(b)
      nueva[d] = bloques.filter(x => s.has(x))
    }
    onCambio(nueva)
  }
  return (
    <div className="aula-grid-wrap">
      <table className="aula-grid">
        <thead>
          <tr>
            <th scope="col" className="aula-grid-esquina"><span className="sr-only">Día</span></th>
            {bloques.map(b => (
              <th key={b} scope="col">
                {editable
                  ? <button type="button" className="aula-grid-cabeza" onClick={() => alternarColumna(b)} aria-pressed={columnaCompleta(b)}
                      title={`Marcar o desmarcar ${etiquetaBloque(b)} todos los días`}>{b}<span>{finBloque(b)}</span></button>
                  : <span className="aula-grid-cabeza">{b}<span>{finBloque(b)}</span></span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dias.map(d => (
            <tr key={d}>
              <th scope="row">
                {editable
                  ? <button type="button" className="aula-grid-dia" onClick={() => alternarFila(d)} aria-pressed={filaCompleta(d)}
                      title={`Marcar o desmarcar todo el ${d.toLowerCase()}`}>{d}</button>
                  : <span className="aula-grid-dia">{d}</span>}
              </th>
              {bloques.map(b => {
                if (editable) {
                  const id = `${idBase}-${d}-${b}`
                  return (
                    <td key={b} className={marcado(d, b) ? 'aula-celda disponible' : 'aula-celda'}>
                      <input id={id} type="checkbox" checked={marcado(d, b)} onChange={() => cambiar(d, b)} />
                      <label htmlFor={id}><span className="sr-only">{d} {etiquetaBloque(b)}</span></label>
                    </td>
                  )
                }
                const usos = ocupacion?.[d]?.[b] || []
                if (!marcado(d, b) && !usos.length) return <td key={b} className="aula-celda no-disponible" title="No disponible"><span className="sr-only">No disponible</span></td>
                if (!usos.length) return <td key={b} className="aula-celda libre"><span className="aula-celda-txt">Libre</span></td>
                return (
                  <td key={b} className="aula-celda ocupada" title={usos.map(u => `${u.curso} G${u.grupo || '—'} · ${u.inicio}-${u.fin}`).join('\n')}>
                    {usos.map(u => <span key={`${u.curso_id}-${u.inicio}`} className="aula-celda-txt"><b>{u.curso}</b> G{u.grupo || '—'}</span>)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function AulaModal({ aula, dias, bloques, departamentos, onClose, onGuardado }) {
  const [f, setF] = useState(() => ({
    codigo: aula?.codigo || '',
    nombre: aula?.nombre || '',
    sede: aula?.sede || '',
    tipo: aula?.tipo || '',
    capacidad: aula?.capacidad ?? '',
    observaciones: aula?.observaciones || '',
    departamento_id: aula?.departamento_id ? String(aula.departamento_id) : '',
    disponibilidad: aula?.disponibilidad || {},
    recursos: aula?.recursos || '',
  }))
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }))
  const bloquesMarcados = cuentaBloques(f.disponibilidad)
  const listo = f.codigo.trim() && f.nombre.trim() && f.sede.trim() && bloquesMarcados > 0

  const guardar = async (e) => {
    e.preventDefault()
    if (!listo) return
    setGuardando(true)
    const datos = { ...f, departamento_id: f.departamento_id ? Number(f.departamento_id) : null, capacidad: f.capacidad === '' ? null : Number(f.capacidad) }
    try {
      if (aula) await actualizarAula(aula.id, datos)
      else await crearAula(datos)
      toastExito(aula ? 'Aula actualizada' : 'Aula creada')
      onGuardado()
      onClose()
    } catch (err) {
      alertError(err.message)
      setGuardando(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !guardando && onClose()}>
      <div className="modal-box asignia-modal cat-modal aula-modal" role="dialog" aria-modal="true" aria-labelledby="aula-modal-titulo">
        <div className="modal-header">
          <h3 id="aula-modal-titulo">{aula ? `Editar aula ${aula.codigo}` : 'Nueva aula'}</h3>
          <button className="modal-close" onClick={onClose} disabled={guardando} aria-label="Cerrar">✕</button>
        </div>
        <form className="modal-form" onSubmit={guardar}>
          <div className="cat-form-grid">
            <div className="modal-field">
              <label htmlFor="aula-codigo">Código <span className="cat-req" aria-hidden="true">*</span></label>
              <input id="aula-codigo" type="text" required maxLength={30} placeholder="Ej. 301-B" value={f.codigo}
                onChange={set('codigo')} disabled={Boolean(aula)} />
              <span className="asignia-ayuda">{aula ? 'El código no se cambia: es el que guarda la programación.' : 'Único en la sede. Es el que se guarda en la programación.'}</span>
            </div>
            <div className="modal-field">
              <label htmlFor="aula-sede">Sede <span className="cat-req" aria-hidden="true">*</span></label>
              <input id="aula-sede" type="text" required maxLength={120} placeholder="Ej. Robledo" value={f.sede} onChange={set('sede')} />
            </div>
            <div className="modal-field">
              <label htmlFor="aula-tipo">Tipo <span className="asignia-dato">(opcional)</span></label>
              <input id="aula-tipo" type="text" maxLength={120} placeholder="Ej. Aula de clases, Laboratorio" value={f.tipo} onChange={set('tipo')} />
            </div>
            <div className="modal-field">
              <label htmlFor="aula-capacidad">Capacidad <span className="asignia-dato">(opcional)</span></label>
              <input id="aula-capacidad" type="number" min={0} max={10000} placeholder="Ej. 40" value={f.capacidad} onChange={set('capacidad')} />
            </div>
            <div className="modal-field">
              <label htmlFor="aula-nombre">Nombre <span className="cat-req" aria-hidden="true">*</span></label>
              <input id="aula-nombre" type="text" required maxLength={120} placeholder="Ej. Laboratorio de electrónica" value={f.nombre} onChange={set('nombre')} />
            </div>
            <div className="modal-field cat-ancho">
              <label htmlFor="aula-dep">Departamento responsable <span className="asignia-dato">(opcional)</span></label>
              <SelectBuscable id="aula-dep" value={f.departamento_id} onChange={set('departamento_id')}>
                <option value="">Compartida (cualquier programa)</option>
                {departamentos.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
              </SelectBuscable>
              <span className="asignia-ayuda">Con departamento, solo los cursos de sus programas podrán usar el aula.</span>
            </div>
            <fieldset className="modal-field cat-ancho aula-fieldset">
              <legend>Horario disponible <span className="cat-req" aria-hidden="true">*</span> <span className="asignia-dato">({bloquesMarcados} bloque{bloquesMarcados !== 1 ? 's' : ''} de 2 horas)</span></legend>
              <CuadriculaAula dias={dias} bloques={bloques} disponibilidad={f.disponibilidad} idBase="aula-disp"
                onCambio={(disponibilidad) => setF(x => ({ ...x, disponibilidad }))} />
              <span className="asignia-ayuda">Marca cada bloque en que el aula se puede programar. El nombre del día o la hora marcan la fila o la columna completa.</span>
            </fieldset>
            <div className="modal-field cat-ancho">
              <label htmlFor="aula-recursos">Recursos <span className="asignia-dato">(opcional)</span></label>
              <textarea id="aula-recursos" rows={3} maxLength={2000} placeholder="Ej. 30 computadores, videobeam, tablero digital"
                value={f.recursos} onChange={set('recursos')} />
            </div>
            <div className="modal-field cat-ancho">
              <label htmlFor="aula-obs">Observaciones <span className="asignia-dato">(opcional)</span></label>
              <textarea id="aula-obs" rows={2} maxLength={1000} placeholder="Ej. Sólo de noche" value={f.observaciones} onChange={set('observaciones')} />
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={guardando}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={!listo || guardando}><Save size={15} /> {guardando ? 'Guardando...' : 'Guardar aula'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

// Carga masiva desde el Excel "Distribución de aulas" (una hoja por semestre; por defecto la última).
function CargaAulasModal({ onClose, onCargado }) {
  const [archivo, setArchivo] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [resumen, setResumen] = useState(null)
  const cargar = async () => {
    setEnviando(true)
    try {
      const r = await cargarAulas(archivo)
      setResumen(r)
      onCargado()
    } catch (e) { alertError(e.message) }
    setEnviando(false)
  }
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !enviando && onClose()}>
      <div className="modal-box asignia-modal" role="dialog" aria-modal="true" aria-labelledby="aula-carga-titulo">
        <div className="modal-header">
          <h3 id="aula-carga-titulo">{resumen ? 'Aulas cargadas' : 'Cargar aulas'}</h3>
          <button className="modal-close" onClick={onClose} disabled={enviando} aria-label="Cerrar">✕</button>
        </div>
        {resumen ? (
          <div className="modal-form">
            <p className="asignia-ayuda">Hoja "{resumen.hoja}": {resumen.total} filas leídas.</p>
            <dl className="asignia-resumen-carga">
              <div><dt>Nuevas</dt><dd>{resumen.creadas}</dd></div>
              <div><dt>Actualizadas</dt><dd>{resumen.actualizadas}</dd></div>
              <div><dt>Sin aula</dt><dd>{resumen.omitidas}</dd></div>
              <div><dt>Con error</dt><dd>{resumen.conError}</dd></div>
            </dl>
            {resumen.avisos?.length > 0 && (
              <div className="asignia-aviso">
                <strong>Para revisar:</strong>
                <ul className="asignia-cruces-carga">{resumen.avisos.map((e, i) => <li key={i}>{e}</li>)}</ul>
              </div>
            )}
            {resumen.conError > 0 && (
              <div className="asignia-aviso" role="alert">
                <strong>{resumen.conError} fila(s) no se cargaron:</strong>
                <ul className="asignia-cruces-carga">{resumen.errores.map((e, i) => <li key={i}>{e}</li>)}</ul>
              </div>
            )}
          </div>
        ) : (
          <div className="modal-form">
            <p className="asignia-ayuda">
              Sube el Excel de distribución de aulas (.xlsx) con las columnas NombreSede, Aula, Capacidad, Tipo, Departamento inicial y
              Observaciones. Se lee la última hoja (el semestre más reciente). Si el aula ya existe en esa sede se actualiza; ninguna se borra.
            </p>
            <ul className="asignia-ayuda aula-reglas">
              <li>En Robledo se agrega la B al código (6-501 queda B6-501), como en la programación.</li>
              <li>"Sólo de noche": disponible de 18:00 a 22:00. "Reservar … para posgrados": esos bloques quedan no disponibles.</li>
              <li>Sin departamento: queda como aula compartida.</li>
            </ul>
            <div className="modal-field">
              <label htmlFor="aula-archivo">Archivo</label>
              <input id="aula-archivo" type="file" accept=".xlsx" onChange={(e) => setArchivo(e.target.files?.[0] || null)} />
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

// Detalle del aula: semana del periodo con lo libre, lo ocupado y lo no disponible.
function AulaDetalle({ aula, dias, bloques, periodo, ocupacion, onClose }) {
  const oc = ocupacion?.[aula.id] || {}
  const disponibles = cuentaBloques(aula.disponibilidad)
  const ocupados = dias.reduce((n, d) => n + bloques.filter(b => (aula.disponibilidad?.[d] || []).includes(b) && oc[d]?.[b]?.length).length, 0)
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box asignia-modal cat-modal aula-modal" role="dialog" aria-modal="true" aria-labelledby="aula-det-titulo">
        <div className="modal-header">
          <h3 id="aula-det-titulo">{aula.codigo} · {aula.nombre}</h3>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <div className="modal-form">
          <dl className="aula-resumen">
            <div><dt>Sede</dt><dd>{aula.sede || '—'}</dd></div>
            <div><dt>Tipo</dt><dd>{aula.tipo || '—'}{aula.capacidad != null ? `, ${aula.capacidad} puestos` : ''}</dd></div>
            <div><dt>Departamento</dt><dd>{aula.departamento || 'Compartida'}</dd></div>
            <div><dt>Periodo</dt><dd>{periodo || '—'}</dd></div>
            <div><dt>Ocupados</dt><dd>{ocupados} de {disponibles}</dd></div>
            <div><dt>Libres</dt><dd>{disponibles - ocupados}</dd></div>
          </dl>
          <CuadriculaAula dias={dias} bloques={bloques} disponibilidad={aula.disponibilidad} ocupacion={oc} />
          <ul className="aula-leyenda" aria-label="Convenciones">
            <li><span className="aula-muestra libre" aria-hidden="true" /> Libre</li>
            <li><span className="aula-muestra ocupada" aria-hidden="true" /> Ocupado</li>
            <li><span className="aula-muestra no-disponible" aria-hidden="true" /> No disponible</li>
          </ul>
          {aula.observaciones && <p className="asignia-aviso">{aula.observaciones}</p>}
          {aula.recursos && (
            <div className="aula-recursos">
              <h4>Recursos</h4>
              <p>{aula.recursos}</p>
            </div>
          )}
        </div>
        <div className="modal-actions">
          <button className="btn-primary" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  )
}

export default function AulasInventario({ periodo: periodoInicial, puedeEditar }) {
  const [datos, setDatos] = useState(null)
  const [departamentos, setDepartamentos] = useState([])
  const [periodos, setPeriodos] = useState([])
  const [periodoElegido, setPeriodo] = useState(null) // null = el periodo de la programación
  const periodo = periodoElegido ?? (periodoInicial || '')
  const [oc, setOc] = useState({ periodo: null, datos: {} })
  const ocupacion = useMemo(() => (periodo && oc.periodo === periodo ? oc.datos : {}), [periodo, oc])
  const [busqueda, setBusqueda] = useState('')
  const [dep, setDep] = useState('')
  const [editando, setEditando] = useState(null) // aula | 'nueva'
  const [viendo, setViendo] = useState(null)
  const [cargando, setCargando] = useState(false)

  const cargar = useCallback(() => listarAulas().then(setDatos).catch(e => { setDatos({ aulas: [], dias: [], bloques: [] }); alertError(e.message) }), [])
  useEffect(() => {
    cargar()
    listarDepartamentos().then(setDepartamentos).catch(() => {})
    obtenerPeriodos().then(r => setPeriodos(r.periodos.map(p => p.periodo))).catch(() => {})
  }, [cargar])
  useEffect(() => {
    if (!periodo) return
    ocupacionAulas(periodo).then(r => setOc({ periodo, datos: r.ocupacion })).catch(e => alertError(e.message))
  }, [periodo, datos])

  const aulas = useMemo(() => datos?.aulas || [], [datos])
  const filtradas = useMemo(() => {
    const q = sinTildes(busqueda)
    return aulas.filter(a => (!dep || (dep === 'ninguno' ? !a.departamento_id : String(a.departamento_id) === dep))
      && (!q || [a.codigo, a.nombre, a.sede, a.tipo, a.convenio, a.departamento, a.recursos, a.observaciones].some(v => sinTildes(v).includes(q))))
  }, [aulas, busqueda, dep])
  const conConteo = useMemo(() => filtradas.map(a => ({ ...a, disp: cuentaBloques(a.disponibilidad), ocup: ocupadosDe(ocupacion[a.id]) })), [filtradas, ocupacion])
  const { filtered: porColumna, colProps, anyFilter, clearFilters } = useColumnFilters(conConteo, COL_GETTERS_AULA)

  const borrar = async (a) => {
    const ok = await confirmEliminar({ title: `¿Borrar el aula ${a.codigo} de ${a.sede}?`, text: `${a.nombre} saldrá del inventario. Si tiene clases en la programación no se podrá borrar.` })
    if (!ok) return
    try {
      await borrarAula(a.id)
      toastExito('Aula borrada')
      cargar()
    } catch (e) { alertError(e.message) }
  }

  if (datos === null) return <div className="loading-box"><span className="loader"></span>Cargando aulas...</div>

  return (
    <div className="cat-pagina">
      <div className="cat-barra">
        <div>
          <h3 className="cat-titulo">Inventario de aulas</h3>
          <p className="asignia-ayuda">Aulas por sede y departamento con sus bloques disponibles. Al programar un curso aparecen las aulas de su departamento y las compartidas, con los bloques libres.</p>
        </div>
        {puedeEditar && (
          <div className="cat-acciones">
            <button className="btn-secondary" onClick={() => setCargando(true)}><Upload size={15} /> Cargar aulas</button>
            <button className="btn-primary" onClick={() => setEditando('nueva')}><Plus size={15} /> Nueva aula</button>
          </div>
        )}
      </div>

      <div className="filters-bar cat-filtros">
        <div className="filter-input-wrapper cat-buscar">
          <Search size={15} className="filter-icon" />
          <input className="filter-input" placeholder="Buscar código, sede, tipo, recurso u observación..." value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar aulas" />
        </div>
        <SelectBuscable className="filter-select" value={dep} onChange={(e) => setDep(e.target.value)} aria-label="Departamento">
          <option value="">Todos los departamentos</option>
          <option value="ninguno">Compartidas (sin departamento)</option>
          {departamentos.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </SelectBuscable>
        <SelectBuscable className="filter-select" value={periodo} onChange={(e) => setPeriodo(e.target.value)} aria-label="Periodo de la ocupación">
          <option value="">Sin periodo</option>
          {periodos.map(p => <option key={p} value={p}>Ocupación {p}</option>)}
        </SelectBuscable>
        {(busqueda || dep || anyFilter) && <button className="btn-secondary" onClick={() => { setBusqueda(''); setDep(''); clearFilters() }}><X size={14} /> Limpiar</button>}
        <div className="cat-filtros-fin">
          <span className="results-count">{porColumna.length} aula{porColumna.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {!aulas.length ? (
        <div className="asignia-vacio aula-vacio">
          <DoorOpen size={28} aria-hidden="true" />
          <p>Aún no hay aulas en el inventario.{puedeEditar ? ' Súbelas con "Cargar aulas" (Excel de distribución de aulas) o crea una con "Nueva aula".' : ''}</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table asignia-tabla asignia-tabla-aulas">
            <colgroup>
              <col className="au-aula" /><col className="au-sede" /><col className="au-dep" /><col className="au-num" />
              <col className="au-num" /><col className="au-ocup" /><col /><col className="au-acciones" />
            </colgroup>
            <thead>
              <tr>
                <th><span className="pc-th-filtros"><ColumnFilter label="Aula" {...colProps('aula')} /><ColumnFilter label="Tipo" {...colProps('tipo')} /></span></th>
                <th><ColumnFilter label="Sede" {...colProps('sede')} /></th>
                <th><ColumnFilter label="Departamento" {...colProps('departamento')} /></th>
                <th className="cat-col-num"><ColumnFilter label="Capacidad" {...colProps('capacidad')} /></th>
                <th className="cat-col-num"><ColumnFilter label="Bloques disponibles" {...colProps('disponibles')} /></th>
                <th className="cat-col-num"><ColumnFilter label={periodo ? `Ocupados ${periodo}` : 'Ocupados'} {...colProps('ocupados')} /></th>
                <th><ColumnFilter label="Notas" {...colProps('recursos')} /></th>
                <th className="asignia-col-acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {porColumna.length === 0 ? (
                <tr><td colSpan={8} className="asignia-sin-filas">No hay aulas con estos filtros.</td></tr>
              ) : porColumna.map(a => {
                const { disp, ocup } = a
                return (
                  <tr key={a.id}>
                    <td data-label="Aula"><div className="pc-celda"><strong className="pc-linea pc-principal">{a.codigo}</strong><span className="pc-linea pc-sec" title={a.nombre}>{a.tipo || a.nombre}</span></div></td>
                    <td data-label="Sede"><div className="pc-celda"><span className="pc-linea" title={a.sede}>{a.sede}</span>{a.convenio && <span className="pc-linea pc-sec" title={a.convenio}>{a.convenio}</span>}</div></td>
                    <td data-label="Departamento">{a.departamento || <span className="pc-sec">Compartida</span>}</td>
                    <td data-label="Capacidad" className="cat-col-num">{a.capacidad ?? '—'}</td>
                    <td data-label="Bloques disponibles" className="cat-col-num">{disp}</td>
                    <td data-label="Ocupados" className="cat-col-num">
                      {periodo ? <span className={`aula-uso${ocup >= disp ? ' lleno' : ''}`}>{ocup} / {disp}</span> : '—'}
                    </td>
                    <td data-label="Notas"><span className="aula-recursos-corto" title={[a.observaciones, a.recursos].filter(Boolean).join('\n')}>{a.observaciones || a.recursos || '—'}</span></td>
                    <td data-label="Acciones" className="asignia-col-acciones">
                      <div className="asignia-acciones">
                        <button className="btn-icon asignia-accion asignia-tip" onClick={() => setViendo(a)} data-tip="Ver horarios" aria-label={`Ver horarios del aula ${a.codigo}`}><Eye size={15} /></button>
                        {puedeEditar && <>
                          <button className="btn-icon asignia-accion asignia-tip" onClick={() => setEditando(a)} data-tip="Editar aula" aria-label={`Editar el aula ${a.codigo}`}><Pencil size={15} /></button>
                          <button className="btn-icon asignia-accion asignia-btn-peligro asignia-tip" onClick={() => borrar(a)} data-tip="Borrar aula" aria-label={`Borrar el aula ${a.codigo}`}><Trash2 size={15} /></button>
                        </>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {editando && <AulaModal aula={editando === 'nueva' ? null : editando} dias={datos.dias} bloques={datos.bloques}
        departamentos={departamentos} onClose={() => setEditando(null)} onGuardado={cargar} />}
      {cargando && <CargaAulasModal onClose={() => setCargando(false)} onCargado={cargar} />}
      {viendo && <AulaDetalle aula={viendo} dias={datos.dias} bloques={datos.bloques} periodo={periodo} ocupacion={ocupacion} onClose={() => setViendo(null)} />}
    </div>
  )
}
