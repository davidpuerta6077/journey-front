import Swal from 'sweetalert2'
import '../styles/global/Alerts.css'

// Alertas centralizadas (SweetAlert2), en español, con el lenguaje visual de
// Bravo Hub (estilos en src/styles/global/Alerts.css): diálogo de esquinas
// rectas alineado a la izquierda como los .modal-box, ícono pequeño y quieto
// en un bloque teñido (el mismo recurso que el bloque de ícono de los botones)
// y botones con la identidad de .btn-primary/.btn-secondary.
// Antes usaba el aspecto de fábrica de SweetAlert (ícono animado de 88px,
// "Oops...", "OK"), que se leía como plantilla.

// Trazos de lucide (mismo set que el resto de la app), 24x24 stroke 2.
const TRAZOS = {
  aviso: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  pregunta: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  borrar: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  error: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  exito: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  editar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
}
const icono = (tipo) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[tipo]}</svg>`

// tono = color del bloque del ícono (ver .bh-alert-icon--* en Alerts.css).
const dialogo = (tono, extra = {}) => Swal.mixin({
  buttonsStyling: false,
  reverseButtons: true,
  showClass: { popup: 'bh-alert-entra', backdrop: 'swal2-backdrop-show', icon: '' },
  hideClass: { popup: 'bh-alert-sale', backdrop: 'swal2-backdrop-hide', icon: '' },
  customClass: {
    container: 'bh-alert-fondo',
    popup: 'bh-alert',
    icon: `bh-alert-icon bh-alert-icon--${tono}`,
    title: 'bh-alert-title',
    htmlContainer: 'bh-alert-text',
    input: 'bh-alert-input',
    validationMessage: 'bh-alert-validacion',
    actions: 'bh-alert-actions',
    confirmButton: extra.peligro ? 'swal-btn-primary swal-btn-peligro' : 'swal-btn-primary',
    cancelButton: 'swal-btn-secondary',
    denyButton: 'swal-btn-secondary',
  },
})

const conEstiloApp = dialogo('info')
const conEstiloEliminar = dialogo('peligro', { peligro: true })
const conEstiloError = dialogo('peligro')
const conEstiloExito = dialogo('exito')

// Ícono propio: iconHtml reemplaza el dibujo animado de Swal por el trazo lucide.
const conIcono = (tipo) => ({ icon: 'info', iconHtml: icono(tipo) })
const TIPO_POR_ICONO = { warning: 'aviso', question: 'pregunta', error: 'error', success: 'exito', info: 'pregunta' }

// Confirmación genérica: reemplaza los confirm() nativos. Devuelve true/false.
// Úsala antes de aplicar algo que el usuario debería pensar dos veces.
export async function confirmAccion({
  title = '¿Continuar?',
  text = '',
  icon = 'warning',
  confirmButtonText = 'Sí, continuar',
  cancelButtonText = 'Cancelar',
} = {}) {
  const tono = icon === 'question' || icon === 'info' ? conEstiloApp : dialogo('aviso')
  const result = await tono.fire({
    title, text,
    ...conIcono(TIPO_POR_ICONO[icon] || 'aviso'),
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText,
  })
  return result.isConfirmed
}

// Pide un texto corto (ej. el nombre de una página). Devuelve el texto sin
// espacios sobrantes, o null si se cancela.
export async function pedirTexto({
  title,
  inputValue = '',
  confirmButtonText = 'Guardar',
  maxLength = 150,
  vacio = 'Escribe un nombre',
} = {}) {
  const result = await conEstiloApp.fire({
    title,
    ...conIcono('editar'),
    input: 'text',
    inputValue,
    inputAttributes: { maxlength: String(maxLength), 'aria-label': title },
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: 'Cancelar',
    inputValidator: (v) => (!v || !v.trim() ? vacio : undefined),
  })
  return result.isConfirmed ? result.value.trim() : null
}

// Confirmación de eliminar/quitar algo: botón de la acción en rojo (es lo
// destructivo) y Cancelar neutro. Antes era al revés (Cancelar rojo,
// eliminar verde), lo que invitaba a pulsar el botón equivocado.
export async function confirmEliminar({
  title = '¿Eliminar este elemento?',
  text = '',
  confirmButtonText = 'Sí, eliminar',
  cancelButtonText = 'Cancelar',
} = {}) {
  const result = await conEstiloEliminar.fire({
    title, text,
    ...conIcono('borrar'),
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText,
    focusCancel: true,
  })
  return result.isConfirmed
}

// Diálogo de guardar con 3 salidas (Guardar / No guardar / Cancelar), para
// modales que se cierran con cambios sin guardar. Devuelve 'save', 'discard'
// o 'cancel'.
export async function confirmGuardarCambios({
  title = '¿Guardar los cambios?',
  text = 'Si sales sin guardar, se pierde lo que modificaste.',
} = {}) {
  const result = await conEstiloApp.fire({
    title, text,
    ...conIcono('editar'),
    showDenyButton: true,
    showCancelButton: true,
    confirmButtonText: 'Guardar',
    denyButtonText: 'No guardar',
    cancelButtonText: 'Seguir editando',
  })
  if (result.isConfirmed) return 'save'
  if (result.isDenied) return 'discard'
  return 'cancel'
}

// Alerta de error bloqueante: reemplaza los alert() de error.
export function alertError(text, footer) {
  return conEstiloError.fire({
    title: 'No se pudo completar',
    text,
    ...conIcono('error'),
    confirmButtonText: 'Entendido',
    ...(footer ? { footer } : {}),
  })
}

// Alerta de éxito bloqueante (algo se creó/guardó y vale la pena confirmarlo
// con el usuario antes de seguir).
export function alertExito(title = 'Listo', text = '') {
  return conEstiloExito.fire({ title, text, ...conIcono('exito'), confirmButtonText: 'Continuar' })
}

// Aviso no bloqueante (acciones rápidas que no necesitan confirmación):
// una línea arriba a la derecha, bajo la barra superior, sin oscurecer la
// pantalla. Se queda mientras el puntero esté encima.
export function toastExito(title = 'Hecho') {
  return Swal.fire({
    toast: true,
    position: 'top-end',
    iconHtml: icono('exito'),
    icon: 'success',
    title,
    showConfirmButton: false,
    timer: 2600,
    showClass: { popup: 'bh-toast-entra', icon: '' },
    hideClass: { popup: 'bh-toast-sale', icon: '' },
    customClass: { container: 'bh-toast-fondo', popup: 'bh-toast', icon: 'bh-toast-icon', title: 'bh-toast-title' },
    didOpen: (el) => {
      el.addEventListener('mouseenter', Swal.stopTimer)
      el.addEventListener('mouseleave', Swal.resumeTimer)
    },
  })
}
