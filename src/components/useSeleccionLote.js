import { useMemo, useState } from 'react'

// Selección con checkbox para borrar varios registros de una tabla.
// `filas` = las filas visibles (ya filtradas/paginadas): lo marcado que desaparece
// de la lista deja de contar, así no se borra algo que el usuario ya no ve.
// Uso: const sel = useSeleccionLote(filtradas)
//      <input type="checkbox" checked={sel.todas} onChange={sel.toggleTodas} />
//      <input type="checkbox" checked={sel.tiene(r.id)} onChange={() => sel.toggle(r.id)} />
export default function useSeleccionLote(filas, idDe = (f) => f.id) {
  const [marcados, setMarcados] = useState([])

  const ids = useMemo(() => {
    const presentes = new Set(filas.map(idDe))
    return marcados.filter(id => presentes.has(id))
  }, [filas, marcados]) // eslint-disable-line react-hooks/exhaustive-deps

  const elegidos = useMemo(() => new Set(ids), [ids])

  const toggle = (id) => setMarcados(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  const todas = filas.length > 0 && ids.length === filas.length
  const toggleTodas = () => setMarcados(todas ? [] : filas.map(idDe))

  return {
    ids,
    cuantas: ids.length,
    hay: ids.length > 0,
    todas,
    tiene: (id) => elegidos.has(id),
    toggle,
    toggleTodas,
    limpiar: () => setMarcados([]),
    // Las filas marcadas, por si hace falta el registro completo (nombres, avisos).
    filas: filas.filter(f => elegidos.has(idDe(f))),
  }
}
