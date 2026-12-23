import { useState, useEffect, useCallback } from 'react'
import { Save, Plus, Pencil, Trash2, X } from 'lucide-react'
import { listarNiveles } from '../../../services/asignia/listarNiveles'
import { crearNivel } from '../../../services/asignia/crearNivel'
import { actualizarNivel } from '../../../services/asignia/actualizarNivel'
import { borrarNivel } from '../../../services/asignia/borrarNivel'
import { alertError, confirmAccion, toastExito } from '../../../services/alerts'
import Paginacion from '../../../components/Paginacion'
import usePaginacion from '../../../components/usePaginacion'
import useSeleccionLote from '../../../components/useSeleccionLote'

const NIVEL_VACIO = { id: null, nombre: '', min_horas: '', max_horas: '', max_horas_semestre: '', imparte_en: '', valor_hora: '' }
const pesos = (v) => (v == null ? '—' : Number(v).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }))

// Niveles académicos con rango de horas (RF-05). Cada profesor tiene uno; las alertas
// comparan sus horas acumuladas con el mínimo y el máximo.
export function NivelesAcademicos({ puedeEditar, onCambio }) {
  const [lista, setLista] = useState(null)
  const [form, setForm] = useState(NIVEL_VACIO)
  const [guardando, setGuardando] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const cargar = useCallback(() => listarNiveles().then(setLista).catch((e) => { setLista([]); alertError(e.message) }), [])
  useEffect(() => { cargar() }, [cargar])
  const pag = usePaginacion(lista || [])
  const sel = useSeleccionLote(pag.visibles)
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  const listo = () => { cargar(); onCambio?.() }
  const rangoMal = form.min_horas !== '' && form.max_horas !== '' && Number(form.min_horas) > Number(form.max_horas)

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    try {
      const datos = { nombre: form.nombre, min_horas: form.min_horas, max_horas: form.max_horas, max_horas_semestre: form.max_horas_semestre, imparte_en: form.imparte_en, valor_hora: form.valor_hora }
      if (form.id) await actualizarNivel(form.id, datos)
      else await crearNivel(datos)
      toastExito(form.id ? 'Nivel actualizado' : 'Nivel creado')
      setForm(NIVEL_VACIO)
      listo()
    } catch (err) { alertError(err.message) }
    setGuardando(false)
  }

  const borrar = async (n) => {
    if (!(await confirmAccion({
      title: '¿Borrar el nivel académico?',
      text: `${n.nombre}${n.profesores ? `: ${n.profesores} profesor(es) quedarán sin nivel académico` : ''}.`,
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    }))) return
    try {
      await borrarNivel(n.id)
      toastExito('Nivel borrado')
      if (form.id === n.id) setForm(NIVEL_VACIO)
      listo()
    } catch (err) { alertError(err.message) }
  }

  // Borrado en lote: una llamada por nivel; si alguno falla se avisa y se recarga igual.
  const borrarLote = async () => {
    const cuantos = sel.cuantas
    const profesores = sel.filas.reduce((t, n) => t + Number(n.profesores || 0), 0)
    if (!(await confirmAccion({
      title: `¿Borrar ${cuantos} nivel${cuantos !== 1 ? 'es' : ''} académico${cuantos !== 1 ? 's' : ''}?`,
      text: profesores ? `${profesores} profesor(es) quedarán sin nivel académico.` : 'Dejarán de aparecer en el desplegable de niveles.',
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    }))) return
    setBorrando(true)
    const fallos = []
    for (const id of sel.ids) {
      try { await borrarNivel(id) } catch (err) { fallos.push(err.message) }
    }
    if (sel.ids.includes(form.id)) setForm(NIVEL_VACIO)
    sel.limpiar()
    listo()
    setBorrando(false)
    if (fallos.length) alertError(`No se pudieron borrar ${fallos.length} de ${cuantos}: ${fallos[0]}`)
    else toastExito(`${cuantos} nivel${cuantos !== 1 ? 'es borrados' : ' borrado'}`)
  }

  return (
    <section className="cal-config-bloque">
      <h3>Niveles académicos</h3>
      <p className="asignia-ayuda">Rango de horas semanales por nivel. Alerta de mínimo si el profesor tiene menos que el mínimo; de cupo alcanzado si llega al máximo.</p>
      {puedeEditar && (
        <form className="cal-config-fila" onSubmit={guardar}>
          <div className="modal-field cal-config-ancho"><label htmlFor="niv-nombre">Nombre</label><input id="niv-nombre" required maxLength={120} value={form.nombre} onChange={set('nombre')} placeholder="Ej. Magíster" /></div>
          <div className="modal-field"><label htmlFor="niv-min">Horas mínimas</label><input id="niv-min" type="number" required min={0} step="0.5" value={form.min_horas} onChange={set('min_horas')} /></div>
          <div className="modal-field"><label htmlFor="niv-max">Horas máximas</label><input id="niv-max" type="number" required min={0} step="0.5" value={form.max_horas} onChange={set('max_horas')} aria-invalid={rangoMal} /></div>
          <div className="modal-field"><label htmlFor="niv-sem">Máximo por semestre</label><input id="niv-sem" type="number" min={0} max={9999} step="0.5" value={form.max_horas_semestre} onChange={set('max_horas_semestre')} placeholder="Ej. 304" /></div>
          <div className="modal-field"><label htmlFor="niv-imparte">Imparte en</label>
            <select id="niv-imparte" value={form.imparte_en} onChange={set('imparte_en')}><option value="">Sin definir</option><option value="Pregrado">Pregrado</option><option value="Postgrado">Postgrado</option></select>
          </div>
          <div className="modal-field"><label htmlFor="niv-valor">Valor de la hora</label><input id="niv-valor" type="number" min={0} max={99999999} step="1" value={form.valor_hora} onChange={set('valor_hora')} placeholder="Ej. 85000" /></div>
          <div className="cal-config-acciones">
            {form.id && <button type="button" className="btn-secondary" onClick={() => setForm(NIVEL_VACIO)}><X size={15} /> Cancelar</button>}
            <button className="btn-primary" type="submit" disabled={guardando || rangoMal}>{form.id ? <><Save size={15} /> Guardar cambios</> : <><Plus size={15} /> Agregar</>}</button>
          </div>
          {rangoMal && <p className="asignia-aviso" role="alert">Las horas mínimas no pueden ser mayores que las máximas.</p>}
        </form>
      )}
      {puedeEditar && sel.hay && (
        <div className="cal-config-acciones">
          <button type="button" className="btn-secondary" onClick={borrarLote} disabled={borrando}>
            <Trash2 size={15} /> {borrando ? 'Borrando...' : `Borrar ${sel.cuantas} seleccionado${sel.cuantas !== 1 ? 's' : ''}`}
          </button>
        </div>
      )}
      {lista === null ? <div className="loading-box"><span className="loader"></span>Cargando...</div>
        : lista.length === 0 ? <p className="asignia-ayuda">Aún no hay niveles académicos.</p> : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr>
                {puedeEditar && (
                  <th className="asignia-col-check">
                    <input type="checkbox" aria-label="Seleccionar la página" checked={sel.todas}
                      disabled={pag.visibles.length === 0} onChange={sel.toggleTodas} />
                  </th>
                )}
                <th>Nivel</th><th>Mínimo</th><th>Máximo</th><th>Máximo por semestre</th><th>Imparte en</th><th>Valor de la hora</th><th>Profesores</th>{puedeEditar && <th>Acciones</th>}
              </tr></thead>
              <tbody>
                {pag.visibles.map(n => (
                  <tr key={n.id} className={sel.tiene(n.id) ? 'asignia-fila-elegida' : undefined}>
                    {puedeEditar && (
                      <td data-label="Seleccionar" className="asignia-col-check">
                        <input type="checkbox" aria-label={`Seleccionar ${n.nombre}`} checked={sel.tiene(n.id)} onChange={() => sel.toggle(n.id)} />
                      </td>
                    )}
                    <td data-label="Nivel">{n.nombre}</td>
                    <td data-label="Mínimo">{n.min_horas} h</td>
                    <td data-label="Máximo">{n.max_horas} h</td>
                    <td data-label="Máximo por semestre">{n.max_horas_semestre != null ? `${n.max_horas_semestre} h` : '—'}</td>
                    <td data-label="Imparte en">{n.imparte_en || '—'}</td>
                    <td data-label="Valor de la hora">{pesos(n.valor_hora)}</td>
                    <td data-label="Profesores">{n.profesores}</td>
                    {puedeEditar && (
                      <td data-label="Acciones">
                        <div className="cal-config-acciones-fila">
                          <button type="button" className="btn-icon" onClick={() => setForm({ id: n.id, nombre: n.nombre, min_horas: String(n.min_horas), max_horas: String(n.max_horas), max_horas_semestre: n.max_horas_semestre ?? '', imparte_en: n.imparte_en || '', valor_hora: n.valor_hora ?? '' })} aria-label={`Editar ${n.nombre}`}><Pencil size={15} /></button>
                          <button type="button" className="btn-icon" onClick={() => borrar(n)} aria-label={`Borrar ${n.nombre}`}><Trash2 size={15} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <Paginacion {...pag.props} />
          </div>
        )}
    </section>
  )
}
