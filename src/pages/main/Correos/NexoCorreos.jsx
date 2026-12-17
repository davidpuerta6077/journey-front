import { useState, useEffect, useCallback, useRef } from 'react'
import { Search, Send, GraduationCap, Presentation, Inbox, MailCheck, RotateCcw } from 'lucide-react'
import Paginacion from '../../../components/Paginacion'
import SelectBuscable from '../../../components/SelectBuscable'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'
import { fetchCorreos } from '../../../services/correos/fetchCorreos'
import { fetchPeriodosCorreo } from '../../../services/correos/fetchPeriodosCorreo'
import { fetchResumenCorreos } from '../../../services/correos/fetchResumenCorreos'
import { encolarCorreos } from '../../../services/correos/encolarCorreos'
import { confirmAccion, alertError, toastExito } from '../../../services/alerts'
import '../../../styles/main/Sync/SyncUsuariosP.css'
import '../../../styles/main/Sync/SyncMatriculas.css'
import '../../../styles/main/Modulo/ModulosMatriculas.css'
import '../../../styles/main/Correos/NexoCorreos.css'

// Nexo > Correos: matrículas ya sincronizadas (curso creado en Moodle) listas
// para avisar al docente o al estudiante. "Enviar" solo deja el correo en
// cola; la API los envía por lotes en segundo plano (services/correo/
// procesarCola.js) y la pantalla se refresca mientras haya cola.
const TABS = {
  matricula_docente:    { label: 'Docentes', Icon: Presentation, persona: 'docente', personas: 'docentes' },
  matricula_estudiante: { label: 'Estudiantes', Icon: GraduationCap, persona: 'estudiante', personas: 'estudiantes' },
}

const ESTADOS = {
  sin_enviar: { label: 'Sin enviar', clase: 'badge-db' },
  pendiente:  { label: 'En cola', clase: 'badge-pending' },
  enviando:   { label: 'Enviando...', clase: 'badge-syncing' },
  enviado:    { label: 'Enviado', clase: 'badge-synced' },
  error:      { label: 'Error', clase: 'badge-error' },
}

// Texto de la celda para el filtro por columna (mismo label que muestra el badge).
const COL_GETTERS = {
  estado: r => (ESTADOS[r.envio_estado || 'sin_enviar'] || ESTADOS.sin_enviar).label,
}

const METODO = { smtp: 'SMTP', ses_claves: 'Amazon SES', ses_rol: 'Amazon SES' }

// Indicador discreto del servicio de correo: punto de color + una línea.
function EstadoServicio({ resumen, enCola }) {
  const estado = resumen.activo && resumen.configurado ? 'activo' : resumen.configurado ? 'pausa' : 'inactivo'
  const texto = {
    activo:   `Envío de correos activo${resumen.metodo ? ` · ${METODO[resumen.metodo] || resumen.metodo}` : ''}`,
    pausa:    'Envío de correos en pausa · lo que envíes queda en cola',
    inactivo: 'Envío de correos sin funcionar · falta configurar el servicio',
  }[estado]
  return (
    <div className={`correo-estado is-${estado}`} role="status">
      <span className="correo-estado-punto" aria-hidden="true" />
      <span>{texto}</span>
      {enCola > 0 && <span className="correo-estado-cola">{enCola.toLocaleString('es-CO')} en cola</span>}
    </div>
  )
}

const fecha = (v) => (v ? new Date(v).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : '—')

export default function NexoCorreos() {
  const [tipo, setTipo] = useState('matricula_docente')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [searchDebounced, setSearchDebounced] = useState('')
  const [periodo, setPeriodo] = useState('')
  const [periodos, setPeriodos] = useState([])
  // Bandejas: 'por_enviar' (sin enviar, en cola, con error) y 'enviados'.
  const [bandeja, setBandeja] = useState('por_enviar')
  const [estadoFiltro, setEstadoFiltro] = useState('por_enviar')
  const estadoEnvio = bandeja === 'enviados' ? 'enviado' : estadoFiltro
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [selected, setSelected] = useState({})
  const [resumen, setResumen] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const ultimaCarga = useRef(0)

  useEffect(() => {
    const t = setTimeout(() => { setSearchDebounced(search); setPage(1) }, 400)
    return () => clearTimeout(t)
  }, [search])

  const cargar = useCallback(async () => {
    const id = ++ultimaCarga.current
    try {
      const [lista, res] = await Promise.all([
        fetchCorreos({ tipo, search: searchDebounced, periodo, estadoEnvio, page, perPage }),
        fetchResumenCorreos(),
      ])
      if (id !== ultimaCarga.current) return
      setItems(lista.items)
      setTotal(lista.total)
      setResumen(res)
    } catch (e) {
      if (id === ultimaCarga.current) alertError(e.message)
    }
    if (id === ultimaCarga.current) setLoading(false)
  }, [tipo, searchDebounced, periodo, estadoEnvio, page, perPage])

  useEffect(() => { cargar() }, [cargar])

  useEffect(() => {
    fetchPeriodosCorreo(tipo).then(setPeriodos).catch(() => setPeriodos([]))
  }, [tipo])

  // Mientras haya correos en cola o enviándose, se refresca para ver el avance.
  const enCola = Object.values(resumen?.conteos || {}).reduce((n, c) => n + (c.pendiente || 0) + (c.enviando || 0), 0)
  useEffect(() => {
    if (!enCola) return
    const t = setInterval(cargar, 4000)
    return () => clearInterval(t)
  }, [enCola, cargar])

  // Volver a pulsar la pestaña activa no recarga (sin cambio de deps quedaría en "Cargando").
  const cambiarTipo = (t) => { if (t === tipo) return; setTipo(t); setPeriodo(''); setPage(1); setSelected({}); setLoading(true) }
  const cambiarBandeja = (b) => { if (b === bandeja) return; setBandeja(b); setEstadoFiltro('por_enviar'); setPage(1); setSelected({}); setLoading(true) }
  const enviadosCount = resumen?.conteos?.[tipo]?.enviado || 0
  // La paginación es del servidor, así que el filtro por columna refina dentro de la
  // página cargada (igual que en Módulo Matrículas/Usuarios).
  const { filtered, colProps, anyFilter, clearFilters } = useColumnFilters(items, COL_GETTERS, () => setPage(1))

  const toggle = (id) => setSelected(s => ({ ...s, [id]: !s[id] }))
  const todosPagina = filtered.length > 0 && filtered.every(r => selected[r.id])
  const togglePagina = () => {
    const next = { ...selected }
    filtered.forEach(r => { next[r.id] = !todosPagina })
    setSelected(next)
  }
  const seleccionados = Object.keys(selected).filter(k => selected[k]).map(Number)
  const info = TABS[tipo]
  const reenviar = bandeja === 'enviados'

  // soloId: reenviar una sola fila desde su botón en la bandeja Enviados.
  const enviar = async (todos, soloId) => {
    const ids = soloId ? [soloId] : seleccionados
    const cuantos = todos ? total : ids.length
    const ok = await confirmAccion({
      title: `¿${reenviar ? 'Reenviar' : 'Enviar'} el correo a ${cuantos.toLocaleString('es-CO')} ${cuantos === 1 ? info.persona : info.personas}?`,
      text: resumen?.activo
        ? 'Se envían en segundo plano, por lotes; puedes seguir trabajando y ver el avance aquí.'
        : 'El envío de correos está apagado en Configuración > Correo: quedarán en cola hasta que lo actives.',
      confirmButtonText: reenviar ? 'Sí, reenviar' : 'Sí, enviar',
    })
    if (!ok) return
    setEnviando(true)
    try {
      const r = await encolarCorreos(todos
        ? { tipo, todos: true, periodo, search: searchDebounced, estadoEnvio, reenviar }
        : { tipo, ids, reenviar })
      toastExito(r.encolados ? `${r.encolados} correo(s) en cola de envío` : 'No había correos nuevos para enviar')
      setSelected({})
      await cargar()
    } catch (e) {
      alertError(e.message)
    }
    setEnviando(false)
  }

  return (
    <div className="sync-page">
      <div className="sync-page-header">
        <h2>Correos</h2>
        {resumen && <EstadoServicio resumen={resumen} enCola={enCola} />}
      </div>
      <p className="correos-intro">
        Matrículas ya sincronizadas con Moodle, listas para avisar por correo. Se envían en segundo plano, por lotes,
        y cada matrícula lo recibe una sola vez salvo que lo reenvíes.
      </p>

      <div className="novedades-tabs" role="tablist" aria-label="Destinatarios">
        {Object.entries(TABS).map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={tipo === k} className={tipo === k ? 'active' : ''} onClick={() => cambiarTipo(k)}>
            <t.Icon size={15} aria-hidden="true" /> {t.label}
          </button>
        ))}
      </div>

      <div className="correos-bandejas" role="tablist" aria-label="Bandeja">
        <button type="button" role="tab" aria-selected={bandeja === 'por_enviar'} className={bandeja === 'por_enviar' ? 'active' : ''} onClick={() => cambiarBandeja('por_enviar')}>
          <Inbox size={15} aria-hidden="true" /> Por enviar
        </button>
        <button type="button" role="tab" aria-selected={bandeja === 'enviados'} className={bandeja === 'enviados' ? 'active' : ''} onClick={() => cambiarBandeja('enviados')}>
          <MailCheck size={15} aria-hidden="true" /> Enviados
          {enviadosCount > 0 && <span className="correos-bandeja-n">{enviadosCount.toLocaleString('es-CO')}</span>}
        </button>
      </div>

      <div className="filters-bar">
        <div className="filter-input-wrapper">
          <Search size={15} className="filter-icon" />
          <input className="filter-input" placeholder="Buscar por nombre, correo, documento, código Nexo o curso..." aria-label="Buscar"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <SelectBuscable className="filter-select" value={periodo} aria-label="Periodo" onChange={e => { setPeriodo(e.target.value); setPage(1) }}>
          <option value="">Todos los periodos</option>
          {periodos.map(p => <option key={p} value={p}>{p}</option>)}
        </SelectBuscable>
        {bandeja === 'por_enviar' && (
          <SelectBuscable className="filter-select" value={estadoFiltro} aria-label="Estado del correo" onChange={e => { setEstadoFiltro(e.target.value); setPage(1); setSelected({}) }}>
            <option value="por_enviar">Todos por enviar</option>
            <option value="sin_enviar">Sin enviar</option>
            <option value="pendiente">En cola</option>
            <option value="error">Con error</option>
          </SelectBuscable>
        )}
        {anyFilter && <button className="btn-secondary" onClick={clearFilters}>Limpiar filtros</button>}
        <span className="results-count">
          {total.toLocaleString('es-CO')} resultado{total !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="correos-acciones">
        <span className="correos-seleccion">
          {seleccionados.length > 0
            ? <>{seleccionados.length.toLocaleString('es-CO')} seleccionado{seleccionados.length !== 1 ? 's' : ''} · <button type="button" className="correos-limpiar" onClick={() => setSelected({})}>Quitar selección</button></>
            : `Elige ${info.personas} en la tabla o envía a todos los del filtro`}
        </span>
        <div className="correos-botones">
          <button className="btn-secondary" onClick={() => enviar(true)} disabled={enviando || total === 0}>
            <Send size={15} /> {reenviar ? 'Reenviar' : 'Enviar'} a todos ({total.toLocaleString('es-CO')})
          </button>
          <button className="btn-primary" onClick={() => enviar(false)} disabled={enviando || seleccionados.length === 0}>
            <Send size={15} /> {reenviar ? 'Reenviar' : 'Enviar'} a seleccionados ({seleccionados.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="loading-box"><span className="loader"></span>Cargando...</div>
      ) : (
        <>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}><input type="checkbox" aria-label="Seleccionar la página" checked={todosPagina} onChange={togglePagina} /></th>
                  <th>{info.label.slice(0, -1)}</th>
                  <th>Correo</th>
                  <th>Curso</th>
                  <th>Grupo / Periodo</th>
                  <th><ColumnFilter label="Estado del correo" {...colProps('estado')} /></th>
                  <th>{bandeja === 'enviados' ? 'Enviado el' : 'Último envío'}</th>
                  {bandeja === 'enviados' && <th aria-label="Acciones"></th>}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr><td colSpan={8} style={{ textAlign: 'center', color: '#94a3b8' }}>{bandeja === 'enviados' ? 'Todavía no se han enviado correos con este filtro.' : 'No hay correos por enviar con este filtro.'}</td></tr>
                )}
                {filtered.map(r => {
                  const est = ESTADOS[r.envio_estado || 'sin_enviar'] || ESTADOS.sin_enviar
                  return (
                    <tr key={r.id} className={selected[r.id] ? 'row-selected' : ''}>
                      <td data-label="Seleccionar"><input type="checkbox" aria-label={`Seleccionar ${r.firstname} ${r.lastname}`} checked={!!selected[r.id]} onChange={() => toggle(r.id)} /></td>
                      <td data-label={info.label.slice(0, -1)}>{`${r.firstname || ''} ${r.lastname || ''}`.trim()}<span className="asignatura-code">{r.documento || ''}</span></td>
                      <td data-label="Correo">{r.email}</td>
                      <td data-label="Curso">{r.nombre_asignatura || '-'}<span className="asignatura-code">{r.codigo_journey}</span></td>
                      <td data-label="Grupo / Periodo">{r.grupo || '-'} / {r.periodo || '-'}</td>
                      <td data-label="Estado del correo"><span className={`badge ${est.clase}`} title={r.ultimo_error || ''}>{est.label}</span></td>
                      <td data-label={bandeja === 'enviados' ? 'Enviado el' : 'Último envío'}>
                        {fecha(r.enviado_at)}
                        {bandeja === 'enviados' && r.solicitado_por && <span className="asignatura-code" title="Enviado por">por {r.solicitado_por.split('@')[0]}</span>}
                      </td>
                      {bandeja === 'enviados' && (
                        <td data-label="Acciones">
                          <button type="button" className="btn-secondary correos-reenviar" disabled={enviando || r.envio_estado === 'pendiente' || r.envio_estado === 'enviando'}
                            onClick={() => enviar(false, r.id)} aria-label={`Reenviar a ${r.firstname} ${r.lastname}`}>
                            <RotateCcw size={14} aria-hidden="true" /> Reenviar
                          </button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Paginacion page={page} totalPages={Math.max(1, Math.ceil(total / perPage))} total={total} perPage={perPage}
            onPage={setPage} onPerPage={n => { setPerPage(n); setPage(1) }} />
        </>
      )}
    </div>
  )
}
