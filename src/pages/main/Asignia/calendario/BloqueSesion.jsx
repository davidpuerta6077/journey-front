import { AlertTriangle } from 'lucide-react'

// Tarjeta de una clase en el calendario. `color` es la clase de color (cal-c-N por
// asignatura/profesor, o cal-e-* por estado) y `estado` el texto del estado. Un cruce se indica con borde rojo,
// ícono y el texto "Cruce" (no solo con color).
export default function BloqueSesion({ s, color, estado, verEstado, cruces, style, enfocado, onClick, registrar }) {
  const enCruce = cruces?.length > 0
  const imposible = cruces?.some(c => c.gravedad === 'imposible')
  const etiqueta = [
    `${s.codigo} ${s.curso}, grupo ${s.grupo || '—'}`,
    `${s.dia} ${s.inicio} a ${s.fin}`,
    s.aula ? `aula ${s.aula}` : s.modalidad,
    s.profesor_nombre,
    estado,
    enCruce ? (imposible ? 'cruce imposible' : 'cruce que afecta a los alumnos') : '',
  ].filter(Boolean).join(', ')

  return (
    <button
      type="button"
      ref={(el) => registrar?.(s.id, el)}
      className={`cal-bloque ${color}${enCruce ? ` cal-bloque-cruce ${imposible ? 'cal-cruce-imposible' : 'cal-cruce-alumnos'}` : ''}${s.tentativa ? ' cal-bloque-tentativa' : ''}${enfocado ? ' cal-bloque-enfocado' : ''}`}
      style={style}
      onClick={() => onClick?.(s)}
      aria-label={etiqueta}
      title={etiqueta}
    >
      {enCruce && <span className="cal-bloque-alerta"><AlertTriangle size={12} aria-hidden="true" /> {imposible ? 'Cruce' : 'Cruce alumnos'}</span>}
      {verEstado && <span className="cal-bloque-estado">{estado}</span>}
      {s.tentativa && !verEstado && <span className="cal-bloque-revision">En revisión</span>}
      <strong className="cal-bloque-titulo">{s.curso}</strong>
      <span className="cal-bloque-dato cal-bloque-profesor">{s.profesor_nombre || 'Sin profesor'}</span>
      <span className="cal-bloque-dato">{s.codigo}, grupo {s.grupo || '—'}</span>
      <span className="cal-bloque-dato">{s.aula || s.modalidad}, {s.inicio}–{s.fin}</span>
    </button>
  )
}
