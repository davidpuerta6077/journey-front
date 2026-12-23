import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, MessageSquareText } from 'lucide-react'

const ANCHO = 340

// Botón "Motivo" que despliega completo lo que escribió el profesor al rechazar. Es un
// popover nativo (Esc o clic fuera lo cierra): la tabla no lo recorta ni crece la fila.
export default function MotivoRechazo({ motivo, profesor }) {
  const id = useId()
  const boton = useRef(null)
  const panel = useRef(null)
  const [abierto, setAbierto] = useState(false)

  const ubicar = (e) => {
    if (e.newState !== 'open') return
    const b = boton.current.getBoundingClientRect()
    const p = panel.current
    p.style.left = `${Math.max(12, Math.min(b.left, document.documentElement.clientWidth - ANCHO - 12))}px`
    p.style.top = `${b.bottom + 6}px`
  }

  // Si no cabe debajo del botón, se abre hacia arriba. Al desplazar la página se cierra.
  useEffect(() => {
    if (!abierto) return
    const p = panel.current
    const b = boton.current.getBoundingClientRect()
    if (b.bottom + 6 + p.offsetHeight > window.innerHeight - 12) p.style.top = `${Math.max(12, b.top - 6 - p.offsetHeight)}px`
    const cerrar = (e) => { if (!p.contains(e.target)) p.hidePopover() }
    window.addEventListener('scroll', cerrar, true)
    window.addEventListener('resize', cerrar)
    return () => {
      window.removeEventListener('scroll', cerrar, true)
      window.removeEventListener('resize', cerrar)
    }
  }, [abierto])

  return (
    <>
      <button ref={boton} type="button" className="pc-motivo-boton" popoverTarget={id} aria-expanded={abierto}>
        <MessageSquareText size={15} aria-hidden="true" /> Motivo <ChevronDown size={14} className="pc-motivo-flecha" aria-hidden="true" />
      </button>
      <div ref={panel} id={id} popover="auto" className="pc-motivo" role="group" aria-label="Motivo del rechazo"
        onBeforeToggle={ubicar} onToggle={(e) => setAbierto(e.newState === 'open')}>
        <strong>Motivo del rechazo</strong>
        {profesor && <span className="pc-sec">{profesor}</span>}
        <p className={motivo ? undefined : 'pc-sec'}>{motivo || 'El profesor no escribió un motivo.'}</p>
      </div>
    </>
  )
}
