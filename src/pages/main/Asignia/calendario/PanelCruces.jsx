import { useState } from 'react'
import { CheckCircle2, CalendarSearch, UserRound, DoorOpen, Users } from 'lucide-react'
import { GRAVEDAD, NOMBRE_CRITERIO, minutos } from './calendarioUtil'

const POR_PAGINA = 10

// Lo que choca, dicho en una línea: quién o qué está en dos lugares a la vez.
function choque(c, a) {
  if (c.coincidencias.includes('profesor')) return { Icono: UserRound, titulo: 'Mismo profesor', valor: a?.profesor_nombre || 'Profesor', campo: 'profesor' }
  if (c.coincidencias.includes('aula')) return { Icono: DoorOpen, titulo: 'Misma aula', valor: a?.aula || 'Aula', campo: 'aula' }
  return { Icono: Users, titulo: 'Mismos estudiantes', valor: String(c.etiqueta || '').replaceAll(' · ', ', '), campo: 'cohorte' }
}

const duracion = (c) => {
  const m = minutos(c.fin) - minutos(c.inicio)
  if (!(m > 0)) return ''
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`
}

// Una de las clases del cruce; el dato que choca va resaltado.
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

// Cruces por gravedad: los imposibles (una persona o un salón en dos clases) por par;
// los de alumnos agrupados por choque (tres clases a la vez = una tarjeta).
// `grupos` viene de agruparCruces.
export default function PanelCruces({ grupos, sesionesPorId, onIr, criterios = [], activo, gravedad, onGravedad }) {
  const [limite, setLimite] = useState(POR_PAGINA)

  if (!grupos.length) {
    return (
      <p className="cal-cruces-ok">
        <CheckCircle2 size={15} aria-hidden="true" />
        {criterios.length
          ? `Sin cruces que coincidan a la vez en ${criterios.map(c => NOMBRE_CRITERIO[c]).join(' + ')}.`
          : 'Sin cruces de horario.'}
      </p>
    )
  }
  const n = (g) => grupos.filter(c => c.gravedad === g).length
  const disponibles = Object.keys(GRAVEDAD).filter(g => n(g))
  const gActual = disponibles.includes(gravedad) ? gravedad : disponibles[0]
  const lista = grupos.filter(c => c.gravedad === gActual)
  const nImp = n('imposible')
  const nAlu = n('alumnos')

  return (
    <section className="cruces" aria-label="Cruces de horario">
      <header className="cruces-cabeza">
        <h3 className="cruces-titulo">
          {nImp > 0
            ? <><span className="cruces-total">{nImp}</span> {nImp === 1 ? 'cruce imposible' : 'cruces imposibles'}</>
            : <>Sin cruces imposibles</>}
          {nAlu > 0 && <span className="cruces-secundario">y {nAlu} {nAlu === 1 ? 'choque' : 'choques'} de estudiantes</span>}
        </h3>
        <div className="cruces-pestanas" role="tablist" aria-label="Gravedad del cruce">
          {disponibles.map(g => (
            <button key={g} type="button" role="tab" aria-selected={g === gActual}
              className={`cruces-pestana cruces-g-${g}${g === gActual ? ' activa' : ''}`}
              onClick={() => { onGravedad(g); setLimite(POR_PAGINA) }}>
              <span className="cruces-pestana-n">{n(g)}</span>{g === 'imposible' ? 'Imposibles' : 'De estudiantes'}
            </button>
          ))}
        </div>
      </header>
      <p className="cruces-ayuda">
        {gActual === 'imposible'
          ? 'Una persona o un salón no pueden estar en dos clases a la vez. Hay que mover una de las clases.'
          : 'Los mismos estudiantes tendrían varias clases a la vez. Si son electivas o alternativas no hay problema; si no, mueve una.'}
      </p>
      <ol className="cruces-lista" role="tabpanel">
        {lista.slice(0, limite).map(c => {
          const clases = c.sesiones.map(id => sesionesPorId.get(id))
          const ch = choque(c, clases[0])
          const coincide = c.coincidencias.map(x => (NOMBRE_CRITERIO[x] || x).toLowerCase()).join(', ')
          return (
            <li key={c.id} className={`cruce cruces-g-${c.gravedad}${activo === c.id ? ' cruce-activo' : ''}`}>
              <div className="cruce-cuando">
                <strong>{c.dia}</strong>
                <span>{c.inicio}–{c.fin}</span>
                {duracion(c) && <span className="cruce-pisan">se pisan {duracion(c)}</span>}
              </div>
              <div className="cruce-cuerpo">
                <p className="cruce-razon" title={`Coincide en ${coincide}`}>
                  <ch.Icono size={16} aria-hidden="true" />
                  <span>{ch.titulo}{clases.length > 2 ? `, ${clases.length} clases a la vez` : ''}</span>
                  {ch.valor && <strong>{ch.valor}</strong>}
                </p>
                <div className={`cruce-par${clases.length > 2 ? ' cruce-par-varios' : ''}`}>
                  {clases.map((s, i) => <Clase key={s?.id || i} s={s} campo={ch.campo} />)}
                </div>
              </div>
              <button type="button" className="btn-secondary cruce-ir" onClick={() => onIr(c)}>
                <CalendarSearch size={14} aria-hidden="true" /> Ver en el horario
              </button>
            </li>
          )
        })}
      </ol>
      {lista.length > limite && (
        <button type="button" className="btn-secondary cruces-mas" onClick={() => setLimite(x => x + POR_PAGINA)}>
          Ver {Math.min(POR_PAGINA, lista.length - limite)} más ({lista.length - limite} sin mostrar)
        </button>
      )}
    </section>
  )
}
