import { Children, Fragment, isValidElement, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import '../styles/components/selectBuscable.css'

// Reemplazo de <select> para los filtros: mismo uso (hijos <option> y
// onChange(e) con e.target.value), pero al abrirlo trae un buscador arriba
// de la lista. Así se cambia un <select className="filter-select"> por
// <SelectBuscable className="filter-select"> sin tocar sus handlers.

const textoDe = (nodo) => {
  if (nodo === null || nodo === undefined || typeof nodo === 'boolean') return ''
  if (typeof nodo === 'string' || typeof nodo === 'number') return String(nodo)
  if (Array.isArray(nodo)) return nodo.map(textoDe).join('')
  if (isValidElement(nodo)) return textoDe(nodo.props.children)
  return ''
}

// Recorre los hijos quedándose solo con los <option>, y le guarda a cada uno
// la etiqueta del <optgroup> que lo contiene para pintar los encabezados.
const recolectar = (children, grupo = null) => Children.toArray(children).flatMap(hijo => {
  if (!isValidElement(hijo)) return []
  if (hijo.type === Fragment) return recolectar(hijo.props.children, grupo)
  if (hijo.type === 'optgroup') return recolectar(hijo.props.children, hijo.props.label || null)
  if (hijo.type !== 'option') return []
  const label = textoDe(hijo.props.children)
  return [{ value: String(hijo.props.value ?? label), label, disabled: !!hijo.props.disabled, grupo }]
})

const normalizar = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function SelectBuscable({ value, onChange, children, className = '', name, id, disabled, required, title, style, 'aria-label': ariaLabel, 'aria-invalid': ariaInvalid }) {
  const [abierto, setAbierto] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [activo, setActivo] = useState(0)
  const raiz = useRef(null)
  const buscador = useRef(null)
  const listaId = useId()

  const opciones = useMemo(() => recolectar(children), [children])

  const visibles = useMemo(() => {
    const q = normalizar(busqueda.trim())
    return q ? opciones.filter(o => normalizar(`${o.label} ${o.grupo || ''}`).includes(q)) : opciones
  }, [opciones, busqueda])

  const actual = opciones.find(o => o.value === String(value ?? '')) || opciones[0]

  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => { if (!raiz.current?.contains(e.target)) setAbierto(false) }
    document.addEventListener('mousedown', fuera)
    return () => document.removeEventListener('mousedown', fuera)
  }, [abierto])

  const abrir = () => {
    if (disabled) return
    setBusqueda('')
    setActivo(Math.max(0, opciones.findIndex(o => o.value === actual?.value)))
    setAbierto(true)
    setTimeout(() => buscador.current?.focus(), 0)
  }

  const elegir = (op) => {
    if (!op || op.disabled) return
    setAbierto(false)
    raiz.current?.querySelector('button')?.focus()
    if (op.value !== String(value ?? '')) onChange?.({ target: { value: op.value, name }, currentTarget: { value: op.value, name } })
  }

  const teclas = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActivo(i => Math.min(i + 1, visibles.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActivo(i => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); elegir(visibles[activo]) }
    else if (e.key === 'Escape' || e.key === 'Tab') { setAbierto(false) }
  }

  return (
    <div ref={raiz} className={`select-buscable ${className}${disabled ? ' is-disabled' : ''}`} style={style}>
      <button
        type="button"
        id={id}
        className="select-buscable-trigger"
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        onKeyDown={e => { if (e.key === 'ArrowDown' && !abierto) { e.preventDefault(); abrir() } }}
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-haspopup="listbox"
        aria-expanded={abierto}
      >
        <span className="select-buscable-valor">{actual?.label ?? ''}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {abierto && (
        <div className="select-buscable-menu">
          <div className="select-buscable-buscar">
            <Search size={14} aria-hidden="true" />
            <input
              ref={buscador}
              value={busqueda}
              onChange={e => { setBusqueda(e.target.value); setActivo(0) }}
              onKeyDown={teclas}
              placeholder="Buscar..."
              aria-label="Buscar en la lista"
              aria-controls={listaId}
            />
          </div>
          <ul id={listaId} role="listbox" className="select-buscable-lista">
            {visibles.length === 0 && <li className="select-buscable-vacio">Sin resultados</li>}
            {visibles.map((o, i) => (
              <Fragment key={`${o.value}-${i}`}>
              {o.grupo && o.grupo !== visibles[i - 1]?.grupo && (
                <li role="presentation" className="select-buscable-grupo">{o.grupo}</li>
              )}
              <li
                role="option"
                aria-selected={o.value === actual?.value}
                aria-disabled={o.disabled || undefined}
                className={`select-buscable-opcion${i === activo ? ' is-activa' : ''}${o.value === actual?.value ? ' is-elegida' : ''}`}
                onMouseEnter={() => setActivo(i)}
                onMouseDown={e => { e.preventDefault(); elegir(o) }}
              >
                {o.label}
              </li>
              </Fragment>
            ))}
          </ul>
        </div>
      )}
      {required && (
        // El disparador es un <button>, así que la validación nativa del
        // formulario se apoya en este input invisible (no oculto: un campo
        // display:none required bloquea el submit sin mostrar el mensaje).
        <input
          className="select-buscable-requerido"
          tabIndex={-1}
          required
          value={String(value ?? '')}
          onChange={() => {}}
          aria-hidden="true"
        />
      )}
    </div>
  )
}
