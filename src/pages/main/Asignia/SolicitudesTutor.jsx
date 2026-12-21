import { useState, useEffect, useCallback, useMemo } from 'react'
import { CheckCircle2, Search } from 'lucide-react'
import ExportMenu from '../../../components/ExportMenu'
import { MarcaEstado } from './PerfilProfesor'
import { listarSolicitudesTutor } from '../../../services/asignia/listarSolicitudesTutor'
import { matricularSolicitudTutor } from '../../../services/asignia/matricularSolicitudTutor'
import { alertError, confirmAccion, toastExito } from '../../../services/alerts'
import Paginacion from '../../../components/Paginacion'
import usePaginacion from '../../../components/usePaginacion'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'

const ESTADO = {
  pendiente: { label: 'Pendiente', tono: 'responder' },
  matriculado: { label: 'Matriculado', tono: 'revision' },
  certificado: { label: 'Ya certificado', tono: 'aceptado' },
}

// Texto de la celda para el filtro por columna (mismo texto que muestra el badge).
const fecha = (v) => (v ? new Date(v).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const dia = (v) => (v ? new Date(v).toLocaleDateString('es-CO', { dateStyle: 'medium' }) : '—')
const COL_GETTERS = {
  nombre: s => s.nombre || '—',
  documento: s => s.documento || '—',
  correo: s => s.correo || '—',
  solicitada: s => dia(s.created_at),
  estado: s => ESTADO[s.estado]?.label || s.estado || '—',
}
const COLUMNAS_EXPORT = [
  { label: 'Profesor', get: s => s.nombre }, { label: 'Documento', get: s => s.documento },
  { label: 'Correo institucional', get: s => s.correo }, { label: 'Solicitada', get: s => fecha(s.created_at) },
  { label: 'Estado', get: s => ESTADO[s.estado]?.label || s.estado },
]

// RF-07: solicitudes de matrícula al curso Tutor Virtual de profesores sin el certificado.
// "Marcar matriculado" solo cambia el estado aquí; la matrícula en Moodle la hace el administrador.
export default function SolicitudesTutor({ puedeDecidir }) {
  const [lista, setLista] = useState(null)
  const cargar = useCallback(() => listarSolicitudesTutor().then(setLista).catch((e) => { setLista([]); alertError(e.message) }), [])
  useEffect(() => { cargar() }, [cargar])
  const [busqueda, setBusqueda] = useState('')
  const buscadas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return (lista || []).filter(s => !q || [s.nombre, s.documento, s.correo].some(v => String(v || '').toLowerCase().includes(q)))
  }, [lista, busqueda])
  const { filtered: porColumna, colProps, anyFilter, clearFilters } = useColumnFilters(buscadas, COL_GETTERS)
  const pag = usePaginacion(porColumna)

  const matricular = async (s) => {
    const ok = await confirmAccion({
      title: '¿Marcar como matriculado?',
      text: `${s.nombre} (${s.documento}) quedará como matriculado en Tutor Virtual. Hazlo cuando ya esté matriculado en el curso en Moodle.`,
      icon: 'question',
      confirmButtonText: 'Sí, matriculado',
    })
    if (!ok) return
    try {
      await matricularSolicitudTutor(s.id)
      toastExito('Solicitud actualizada')
      cargar()
    } catch (e) { alertError(e.message) }
  }

  if (lista === null) return <div className="loading-box"><span className="loader"></span>Cargando solicitudes...</div>
  const pendientes = lista.filter(s => s.estado === 'pendiente').length

  return (
    <>
      <p className="asignia-ayuda asignia-barra">
        Profesores sin el certificado Tutor Virtual que pidieron matrícula al curso desde su pantalla. {pendientes} pendiente{pendientes !== 1 ? 's' : ''}.
      </p>
      <div className="filters-bar asignia-filtros-prog">
        <div className="filter-input-wrapper">
          <Search size={15} className="filter-icon" />
          <input className="filter-input" placeholder="Buscar profesor, documento o correo…" value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar solicitud" />
        </div>
        {(anyFilter || busqueda) && <button type="button" className="btn-secondary" onClick={() => { clearFilters(); setBusqueda('') }}>Limpiar filtros</button>}
        <ExportMenu title="Solicitudes Tutor Virtual" columns={COLUMNAS_EXPORT} rows={porColumna} allRows={lista} />
        <span className="results-count">{porColumna.length} solicitud{porColumna.length !== 1 ? 'es' : ''}</span>
      </div>
      <div className="table-wrapper">
        <table className="data-table asignia-tabla">
          <thead>
            <tr><th><ColumnFilter label="Profesor" {...colProps('nombre')} /></th><th><ColumnFilter label="Documento" {...colProps('documento')} /></th>
              <th><ColumnFilter label="Correo institucional" {...colProps('correo')} /></th><th><ColumnFilter label="Solicitada" {...colProps('solicitada')} /></th>
              <th><ColumnFilter label="Estado" {...colProps('estado')} /></th>{puedeDecidir && <th>Acciones</th>}</tr>
          </thead>
          <tbody>
            {porColumna.length === 0 ? (
              <tr><td colSpan={puedeDecidir ? 6 : 5} className="asignia-sin-filas">No hay solicitudes de matrícula a Tutor Virtual.</td></tr>
            ) : pag.visibles.map(s => (
              <tr key={s.id}>
                <td data-label="Profesor">{s.nombre}</td>
                <td data-label="Documento">{s.documento}</td>
                <td data-label="Correo institucional">{s.correo}</td>
                <td data-label="Solicitada">{fecha(s.created_at)}</td>
                <td data-label="Estado">
                  <div className="asignia-celda">
                    <MarcaEstado t={ESTADO[s.estado]} label={ESTADO[s.estado] ? undefined : s.estado} />
                    {s.matriculado_at && <span className="asignia-dato">{fecha(s.matriculado_at)}{s.matriculado_por ? `, por ${s.matriculado_por}` : ''}</span>}
                  </div>
                </td>
                {puedeDecidir && (
                  <td data-label="Acciones">
                    {s.estado === 'pendiente'
                      ? <button className="btn-secondary asignia-btn-fila" onClick={() => matricular(s)}><CheckCircle2 size={15} /> Marcar matriculado</button>
                      : '—'}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginacion {...pag.props} />
    </>
  )
}
