import { useState } from 'react'

// Paginación en memoria para tablas que no la traían: 10 filas por defecto,
// igual que el resto del sitio. Uso: const pag = usePaginacion(filas);
// pintar pag.visibles y poner <Paginacion {...pag.props} /> debajo de la tabla.
export default function usePaginacion(filas) {
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const total = filas.length
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const actual = Math.min(page, totalPages) // si un filtro achica la lista
  return {
    visibles: filas.slice((actual - 1) * perPage, actual * perPage),
    props: { page: actual, totalPages, total, perPage, onPage: setPage, onPerPage: n => { setPerPage(n); setPage(1) } },
  }
}
