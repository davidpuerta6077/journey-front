// Bloques de 2 horas del inventario de aulas ("06:00" -> "06:00 - 08:00").
export const finBloque = (b) => `${String(Number(b.slice(0, 2)) + 2).padStart(2, '0')}:00`
export const etiquetaBloque = (b) => `${b} - ${finBloque(b)}`
// "C4ta" y "C4Ta - CIUDADELA OCCIDENTE" son la misma sede (igual que en la API). Sin sede = cualquiera.
const sinTildes = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
export function mismaSede(a, b) {
  const x = sinTildes(a)
  const y = sinTildes(b)
  if (!x || !y) return true
  return x === y || x.startsWith(y) || y.startsWith(x)
}
