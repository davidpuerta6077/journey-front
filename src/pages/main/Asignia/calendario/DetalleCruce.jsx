import { UserRound, DoorOpen, CalendarDays } from 'lucide-react'
import { minutos, hhmm, NOMBRE_CRITERIO, razonDe } from './calendarioUtil'
import { ESTADOS, TONOS } from '../asigniaUtil'

const tonoDe = (s) => (s.tentativa ? TONOS.revision : ESTADOS[s.verificacion] || TONOS.disponible)

const duracion = (ini, fin) => {
  const m = minutos(fin) - minutos(ini)
  if (!(m > 0)) return ''
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`
}

// Detalle del cruce elegido: las clases como barras sobre una regla de horas del día,
// con el tramo que se pisan marcado. Debajo, a dónde ir para resolverlo.
export default function DetalleCruce({ c, sesionesPorId, onFiltrar }) {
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
          {c.dia}: se pisan <strong>{c.inicio}–{c.fin}</strong> ({duracion(c.inicio, c.fin)}), {clases.length} clases. Coinciden en {coincide}.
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
                <span className="gantt-codigo">{s.codigo}{s.grupo ? `, grupo ${s.grupo}` : ''}</span>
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

      <footer className="detalle-cruce-acciones">
        <span className="detalle-cruce-acciones-titulo">Para resolverlo, revisa:</span>
        {r.campo === 'profesor' && clases[0]?.profesor_documento && (
          <button type="button" className="btn-secondary" onClick={() => onFiltrar({ profesor: clases[0].profesor_documento })}>
            <CalendarDays size={14} aria-hidden="true" /> El horario de {clases[0].profesor_nombre}
          </button>
        )}
        {r.campo === 'aula' && clases[0]?.aula && (
          <button type="button" className="btn-secondary" onClick={() => onFiltrar({ aula: clases[0].aula })}>
            <CalendarDays size={14} aria-hidden="true" /> La ocupación del aula {clases[0].aula}
          </button>
        )}
        {r.campo === 'cohorte' && clases[0]?.programa && (
          <button type="button" className="btn-secondary" onClick={() => onFiltrar({ programa: clases[0].programa })}>
            <CalendarDays size={14} aria-hidden="true" /> El horario del programa {clases[0].programa}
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
