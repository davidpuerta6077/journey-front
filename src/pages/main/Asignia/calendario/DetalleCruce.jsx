import { UserRound, DoorOpen, CalendarDays, Pencil } from 'lucide-react'
import { minutos, hhmm, NOMBRE_CRITERIO, razonDe, aulasLibres, huecosProfesor } from './calendarioUtil'
import { ESTADOS, TONOS, claveEstado } from '../asigniaUtil'

const tonoDe = (s) => (s.tentativa ? TONOS.revision : ESTADOS[claveEstado(s)] || TONOS.disponible)

// Detalle del cruce elegido: las clases como barras sobre una regla de horas del día,
// con el tramo que se pisan marcado. Debajo, opciones para mover una de las clases
// (aulas libres a esa hora y huecos de cada profesor) y a dónde ir para resolverlo.
export default function DetalleCruce({ c, sesionesPorId, onFiltrar, onEditar, todas = [], jornada }) {
  const clases = c.sesiones.map(id => sesionesPorId.get(id)).filter(Boolean)
  const r = razonDe(c, clases[0])
  const ini = Math.floor((Math.min(...clases.map(s => s.inicioMin)) - 60) / 60) * 60
  const fin = Math.ceil((Math.max(...clases.map(s => s.finMin)) + 60) / 60) * 60
  const pct = (m) => `${((m - ini) / (fin - ini)) * 100}%`
  const ancho = (a, b) => `${((b - a) / (fin - ini)) * 100}%`
  const horas = []
  for (let m = ini; m <= fin; m += 60) horas.push(m)
  const pIni = minutos(c.inicio)
  const pFin = minutos(c.fin)
  const coincide = c.coincidencias.map(x => (NOMBRE_CRITERIO[x] || x).toLowerCase()).join(', ')
  const aIni = Math.min(...clases.map(s => s.inicioMin))
  const aFin = Math.max(...clases.map(s => s.finMin))
  const sede = clases.find(s => s.sede && s.aula && s.modalidad !== 'Virtual')?.sede
  const libres = sede ? aulasLibres(todas, sede, c.diaNum, aIni, aFin) : []
  const dur = Math.min(...clases.map(s => s.finMin - s.inicioMin))
  const profes = [...new Map(clases.filter(s => s.profesor_documento).map(s => [s.profesor_documento, s])).values()].slice(0, 3)
  const jIni = minutos(jornada?.inicio || '06:00')
  const jFin = minutos(jornada?.fin || '22:00')

  return (
    <article className={`detalle-cruce cruces-g-${c.gravedad}`} aria-label={`Cruce del ${c.dia} ${c.inicio} a ${c.fin}`}>
      <header className="detalle-cruce-cabeza">
        <p className="detalle-cruce-gravedad">{c.gravedad === 'imposible' ? 'Cruce imposible' : 'Posible cruce de grupo'}</p>
        <h4 className="detalle-cruce-titulo">
          <r.Icono size={20} aria-hidden="true" />
          <span>{r.titulo}</span>
          <strong>{r.valor}</strong>
        </h4>
        <p className="detalle-cruce-cuando">
          {c.dia} <strong>{c.inicio}–{c.fin}</strong>, {clases.length} clases <span className="detalle-cruce-coinciden" title={`Coinciden en ${coincide}`}>coinciden en {coincide}</span>
        </p>
      </header>

      <div className="gantt" role="img" aria-label={`${clases.map(s => `${s.curso} de ${s.inicio} a ${s.fin}`).join('; ')}. Se pisan de ${c.inicio} a ${c.fin}.`}>
        <div className="gantt-fila gantt-regla" aria-hidden="true">
          <span className="gantt-etiqueta" />
          <div className="gantt-pista">
            {horas.map(m => <span key={m} className="gantt-hora" style={{ left: pct(m) }}>{hhmm(m)}</span>)}
          </div>
        </div>
        <div className="gantt-cuerpo">
          {clases.map((s, i) => (
            <div key={s.id} className="gantt-fila">
              <div className="gantt-etiqueta">
                <span className="gantt-codigo">
                  {s.codigo}{s.grupo ? `, grupo ${s.grupo}` : ''}
                  {onEditar && (
                    <button type="button" className="gantt-editar" onClick={() => onEditar(s.curso_id)} aria-label={`Editar ${s.curso}`}>
                      <Pencil size={12} aria-hidden="true" /> Editar
                    </button>
                  )}
                </span>
                <span className="gantt-curso" title={s.curso}>{s.curso}</span>
                <span className={`gantt-dato${r.campo === 'profesor' ? ' gantt-choca' : ''}`}><UserRound size={12} aria-hidden="true" />{s.profesor_nombre || 'Sin profesor'}</span>
                <span className={`gantt-dato${r.campo === 'aula' ? ' gantt-choca' : ''}`}><DoorOpen size={12} aria-hidden="true" />{s.aula || s.modalidad || 'Sin aula'}</span>
              </div>
              <div className="gantt-pista">
                {horas.map(m => <span key={m} className="gantt-linea" style={{ left: pct(m) }} aria-hidden="true" />)}
                <span className="gantt-franja" style={{ left: pct(pIni), width: ancho(pIni, pFin) }} aria-hidden="true">
                  {i === 0 && <span className="gantt-franja-rotulo">Se pisan {c.inicio}–{c.fin}</span>}
                </span>
                <span className={`gantt-barra ${tonoDe(s).cal}`} style={{ left: pct(s.inicioMin), width: ancho(s.inicioMin, s.finMin) }}>
                  <span>{s.inicio}–{s.fin}</span>
                  <span className="gantt-barra-estado">{tonoDe(s).label}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <section className="opciones-mover" aria-label="Opciones para mover una clase">
        {sede && (
          <div className="opciones-bloque">
            <h5>¿Qué aulas están libres el {c.dia.toLowerCase()} de {hhmm(aIni)} a {hhmm(aFin)}? <span className="opciones-sub">{sede}</span></h5>
            {libres.length ? (
              <ul className="aulas-libres">
                {libres.slice(0, 18).map(a => <li key={a}>{a}</li>)}
                {libres.length > 18 && <li className="aulas-mas">y {libres.length - 18} más</li>}
              </ul>
            ) : <p className="opciones-vacio">Ninguna libre a esa hora.</p>}
          </div>
        )}
        {profes.map(p => (
          <div key={p.profesor_documento} className="opciones-bloque">
            <h5>¿Cuándo está libre {p.profesor_nombre}?</h5>
            <ul className="semana-mini-leyenda" aria-hidden="true">
              <li><span className="semana-mini-libre" />Libre</li>
              <li><span className="semana-mini-clase" />Con clase</li>
              <li><span className="semana-mini-clase semana-mini-cruce" />Esta clase</li>
            </ul>
            <div className="semana-mini" role="img"
              aria-label={`Huecos de ${p.profesor_nombre}: ${huecosProfesor(todas, p.profesor_documento, dur, jIni, jFin).map(d => `${d.nombre} ${d.libres.map(([a, b]) => `${hhmm(a)} a ${hhmm(b)}`).join(' y ') || 'sin hueco'}`).join('; ')}`}>
              <div className="semana-mini-fila semana-mini-regla" aria-hidden="true">
                <span />
                <div className="semana-mini-pista">
                  {[jIni, (jIni + jFin) / 2, jFin].map(m => <span key={m} style={{ left: `${((m - jIni) / (jFin - jIni)) * 100}%` }}>{hhmm(Math.round(m / 60) * 60)}</span>)}
                </div>
              </div>
              {huecosProfesor(todas, p.profesor_documento, dur, jIni, jFin).map(d => (
                <div key={d.num} className={`semana-mini-fila${d.num === c.diaNum ? ' semana-mini-hoy' : ''}`} aria-hidden="true">
                  <span>{d.corto}</span>
                  <div className="semana-mini-pista">
                    {d.libres.map(([a, b]) => (
                      <span key={a} className="semana-mini-libre" style={{ left: `${((a - jIni) / (jFin - jIni)) * 100}%`, width: `${((b - a) / (jFin - jIni)) * 100}%` }}
                        title={`Libre ${hhmm(a)}–${hhmm(b)}`}>{b - a >= 180 ? `${hhmm(a).slice(0, 2)}–${hhmm(b).slice(0, 2)}` : ''}</span>
                    ))}
                    {d.ocupado.map(s => (
                      <span key={s.id} className={`semana-mini-clase${c.sesiones.includes(s.id) ? ' semana-mini-cruce' : ''}`}
                        style={{ left: `${((s.inicioMin - jIni) / (jFin - jIni)) * 100}%`, width: `${((s.finMin - s.inicioMin) / (jFin - jIni)) * 100}%` }}
                        title={`${s.curso} ${s.inicio}–${s.fin}`} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <footer className="detalle-cruce-acciones">
        <span className="detalle-cruce-acciones-titulo">Ver horario de</span>
        {r.campo === 'profesor' && clases[0]?.profesor_documento && (
          <button type="button" className="btn-secondary" onClick={() => onFiltrar({ profesor: clases[0].profesor_documento })}>
            <CalendarDays size={14} aria-hidden="true" /> {clases[0].profesor_nombre}
          </button>
        )}
        {r.campo === 'aula' && clases[0]?.aula && (
          <button type="button" className="btn-secondary" onClick={() => onFiltrar({ aula: clases[0].aula })}>
            <CalendarDays size={14} aria-hidden="true" /> Aula {clases[0].aula}
          </button>
        )}
        {r.campo === 'cohorte' && clases[0]?.programa && (
          <button type="button" className="btn-secondary" onClick={() => onFiltrar({ programa: clases[0].programa })}>
            <CalendarDays size={14} aria-hidden="true" /> {clases[0].programa}
          </button>
        )}
        {r.campo !== 'profesor' && [...new Map(clases.filter(s => s.profesor_documento).map(s => [s.profesor_documento, s])).values()].slice(0, 3).map(s => (
          <button key={s.id} type="button" className="btn-secondary" onClick={() => onFiltrar({ profesor: s.profesor_documento })}>
            <UserRound size={14} aria-hidden="true" /> {s.profesor_nombre}
          </button>
        ))}
      </footer>
    </article>
  )
}
