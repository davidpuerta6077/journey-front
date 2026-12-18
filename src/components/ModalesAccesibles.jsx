import { useEffect } from 'react'

// Accesibilidad de teclado para todos los modales de la app (.modal-overlay con
// su botón .modal-close), sin tocar cada uno:
// - Esc cierra el modal de arriba pulsando su botón de cerrar (así respeta lo
//   que ese botón ya hace: confirmar cambios sin guardar, bloquearse si está
//   guardando, etc.).
// - Al abrir, el foco entra al modal; Tab no se sale de él; al cerrar vuelve al
//   botón que lo abrió.
// - Pone role="dialog"/aria-modal y un nombre al botón de cerrar si les falta.
// Antes solo 2 de ~38 modales cerraban con Esc y ninguno movía el foco: quien
// usa teclado o lector de pantalla quedaba "detrás" del modal.

const FOCUSABLES = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const visibles = (raiz) => [...raiz.querySelectorAll(FOCUSABLES)].filter((el) => el.getClientRects().length > 0)
const modalDeArriba = () => {
  const abiertos = [...document.querySelectorAll('.modal-overlay')]
  return abiertos[abiertos.length - 1] || null
}
// SweetAlert maneja su propio teclado; mientras esté abierto no intervenimos.
// Un aviso corto (toast) no bloquea: Esc y Tab siguen yendo al modal de abajo.
const hayAlerta = () => !!document.querySelector('.swal2-container .swal2-popup:not(.swal2-toast)')

function prepararModal(overlay) {
  const caja = overlay.querySelector('.modal-box') || overlay.firstElementChild
  if (caja && !caja.getAttribute('role')) {
    caja.setAttribute('role', 'dialog')
    caja.setAttribute('aria-modal', 'true')
    const titulo = caja.querySelector('h1, h2, h3, h4')
    if (titulo && !caja.getAttribute('aria-labelledby') && !caja.getAttribute('aria-label')) {
      if (!titulo.id) titulo.id = `modal-titulo-${Math.random().toString(36).slice(2, 8)}`
      caja.setAttribute('aria-labelledby', titulo.id)
    }
  }
  const cerrar = overlay.querySelector('.modal-close')
  if (cerrar && !cerrar.getAttribute('aria-label')) cerrar.setAttribute('aria-label', 'Cerrar')
  // Si el propio modal ya enfocó algo (autoFocus), se respeta.
  if (!overlay.contains(document.activeElement)) {
    const destino = visibles(caja || overlay).find((el) => !el.classList.contains('modal-close')) || cerrar
    destino?.focus()
  }
}

export default function ModalesAccesibles() {
  useEffect(() => {
    const abridores = new Map()

    const observer = new MutationObserver((mutaciones) => {
      for (const m of mutaciones) {
        m.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return
          const overlays = n.matches('.modal-overlay') ? [n] : [...n.querySelectorAll('.modal-overlay')]
          overlays.forEach((o) => {
            abridores.set(o, document.activeElement)
            // Tras el render: el contenido del modal ya está en el DOM.
            requestAnimationFrame(() => prepararModal(o))
          })
        })
        m.removedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return
          for (const [o, abridor] of abridores) {
            if (n === o || n.contains(o)) {
              abridores.delete(o)
              if (abridor?.isConnected && !modalDeArriba()) abridor.focus()
            }
          }
        })
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })

    const onKeyDown = (e) => {
      const overlay = modalDeArriba()
      if (!overlay || hayAlerta()) return
      if (e.key === 'Escape') {
        // Un desplegable abierto dentro del modal se cierra primero (él maneja su Esc).
        if (e.defaultPrevented || e.target.closest?.('[aria-expanded="true"]')) return
        const cerrar = overlay.querySelector('.modal-close')
        if (!cerrar || cerrar.disabled) return
        // Se pulsa después de que el modal maneje su propio Esc (si lo tiene),
        // y solo si sigue abierto: así no se cierra dos veces.
        setTimeout(() => { if (overlay.isConnected) cerrar.click() }, 0)
        return
      }
      if (e.key === 'Tab') {
        const items = visibles(overlay)
        if (!items.length) return
        const primero = items[0], ultimo = items[items.length - 1]
        const dentro = overlay.contains(document.activeElement)
        if (e.shiftKey && (document.activeElement === primero || !dentro)) { e.preventDefault(); ultimo.focus() }
        else if (!e.shiftKey && (document.activeElement === ultimo || !dentro)) { e.preventDefault(); primero.focus() }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { observer.disconnect(); document.removeEventListener('keydown', onKeyDown) }
  }, [])

  return null
}
