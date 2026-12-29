import { VINCULACIONES_SICAU } from './sicauCatalogos'

// Vinculación del profesor con los tipos de SICAU; conserva un valor anterior que no esté en la lista.
export default function SelectVinculacion({ id, value, onChange }) {
  const fuera = value && !VINCULACIONES_SICAU.some(v => v.nombre === value)
  return (
    <select id={id} value={value} onChange={onChange}>
      <option value="">Sin definir</option>
      {fuera && <option value={value}>{value}</option>}
      {VINCULACIONES_SICAU.map(v => <option key={v.id} value={v.nombre}>{v.nombre}</option>)}
    </select>
  )
}
