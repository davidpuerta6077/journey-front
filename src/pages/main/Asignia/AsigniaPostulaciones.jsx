import { Fragment, useState, useEffect, useMemo } from 'react'
import { Search, CheckCircle2, XCircle, X, Trash2 } from 'lucide-react'
import { listarPostulacionesPeriodo } from '../../../services/asignia/listarPostulacionesPeriodo'
import { aprobarPostulacion } from '../../../services/asignia/aprobarPostulacion'
import { borrarPostulacion } from '../../../services/asignia/borrarPostulacion'
import { alertError, confirmAccion, toastExito } from '../../../services/alerts'
import Paginacion from '../../../components/Paginacion'
import usePaginacion from '../../../components/usePaginacion'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'
import useSeleccionLote from '../../../components/useSeleccionLote'
import RechazoPostulacion from './RechazoPostulacion'
import { ESTADO_POST, horarioTexto } from './asigniaUtil'
import { VerCalificacion } from './CalificacionSidem'
import { MarcaEstado, MarcaAlerta, BarraCarga } from './PerfilProfesor'
import CeldaProfesor from './CeldaProfesor'
import SelectBuscable from '../../../components/SelectBuscable'

const fmtH = (n) => (Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(1))

// Carga del postulante en el periodo (asignado + aceptado), contra el máximo de su
// nivel (o 19 sin nivel), y cómo queda si se le asigna este curso.
function CargaPostulacion({ c }) {
  if (!c) return '—'
  return (
    <div className="asignia-celda">
      <BarraCarga horas={c.horas} cursos={c.cursos.length} nivel={c.nivel} alerta={c.alerta} />
      {c.horas_con_este != null && (
        <span className="asignia-dato">Con este curso: <strong>{fmtH(c.horas_con_este)} de {fmtH(c.max_horas)} h</strong></span>
      )}
      {c.estado === 'completa' && <span className="badge badge-error">Ya tiene la carga completa</span>}
      {c.estado === 'excede' && <span className="badge badge-error">Pasaría el máximo de {fmtH(c.max_horas)} h</span>}
      {c.otras_en_revision > 0 && (
        <span className="asignia-dato">Otras postulaciones en revisión: {fmtH(c.otras_en_revision)} h</span>
      )}
    </div>
  )
}

// "Ver cursos asignados": lo que ya tiene en el periodo, sin ir a Profesores ni a Programación.
function CursosAsignados({ cursos }) {
  if (!cursos?.length) return <span className="asignia-dato">Sin cursos asignados en el periodo</span>
  return (
    <details className="asignia-asignados">
      <summary>Ver cursos asignados ({cursos.length})</summary>
      <ul>
        {cursos.map(c => (
          <li key={c.id}>
            <span>{c.codigo} · {c.curso}</span>
            <span className="asignia-dato">
              Grupo {c.grupo || '—'} · {c.horas_semana || '—'} h/semana · {c.verificacion === 'aceptado' ? 'Aceptado' : 'Asignado, sin responder'}
            </span>
            <span className="asignia-dato">{horarioTexto(c.horario) || 'Sin horario'}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

const FILTROS_ESTADO = [
  { v: '', label: 'Todas' },
  { v: 'pendiente', label: 'En revisión', clase: ESTADO_POST.pendiente.tarjeta },
  { v: 'aprobada', label: 'Aprobadas', clase: ESTADO_POST.aprobada.tarjeta },
  { v: 'rechazada', label: 'Rechazadas', clase: ESTADO_POST.rechazada.tarjeta },
  { v: 'descartada', label: 'No seleccionadas', clase: ESTADO_POST.descartada.tarjeta },
]
const ABIERTO = ['vacio', 'postulado']

// Texto de la celda para el filtro por columna (mismo texto que muestra el badge).
const COL_GETTERS = {
  curso: p => p.curso || '—',
  programa: p => p.programa || '—',
  horario: p => [...new Set((p.horario || []).map(h => h.dia))].join(', ') || '—',
  sede: p => p.sede || '—',
  postulante: p => p.nombre || '—',
  carga: p => (p.carga?.estado === 'completa' ? 'Ya tiene la carga completa' : p.carga?.estado === 'excede' ? 'Pasaría el máximo' : 'Dentro del límite'),
  estado: p => ESTADO_POST[p.estado]?.label || p.estado || '—',
}

// Pestaña "Postulaciones": todas las postulaciones del periodo en un solo lugar,
// con filtros y (con permiso) asignar o rechazar con causal sin ir curso por curso.
export default function AsigniaPostulaciones({ periodo, puedeDecidir, onCambio }) {
  const [ver, setVer] = useState(0)
  const [resp, setResp] = useState({ clave: null, data: null })
  const clave = `${periodo}#${ver}`
  const [estado, setEstado] = useState('pendiente')
  const [busqueda, setBusqueda] = useState('')
  const [programa, setPrograma] = useState('')
  const [rechazoId, setRechazoId] = useState(null)
  const [borrando, setBorrando] = useState(false)

  useEffect(() => {
    listarPostulacionesPeriodo(periodo)
      .then(data => setResp({ clave, data }))
      .catch(e => { alertError(e.message); setResp({ clave, data: { postulaciones: [] } }) })
  }, [clave]) // eslint-disable-line react-hooks/exhaustive-deps

  const lista = useMemo(() => (resp.clave === clave ? resp.data.postulaciones : null), [resp, clave])
  const programas = useMemo(() => [...new Set((lista || []).map(p => p.programa).filter(Boolean))].sort(), [lista])
  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return (lista || []).filter(p => (!estado || p.estado === estado) && (!programa || p.programa === programa)
      && (!q || [p.nombre, p.documento, p.correo, p.codigo, p.curso].some(v => String(v || '').toLowerCase().includes(q))))
  }, [lista, estado, programa, busqueda])
  // Filtro por columna (estilo Excel) sobre lo que dejaron pasar la barra y las pestañas.
  const { filtered: porColumna, colProps, anyFilter, clearFilters } = useColumnFilters(filtradas, COL_GETTERS)
  const pag = usePaginacion(porColumna)
  // Solo las cerradas son borrables, así que la selección va sobre esas.
  const sel = useSeleccionLote(pag.visibles.filter(p => p.estado !== 'pendiente'))

  if (lista === null) return <div className="loading-box"><span className="loader"></span>Cargando postulaciones...</div>

  const recargar = () => { setVer(v => v + 1); onCambio() }
  const aprobar = async (p) => {
    const c = p.carga
    const aviso = c?.estado === 'completa'
      ? `\n\nAtención: ${p.nombre} ya tiene la carga completa (${fmtH(c.horas)} de ${fmtH(c.max_horas)} h).`
      : c?.estado === 'excede'
        ? `\n\nAtención: con este curso ${p.nombre} queda en ${fmtH(c.horas_con_este)} h y pasa el máximo de ${fmtH(c.max_horas)} h.`
        : ''
    const ok = await confirmAccion({
      title: '¿Asignar el curso?',
      text: `${p.codigo} ${p.curso} (grupo ${p.grupo || '—'}) quedará asignado y aceptado por ${p.nombre}. Las demás postulaciones de este curso se descartarán.${aviso}`,
      icon: aviso ? 'warning' : 'question',
      confirmButtonText: 'Sí, asignar',
    })
    if (!ok) return
    try {
      await aprobarPostulacion(p.id)
      toastExito('Curso asignado')
      recargar()
    } catch (e) { alertError(e.message) }
  }

  // Limpieza de una postulación ya cerrada: p. ej. una aprobada de un curso que se
  // liberó por otro lado (programación) y bloqueaba al profesor para postularse de nuevo.
  const borrar = async (p) => {
    const ok = await confirmAccion({
      title: '¿Borrar la postulación?',
      text: `Se borra la postulación de ${p.nombre} a ${p.codigo} ${p.curso} (estado actual: ${ESTADO_POST[p.estado]?.label || p.estado}). Si el curso sigue vacante, el profesor podrá postularse de nuevo.`,
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    })
    if (!ok) return
    try {
      await borrarPostulacion(p.id)
      toastExito('Postulación borrada')
      recargar()
    } catch (e) { alertError(e.message) }
  }

  // Borrado en lote de las que ya están cerradas (las pendientes se resuelven
  // aprobando o rechazando, no borrando): una llamada por postulación y una sola recarga.
  const borrarLote = async () => {
    const cuantas = sel.cuantas
    const ok = await confirmAccion({
      title: `¿Borrar ${cuantas} postulacion${cuantas !== 1 ? 'es' : ''}?`,
      text: 'Se borran las postulaciones marcadas. Si su curso sigue vacante, esos profesores podrán postularse de nuevo.',
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    })
    if (!ok) return
    setBorrando(true)
    try {
      await Promise.all(sel.ids.map(id => borrarPostulacion(id)))
      toastExito(`${cuantas} postulación${cuantas !== 1 ? 'es borradas' : ' borrada'}`)
      sel.limpiar()
      recargar()
    } catch (e) { alertError(e.message) }
    setBorrando(false)
  }

  const conteo = (v) => (v ? lista.filter(p => p.estado === v).length : lista.length)
  const columnas = puedeDecidir ? 7 : 5

  return (
    <>
      <div className="asignia-estados asignia-estados-post" role="group" aria-label="Filtrar por estado de la postulación">
        {FILTROS_ESTADO.map(f => (
          <button key={f.v} type="button" className={`asignia-estado ${f.clase || ''}${estado === f.v ? ' activo' : ''}`}
            aria-pressed={estado === f.v} onClick={() => setEstado(f.v)}>
            <span className="asignia-estado-num">{conteo(f.v)}</span><span>{f.label}</span>
          </button>
        ))}
      </div>

      <div className="filters-bar">
        <div className="filter-input-wrapper">
          <Search size={15} className="filter-icon" />
          <input className="filter-input" placeholder="Buscar profesor, documento, correo o curso..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar" />
        </div>
        <SelectBuscable className="filter-select" value={programa} onChange={(e) => setPrograma(e.target.value)} aria-label="Programa">
          <option value="">Todos los programas</option>
          {programas.map(p => <option key={p} value={p}>{p}</option>)}
        </SelectBuscable>
        {(busqueda || programa || anyFilter) && <button type="button" className="btn-secondary asignia-btn-fila" onClick={() => { setBusqueda(''); setPrograma(''); clearFilters() }}><X size={14} /> Limpiar</button>}
        {puedeDecidir && sel.hay && (
          <button type="button" className="btn-secondary asignia-btn-fila asignia-btn-peligro" onClick={borrarLote} disabled={borrando}>
            <Trash2 size={14} /> {borrando ? 'Borrando...' : `Borrar ${sel.cuantas}`}
          </button>
        )}
        <span className="results-count">{porColumna.length} postulaci{porColumna.length !== 1 ? 'ones' : 'ón'}</span>
      </div>

      <div className="table-wrapper">
        <table className="data-table asignia-tabla asignia-tabla-post">
          <colgroup>
            {puedeDecidir && <col className="pp-check" />}
            <col className="pp-curso" /><col className="pp-horario" /><col />
            <col className="pp-carga" /><col className="pp-estado" />{puedeDecidir && <col className="pp-acciones" />}
          </colgroup>
          <thead>
            <tr>
              {puedeDecidir && (
                <th className="asignia-col-check">
                  <input type="checkbox" aria-label="Seleccionar las postulaciones cerradas de la página"
                    checked={sel.todas} disabled={!sel.todas && sel.cuantas === 0 && pag.visibles.every(p => p.estado === 'pendiente')}
                    onChange={sel.toggleTodas} />
                </th>
              )}
              <th><span className="pc-th-filtros"><ColumnFilter label="Curso" {...colProps('curso')} /><ColumnFilter label="Programa" {...colProps('programa')} /></span></th>
              <th><span className="pc-th-filtros"><ColumnFilter label="Horario" {...colProps('horario')} /><ColumnFilter label="Sede" {...colProps('sede')} /></span></th>
              <th><ColumnFilter label="Postulante" {...colProps('postulante')} /></th>
              <th><ColumnFilter label="Carga horaria" {...colProps('carga')} /></th>
              <th><ColumnFilter label="Estado" {...colProps('estado')} /></th>
              {puedeDecidir && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {porColumna.length === 0 ? (
              <tr><td colSpan={columnas} className="asignia-sin-filas">No hay postulaciones con estos filtros.</td></tr>
            ) : pag.visibles.map(p => {
              const abierto = ABIERTO.includes(p.verificacion)
              return (
                <Fragment key={p.id}>
                  <tr className={sel.tiene(p.id) ? 'asignia-fila-elegida' : undefined}>
                    {puedeDecidir && (
                      <td data-label="Seleccionar" className="asignia-col-check">
                        <input type="checkbox" aria-label={`Seleccionar la postulación de ${p.nombre}`}
                          checked={sel.tiene(p.id)} onChange={() => sel.toggle(p.id)}
                          disabled={p.estado === 'pendiente'}
                          title={p.estado === 'pendiente' ? 'Una postulación en revisión se resuelve asignando o rechazando' : undefined} />
                      </td>
                    )}
                    <td data-label="Curso">
                      <div className="pc-celda">
                        <span className="pc-linea pc-codigo"><strong>{p.codigo}</strong>{p.grupo && <span>Grupo {p.grupo}</span>}{p.horas_semana && <span>{p.horas_semana} h/sem</span>}</span>
                        <span className="pc-linea pc-principal" title={p.curso}>{p.curso}</span>
                        <span className="pc-linea pc-sec" title={p.programa}>{p.programa || '—'}</span>
                      </div>
                    </td>
                    <td data-label="Horario">
                      <div className="pc-celda">
                        {p.horario?.length ? p.horario.slice(0, 3).map((h, i) => (
                          <span key={i} className="pc-linea pc-sesion" title={`${h.dia} ${h.hora}${h.aula ? `, ${h.aula}` : ''}`}>
                            <strong>{String(h.dia).slice(0, 3)}</strong><span>{String(h.hora).replace(/:00/g, '').replace(' - ', '–')}</span>{h.aula && <span className="pc-aula">{h.aula}</span>}
                          </span>
                        )) : <span className="pc-linea pc-sec">{horarioTexto(p.horario) || 'Sin horario'}</span>}
                        <span className="pc-linea pc-sec">{[p.sede, p.jornada].filter(Boolean).join(', ') || '—'}</span>
                      </div>
                    </td>
                    <td data-label="Postulante">
                      <CeldaProfesor nombre={p.nombre} documento={p.documento} correo={p.correo} coincidencia={p.coincidencia}>
                        {p.profesor_inactivo && <span className="pc-linea-libre"><MarcaAlerta grave texto="Profesor inactivo" title="No se le puede asignar: actívalo en Profesores" /></span>}
                        <span className="pc-linea pc-sec">Evaluación <strong className="pc-principal">{p.calificacion_sicau ?? 'sin registrar'}</strong></span>
                        {/* Con permiso de decidir, "Ver seguimiento" va en Acciones (la celda ya trae mucho). */}
                        {!puedeDecidir && <span className="pc-linea-libre"><VerCalificacion profesor={p} periodo={periodo} /></span>}
                        <span className="pc-linea-libre pc-sec"><CursosAsignados cursos={p.carga?.cursos} /></span>
                      </CeldaProfesor>
                    </td>
                    <td data-label="Carga horaria"><CargaPostulacion c={p.carga} /></td>
                    <td data-label="Estado">
                      <div className="asignia-celda">
                        <MarcaEstado t={ESTADO_POST[p.estado]} label={ESTADO_POST[p.estado] ? undefined : p.estado} />
                        <span className="pc-linea pc-sec" title="Fecha de postulación">{new Date(p.created_at).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' })}</span>
                        {p.causal && <span className="asignia-dato">Motivo: {p.causal}</span>}
                        {p.motivo && <span className="asignia-dato">"{p.motivo}"</span>}
                        {p.estado === 'pendiente' && !abierto && <span className="asignia-dato">El curso ya tiene profesor ({p.profesor_nombre || '—'})</span>}
                      </div>
                    </td>
                    {puedeDecidir && (
                      <td data-label="Acciones">
                        <div className="asignia-post-acciones">
                          <VerCalificacion profesor={p} periodo={periodo} />
                          {p.estado === 'pendiente' && abierto && rechazoId !== p.id ? (
                            <>
                              <button type="button" className="btn-primary asignia-btn-fila" onClick={() => aprobar(p)} disabled={p.profesor_inactivo}><CheckCircle2 size={15} /> Asignar</button>
                              <button type="button" className="btn-secondary asignia-btn-fila asignia-btn-peligro" onClick={() => setRechazoId(p.id)}><XCircle size={15} /> Rechazar</button>
                            </>
                          ) : p.estado !== 'pendiente' ? (
                            <button type="button" className="btn-secondary asignia-btn-fila asignia-btn-peligro" onClick={() => borrar(p)}
                              title="Libera al profesor para postularse de nuevo a este curso"
                              aria-label={`Borrar la postulación de ${p.nombre}`}><Trash2 size={15} /> Borrar</button>
                          ) : null}
                        </div>
                      </td>
                    )}
                  </tr>
                  {rechazoId === p.id && (
                    <tr>
                      <td colSpan={columnas}>
                        <RechazoPostulacion postulacion={p} onCancelar={() => setRechazoId(null)}
                          onHecho={() => { setRechazoId(null); recargar() }} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      <Paginacion {...pag.props} />
    </>
  )
}
