import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { DIAS_CAL, sumarDias, hhmm, minutos } from './calendarioUtil'

// Vista general sin filtro: con cientos de clases los bloques no caben, así que
// cada celda (día × hora) dice cuántas clases hay y cuántos cruces, y al hacer
// clic se listan esas clases debajo.
export default function MapaSemana({ sesiones, cruces, lunes, sinClase = {}, horaInicio = '06:00', horaFin = '22:00', onSelect, porSesion }) {
  const [celda, setCelda] = useState(null)

  const [ini, fin] = useMemo(() => {
    let a = minutos(horaInicio)
    let b = minutos(horaFin)
    for (const s of sesiones) { a = Math.min(a, s.inicioMin); b = Math.max(b, s.finMin) }
    return [Math.floor(a / 60) * 60, Math.ceil(b / 60) * 60]
  }, [sesiones, horaInicio, horaFin])

  const horas = []
  for (let m = ini; m < fin; m += 60) horas.push(m)

  const dias = DIAS_CAL.map(d => {
    const fecha = lunes ? sumarDias(lunes, d.num - 1) : null
    return { ...d, sinClase: fecha ? sinClase[fecha] : null }
  })

  const enHora = (s, d, h) => s.diaNum === d && s.inicioMin < h + 60 && s.finMin > h
  const datos = useMemo(() => {
    const m = new Map()
    let max = 0
    for (const d of DIAS_CAL) {
      for (const h of horas) {
        const clases = sesiones.filter(s => enHora(s, d.num, h))
        const cr = cruces.filter(c => c.diaNum === d.num && minutos(c.inicio) < h + 60 && minutos(c.fin) > h)
        const info = {
          clases,
          imposibles: cr.filter(c => c.gravedad === 'imposible').length,
          alumnos: cr.filter(c => c.gravedad === 'alumnos').length,
        }
        max = Math.max(max, clases.length)
        m.set(`${d.num}|${h}`, info)
      }
    }
    return { m, max }
  }, [sesiones, cruces, ini, fin]) // eslint-disable-line react-hooks/exhaustive-deps

  const nivel = (n) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / Math.max(datos.max, 1)) * 4)))
  const elegida = celda && datos.m.get(`${celda.d}|${celda.h}`)
  const diaElegido = celda && DIAS_CAL.find(d => d.num === celda.d)

  return (
    <div className="mapa">
      <p className="mapa-ayuda">
        Cada casilla dice cuántas clases hay en esa hora. Elige un profesor, un aula o un programa para ver el horario en bloques,
        o haz clic en una casilla para ver sus clases.
      </p>
      <div className="mapa-scroll">
        <table className="mapa-tabla">
          <thead>
            <tr>
              <th scope="col" className="mapa-col-hora"><span className="sr-only">Hora</span></th>
              {dias.map(d => <th key={d.num} scope="col">{d.nombre}</th>)}
            </tr>
          </thead>
          <tbody>
            {horas.map(h => (
              <tr key={h}>
                <th scope="row">{hhmm(h)}</th>
                {dias.map(d => {
                  if (d.sinClase) return <td key={d.num} className="mapa-sin-clase">{h === horas[0] ? (d.sinClase.tipo === 'festivo' ? 'Festivo' : 'Sin clase') : ''}</td>
                  const info = datos.m.get(`${d.num}|${h}`)
                  const n = info.clases.length
                  const sel = celda && celda.d === d.num && celda.h === h
                  return (
                    <td key={d.num}>
                      <button type="button" disabled={!n}
                        className={`mapa-celda mapa-n${nivel(n)}${sel ? ' mapa-sel' : ''}`}
                        aria-pressed={sel}
                        aria-label={`${d.nombre} ${hhmm(h)}: ${n} clases${info.imposibles ? `, ${info.imposibles} cruces imposibles` : ''}${info.alumnos ? `, ${info.alumnos} cruces que afectan a los alumnos` : ''}`}
                        onClick={() => setCelda(sel ? null : { d: d.num, h })}>
                        <span className="mapa-num">{n || ''}</span>
                        {(info.imposibles > 0 || info.alumnos > 0) && (
                          <span className="mapa-marcas">
                            {info.imposibles > 0 && <span className="mapa-marca mapa-imposible">{info.imposibles}</span>}
                            {info.alumnos > 0 && <span className="mapa-marca mapa-alumnos">{info.alumnos}</span>}
                          </span>
                        )}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mapa-leyenda" aria-label="Leyenda del mapa">
        <li><span className="mapa-muestra mapa-n1" aria-hidden="true" />Pocas clases</li>
        <li><span className="mapa-muestra mapa-n4" aria-hidden="true" />Muchas clases</li>
        <li><span className="mapa-marca mapa-imposible" aria-hidden="true">n</span>Cruces imposibles</li>
        <li><span className="mapa-marca mapa-alumnos" aria-hidden="true">n</span>Cruces que afectan a los alumnos</li>
      </ul>

      {elegida && (
        <section className="mapa-detalle" aria-label={`Clases del ${diaElegido.nombre} a las ${hhmm(celda.h)}`}>
          <header className="mapa-detalle-cabeza">
            <h4>{diaElegido.nombre}, {hhmm(celda.h)}–{hhmm(celda.h + 60)}: {elegida.clases.length} clases</h4>
            <button type="button" className="btn-icon" onClick={() => setCelda(null)} aria-label="Cerrar lista"><X size={16} /></button>
          </header>
          <ul className="mapa-clases">
            {[...elegida.clases].sort((a, b) => (porSesion.has(b.id) - porSesion.has(a.id)) || a.inicioMin - b.inicioMin).map(s => {
              const cr = porSesion.get(s.id) || []
              const g = cr.some(c => c.gravedad === 'imposible') ? 'imposible' : cr.length ? 'alumnos' : null
              return (
                <li key={s.id}>
                  <button type="button" className={`mapa-clase${g ? ` mapa-clase-${g}` : ''}`} onClick={() => onSelect(s)}>
                    <span className="mapa-clase-hora">{s.inicio}–{s.fin}</span>
                    <span className="mapa-clase-curso"><strong>{s.curso}</strong><span>{s.codigo}{s.grupo ? `, grupo ${s.grupo}` : ''}</span></span>
                    <span className="mapa-clase-dato">{s.profesor_nombre || 'Sin profesor'}</span>
                    <span className="mapa-clase-dato">{s.aula || s.modalidad}</span>
                    {g && <span className={`mapa-marca mapa-${g}`}>{g === 'imposible' ? 'Imposible' : 'Alumnos'}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
