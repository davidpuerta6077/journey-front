import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { GRAVEDAD, NOMBRE_CRITERIO, razonDe } from './calendarioUtil'
import DetalleCruce from './DetalleCruce'

const POR_PAGINA = 12
const DIA_CORTO = { Lunes: 'Lun', Martes: 'Mar', 'Miércoles': 'Mié', Jueves: 'Jue', Viernes: 'Vie', 'Sábado': 'Sáb', Domingo: 'Dom' }

// Revisión de cruces: a la izquierda la lista (por gravedad), a la derecha el cruce
// elegido dibujado sobre la regla de horas. `grupos` viene de agruparCruces.
export default function PanelCruces({ grupos, sesionesPorId, criterios = [], gravedad, onGravedad, seleccion, onSeleccion, onFiltrar, onEditar, todas, jornada }) {
  const [limite, setLimite] = useState(POR_PAGINA)

  if (!grupos.length) {
    return (
      <p className="cal-cruces-ok">
        <CheckCircle2 size={15} aria-hidden="true" />
        {criterios.length
          ? `Sin cruces que coincidan a la vez en ${criterios.map(c => NOMBRE_CRITERIO[c]).join(' + ')}.`
          : 'Sin cruces de horario con estos filtros.'}
      </p>
    )
  }
  const n = (g) => grupos.filter(c => c.gravedad === g).length
  const disponibles = Object.keys(GRAVEDAD).filter(g => n(g))
  const gActual = disponibles.includes(gravedad) ? gravedad : disponibles[0]
  const lista = grupos.filter(c => c.gravedad === gActual)
  const elegido = lista.find(c => c.id === seleccion) || lista[0]

  return (
    <section className="cruces" aria-labelledby="cruces-titulo">
      <header className="cruces-cabeza">
        <h3 className="cruces-titulo" id="cruces-titulo">Cruces de horario</h3>
        <div className="cruces-pestanas" role="tablist" aria-label="Gravedad del cruce">
          {disponibles.map(g => (
            <button key={g} type="button" role="tab" aria-selected={g === gActual}
              className={`cruces-pestana cruces-g-${g}${g === gActual ? ' activa' : ''}`}
              onClick={() => { onGravedad(g); setLimite(POR_PAGINA) }}>
              <span className="cruces-pestana-n">{n(g)}</span>{GRAVEDAD[g].etiqueta}
            </button>
          ))}
        </div>
      </header>
      <p className="cruces-ayuda">
        {gActual === 'imposible'
          ? 'Un profesor o un salón no pueden estar en dos clases a la vez. Hay que mover una.'
          : 'El mismo grupo (programa, nivel, jornada y agrupamiento) tiene dos clases a la misma hora. Si una es electiva, está bien.'}
      </p>

      <div className="cruces-revision">
        <div className="cruces-indice">
          <ol className="cruces-lista" role="tabpanel" aria-label={GRAVEDAD[gActual].etiqueta}>
            {lista.slice(0, limite).map(c => {
              const clases = c.sesiones.map(id => sesionesPorId.get(id)).filter(Boolean)
              const r = razonDe(c, clases[0])
              const activo = c.id === elegido.id
              return (
                <li key={c.id}>
                  <button type="button" className={`cruce-item cruces-g-${c.gravedad}${activo ? ' activo' : ''}`}
                    aria-current={activo ? 'true' : undefined} onClick={() => onSeleccion(c.id)}>
                    <span className="cruce-item-cuando"><strong>{DIA_CORTO[c.dia] || c.dia}</strong>{c.inicio}–{c.fin}</span>
                    <span className="cruce-item-cuerpo">
                      <span className="cruce-item-razon"><r.Icono size={14} aria-hidden="true" />{r.titulo}: <strong>{r.valor}</strong></span>
                      <span className="cruce-item-clases">{clases.map(s => s.curso).join(clases.length > 2 ? ', ' : ' y ')}</span>
                    </span>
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
        </div>
        <DetalleCruce key={elegido.id} c={elegido} sesionesPorId={sesionesPorId} onFiltrar={onFiltrar} onEditar={onEditar} todas={todas} jornada={jornada} />
      </div>
    </section>
  )
}
