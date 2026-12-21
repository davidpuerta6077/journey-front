import { ChevronLeft, ChevronRight } from 'lucide-react'
import { DIAS_CAL, sumarDias, diaSemana, nombreMes } from './calendarioUtil'

// Mes del semestre: cada día dice cuántas clases hay y si ese día de la semana
// tiene cruces (el horario se repite cada semana). Festivos y semanas sin clase
// se ven apagados. Clic en un día abre ese día.
export default function MesCalendario({ meses, mes, onMes, sesiones, cruces, semestre, sinClase = {}, marcados = {}, hoy, onDia }) {
  const i = meses.indexOf(mes)
  const primero = `${mes}-01`
  const inicio = sumarDias(primero, 1 - diaSemana(primero))
  const semanas = []
  for (let l = inicio; l.slice(0, 7) <= mes; l = sumarDias(l, 7)) semanas.push(l)

  const porDia = new Map(DIAS_CAL.map(d => [d.num, { n: 0, imp: 0, grp: 0 }]))
  for (const s of sesiones) if (porDia.has(s.diaNum)) porDia.get(s.diaNum).n += 1
  for (const c of cruces) if (porDia.has(c.diaNum)) porDia.get(c.diaNum)[c.gravedad === 'imposible' ? 'imp' : 'grp'] += 1

  return (
    <div className="mes">
      <div className="mes-barra">
        <button type="button" className="btn-icon cal-flecha" onClick={() => onMes(meses[i - 1])} disabled={i <= 0} aria-label="Mes anterior"><ChevronLeft size={16} /></button>
        <button type="button" className="btn-icon cal-flecha" onClick={() => onMes(meses[i + 1])} disabled={i >= meses.length - 1} aria-label="Mes siguiente"><ChevronRight size={16} /></button>
        <h3 className="cal-rango mes-titulo">{nombreMes(mes)}</h3>
      </div>
      <table className="mes-tabla">
        <thead>
          <tr>{DIAS_CAL.map(d => <th key={d.num} scope="col"><abbr title={d.nombre}>{d.corto}</abbr></th>)}</tr>
        </thead>
        <tbody>
          {semanas.map(l => (
            <tr key={l}>
              {DIAS_CAL.map(d => {
                const f = sumarDias(l, d.num - 1)
                const fuera = f.slice(0, 7) !== mes
                const enSemestre = f >= semestre.fecha_inicio && f <= semestre.fecha_fin
                const libre = sinClase[f]
                const info = porDia.get(d.num)
                const activo = !fuera && enSemestre && !libre && info.n > 0
                const cls = ['mes-dia', fuera && 'mes-fuera', !enSemestre && 'mes-sin-semestre', libre && 'mes-libre', f === hoy && 'mes-hoy',
                  activo && info.imp && 'mes-con-imposible', activo && !info.imp && info.grp && 'mes-con-grupo'].filter(Boolean).join(' ')
                if (fuera) return <td key={d.num} className={cls} aria-hidden="true" />
                return (
                  <td key={d.num} className={cls}>
                    <button type="button" disabled={!activo} onClick={() => onDia(f)}
                      aria-label={`${d.nombre} ${Number(f.slice(8))}${libre ? `, ${libre.nombre}` : activo ? `: ${info.n} clases${info.imp ? `, ${info.imp} cruces imposibles` : ''}${info.grp ? `, ${info.grp} posibles cruces de grupo` : ''}` : ''}`}>
                      <span className="mes-num">{Number(f.slice(8))}</span>
                      {libre && <span className="mes-etq">{libre.tipo === 'festivo' ? 'Festivo' : libre.nombre}</span>}
                      {!libre && marcados[f] && <span className="mes-etq mes-marcado">{marcados[f]}</span>}
                      {activo && (
                        <span className="mes-datos">
                          <span className="mes-n">{info.n}<span className="mes-largo"> clases</span></span>
                          {info.imp > 0 && <span className="mapa-marca mapa-imposible">{info.imp}<span className="mes-largo"> imposible{info.imp > 1 ? 's' : ''}</span></span>}
                          {info.grp > 0 && <span className="mapa-marca mapa-alumnos">{info.grp}<span className="mes-largo"> de grupo</span></span>}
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
      <ul className="mapa-leyenda" aria-label="Leyenda del mes">
        <li><span className="mapa-muestra mapa-con-imposible" aria-hidden="true" />Día con cruce imposible (profesor o aula)</li>
        <li><span className="mapa-muestra mapa-con-grupo" aria-hidden="true" />Día con posible cruce de grupo</li>
        <li><span className="mapa-muestra mes-muestra-libre" aria-hidden="true" />Festivo o sin clase</li>
        <li>Toca un día para ver sus clases</li>
      </ul>
    </div>
  )
}
