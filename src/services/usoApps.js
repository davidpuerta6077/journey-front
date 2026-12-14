import { menuItems } from '../components/sidenav/SideNavItems'

// "Herramientas frecuentes" del Home: cuenta cuántas veces cada usuario entra a cada
// aplicación del menú (primer nivel). Se guarda en este navegador (localStorage), por correo.
const CLAVE = 'bh-uso-apps'

const leer = () => {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || {} } catch { return {} }
}

const contienePath = (item, path) =>
  (item.path && item.path !== '/' && (path === item.path || path.startsWith(`${item.path}/`)))
  || !!item.children?.some(c => contienePath(c, path))

// Aplicación de primer nivel a la que pertenece una ruta interna o un enlace externo.
export function appDeRuta(pathname) {
  return menuItems.find(m => m.label !== 'Home' && contienePath(m, pathname))?.label || null
}
export function appDeEnlace(href) {
  return menuItems.find(m => m.href && m.href === href)?.label || null
}

export function registrarUso(email, app) {
  if (!email || !app) return
  const todo = leer()
  const mio = todo[email] || {}
  mio[app] = (mio[app] || 0) + 1
  todo[email] = mio
  try { localStorage.setItem(CLAVE, JSON.stringify(todo)) } catch { /* sin espacio: no se cuenta */ }
}

export function usosDe(email) {
  return (email && leer()[email]) || {}
}
