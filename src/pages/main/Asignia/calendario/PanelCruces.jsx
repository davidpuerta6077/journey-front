import { AlertTriangle, CheckCircle2, CalendarSearch } from 'lucide-react'
import { GRAVEDAD, NOMBRE_CRITERIO } from './calendarioUtil'

const describir = (s) => (s ? `${s.codigo} ${s.curso} (G${s.grupo || '—'})` : 'otro curso')
// Dónde queda cada clase, para que se vea de una vez qué aula y qué profesor chocan.
const donde = (s) => (s ? [s.aula ? `aula ${s.aula}` : s.modalidad, s.profesor_nombre].filter(Boolean).join(' · ') : '')

// Tabla de cruces: una fila por par de clases que se solapan, con la explicación
// concreta de dónde está el choque y en qué criterios coinciden.
export default function PanelCruces({ cruces, sesionesPorId, onIr, criterios = [] }) {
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
  const porGravedad = Object.keys(GRAVEDAD)
    .map(g => [g, cruces.filter(c => c.gravedad === g).length])
    .filter(([, n]) => n)

  return (
    <section className="cal-cruces" aria-label="Cruces de horario">
      <h3 className="cal-cruces-titulo">
        <AlertTriangle size={16} aria-hidden="true" /> {cruces.length} cruce{cruces.length > 1 ? 's' : ''}
        <span className="cal-cruces-conteo">
          {porGravedad.map(([g, n]) => `${n} ${GRAVEDAD[g].etiqueta.toLowerCase()}`).join(' · ')}
        </span>
      </h3>
      <div className="cal-cruces-tabla-scroll">
        <table className="data-table cal-cruces-tabla">
          <thead>
            <tr>
              <th scope="col">Cuándo</th>
              <th scope="col">Gravedad</th>
              <th scope="col">Qué está pasando</th>
              <th scope="col">Las dos clases</th>
              <th scope="col"><span className="sr-only">Acción</span></th>
            </tr>
          </thead>
          <tbody>
            {cruces.map(c => {
              const [a, b] = c.sesiones.map(id => sesionesPorId.get(id))
              const g = GRAVEDAD[c.gravedad] || GRAVEDAD.imposible
              return (
                <tr key={c.id}>
                  <td data-label="Cuándo">
                    <strong>{c.dia}</strong><br />{c.inicio}–{c.fin}
                  </td>
                  <td data-label="Gravedad"><span className={`badge ${g.badge}`}>{g.etiqueta}</span></td>
                  <td data-label="Qué está pasando">
                    <span className="cal-cruce-motivo">{c.motivo}</span>
                    <span className="cal-cruce-coincide">
                      Coincide en: {c.coincidencias.map(x => NOMBRE_CRITERIO[x] || x).join(', ')}
                    </span>
                  </td>
                  <td data-label="Las dos clases">
                    <span className="cal-cruce-clase">{describir(a)}<em>{donde(a)}</em></span>
                    <span className="cal-cruce-clase">{describir(b)}<em>{donde(b)}</em></span>
                  </td>
                  <td data-label="Acción">
                    <button type="button" className="btn-secondary asignia-btn-fila" onClick={() => onIr(c)}>
                      <CalendarSearch size={14} /> Ver en el horario
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
