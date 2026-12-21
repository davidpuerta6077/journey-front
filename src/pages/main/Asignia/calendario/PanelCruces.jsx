import { useState } from 'react'
import { CheckCircle2, CalendarSearch, UserRound, DoorOpen, Users, Clock } from 'lucide-react'
import { GRAVEDAD, NOMBRE_CRITERIO, minutos } from './calendarioUtil'

const POR_PAGINA = 20

// Lo que choca, dicho en una línea: quién o qué está en dos lugares a la vez.
function choque(c, a) {
  if (c.coincidencias.includes('profesor')) return { Icono: UserRound, titulo: 'Mismo profesor', valor: a?.profesor_nombre || 'Profesor', campo: 'profesor' }
  if (c.coincidencias.includes('aula')) return { Icono: DoorOpen, titulo: 'Misma aula', valor: a?.aula || 'Aula', campo: 'aula' }
  return { Icono: Users, titulo: 'Mismos estudiantes', valor: [a?.programa, a?.jornada].filter(Boolean).join(', '), campo: 'cohorte' }
}

const duracion = (c) => {
  const m = minutos(c.fin) - minutos(c.inicio)
  if (!(m > 0)) return ''
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`
}

// Una de las dos clases del cruce; el dato que choca va resaltado.
function Clase({ s, campo }) {
  if (!s) return <div className="cruce-clase"><span className="cruce-clase-curso">Otro curso</span></div>
  return (
    <div className="cruce-clase">
      <span className="cruce-clase-codigo">{s.codigo}{s.grupo ? `, grupo ${s.grupo}` : ''}</span>
      <span className="cruce-clase-curso" title={s.curso}>{s.curso}</span>
      <span className={`cruce-clase-dato${campo === 'profesor' ? ' cruce-choca' : ''}`}>
        <UserRound size={13} aria-hidden="true" />{s.profesor_nombre || 'Sin profesor'}
      </span>
      <span className={`cruce-clase-dato${campo === 'aula' ? ' cruce-choca' : ''}`}>
        <DoorOpen size={13} aria-hidden="true" />{s.aula || s.modalidad || 'Sin aula'}, {s.inicio}–{s.fin}
      </span>
    </div>
  )
}

// Cruces agrupados por gravedad: primero los imposibles (una persona o un salón en
// dos clases), luego los que afectan a los alumnos. Cada cruce pone las dos clases
// lado a lado con lo que choca resaltado.
export default function PanelCruces({ cruces, sesionesPorId, onIr, criterios = [], enfocado }) {
  const grupos = Object.keys(GRAVEDAD).map(g => [g, cruces.filter(c => c.gravedad === g)]).filter(([, l]) => l.length)
  const [elegido, setElegido] = useState(null)
  const [limite, setLimite] = useState(POR_PAGINA)

  if (!cruces.length) {
    return (
      <p className="cal-cruces-ok">
        <CheckCircle2 size={15} aria-hidden="true" />
        {criterios.length
          ? `Sin cruces que coincidan a la vez en ${criterios.map(c => NOMBRE_CRITERIO[c]).join(' + ')}.`
          : 'Sin cruces de horario.'}
      </p>
    )
  }
  const actual = grupos.find(([g]) => g === elegido) || grupos[0]
  const [gActual, lista] = actual

  return (
    <section className="cruces" aria-label="Cruces de horario">
      <header className="cruces-cabeza">
        <h3 className="cruces-titulo"><span className="cruces-total">{cruces.length}</span> {cruces.length === 1 ? 'cruce de horario' : 'cruces de horario'}</h3>
        <div className="cruces-pestanas" role="tablist" aria-label="Gravedad del cruce">
          {grupos.map(([g, l]) => (
            <button key={g} type="button" role="tab" aria-selected={g === gActual}
              className={`cruces-pestana cruces-g-${g}${g === gActual ? ' activa' : ''}`}
              onClick={() => { setElegido(g); setLimite(POR_PAGINA) }}>
              <span className="cruces-pestana-n">{l.length}</span>{GRAVEDAD[g].etiqueta}
            </button>
          ))}
        </div>
      </header>
      <p className="cruces-ayuda">
        {gActual === 'imposible'
          ? 'Una persona o un salón no pueden estar en dos clases a la vez: hay que mover una de las dos.'
          : 'Los mismos estudiantes tendrían dos clases a la vez. Revisa si son alternativas o si hay que mover una.'}
      </p>
      <ol className="cruces-lista" role="tabpanel">
        {lista.slice(0, limite).map(c => {
          const [a, b] = c.sesiones.map(id => sesionesPorId.get(id))
          const ch = choque(c, a)
          const activo = enfocado && c.sesiones.includes(enfocado)
          return (
            <li key={c.id} className={`cruce cruces-g-${c.gravedad}${activo ? ' cruce-activo' : ''}`}>
              <div className="cruce-cuando">
                <strong>{c.dia}</strong>
                <span>{c.inicio}–{c.fin}</span>
                {duracion(c) && <span className="cruce-pisan"><Clock size={12} aria-hidden="true" />se pisan {duracion(c)}</span>}
              </div>
              <div className="cruce-cuerpo">
                <p className="cruce-razon">
                  <ch.Icono size={16} aria-hidden="true" />
                  <span>{ch.titulo}</span>
                  {ch.valor && <strong>{ch.valor}</strong>}
                </p>
                <div className="cruce-par">
                  <Clase s={a} campo={ch.campo} />
                  <span className="cruce-vs" aria-hidden="true">y</span>
                  <Clase s={b} campo={ch.campo} />
                </div>
                <p className="cruce-motivo">{c.motivo} Coincide en {c.coincidencias.map(x => (NOMBRE_CRITERIO[x] || x).toLowerCase()).join(', ')}.</p>
              </div>
              <button type="button" className="btn-secondary cruce-ir" onClick={() => onIr(c)}>
                <CalendarSearch size={14} aria-hidden="true" /> Ver en el horario
              </button>
            </li>
          )
        })}
      </ol>
      {lista.length > limite && (
        <button type="button" className="btn-secondary cruces-mas" onClick={() => setLimite(n => n + POR_PAGINA)}>
          Ver {Math.min(POR_PAGINA, lista.length - limite)} más de {lista.length - limite} restantes
        </button>
      )}
    </section>
  )
}
