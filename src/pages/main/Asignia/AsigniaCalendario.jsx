import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { X, Printer, Search, SlidersHorizontal, ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react'
import { obtenerCalendario } from '../../../services/asignia/obtenerCalendario'
import CalendarioSemanal from './calendario/CalendarioSemanal'
import BarraSemana from './calendario/BarraSemana'
import PanelCruces from './calendario/PanelCruces'
import MapaSemana from './calendario/MapaSemana'
import ResumenCarga from './calendario/ResumenCarga'
import DetalleSesionModal from './calendario/DetalleSesionModal'
import {
  semanasDelSemestre, lunesDe, hoyBogota, diaSemana, sumarDias, diasSinClase, diasMarcados, crucesPorSesion, rangoSemana,
  CRITERIOS, NOMBRE_CRITERIO, agruparCruces, minutos, hhmm,
} from './calendario/calendarioUtil'
import { DIAS_SEMANA, FRANJAS, franjaDe, horasDistintas } from './asigniaUtil'
import '../../../styles/main/Asignia/AsigniaCalendario.css'
import SelectBuscable from '../../../components/SelectBuscable'

const SIN_FILTROS = { q: '', profesor: '', programa: '', asignatura: '', aula: '', modalidad: '', dia: '', franja: '', horas: '' }
const alternar = (lista, v) => (lista.includes(v) ? lista.filter(x => x !== v) : [...lista, v])
const opciones = (lista, valor, etiqueta = valor) => {
  const m = new Map()
  for (const s of lista) { const v = valor(s); if (v && !m.has(v)) m.set(v, etiqueta(s)) }
  return [...m].sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'es', { numeric: true }))
}

// Pestaña "Calendario" del líder: todas las clases con filtros y cruces. Al filtrar
// por un profesor se muestran además su carga del semestre y el botón de imprimir.
export default function AsigniaCalendario({ periodo }) {
  const hoy = hoyBogota()
  // Respuestas guardadas con la clave de la consulta: si la clave no coincide, está cargando.
  const [respGeneral, setRespGeneral] = useState({ clave: null, data: null })
  const [respProfesor, setRespProfesor] = useState({ clave: null, data: null })
  const [error, setError] = useState('')
  const [f, setF] = useState(SIN_FILTROS)
  const [colorPor, setColorPor] = useState('estado')
  // Vacío = se ven todos los cruces; cada criterio que se marca es una exigencia más (Y).
  const [criterios, setCriterios] = useState([])
  const [soloCruces, setSoloCruces] = useState(false)
  const [lunes, setLunes] = useState(null)
  const [modo, setModo] = useState(() => (window.matchMedia('(max-width: 768px)').matches ? 'dia' : 'semana'))
  const [diaNum, setDiaNum] = useState(() => Math.min(diaSemana(hoy), 6))
  const [enfocado, setEnfocado] = useState(null)
  const [detalle, setDetalle] = useState(null)
  // Cruce que se está revisando: sus dos clases quedan en primer plano y el resto se atenúa.
  const [cruceVisto, setCruceVisto] = useState(null)
  const [gravedad, setGravedad] = useState('imposible')
  const [masFiltros, setMasFiltros] = useState(false)
  // Sin filtro se ve el mapa (cientos de clases no caben en bloques); esto fuerza los bloques.
  const [verBloques, setVerBloques] = useState(false)
  const refs = useRef(new Map())
  const registrar = useCallback((id, el) => { if (el) refs.current.set(id, el); else refs.current.delete(id) }, [])

  // La clave incluye qué se cruza: al cambiarlo se recalculan los cruces en el API.
  const claveGeneral = `${periodo}|${criterios}`
  useEffect(() => {
    obtenerCalendario({ periodo, criterios })
      .then(data => setRespGeneral({ clave: claveGeneral, data }))
      .catch(e => { setError(e.message); setRespGeneral({ clave: claveGeneral, data: false }) })
  }, [claveGeneral]) // eslint-disable-line react-hooks/exhaustive-deps

  const documento = f.profesor
  const claveProfesor = documento ? `${periodo}|${documento}` : null
  useEffect(() => {
    if (!claveProfesor) return
    obtenerCalendario({ periodo, documento })
      .then(data => setRespProfesor({ clave: claveProfesor, data }))
      .catch(e => setError(e.message))
  }, [claveProfesor, periodo, documento])

  // Mientras se recalculan los cruces (mismo periodo) se sigue mostrando la respuesta anterior.
  const general = respGeneral.clave?.startsWith(`${periodo}|`) ? respGeneral.data : null
  const deProfesor = claveProfesor && respProfesor.clave === claveProfesor ? respProfesor.data : null

  // Al enfocar un bloque (desde el panel de cruces) se lleva a la vista y recibe el foco.
  useEffect(() => {
    const el = enfocado && refs.current.get(enfocado)
    if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }) }
  }, [enfocado, lunes, diaNum, modo])

  const data = general
  const profesores = useMemo(() => opciones(general?.sesiones || [], s => s.profesor_documento, s => s.profesor_nombre || s.profesor_documento), [general])

  const sesiones = useMemo(() => {
    if (!data) return []
    const q = f.q.trim().toLowerCase()
    return data.sesiones.filter(s => (!q || [s.codigo, s.curso, s.grupo, s.programa, s.sede, s.aula, s.profesor_nombre, s.profesor_documento, s.profesor_correo]
      .some(v => String(v || '').toLowerCase().includes(q)))
      && (!f.profesor || s.profesor_documento === f.profesor)
      && (!f.programa || s.programa === f.programa)
      && (!f.asignatura || s.codigo === f.asignatura)
      && (!f.aula || s.aula === f.aula)
      && (!f.modalidad || s.modalidad === f.modalidad)
      && (!f.dia || s.dia === f.dia)
      && (!f.franja || franjaDe(s.inicio) === f.franja)
      && (!f.horas || String(s.horas_semana) === f.horas))
  }, [data, f])

  const visibles = useMemo(() => new Set(sesiones.map(s => s.id)), [sesiones])
  const cruces = useMemo(() => (data?.cruces || []).filter(c => c.sesiones.some(id => visibles.has(id))), [data, visibles])
  const sesionesPorId = useMemo(() => new Map([...(data?.sesiones || []), ...(data?.sesionesRelacionadas || [])].map(s => [s.id, s])), [data])
  const porSesion = useMemo(() => crucesPorSesion(cruces), [cruces])
  const grupos = useMemo(() => agruparCruces(cruces), [cruces])

  // Lo que se dibuja en el horario. Con el interruptor encendido quedan solo las
  // clases que salen en la tabla de cruces; `sesiones` no se toca para no entrar
  // en círculo (los cruces se calculan a partir de ella).
  const enCruce = useMemo(() => new Set(cruces.flatMap(c => c.sesiones)), [cruces])
  const sesionesVista = useMemo(
    () => (cruceVisto ? [...(data?.sesiones || []), ...(data?.sesionesRelacionadas || [])].filter((s, i, l) => cruceVisto.sesiones.includes(s.id) && l.findIndex(x => x.id === s.id) === i)
      : soloCruces ? sesiones.filter(s => enCruce.has(s.id)) : sesiones),
    [cruceVisto, data, soloCruces, sesiones, enCruce],
  )

  const semanas = useMemo(() => semanasDelSemestre(data?.semestre), [data])
  const sinClase = useMemo(() => diasSinClase(data?.noLaborables, data?.semanas), [data])
  const marcados = useMemo(() => diasMarcados(data?.semanas), [data])
  const lunesActual = lunes && semanas.includes(lunes) ? lunes : (semanas.includes(lunesDe(hoy)) ? lunesDe(hoy) : semanas[0] || null)

  // Salta a la primera semana (desde la actual) en que ese día sí tiene clase.
  const irACruce = (c) => {
    setCruceVisto(c)
    setGravedad(c.gravedad)
    setModo('dia')
    setDiaNum(c.diaNum)
    if (semanas.length) {
      const i0 = Math.max(semanas.indexOf(lunesActual), 0)
      const orden = [...semanas.slice(i0), ...semanas.slice(0, i0)]
      setLunes(orden.find(l => !sinClase[sumarDias(l, c.diaNum - 1)]) || lunesActual)
    }
    setEnfocado(c.sesiones.find(id => visibles.has(id)) || c.sesiones[0])
  }

  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }))
  const nExtra = ['asignatura', 'modalidad', 'dia', 'franja', 'horas'].filter(k => f[k]).length + criterios.length + (soloCruces ? 1 : 0)
  const conFiltroFuerte = Boolean(f.q.trim() || f.profesor || f.aula || f.programa || f.asignatura)
  const usaMapa = !cruceVisto && !soloCruces && !verBloques && !conFiltroFuerte
  // Cruce anterior/siguiente dentro de la misma gravedad.
  const listaGrav = grupos.filter(c => c.gravedad === cruceVisto?.gravedad)
  const iCruce = cruceVisto ? listaGrav.findIndex(c => c.id === cruceVisto.id) : -1
  const domingo = sesionesVista.filter(s => s.diaNum === 7)

  if (general === null) return <div className="loading-box"><span className="loader"></span>Cargando calendario...</div>
  if (general === false) return <div className="public-form-error" role="alert">{error}</div>

  return (
    <div className="cal-pagina">
      <PanelCruces grupos={grupos} sesionesPorId={sesionesPorId} onIr={irACruce} criterios={criterios}
        activo={cruceVisto?.id} gravedad={gravedad} onGravedad={setGravedad} />
      <h3 className="cal-seccion">Horario</h3>
      <div className="cal-herramientas">
          <div className="cal-filtros">
            <div className="filter-input-wrapper cal-buscar">
              <Search size={15} className="filter-icon" />
              <input className="filter-input" placeholder="Buscar curso, código, grupo, programa, sede, aula, profesor, documento o correo..."
                value={f.q} onChange={(e) => { set('q')(e); setEnfocado(null) }} aria-label="Buscar en el calendario" />
            </div>
            <SelectBuscable className="filter-select" value={f.profesor} onChange={(e) => { set('profesor')(e); setEnfocado(null) }} aria-label="Profesor">
              <option value="">Todos los profesores</option>
              {profesores.map(([doc, nombre]) => <option key={doc} value={doc}>{nombre}</option>)}
            </SelectBuscable>
            <SelectBuscable className="filter-select" value={f.aula} onChange={set('aula')} aria-label="Aula">
              <option value="">Todas las aulas</option>
              {opciones(general.sesiones, s => s.aula).map(([v]) => <option key={v} value={v}>{v}</option>)}
            </SelectBuscable>
            <SelectBuscable className="filter-select" value={f.programa} onChange={set('programa')} aria-label="Programa">
              <option value="">Todos los programas</option>
              {opciones(general.sesiones, s => s.programa).map(([v]) => <option key={v} value={v}>{v}</option>)}
            </SelectBuscable>
            <button type="button" className={`btn-secondary cal-mas-filtros${masFiltros ? ' activo' : ''}`} aria-expanded={masFiltros} aria-controls="cal-filtros-extra" onClick={() => setMasFiltros(v => !v)}>
              <SlidersHorizontal size={14} aria-hidden="true" /> Más filtros{nExtra ? ` (${nExtra})` : ''}
            </button>
            {Object.values(f).some(Boolean) && <button type="button" className="btn-secondary asignia-btn-fila" onClick={() => setF(SIN_FILTROS)}><X size={14} /> Limpiar</button>}
          </div>
          {masFiltros && (
          <div className="cal-filtros cal-filtros-extra" id="cal-filtros-extra">
            <SelectBuscable className="filter-select" value={f.asignatura} onChange={set('asignatura')} aria-label="Asignatura">
              <option value="">Todas las asignaturas</option>
              {opciones(general.sesiones, s => s.codigo, s => `${s.codigo}, ${s.curso}`).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </SelectBuscable>
            <SelectBuscable className="filter-select" value={f.modalidad} onChange={set('modalidad')} aria-label="Modalidad">
              <option value="">Toda modalidad</option>
              <option value="Presencial">Presencial</option>
              <option value="Virtual">Virtual</option>
            </SelectBuscable>
            <SelectBuscable className="filter-select" value={f.dia} onChange={set('dia')} aria-label="Día de la semana">
              <option value="">Todos los días</option>
              {DIAS_SEMANA.slice(0, 6).map(d => <option key={d} value={d}>{d}</option>)}
            </SelectBuscable>
            <SelectBuscable className="filter-select" value={f.franja} onChange={set('franja')} aria-label="Horario">
              <option value="">Todo el horario</option>
              {FRANJAS.map(fr => <option key={fr.v} value={fr.v}>{fr.label}</option>)}
            </SelectBuscable>
            <SelectBuscable className="filter-select" value={f.horas} onChange={set('horas')} aria-label="Horas por semana">
              <option value="">Todas las horas</option>
              {horasDistintas(general.sesiones).map(h => <option key={h} value={h}>{h} h/semana</option>)}
            </SelectBuscable>
        <label className="cal-color-por">
          Color por
          <SelectBuscable className="filter-select" value={colorPor} onChange={(e) => setColorPor(e.target.value)}>
            <option value="estado">Estado</option>
            <option value="asignatura">Asignatura</option>
            <option value="profesor">Profesor</option>
          </SelectBuscable>
        </label>
          </div>
          )}
      </div>

      {masFiltros && <div className="cal-cruzar">
        <span className="cal-cruzar-titulo" id="cal-cruzar-criterios">Cruzar por</span>
        <div className="cal-chips" role="group" aria-labelledby="cal-cruzar-criterios">
          {CRITERIOS.map(([v, t]) => (
            <label key={v} className="cal-check">
              <input type="checkbox" checked={criterios.includes(v)} onChange={() => setCriterios(x => alternar(x, v))} /> {t}
            </label>
          ))}
        </div>
        <label className="cal-check cal-solo-cruces">
          <input type="checkbox" checked={soloCruces} onChange={() => setSoloCruces(v => !v)} />
          Solo mostrar las clases con cruce
        </label>
        <span className="cal-cruzar-aviso">
          {criterios.length
            ? `Solo los cruces donde coincidan a la vez ${criterios.map(c => NOMBRE_CRITERIO[c]).join(' + ')}.`
            : 'Sin marcar nada se ven todos los cruces. Al marcar varios se exigen todos a la vez.'}
          {criterios.length > 0 && (
            <button type="button" className="cal-cruzar-limpiar" onClick={() => setCriterios([])}>Quitar criterios</button>
          )}
        </span>
      </div>}

      {error && general && <div className="public-form-error" role="alert">{error}</div>}
      {!general.semestre && (
        <p className="asignia-aviso">El semestre {general.periodo} no tiene fechas configuradas: se muestra la semana tipo, sin fechas ni festivos.</p>
      )}
      {data?.invalidas?.length > 0 && (
        <p className="asignia-aviso">{data.invalidas.length} franja(s) con horario ilegible no se dibujan: {data.invalidas.slice(0, 5).map(i => `${i.codigo} G${i.grupo} (${i.dia || '?'} "${i.hora || ''}")`).join(', ')}{data.invalidas.length > 5 ? '…' : ''}</p>
      )}
      {domingo.length > 0 && <p className="asignia-aviso">{domingo.length} clase(s) programada(s) el domingo no se muestran en el calendario.</p>}

      {!data ? (
        <div className="loading-box"><span className="loader"></span>Cargando horario...</div>
      ) : (
        <div className={`cal-pagina${documento ? ' cal-imprimible' : ''}`}>
          {documento && (
            <>
              <div className="cal-impresion-titulo">
                <h2>Horario de {profesores.find(([d]) => d === documento)?.[1] || documento}</h2>
                <p>Programación académica {data.periodo}{lunesActual ? ` · Semana del ${rangoSemana(lunesActual)}` : ' · Semana tipo'}</p>
              </div>
              <div className="cal-barra cal-no-imprimir">
                <span />
                <button type="button" className="btn-secondary" onClick={() => window.print()}><Printer size={15} /> Imprimir horario</button>
              </div>
              {deProfesor ? <ResumenCarga carga={deProfesor.carga} semestre={data.semestre} />
                : <div className="loading-box"><span className="loader"></span>Calculando la carga del profesor...</div>}
            </>
          )}
          <div className="cal-no-imprimir">
            <BarraSemana semanas={semanas} lunes={lunesActual} onLunes={setLunes} hoy={hoy}
              modo={modo} onModo={setModo} diaNum={diaNum} onDia={setDiaNum} />
          </div>
          {soloCruces && !cruceVisto && (
            <p className="asignia-aviso">
              {sesionesVista.length
                ? `Mostrando solo las ${sesionesVista.length} clase(s) con cruce. El resto del horario está oculto.`
                : 'No hay clases con cruce para mostrar. Quita el interruptor para ver el horario completo.'}
            </p>
          )}
          {cruceVisto && (
            <div className="cruce-viendo cal-no-imprimir" role="status">
              <span className="cruce-viendo-texto">
                <strong>{cruceVisto.gravedad === 'imposible' ? 'Cruce imposible' : 'Cruce que afecta a los alumnos'} {iCruce + 1} de {listaGrav.length}</strong>
                <span>{cruceVisto.dia}, se pisan {cruceVisto.inicio}–{cruceVisto.fin}. {cruceVisto.gravedad === 'imposible' ? cruceVisto.motivo : `${cruceVisto.sesiones.length} clases de ${String(cruceVisto.etiqueta || '').replaceAll(' · ', ', ')}.`}</span>
              </span>
              <span className="cruce-viendo-acciones">
                <button type="button" className="btn-icon" disabled={iCruce <= 0} onClick={() => irACruce(listaGrav[iCruce - 1])} aria-label="Cruce anterior"><ChevronLeft size={16} /></button>
                <button type="button" className="btn-icon" disabled={iCruce < 0 || iCruce >= listaGrav.length - 1} onClick={() => irACruce(listaGrav[iCruce + 1])} aria-label="Cruce siguiente"><ChevronRight size={16} /></button>
                <button type="button" className="btn-secondary" onClick={() => { setCruceVisto(null); setEnfocado(null) }}>
                  <X size={14} aria-hidden="true" /> Ver todo el horario
                </button>
              </span>
            </div>
          )}
          {usaMapa ? (
            <>
              <MapaSemana sesiones={sesionesVista} cruces={grupos} lunes={lunesActual} sinClase={sinClase}
                horaInicio={data.semestre?.hora_inicio} horaFin={data.semestre?.hora_fin} onSelect={setDetalle} porSesion={porSesion} />
              <button type="button" className="btn-secondary cal-ver-bloques cal-no-imprimir" onClick={() => setVerBloques(true)}>
                <LayoutGrid size={14} aria-hidden="true" /> Ver todas las clases en bloques
              </button>
            </>
          ) : (
          <>
          {verBloques && !conFiltroFuerte && !cruceVisto && (
            <button type="button" className="btn-secondary cal-ver-bloques cal-no-imprimir" onClick={() => setVerBloques(false)}>
              <LayoutGrid size={14} aria-hidden="true" /> Volver al mapa de la semana
            </button>
          )}
          <CalendarioSemanal sesiones={sesionesVista} cruces={cruces} lunes={lunesActual} hoy={hoy}
            sinClase={sinClase} marcados={marcados}
            horaInicio={data.semestre?.hora_inicio} horaFin={data.semestre?.hora_fin}
            colorPor={colorPor} modo={modo} diaNum={diaNum} enfocado={enfocado} franja={cruceVisto}
            onSelect={setDetalle} registrar={registrar}
            {...(cruceVisto ? {
              horaInicio: hhmm(Math.max(0, minutos(cruceVisto.inicio) - 60)),
              horaFin: hhmm(Math.min(24 * 60, minutos(cruceVisto.fin) + 60)),
              altoFranja: 40, enfocado: null,
            } : {})} />
          </>
          )}
        </div>
      )}

      {detalle && (
        <DetalleSesionModal s={detalle} cruces={porSesion.get(detalle.id)} sesionesPorId={sesionesPorId} onClose={() => setDetalle(null)} />
      )}
    </div>
  )
}
