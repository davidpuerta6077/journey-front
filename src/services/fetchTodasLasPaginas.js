// Trae TODAS las filas de un listado paginado en el servidor, para exportar
// "todo lo que cumple el filtro" y no solo la página que se ve en pantalla.
//
// `traerPagina(page, perPage)` debe devolver { items, total } (lo mismo que
// fetchUsers / listEnrollments). La primera llamada dice cuántas hay en total y
// con eso se piden las páginas que falten, de a POR_TANDA a la vez: en serie son
// minutos con 22k registros, y todas juntas tumban el backend.
//
// TOPE_FILAS corta exportaciones imposibles (el navegador no arma un Excel de
// 100k filas sin congelarse); quien llama avisa que se exportó un recorte.
const PER_PAGE = 1000   // el máximo que acepta la API (ver controller.js)
const POR_TANDA = 4
const TOPE_FILAS = 50000

export async function fetchTodasLasPaginas(traerPagina, { tope = TOPE_FILAS } = {}) {
  const primera = await traerPagina(1, PER_PAGE)
  const total = Math.min(Number(primera.total) || 0, tope)
  const filas = [...(primera.items || [])]
  if (filas.length >= total) return { filas, total: Number(primera.total) || filas.length, recortado: false }

  const ultimaPagina = Math.ceil(total / PER_PAGE)
  for (let desde = 2; desde <= ultimaPagina; desde += POR_TANDA) {
    const tanda = []
    for (let p = desde; p < desde + POR_TANDA && p <= ultimaPagina; p++) tanda.push(p)
    const paginas = await Promise.all(tanda.map(p => traerPagina(p, PER_PAGE)))
    for (const pagina of paginas) filas.push(...(pagina.items || []))
  }

  const totalReal = Number(primera.total) || filas.length
  return { filas: filas.slice(0, tope), total: totalReal, recortado: totalReal > tope }
}
