// Bloques de 2 horas del inventario de aulas ("06:00" -> "06:00 - 08:00").
export const finBloque = (b) => `${String(Number(b.slice(0, 2)) + 2).padStart(2, '0')}:00`
export const etiquetaBloque = (b) => `${b} - ${finBloque(b)}`
