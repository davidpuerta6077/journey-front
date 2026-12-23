import { useState, useEffect, useMemo, useCallback } from 'react'
import { Search, CheckCircle2, XCircle, Send, LogOut, ClipboardList, X, CalendarDays, Home, ClipboardCheck, ListChecks, Award, Clock, Pencil, Check } from 'lucide-react'
import { AvatarProfesor, PerfilAplica, MisHabilidades, Ayuda, BarraCarga } from './PerfilProfesor'
import { tutorVirtualProfesor } from '../../../services/asignia/tutorVirtualProfesor'
import { guardarExperiencia } from '../../../services/asignia/guardarExperiencia'
import { guardarTipoEstudio } from '../../../services/asignia/guardarTipoEstudio'
import { solicitarTutor } from '../../../services/asignia/solicitarTutor'
import Paginacion from '../../../components/Paginacion'
import usePaginacion from '../../../components/usePaginacion'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'
import MiHorario from './calendario/MiHorario'
import { TONOS, ESTADO_POST, DIAS_SEMANA as DIAS, FRANJAS, cumpleHorario } from './asigniaUtil'
import { consultarProfesor } from '../../../services/asignia/consultarProfesor'
import { MiCalificacion } from './CalificacionSidem'
import { aceptarAsignacion } from '../../../services/asignia/aceptarAsignacion'
import { rechazarAsignacion } from '../../../services/asignia/rechazarAsignacion'
import { listarDisponibles } from '../../../services/asignia/listarDisponibles'
import { postularse } from '../../../services/asignia/postularse'
import '../../../styles/main/Sync/SyncMatriculas.css'
import '../../../styles/main/Sync/SyncUsuariosP.css'
import '../../../styles/main/Asignia/Asignia.css'
import '../../../styles/main/Asignia/MiCatedraProfesor.css'
import SelectBuscable from '../../../components/SelectBuscable'

// Colores y textos de estado: los mismos de toda Asignia (asigniaUtil.js).
const B = TONOS
const ESTADO_POSTULACION = ESTADO_POST

// Horas semanales de una lista de cursos (columna "H. Semana" de la programación).
const horasDe = (lista) => lista.reduce((t, c) => t + (Number(String(c.horas_semana || '').replace(',', '.')) || 0), 0)
const fmtH = (n) => `${Number.isInteger(n) ? n : n.toFixed(1)} h`

const SIN_FILTROS = { q: '', programa: '', sede: '', jornada: '', dia: '', franja: '', horas: '' }

const DESCRIPCION = 'Tu espacio de asignación académica, acepta las asignaciones de cursos para el siguiente semestre, consulta los cursos disponibles y selecciona tus preferencias.'

// Tutor Virtual: si no tiene el certificado, puede pedir matrícula al curso (llega al administrador).
function TutorVirtual({ ident }) {
  const [estado, setEstado] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { tutorVirtualProfesor(ident).then(setEstado).catch(() => setEstado(false)) }, [ident])

  const solicitar = async () => {
    setEnviando(true)
    setError('')
    try {
      const s = await solicitarTutor(ident)
      setEstado(e => ({ ...e, solicitud: s }))
    } catch (e) { setError(e.message) }
    setEnviando(false)
  }

  // Estado visible: certificado · matrícula pendiente/matriculado · sin certificado (con botón).
  let cuerpo
  if (estado === null) cuerpo = <p className="mc-tarjeta-estado"><span className="loader mc-loader" aria-hidden="true"></span> Consultando tu certificado…</p>
  else if (estado === false) cuerpo = <p className="mc-tarjeta-estado mc-estado-neutro">No pudimos consultar tu certificado. Intenta más tarde.</p>
  else if (estado.certificado) cuerpo = <p className="mc-tarjeta-estado mc-estado-ok"><CheckCircle2 size={18} aria-hidden="true" /> Certificado</p>
  else if (estado.solicitud) {
    const matriculado = estado.solicitud.estado === 'matriculado'
    cuerpo = (
      <p className={`mc-tarjeta-estado ${matriculado ? 'mc-estado-ok' : 'mc-estado-pend'}`}>
        {matriculado ? <CheckCircle2 size={18} aria-hidden="true" /> : <Clock size={18} aria-hidden="true" />}
        {matriculado ? 'Matriculado en el curso' : 'Matrícula solicitada, pendiente'}
      </p>
    )
  } else cuerpo = <p className="mc-tarjeta-estado mc-estado-neutro">{estado.disponible ? 'Aún no tienes el certificado.' : 'No pudimos confirmar tu certificado.'}</p>

  const puedePedir = estado && !estado.certificado && !estado.solicitud
  return (
    <>
      <div className="mc-tarjeta-cuerpo" role="status">
        {cuerpo}
        <p className="mc-tarjeta-texto">Curso de Moodle que certifica tu formación como tutor en entornos virtuales.</p>
        {error && <span className="public-form-error" role="alert">{error}</span>}
      </div>
      {puedePedir && (
        <button className="btn-secondary mc-tarjeta-accion" onClick={solicitar} disabled={enviando}><Send size={15} /> {enviando ? 'Enviando...' : 'Solicitar matrícula'}</button>
      )}
    </>
  )
}

// Años de experiencia: el profesor los edita en línea. Solo números enteros de 0 a 80.
function ExperienciaEditable({ ident, anios, onGuardado }) {
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const abrir = () => { setValor(anios != null ? String(anios) : ''); setError(''); setEditando(true) }
  const valido = valor !== '' && Number(valor) <= 80
  const guardar = async (e) => {
    e.preventDefault()
    if (!valido) return
    setGuardando(true)
    setError('')
    try {
      await guardarExperiencia(ident, Number(valor))
      setEditando(false)
      onGuardado()
    } catch (err) { setError(err.message) }
    setGuardando(false)
  }
  if (!editando) {
    return (
      <li className="mc-exp">
        {anios != null ? `${anios} año${anios === 1 ? '' : 's'} de experiencia` : 'Experiencia sin registrar'}
        <button type="button" className="mc-exp-editar" onClick={abrir} aria-label="Editar años de experiencia" title="Editar años de experiencia"><Pencil size={13} /></button>
      </li>
    )
  }
  return (
    <li className="mc-exp mc-exp-form">
      <form onSubmit={guardar}>
        <label htmlFor="mc-exp-input">Años de experiencia</label>
        <input id="mc-exp-input" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={2} autoFocus value={valor}
          onChange={(e) => setValor(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Escape' && setEditando(false)}
          aria-describedby="mc-exp-ayuda" />
        <button type="submit" className="mc-exp-editar" disabled={!valido || guardando} aria-label="Guardar años de experiencia" title="Guardar"><Check size={14} /></button>
        <button type="button" className="mc-exp-editar" onClick={() => setEditando(false)} aria-label="Cancelar" title="Cancelar"><X size={14} /></button>
      </form>
      <span id="mc-exp-ayuda" className={error || (valor !== '' && !valido) ? 'public-form-error' : 'asignia-dato'} role={error ? 'alert' : undefined}>
        {error || (valor !== '' && !valido ? 'Máximo 80 años.' : 'Solo números, años como profesor.')}
      </span>
    </li>
  )
}

// Tipo de estudio: texto informativo que el profesor edita en línea (vacío lo borra).
function TipoEstudioEditable({ ident, tipo, onGuardado }) {
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const abrir = () => { setValor(tipo || ''); setError(''); setEditando(true) }
  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      await guardarTipoEstudio(ident, valor)
      setEditando(false)
      onGuardado()
    } catch (err) { setError(err.message) }
    setGuardando(false)
  }
  if (!editando) {
    return (
      <li className="mc-exp">
        {tipo || 'Tipo de estudio sin registrar'}
        <button type="button" className="mc-exp-editar" onClick={abrir} aria-label="Editar tipo de estudio" title="Editar tipo de estudio"><Pencil size={13} /></button>
      </li>
    )
  }
  return (
    <li className="mc-exp mc-exp-form mc-estudio-form">
      <form onSubmit={guardar}>
        <label htmlFor="mc-estudio-input">Tipo de estudio</label>
        <input id="mc-estudio-input" type="text" maxLength={200} autoFocus value={valor}
          onChange={(e) => setValor(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setEditando(false)}
          aria-describedby="mc-estudio-ayuda" />
        <button type="submit" className="mc-exp-editar" disabled={guardando} aria-label="Guardar tipo de estudio" title="Guardar"><Check size={14} /></button>
        <button type="button" className="mc-exp-editar" onClick={() => setEditando(false)} aria-label="Cancelar" title="Cancelar"><X size={14} /></button>
      </form>
      <span id="mc-estudio-ayuda" className={error ? 'public-form-error' : 'asignia-dato'} role={error ? 'alert' : undefined}>
        {error || 'Ej. Ingeniero de software - Especialista en ciberseguridad'}
      </span>
    </li>
  )
}

function cumpleFiltros(c, f) {
  const q = f.q.trim().toLowerCase()
  return (!f.programa || c.programa === f.programa)
    && (!f.sede || c.sede === f.sede)
    && (!f.jornada || c.jornada === f.jornada)
    && cumpleHorario(c, f)
    && (!q || [c.codigo, c.curso, c.programa].some(v => (v || '').toLowerCase().includes(q)))
}

function Badge({ e }) {
  return <span className={`badge asignia-badge ${e?.clase || ''}`}>{e?.label}</span>
}

function Horario({ horario }) {
  if (!horario?.length) return '—'
  return <div className="asignia-celda">{horario.map((h, i) => <span key={i} className="asignia-horario">{h.dia} {h.hora}{h.aula ? ` · ${h.aula}` : ''}</span>)}</div>
}

// Celdas comunes de un curso en las tablas del profesor.
function CeldasCurso({ c }) {
  return (
    <>
      <td data-label="Curso">
        <div className="asignia-celda">
          <span>{c.codigo} · {c.curso}</span>
          {(c.creditos || c.horas_semana) && <span className="asignia-dato">{[c.creditos && `${c.creditos} créditos`, c.horas_semana && `${c.horas_semana} h/semana`].filter(Boolean).join(' · ')}</span>}
          <span className="asignia-dato">{[c.grupo && `Grupo ${c.grupo}`, c.sede, c.jornada, c.espacio].filter(Boolean).join(' · ')}</span>
        </div>
      </td>
      <td data-label="Programa">
        <div className="asignia-celda">
          <span>{c.programa || '—'}</span>
          <span className="asignia-dato">Plan {c.plan || '—'}{c.nivel ? ` · Nivel ${c.nivel}` : ''}</span>
        </div>
      </td>
      <td data-label="Días y horario"><Horario horario={c.horario} /></td>
    </>
  )
}

// Estado + motivo (si lo hay) en una sola celda.
function CeldaEstado({ e, causal, motivo }) {
  return (
    <td data-label="Estado">
      <div className="asignia-celda">
        <Badge e={e} />
        {causal && <span className="asignia-dato">Motivo: {causal}</span>}
        {motivo && <span className="asignia-dato">"{motivo}"</span>}
      </div>
    </td>
  )
}

// Tabla de cursos. Con `seleccion` agrega la columna de checkbox.
// `estadoTexto` (fila => texto del badge) habilita el filtro de la columna Estado; solo
// lo pasan las vistas donde el estado varía entre filas: en las demás la pestaña ya fija
// un estado único y el filtro listaría un solo valor.
function TablaCursos({ filas, vacio, seleccion, estado, estadoTexto }) {
  const cols = seleccion ? 5 : 4
  const { filtered, colProps, anyFilter, clearFilters } = useColumnFilters(filas, estadoTexto ? { estado: estadoTexto } : {})
  const pag = usePaginacion(filtered)
  return (
    <>
    <div className="table-wrapper">
      <table className="data-table asignia-tabla asignia-tabla-cursos">
        <thead>
          <tr>
            {seleccion && (
              <th className="asignia-col-check">
                <input type="checkbox" aria-label="Seleccionar todos" checked={seleccion.todos} disabled={!filas.length}
                  onChange={seleccion.toggleTodos} />
              </th>
            )}
            <th>Curso</th><th>Programa</th><th>Días y horario</th>
            <th>{estadoTexto ? <ColumnFilter label="Estado" {...colProps('estado')} /> : 'Estado'}</th>
          </tr>
        </thead>
        <tbody>
          {filtered.length === 0 ? (
            <tr><td colSpan={cols} className="asignia-sin-filas">{vacio}</td></tr>
          ) : pag.visibles.map(({ key, c, ...resto }) => (
            <tr key={key} className={seleccion?.sel.includes(c.id) ? 'asignia-fila-elegida' : undefined}>
              {seleccion && (
                <td data-label="Seleccionar" className="asignia-col-check">
                  <input type="checkbox" aria-label={`Seleccionar ${c.curso}`} checked={seleccion.sel.includes(c.id)} onChange={() => seleccion.toggle(c.id)}
                    disabled={Boolean(c.cruce)} title={c.cruce ? 'Se cruza con tu horario' : undefined} />
                </td>
              )}
              <CeldasCurso c={c} />
              {estado({ c, ...resto })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {anyFilter && <button type="button" className="btn-secondary asignia-btn-fila" onClick={clearFilters}>Limpiar filtros</button>}
    <Paginacion {...pag.props} />
    </>
  )
}

// Selección de cursos (solo cuenta lo marcado que sigue en la lista).
function useSeleccion(lista) {
  const [marcados, setMarcados] = useState([])
  const sel = marcados.filter(id => lista.some(c => c.id === id))
  const todos = lista.length > 0 && lista.every(c => sel.includes(c.id))
  return {
    sel,
    todos,
    limpiar: () => setMarcados([]),
    toggle: (id) => setMarcados(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id])),
    toggleTodos: () => setMarcados(todos ? [] : lista.map(c => c.id)),
  }
}

function Filtros({ f, setF, cursos, total, ocultarCruces }) {
  const [mas, setMas] = useState(false)
  const ocultos = ['programa', 'franja', 'horas', 'sede'].filter(k => f[k]).length
  const opciones = (campo) => [...new Set(cursos.map(c => c[campo]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'es', { numeric: true }))
  const programas = useMemo(() => opciones('programa'), [cursos]) // eslint-disable-line react-hooks/exhaustive-deps
  const sedes = useMemo(() => opciones('sede'), [cursos]) // eslint-disable-line react-hooks/exhaustive-deps
  const jornadas = useMemo(() => opciones('jornada'), [cursos]) // eslint-disable-line react-hooks/exhaustive-deps
  const horas = useMemo(() => opciones('horas_semana').map(String), [cursos]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }))
  const activos = Object.values(f).some(Boolean)

  return (
    <div className="filters-bar asignia-filtros">
      <div className="filter-input-wrapper">
        <Search size={15} className="filter-icon" />
        <input className="filter-input" placeholder="Buscar curso, código o programa..." value={f.q} onChange={set('q')} aria-label="Buscar" />
      </div>
      <SelectBuscable className="filter-select" value={f.dia} onChange={set('dia')} aria-label="Día de la semana">
        <option value="">Todos los días</option>
        {DIAS.map(d => <option key={d} value={d}>{d}</option>)}
      </SelectBuscable>
      <SelectBuscable className="filter-select" value={f.jornada} onChange={set('jornada')} aria-label="Jornada">
        <option value="">Todas las jornadas</option>
        {jornadas.map(j => <option key={j} value={j}>{j}</option>)}
      </SelectBuscable>
      <button type="button" className="btn-secondary asignia-btn-fila" aria-expanded={mas} onClick={() => setMas(m => !m)}>
        {mas ? 'Menos filtros' : `Más filtros${ocultos ? ` · ${ocultos}` : ''}`}
      </button>
      {ocultarCruces && (
        <label className="cal-config-check asignia-check-cruces">
          <input type="checkbox" checked={ocultarCruces.valor} onChange={(e) => ocultarCruces.set(e.target.checked)} />
          Ocultar los que se cruzan con mi horario
        </label>
      )}
      {mas && (
      <div className="asignia-filtros-mas">
      <SelectBuscable className="filter-select" value={f.programa} onChange={set('programa')} aria-label="Programa académico">
        <option value="">Todos los programas</option>
        {programas.map(p => <option key={p} value={p}>{p}</option>)}
      </SelectBuscable>
      <SelectBuscable className="filter-select" value={f.franja} onChange={set('franja')} aria-label="Horario">
        <option value="">Todo el horario</option>
        {FRANJAS.map(fr => <option key={fr.v} value={fr.v}>{fr.label}</option>)}
      </SelectBuscable>
      <SelectBuscable className="filter-select" value={f.horas} onChange={set('horas')} aria-label="Horas por semana">
        <option value="">Todas las horas</option>
        {horas.map(h => <option key={h} value={h}>{h} h/semana</option>)}
      </SelectBuscable>
      <SelectBuscable className="filter-select" value={f.sede} onChange={set('sede')} aria-label="Sede">
        <option value="">Todas las sedes</option>
        {sedes.map(s => <option key={s} value={s}>{s}</option>)}
      </SelectBuscable>
      </div>
      )}
      {activos && <button type="button" className="btn-secondary asignia-btn-fila" onClick={() => setF(SIN_FILTROS)}><X size={14} /> Limpiar filtros</button>}
      <span className="results-count">{total} curso{total !== 1 ? 's' : ''}</span>
    </div>
  )
}

// Modal de confirmación: muestra los cursos que se van a afectar antes de confirmar.
function ConfirmarModal({ titulo, texto, cursos, confirmar, peligro, onConfirmar, onClose, children, puedeConfirmar = true }) {
  const [enviando, setEnviando] = useState(false)
  const ejecutar = async () => {
    setEnviando(true)
    await onConfirmar()
    setEnviando(false)
  }
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !enviando && onClose()}>
      <div className="modal-box asignia-modal" role="dialog" aria-modal="true" aria-labelledby="asignia-confirmar-titulo">
        <div className="modal-header">
          <h3 id="asignia-confirmar-titulo">{titulo}</h3>
          <button className="modal-close" onClick={onClose} disabled={enviando} aria-label="Cerrar">✕</button>
        </div>
        <div className="modal-form">
          <p className="asignia-ayuda">{texto}</p>
          <ul className="asignia-lista-confirmar">
            {cursos.map(c => (
              <li key={c.id}><strong>{c.codigo} · {c.curso}</strong><span>Grupo {c.grupo || '—'} · {c.jornada} · {c.sede}</span></li>
            ))}
          </ul>
          {children}
        </div>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose} disabled={enviando}>Cancelar</button>
          <button className={peligro ? 'btn-secondary asignia-btn-peligro' : 'btn-primary'} onClick={ejecutar} disabled={enviando || !puedeConfirmar}>
            {enviando ? 'Enviando...' : confirmar}
          </button>
        </div>
      </div>
    </div>
  )
}

function Ingreso({ onIngresar }) {
  const [documento, setDocumento] = useState('')
  const [correo, setCorreo] = useState('')
  const [fechaExpedicionCedula, setFechaExpedicionCedula] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    setError('')
    setCargando(true)
    try {
      const ident = { documento: documento.trim(), correo: correo.trim(), fecha_expedicion_cedula: fechaExpedicionCedula }
      onIngresar(ident, await consultarProfesor(ident))
    } catch (err) {
      setError(err.message)
    }
    setCargando(false)
  }

  return (
    <div className="asignia-ingreso">
      <h1>Mi cátedra</h1>
      <p className="asignia-ayuda">{DESCRIPCION}</p>
      <form className="modal-form" onSubmit={enviar}>
        {error && <div className="public-form-error" role="alert">{error}</div>}
        <div className="modal-field">
          <label htmlFor="asignia-doc">Número de documento</label>
          <input id="asignia-doc" inputMode="numeric" autoComplete="off" required value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Sin puntos ni espacios" />
        </div>
        <div className="modal-field">
          <label htmlFor="asignia-correo">Correo institucional</label>
          <input id="asignia-correo" type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="nombre.apellido@pascualbravo.edu.co" />
        </div>
        <div className="modal-field">
          <label htmlFor="asignia-fecha-cedula">Fecha de expedición de la cédula</label>
          <input id="asignia-fecha-cedula" type="date" required value={fechaExpedicionCedula} onChange={(e) => setFechaExpedicionCedula(e.target.value)} />
        </div>
        <button className="btn-primary asignia-btn-ancho" type="submit" disabled={cargando}>{cargando ? 'Consultando...' : 'Consultar'}</button>
      </form>
    </div>
  )
}

// Cursos asignados pendientes: el profesor los acepta o rechaza.
// Ocasional y de carrera no responden (journey-api lo bloquea con 403): solo ven "Asignado".
function PorResponder({ ident, cursos, aceptadas, puedeResponder, onHecho, onError }) {
  const s = useSeleccion(cursos)
  const [modal, setModal] = useState(null) // 'aceptar' | 'rechazar'
  const [motivo, setMotivo] = useState('')
  const seleccionados = cursos.filter(c => s.sel.includes(c.id))

  if (!puedeResponder) {
    return (
      <>
        <p className="asignia-ayuda asignia-barra">Cursos que te asignaron para este periodo. Por tu tipo de contratación no tienes que aceptarlos ni rechazarlos.</p>
        <TablaCursos filas={cursos.map(c => ({ key: c.id, c }))} vacio="No tienes cursos asignados con estos filtros."
          estado={() => <CeldaEstado e={B.asignado} />} />
      </>
    )
  }

  const responder = async () => {
    try {
      const r = modal === 'aceptar'
        ? await aceptarAsignacion(ident, s.sel)
        : await rechazarAsignacion(ident, s.sel, motivo.trim())
      s.limpiar()
      setMotivo('')
      setModal(null)
      onHecho(`${r.actualizados} curso(s) ${modal === 'aceptar' ? 'aceptado(s)' : 'rechazado(s)'}.`)
    } catch (e) {
      setModal(null)
      onError(e.message)
    }
  }

  return (
    <>
      <div className="asignia-barra">
        <p className="asignia-ayuda">Cursos que te asignaron y aún no respondes. Márcalos y acepta o rechaza la asignación.</p>
        <div className="asignia-header-acciones">
          <button className="btn-secondary asignia-btn-peligro" disabled={!s.sel.length} onClick={() => setModal('rechazar')}><XCircle size={15} /> Rechazar ({s.sel.length})</button>
          <button className="btn-primary" disabled={!s.sel.length} onClick={() => setModal('aceptar')}><CheckCircle2 size={15} /> Aceptar asignación ({s.sel.length}{s.sel.length ? ` · ${fmtH(horasDe(seleccionados))}` : ''})</button>
        </div>
      </div>
      <TablaCursos filas={cursos.map(c => ({ key: c.id, c }))} seleccion={s} vacio="No tienes cursos pendientes de respuesta con estos filtros."
        estado={() => <CeldaEstado e={B.responder} />} />

      {modal === 'aceptar' && (
        <ConfirmarModal titulo="Aceptar asignación" confirmar="Sí, acepto" cursos={seleccionados}
          texto={`Vas a aceptar ${seleccionados.length} curso(s), ${fmtH(horasDe(seleccionados))} semanales. Quedarías con ${fmtH(aceptadas + horasDe(seleccionados))} aceptadas. Después de aceptar no podrás cambiar la respuesta desde aquí.`}
          onConfirmar={responder} onClose={() => setModal(null)} />
      )}
      {modal === 'rechazar' && (
        <ConfirmarModal titulo="Rechazar asignación" confirmar="Sí, rechazo" peligro cursos={seleccionados} puedeConfirmar={Boolean(motivo.trim())}
          texto={`Vas a rechazar ${seleccionados.length} curso(s). El líder del programa verá tu respuesta y el motivo.`}
          onConfirmar={responder} onClose={() => setModal(null)}>
          <div className="modal-field">
            <label htmlFor="asignia-motivo">Motivo (obligatorio)</label>
            <textarea id="asignia-motivo" rows={3} required maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. cruce de horario" />
          </div>
        </ConfirmarModal>
      )}
    </>
  )
}

// Cursos sin profesor a los que el profesor aún no se ha postulado.
function Disponibles({ ident, nombre, cursos, carga, onHecho, onError }) {
  // Un curso que se cruza con uno que ya tienes no se puede seleccionar.
  const s = useSeleccion(cursos.filter(c => !c.cruce))
  const [modal, setModal] = useState(false)
  const [nombreEscrito, setNombreEscrito] = useState('')
  const seleccionados = cursos.filter(c => s.sel.includes(c.id))

  const postular = async () => {
    try {
      const r = await postularse(ident, s.sel, nombre || nombreEscrito.trim())
      s.limpiar()
      setModal(false)
      onHecho(`Te postulaste a ${r.postulados} curso(s). El líder revisará tu postulación; síguela en "En revisión".`)
    } catch (e) {
      setModal(false)
      onError(e.message)
    }
  }

  return (
    <>
      <p className="asignia-ayuda asignia-intro">
        Cursos sin profesor que aplican a tu perfil. Marca los que te interesan y envía tu postulación; el líder del programa decide la asignación.{' '}
        <Ayuda texto="Solo ves los cursos cuyos requerimientos coinciden con al menos una de tus habilidades y para los que tienes los años de experiencia que piden. En cada curso ves qué habilidades cumples y cuáles te faltan. Un curso que se cruza con tu horario no se puede marcar." />
      </p>
      <TablaCursos filas={cursos.map(c => ({ key: c.id, c }))} seleccion={s} vacio="No hay cursos disponibles con estos filtros."
        estado={({ c }) => (c.cruce
          ? (
            <td data-label="Estado">
              <div className="asignia-celda">
                <Badge e={{ ...B.rechazado, label: 'Se cruza con tu horario' }} />
                <span className="asignia-dato">"Con {c.cruce}"</span>
                <PerfilAplica m={c.coincidencia} />
              </div>
            </td>
          )
          : (
            <td data-label="Estado">
              <div className="asignia-celda">
                <PerfilAplica m={c.coincidencia} />
              </div>
            </td>
          ))} />
      <div className="asignia-barra-fija" role="region" aria-label="Postulación">
        <span>
          {s.sel.length
            ? <><strong>{s.sel.length} curso{s.sel.length !== 1 ? 's' : ''} elegido{s.sel.length !== 1 ? 's' : ''}</strong>, {fmtH(horasDe(seleccionados))} semanales{carga?.max ? `; tu carga quedaría en ${fmtH(carga.horas + horasDe(seleccionados))} de ${fmtH(carga.max)}` : ''}
              {carga?.max > 0 && carga.horas + horasDe(seleccionados) > carga.max && (
                <span className="asignia-carga-texto asignia-carga-minimo"> Supera el máximo de tu nivel: el líder puede no aprobarlas todas</span>
              )}</>
            : 'Marca los cursos a los que te quieres postular.'}
        </span>
        <button className="btn-primary" disabled={!s.sel.length} onClick={() => setModal(true)}>
          <Send size={15} /> {s.sel.length ? `Postularme a ${s.sel.length} curso${s.sel.length !== 1 ? 's' : ''}` : 'Postularme'}
        </button>
      </div>

      {modal && (
        <ConfirmarModal titulo="Enviar postulación" confirmar="Sí, postularme" cursos={seleccionados}
          texto={`Te vas a postular a ${seleccionados.length} curso(s), ${fmtH(horasDe(seleccionados))} semanales. Pueden postularse varios profesores al mismo curso; el líder elige.`}
          onConfirmar={postular} onClose={() => setModal(false)} puedeConfirmar={Boolean(nombre || nombreEscrito.trim())}>
          {!nombre && (
            <div className="modal-field">
              <label htmlFor="asignia-nombre">Tu nombre completo</label>
              <input id="asignia-nombre" maxLength={150} value={nombreEscrito} onChange={(e) => setNombreEscrito(e.target.value)} />
            </div>
          )}
        </ConfirmarModal>
      )}
    </>
  )
}

const VISTAS = [
  { v: 'responder', label: 'Por responder', clase: TONOS.responder.tarjeta },
  { v: 'aceptados', label: 'Aceptados', clase: TONOS.aceptado.tarjeta },
  { v: 'revision', label: 'En revisión', clase: TONOS.revision.tarjeta },
  { v: 'disponibles', label: 'Disponibles', clase: TONOS.disponible.tarjeta },
  { v: 'rechazados', label: 'Rechazados', clase: TONOS.rechazado.tarjeta },
]

// Tooltip de cada tarjeta de estado.
const AYUDA_ESTADO = {
  responder: 'Cursos que el líder te asignó y esperan que los aceptes o rechaces.',
  aceptados: 'Cursos que aceptaste o que te aprobaron por postulación.',
  revision: 'Postulaciones que el líder del programa todavía está revisando.',
  disponibles: 'Cursos sin profesor que aplican a tu perfil y a los que te puedes postular.',
  rechazados: 'Asignaciones que rechazaste y postulaciones que no quedaron.',
}
// Mismo grupo de cursos para ocasional y carrera, que no responden la asignación.
const AYUDA_ASIGNADOS = 'Cursos que el líder te asignó para este periodo.'

const AYUDA = {
  aceptados: 'Cursos que aceptaste o que te aprobaron por postulación.',
  revision: 'Postulaciones que el líder del programa todavía está revisando.',
  rechazados: 'Historial de asignaciones que rechazaste y postulaciones que no quedaron, con su motivo.',
  postulaciones: 'Todas tus postulaciones del periodo y en qué estado van.',
}

// La sesión se guarda en el navegador para que F5 no saque al profesor: solo
// "Salir" la borra. Al montar se vuelve a validar contra el backend (por si el
// profesor ya no está en la base o cambiaron sus datos).
const IDENT_KEY = 'asignia-profesor-ident'
const identGuardado = () => {
  try { return JSON.parse(localStorage.getItem(IDENT_KEY)) } catch { return null }
}

export default function AsigniaProfesor() {
  const [ident, setIdent] = useState(identGuardado)
  const [datos, setDatos] = useState(null)
  const [validandoSesion, setValidandoSesion] = useState(() => Boolean(identGuardado()))
  const [disponibles, setDisponibles] = useState(null)
  const [vista, setVista] = useState(null)
  const [vistaPerfil, setVistaPerfil] = useState(null) // null | 'habilidades' | 'calificacion'
  // Mismo punto de corte que .mc-tarjetas en MiCatedraProfesor.css: en mobile (1 columna)
  // el panel va justo debajo de la tarjeta que lo abrió; en escritorio (3 columnas),
  // debajo de las 3 tarjetas, como antes.
  const [perfilMobile, setPerfilMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)')
    const onChange = (e) => setPerfilMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  const [f, setF] = useState(SIN_FILTROS)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [sinCruces, setSinCruces] = useState(false)

  const entrar = (i, d) => {
    localStorage.setItem(IDENT_KEY, JSON.stringify(i))
    setIdent(i)
    setDatos(d)
  }

  // Sesión restaurada desde localStorage: no hay `datos` todavía, hay que pedirlos.
  useEffect(() => {
    if (!ident || datos) return
    consultarProfesor(ident).then(setDatos).catch(() => { localStorage.removeItem(IDENT_KEY); setIdent(null) })
      .finally(() => setValidandoSesion(false))
  }, [ident, datos])

  const cargarDisponibles = useCallback((i) => listarDisponibles(i)
    .then(r => setDisponibles(r.cursos))
    .catch(e => { setDisponibles([]); setError(e.message) }), [])

  useEffect(() => { if (ident && datos?.periodo) cargarDisponibles(ident) }, [ident, datos?.periodo, cargarDisponibles])

  const recargar = useCallback(() => {
    consultarProfesor(ident).then(setDatos).catch(() => {})
    cargarDisponibles(ident)
  }, [ident, cargarDisponibles])

  const listas = useMemo(() => {
    if (!datos) return null
    const asig = (estado) => datos.asignados.filter(c => c.verificacion === estado)
    const post = (...estados) => datos.postulaciones.filter(p => estados.includes(p.postulacion_estado))
    return {
      responder: asig('asignado'),
      aceptados: asig('aceptado'),
      revision: post('pendiente'),
      // Los cursos a los que ya se postuló están en "En revisión" o "Rechazados".
      disponibles: (disponibles || []).filter(c => !c.ya_postulado),
      rechazadosAsig: asig('rechazado'),
      rechazadosPost: post('rechazada', 'descartada'),
    }
  }, [datos, disponibles])

  // Solo cátedra acepta/rechaza y se postula; ocasional y carrera solo ven sus cursos asignados.
  const esCatedra = datos?.perfil?.es_catedra !== false
  // Al entrar: "Por responder" si hay pendientes, si no "Disponibles" (que ocasional/carrera no tiene).
  const vistaActual = vista || (listas?.responder.length || !esCatedra ? 'responder' : 'disponibles')
  // Inicio = las pestañas por estado (listado de cursos); Mi horario y Mis postulaciones son vistas aparte.
  const esInicio = !['horario', 'postulaciones'].includes(vistaActual)

  const salir = () => {
    localStorage.removeItem(IDENT_KEY)
    setIdent(null); setDatos(null); setDisponibles(null); setVista(null); setVistaPerfil(null); setF(SIN_FILTROS); setError(''); setOk('')
  }
  const hecho = (msg) => { setError(''); setOk(msg); recargar() }
  const fallo = (msg) => { setOk(''); setError(msg) }
  const cambiarVista = (v) => { setVista(v); setOk(''); setError('') }
  const abrirPerfil = (v) => setVistaPerfil(x => (x === v ? null : v))

  if (validandoSesion) {
    return <div className="asignia-publica estilo-hub"><div className="loading-box"><span className="loader"></span>Cargando tu sesión...</div></div>
  }

  if (!ident || !datos) {
    return (
      <div className="asignia-publica estilo-hub">
        <Ingreso onIngresar={entrar} />
      </div>
    )
  }

  const filtrar = (lista) => lista.filter(c => cumpleFiltros(c, f))
  const conteo = {
    responder: listas.responder,
    aceptados: listas.aceptados,
    revision: listas.revision,
    disponibles: listas.disponibles,
    rechazados: [...listas.rechazadosAsig, ...listas.rechazadosPost],
  }
  const totalPosible = horasDe(listas.aceptados) + horasDe(listas.responder) + horasDe(listas.revision)
  // Ocasional y carrera no se postulan: esas dos pestañas siempre estarían vacías.
  const vistas = esCatedra ? VISTAS : VISTAS.filter(t => !['revision', 'disponibles'].includes(t.v))

  // Filas de la vista actual (ya filtradas) para el contador de la barra de filtros.
  const filasVista = {
    responder: filtrar(listas.responder),
    aceptados: filtrar(listas.aceptados),
    revision: filtrar(listas.revision),
    disponibles: filtrar(listas.disponibles),
    rechazados: filtrar(conteo.rechazados),
    postulaciones: filtrar(datos.postulaciones),
  }[vistaActual] || []

  const todosLosCursos = [...datos.asignados, ...datos.postulaciones, ...(disponibles || [])]

  return (
    <div className="asignia-publica estilo-hub">
      <div className="asignia-publica-contenido">
        <div className="sync-page-header mc-cabecera">
          <div>
            <h2>Mi cátedra</h2>
            <p className="asignia-sub">{DESCRIPCION}</p>
          </div>
          <div className="asignia-header-acciones">
            <button className="btn-secondary" onClick={salir}><LogOut size={15} /> Salir</button>
          </div>
        </div>

        <section className="mc-bloque mc-perfil" aria-labelledby="mc-perfil-titulo">
          <h3 id="mc-perfil-titulo" className="mc-bloque-titulo">Mi perfil</h3>
          <div className="mc-perfil-cab">
            <div className="mc-perfil-id">
              <AvatarProfesor url={datos.perfil?.url_imagen_perfil} nombre={datos.nombre} tamano={72} ampliable />
              <div className="mc-perfil-datos">
                <strong className="mc-perfil-nombre">{datos.nombre || 'Profesor'}</strong>
                <span className="asignia-dato">{ident.correo.toLowerCase()}{datos.perfil?.celular ? ` · ${datos.perfil.celular}` : ''}</span>
                <ul className="mc-perfil-chips" aria-label="Datos del perfil">
                  <li>{datos.perfil?.nivel ? `${datos.perfil.nivel.nombre} · ${datos.perfil.nivel.min_horas}–${datos.perfil.nivel.max_horas} h` : 'Sin nivel académico'}</li>
                  {datos.perfil?.en_base
                    ? <ExperienciaEditable ident={ident} anios={datos.perfil?.anios_experiencia} onGuardado={recargar} />
                    : <li>{datos.perfil?.anios_experiencia != null ? `${datos.perfil.anios_experiencia} año${datos.perfil.anios_experiencia === 1 ? '' : 's'} de experiencia` : 'Experiencia sin registrar'}</li>}
                  {datos.perfil?.en_base && <TipoEstudioEditable ident={ident} tipo={datos.perfil?.tipo_estudio} onGuardado={recargar} />}
                </ul>
              </div>
            </div>
            <div className="mc-perfil-carga">
              <span className="asignia-banda-etq">Tu carga{datos.periodo ? ` ${datos.periodo}` : ''}
                {' '}<Ayuda texto="Horas semanales de tus cursos aceptados y por responder. Tu nivel académico define el rango de horas que puedes tener." /></span>
              <BarraCarga horas={datos.perfil?.horas || 0} cursos={listas.aceptados.length + listas.responder.length} nivel={datos.perfil?.nivel} alerta={datos.perfil?.alerta} />
            </div>
          </div>

          <div className="mc-tarjetas">
            <article className="mc-tarjeta mc-tarjeta-destacada" aria-labelledby="mc-t-hab">
              <header className="mc-tarjeta-cab">
                <span className="mc-tarjeta-icono" aria-hidden="true"><ListChecks size={20} /></span>
                <h4 id="mc-t-hab">Mis habilidades</h4>
                <span className="mc-tarjeta-num">{datos.perfil?.habilidades?.length || 0}</span>
              </header>
              <div className="mc-tarjeta-cuerpo">
                {datos.perfil?.habilidades?.length ? (
                  <ul className="mc-hab-chips" aria-label="Tus habilidades principales">
                    {[...datos.perfil.habilidades].sort((a, b) => (b.nivel || 0) - (a.nivel || 0)).slice(0, 4).map(h => (
                      <li key={h.id}>{h.nombre}<strong>{h.nivel ?? '—'}</strong></li>
                    ))}
                    {datos.perfil.habilidades.length > 4 && <li className="mc-hab-mas">+{datos.perfil.habilidades.length - 4}</li>}
                  </ul>
                ) : <p className="mc-tarjeta-texto">Aún no marcas habilidades. Con ellas se calculan los cursos que aplican a tu perfil.</p>}
              </div>
              <button className={`btn-primary mc-tarjeta-accion${vistaPerfil === 'habilidades' ? ' mc-accion-activa' : ''}`} onClick={() => abrirPerfil('habilidades')} aria-expanded={vistaPerfil === 'habilidades'}>
                {vistaPerfil === 'habilidades' ? <X size={17} /> : <ListChecks size={17} />} {vistaPerfil === 'habilidades' ? 'Cerrar mis habilidades' : 'Editar mis habilidades'}
              </button>
            </article>

            {perfilMobile && vistaPerfil === 'habilidades' && (
              <div className="mc-perfil-panel mc-perfil-panel-full">
                <MisHabilidades ident={ident} perfil={datos.perfil} onGuardado={recargar} />
              </div>
            )}

            <article className="mc-tarjeta" aria-labelledby="mc-t-tutor">
              <header className="mc-tarjeta-cab">
                <span className="mc-tarjeta-icono" aria-hidden="true"><Award size={20} /></span>
                <h4 id="mc-t-tutor">Tutor Virtual</h4>
              </header>
              <TutorVirtual ident={ident} />
            </article>

            <article className="mc-tarjeta" aria-labelledby="mc-t-seg">
              <header className="mc-tarjeta-cab">
                <span className="mc-tarjeta-icono" aria-hidden="true"><ClipboardCheck size={20} /></span>
                <h4 id="mc-t-seg">Mi seguimiento</h4>
              </header>
              <div className="mc-tarjeta-cuerpo">
                <p className="mc-tarjeta-texto">Seguimiento VISOR de tus cursos por periodo, de 0 a 100.</p>
              </div>
              <button className={`${vistaPerfil === 'calificacion' ? 'btn-primary mc-accion-activa' : 'btn-secondary'} mc-tarjeta-accion`} onClick={() => abrirPerfil('calificacion')} aria-expanded={vistaPerfil === 'calificacion'}>
                {vistaPerfil === 'calificacion' ? <X size={15} /> : <ClipboardCheck size={15} />} {vistaPerfil === 'calificacion' ? 'Cerrar seguimiento' : 'Ver mi seguimiento'}
              </button>
            </article>

            {perfilMobile && vistaPerfil === 'calificacion' && (
              <div className="mc-perfil-panel mc-perfil-panel-full">
                <MiCalificacion ident={ident} />
              </div>
            )}
          </div>

          {!perfilMobile && vistaPerfil && (
            <div className="mc-perfil-panel">
              {vistaPerfil === 'habilidades' && <MisHabilidades ident={ident} perfil={datos.perfil} onGuardado={recargar} />}
              {vistaPerfil === 'calificacion' && <MiCalificacion ident={ident} />}
            </div>
          )}
        </section>

        <section className="mc-bloque mc-programacion" aria-labelledby="mc-prog-titulo">
          <div className="mc-prog-cab">
            <div>
              <h3 id="mc-prog-titulo" className="mc-bloque-titulo">{datos.periodo ? `Programación ${datos.periodo}` : (esCatedra ? 'Programación y postulaciones' : 'Programación')}</h3>
              <p className="asignia-ayuda">{esCatedra
                ? 'Acepta tus cursos asignados, consulta los disponibles y sigue tus postulaciones.'
                : 'Consulta los cursos que te asignaron para este periodo y tu horario.'}</p>
            </div>
            {datos.periodo && (
              <div className="mc-prog-cifra">
                <span className="asignia-banda-etq">Si te aprueban lo pendiente
                  {' '}<Ayuda texto="Suma las horas semanales de tus cursos aceptados, los que están por responder y las postulaciones en revisión." /></span>
                <span className="asignia-banda-num">{fmtH(totalPosible)}</span>
                <span className="asignia-dato">{fmtH(horasDe(listas.aceptados) + horasDe(listas.responder))} asignadas + {fmtH(horasDe(listas.revision))} en revisión</span>
              </div>
            )}
          </div>

        {!datos.periodo && (
          <div className="mc-prog-vacia" role="status">
            <CalendarDays size={28} aria-hidden="true" />
            <p><strong>{datos.programacion_oculta ? 'La programación se está actualizando.' : 'Aún no hay programación publicada.'}</strong></p>
            <p className="asignia-ayuda">{datos.programacion_oculta ? 'Vuelve pronto: cuando esté lista verás aquí tus cursos.' : 'Cuando la publiquen verás aquí tus cursos.'} Mientras tanto puedes mantener al día tus habilidades.</p>
          </div>
        )}

        {datos.periodo && (
          <nav className="section-nav" aria-label="Programación del profesor">
            {[
              { v: 'inicio', label: 'Inicio', icono: <Home size={16} />, activo: esInicio, ir: () => cambiarVista(null), ayuda: esCatedra ? 'Tus cursos por estado: por responder, aceptados, en revisión, disponibles y rechazados.' : 'Los cursos que te asignaron para este periodo.' },
              { v: 'horario', label: 'Mi horario', icono: <CalendarDays size={16} />, activo: vistaActual === 'horario', ir: () => cambiarVista('horario'), ayuda: 'Tu horario semanal con los cursos que tienes y las postulaciones en revisión.' },
              // Ocasional y carrera no se postulan: la vista siempre estaría vacía.
              ...(esCatedra ? [{ v: 'postulaciones', label: `Mis postulaciones (${datos.postulaciones.length})`, icono: <ClipboardList size={16} />, activo: vistaActual === 'postulaciones', ir: () => cambiarVista('postulaciones'), ayuda: 'Todas tus postulaciones del periodo y en qué estado van.' }] : []),
            ].map(n => (
              <button key={n.v} type="button" className={`section-nav-tab${n.activo ? ' active' : ''}`} aria-current={n.activo ? 'page' : undefined} onClick={n.ir} title={n.ayuda}>
                {n.icono} {n.label}
              </button>
            ))}
          </nav>
        )}

        {datos.periodo && (
          <>
            {esInicio && (
            <div className="asignia-tabs-estado" role="group" aria-label="Cursos por estado">
              {vistas.map(t => (
                <button key={t.v} type="button" className={`asignia-tab-estado${vistaActual === t.v ? ' activo' : ''}`}
                  aria-pressed={vistaActual === t.v} onClick={() => cambiarVista(t.v)}
                  title={`${t.v === 'responder' && !esCatedra ? AYUDA_ASIGNADOS : AYUDA_ESTADO[t.v]} ${fmtH(horasDe(conteo[t.v]))} semanales.`}>
                  {t.v === 'responder' && !esCatedra ? 'Asignados' : t.label} <strong>{t.v === 'disponibles' && disponibles === null ? '…' : conteo[t.v].length}</strong>
                </button>
              ))}
            </div>
            )}

            {error && <div className="public-form-error" role="alert">{error}</div>}
            {ok && <div className="asignia-ok" role="status">{ok}</div>}

            {vistaActual === 'horario' && <MiHorario ident={ident} nombre={datos.nombre} />}
            {vistaActual !== 'horario' && (
              <Filtros f={f} setF={setF} cursos={todosLosCursos} total={filasVista.length}
                ocultarCruces={vistaActual === 'disponibles' ? { valor: sinCruces, set: setSinCruces } : null} />
            )}

            {vistaActual === 'responder' && (
              <PorResponder ident={ident} cursos={filasVista} aceptadas={horasDe(listas.aceptados)} puedeResponder={esCatedra} onHecho={hecho} onError={fallo} />
            )}
            {vistaActual === 'disponibles' && (disponibles === null
              ? <div className="loading-box"><span className="loader"></span>Cargando cursos disponibles...</div>
              : <Disponibles ident={ident} nombre={datos.nombre} cursos={sinCruces ? filasVista.filter(c => !c.cruce) : filasVista}
                  carga={{ horas: datos.perfil?.horas || 0, max: Number(datos.perfil?.nivel?.max_horas) || 0 }} onHecho={hecho} onError={fallo} />)}
            {vistaActual === 'aceptados' && (
              <>
                <p className="asignia-ayuda asignia-barra">{AYUDA.aceptados}</p>
                <TablaCursos filas={filasVista.map(c => ({ key: c.id, c }))} vacio="No tienes cursos aceptados con estos filtros."
                  estado={() => <CeldaEstado e={B.aceptado} />} />
              </>
            )}
            {vistaActual === 'revision' && (
              <>
                <p className="asignia-ayuda asignia-barra">{AYUDA.revision}</p>
                <TablaCursos filas={filasVista.map(p => ({ key: p.postulacion_id, c: p }))} vacio="No tienes postulaciones en revisión con estos filtros."
                  estado={() => <CeldaEstado e={B.revision} />} />
              </>
            )}
            {vistaActual === 'rechazados' && (
              <>
                <p className="asignia-ayuda asignia-barra">{AYUDA.rechazados}</p>
                <TablaCursos
                  filas={filasVista.map(c => (c.postulacion_id ? { key: `p${c.postulacion_id}`, c } : { key: `a${c.id}`, c }))}
                  vacio="No tienes cursos rechazados con estos filtros."
                  estadoTexto={({ c }) => (c.postulacion_id
                    ? (c.postulacion_estado === 'rechazada' ? 'Postulación rechazada' : 'No seleccionada')
                    : 'Rechazaste la asignación')}
                  estado={({ c }) => (c.postulacion_id
                    ? <CeldaEstado e={{ ...ESTADO_POSTULACION[c.postulacion_estado], label: c.postulacion_estado === 'rechazada' ? 'Postulación rechazada' : 'No seleccionada' }} causal={c.causal} motivo={c.motivo} />
                    : <CeldaEstado e={{ ...B.rechazado, label: 'Rechazaste la asignación' }} motivo={c.motivo_rechazo} />)} />
              </>
            )}
            {vistaActual === 'postulaciones' && (
              <>
                <p className="asignia-ayuda asignia-barra">{AYUDA.postulaciones}</p>
                <TablaCursos filas={filasVista.map(p => ({ key: p.postulacion_id, c: p }))} vacio="No tienes postulaciones con estos filtros. Revisa 'Disponibles' para postularte."
                  estadoTexto={({ c }) => ESTADO_POSTULACION[c.postulacion_estado]?.label || c.postulacion_estado || '—'}
                  estado={({ c }) => <CeldaEstado e={ESTADO_POSTULACION[c.postulacion_estado]} causal={c.causal} motivo={c.motivo} />} />
              </>
            )}
          </>
        )}
        </section>
      </div>
    </div>
  )
}
