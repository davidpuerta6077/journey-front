import { useState, useEffect, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Upload, Link2, Search, Users, Lock, LockOpen, UserMinus, CheckCircle2, XCircle, Download, CalendarDays, GraduationCap, UserPlus, Pencil, Trash2, Save, Plus, Table2, Settings, Inbox, RefreshCw, BookOpen, DoorOpen, BadgeCheck, SlidersHorizontal, List, LayoutGrid, CloudUpload, UserX, UserCheck } from 'lucide-react'
import AsigniaCalendario from './AsigniaCalendario'
import AsigniaConfiguracion from './AsigniaConfiguracion'
import CursosCatalogo from './CursosCatalogo'
import AulasInventario from './AulasInventario'
import ProgramacionModal from './ProgramacionModal'
import CeldaProfesor from './CeldaProfesor'
import SicauModal from './SicauModal'
import CeldaSicau from './CeldaSicau'
import CeldaSicauEnvio from './CeldaSicauEnvio'
import SelectVinculacion from './SelectVinculacion'
import { JORNADAS_SICAU, VINCULACIONES_SICAU, datosSicau, nombreDe } from './sicauCatalogos'
import MotivoRechazo from './MotivoRechazo'
import EstadoSicau from './EstadoSicau'
import CatalogoProfesores from './CatalogoProfesores'
import { TIPO_CRUCE } from './calendario/calendarioUtil'
import Paginacion from '../../../components/Paginacion'
import ExportMenu from '../../../components/ExportMenu'
import ColumnFilter from '../../../components/ColumnFilter'
import useColumnFilters from '../../../components/useColumnFilters'
import useSeleccionLote from '../../../components/useSeleccionLote'
import { listarCursosAsignia } from '../../../services/asignia/listarCursosAsignia'
import { cargarProgramacion } from '../../../services/asignia/cargarProgramacion'
import { cargarProfesores } from '../../../services/asignia/cargarProfesores'
import { sincronizarProfesores } from '../../../services/asignia/sincronizarProfesores'
import { sincronizarTutorVirtual } from '../../../services/asignia/sincronizarTutorVirtual'
import { obtenerPeriodos } from '../../../services/asignia/obtenerPeriodos'
import { listarProfesores } from '../../../services/asignia/listarProfesores'
import { crearProfesor } from '../../../services/asignia/crearProfesor'
import { actualizarProfesor } from '../../../services/asignia/actualizarProfesor'
import { borrarProfesor } from '../../../services/asignia/borrarProfesor'
import { cambiarEstadoProfesor } from '../../../services/asignia/cambiarEstadoProfesor'
import { borrarCurso } from '../../../services/asignia/borrarCurso'
import { borrarCursosLote } from '../../../services/asignia/borrarCursosLote'
import { listarPostulaciones } from '../../../services/asignia/listarPostulaciones'
import { aprobarPostulacion } from '../../../services/asignia/aprobarPostulacion'
import RechazoPostulacion from './RechazoPostulacion'
import AsigniaPostulaciones from './AsigniaPostulaciones'
import { VerCalificacion } from './CalificacionSidem'
import { VerInduccion } from './InduccionDocente'
import { liberarCurso } from '../../../services/asignia/liberarCurso'
import { alertError, confirmAccion, pedirTexto, toastExito } from '../../../services/alerts'
import { usePermissions } from '../../../services/PermissionsContext'
import { ESTADOS, ESTADO_POST, TONOS, claveEstado, horarioTexto, DIAS_SEMANA, FRANJAS, cumpleHorario, horasDistintas, alertaHoras, maxHoras } from './asigniaUtil'
import { MarcaEstado, MarcaAlerta, CoincidenciaDetalle, AvatarProfesor, RequerimientosChecks, AlertaHoras, CopiarDato, BarraCarga } from './PerfilProfesor'
import { listarSolicitudesHoras } from '../../../services/asignia/listarSolicitudesHoras'
import SolicitudesTutor from './SolicitudesTutor'
import { listarRequerimientos } from '../../../services/asignia/listarRequerimientos'
import { listarNiveles } from '../../../services/asignia/listarNiveles'
import { listarTiposGrupo } from '../../../services/asignia/listarTiposGrupo'
import '../../../styles/main/Sync/SyncMatriculas.css'
import '../../../styles/main/Sync/SyncUsuariosP.css'
import '../../../styles/main/Asignia/Asignia.css'
import '../../../styles/main/Asignia/MiCatedra.css'
import SelectBuscable from '../../../components/SelectBuscable'

const ENLACE_PROFESORES = `${window.location.origin}/mi-catedra/profesor`
const FORMATO_PROGRAMACION = '/formatos/asignia/formato-programacion-asignia.xlsx'
const FORMATO_PROFESORES = '/formatos/asignia/formato-profesores-asignia.xlsx'

// Horas que suman para la carga del profesor: cursos asignados o aceptados.
const CUENTA_HORAS = ['asignado', 'aceptado']
const claveProfesor = (documento, nombre) => documento || (nombre ? `n:${nombre.toLowerCase()}` : '')
const horasNum = (h) => Number(String(h || '').replace(',', '.')) || 0
const fmtHoras = (n) => (Number.isInteger(n) ? n : n.toFixed(1))

// { claveProfesor: { horas, cursos } } del periodo cargado.
function cargaPorProfesor(cursos) {
  const m = {}
  for (const c of cursos) {
    const k = claveProfesor(c.profesor_documento, c.profesor_nombre)
    if (!k || !CUENTA_HORAS.includes(c.verificacion)) continue
    m[k] = m[k] || { horas: 0, cursos: 0 }
    m[k].horas += horasNum(c.horas_semana)
    m[k].cursos += 1
  }
  return m
}

const COLUMNAS_EXPORT = [
  { label: 'Sede', get: c => c.sede },
  { label: 'Programa', get: c => c.programa },
  { label: 'Plan', get: c => c.plan },
  { label: 'Nivel', get: c => c.nivel || '' },
  { label: 'Código', get: c => c.codigo },
  { label: 'Curso', get: c => c.curso },
  { label: 'Grupo', get: c => c.grupo },
  { label: 'Agrupamiento', get: c => c.agrupamiento || '' },
  { label: 'Jornada', get: c => c.jornada },
  { label: 'H. semana', get: c => c.horas_semana },
  { label: 'Días y horario', get: c => horarioTexto(c.horario) },
  { label: 'Profesor', get: c => c.profesor_nombre },
  { label: 'Tipo de contratación', get: c => c.profesor_vinculacion || '' },
  { label: 'Documento', get: c => c.profesor_documento },
  { label: 'Correo institucional', get: c => c.profesor_correo },
  { label: 'Horas acumuladas del profesor', get: c => c.horas_profesor ?? '' },
  { label: 'Verificación', get: c => ESTADOS[claveEstado(c)]?.label },
  { label: 'Motivo de rechazo', get: c => c.motivo_rechazo || '' },
  { label: 'Tipo de grupo', get: c => c.tipo_grupo || '' },
  { label: 'Tipo de estudio', get: c => c.tipo_estudio },
  { label: 'Capacidad', get: c => c.capacidad ?? '' },
  { label: 'Jornada SICAU', get: c => nombreDe(JORNADAS_SICAU, c.datos_sicau.jornada) },
  { label: 'Tipo de vinculación SICAU', get: c => nombreDe(VINCULACIONES_SICAU, c.datos_sicau.vinculacion) },
  { label: 'Tipo de intensidad', get: c => c.datos_sicau.intensidad },
  { label: 'SICAU', get: c => c.sicau },
]

const TIPOS_ESTUDIO = ['TECNOLOGICO', 'PROFESIONAL']

// Filtros por columna (estilo Excel), mismo texto que se ve en la celda.
const COL_GETTERS = {
  sede: c => c.sede || '—',
  programa: c => c.programa || '—',
  codigo: c => c.codigo,
  curso: c => c.curso,
  grupo: c => c.grupo || '—',
  nivel: c => c.nivel || '—',
  agrupamiento: c => c.agrupamiento || '—',
  jornada: c => c.jornada || '—',
  horario: c => [...new Set((c.horario || []).map(h => h.dia))].join(', ') || '—',
  profesor: c => c.profesor_nombre || '—',
  contratacion: c => (c.profesor_nombre ? c.profesor_vinculacion || 'Sin dato' : 'Vacante'),
  horas: c => (c.horas_profesor === null ? '—' : `${c.horas_profesor} h`),
  verificacion: c => ESTADOS[claveEstado(c)]?.label || c.verificacion,
  tipoGrupo: c => c.tipo_grupo || 'Sin dato',
  tipoEstudio: c => c.tipo_estudio || 'Sin dato',
  jornadaSicau: c => nombreDe(JORNADAS_SICAU, c.datos_sicau.jornada) || 'Sin dato',
  vinculacionSicau: c => nombreDe(VINCULACIONES_SICAU, c.datos_sicau.vinculacion) || 'Sin dato',
  intensidad: c => c.datos_sicau.intensidad,
  sicau: c => c.sicau,
}

const COLUMNAS_PROF_EXPORT = [
  { label: 'Documento', get: p => p.documento },
  { label: 'Profesor', get: p => p.nombre },
  { label: 'Celular', get: p => p.celular || '' },
  { label: 'Correo institucional', get: p => p.correo },
  { label: 'Vinculación', get: p => p.vinculacion },
  { label: 'Fecha expedición cédula', get: p => p.fecha_expedicion_cedula || '' },
  { label: 'Cursos en el periodo', get: p => p.cursos },
  { label: 'Horas acumuladas', get: p => p.horas },
  { label: 'Nivel académico', get: p => p.nivel?.nombre || '' },
  { label: 'Imparte en', get: p => p.imparte_en || '' },
  { label: 'Tipo de estudio', get: p => p.tipo_estudio || '' },
  { label: 'Alerta de horas', get: p => ({ minimo: 'Bajo el mínimo', maximo: 'Cupo alcanzado' })[p.alerta] || '' },
  { label: 'Años de experiencia', get: p => p.anios_experiencia ?? 0 },
  { label: 'Tutor virtual', get: p => (p.induccion_realizada ? 'Certificado' : 'Sin certificado') },
  { label: 'Evaluación profesoral', get: p => p.calificacion_sicau ?? '' },
  { label: 'Habilidades', get: p => (p.habilidades || []).map(h => `${h.nombre} (${h.nivel ?? '—'}/10)`).join(', ') },
]

const COL_GETTERS_PROF = {
  documento: p => p.documento,
  nombre: p => p.nombre,
  correo: p => p.correo || '—',
  vinculacion: p => p.vinculacion || 'Sin dato',
  cursos: p => String(p.cursos),
  horas: p => `${p.horas} h`,
  nivel: p => (p.nivel ? `${p.nivel.nombre}${p.alerta === 'minimo' ? ' · bajo el mínimo' : p.alerta === 'maximo' ? ' · cupo alcanzado' : ''}` : 'Sin nivel'),
  academico: p => p.nivel?.nombre || 'Sin nivel',
  imparte: p => p.imparte_en || 'Sin definir',
  estudio: p => p.tipo_estudio || 'Sin registrar',
  induccion: p => (p.induccion_realizada ? 'Certificado' : 'Sin certificado'),
  sicau: p => (p.calificacion_sicau ?? 'Sin registrar').toString(),
  habilidades: p => { const n = p.habilidades?.length || 0; return (n === 0 ? 'Sin habilidades' : `${n} habilidad${n > 1 ? 'es' : ''}`) },
}

// Filtros rápidos de la pestaña Profesores (lo que el líder revisa a diario).
const RAPIDOS = [
  { v: 'inactivos', label: 'Inactivos', cumple: p => p.activo === false },
  { v: 'excede', label: 'Pasan el máximo de horas', cumple: p => p.horasNum > maxHoras(p.nivel) },
  { v: 'minimo', label: 'Bajo el mínimo de horas', cumple: p => p.alerta === 'minimo' },
  { v: 'induccion', label: 'Sin certificado Tutor Virtual', cumple: p => !p.induccion_realizada },
  { v: 'habilidades', label: 'Sin habilidades', cumple: p => !(p.habilidades || []).length },
]

// Habilidades que marcó el profesor con su nivel de dominio, en un desplegable para no cargar la tabla.
function HabilidadesProfesor({ habilidades = [] }) {
  if (!habilidades.length) return <span className="asignia-dato">Sin habilidades</span>
  const orden = [...habilidades].sort((x, y) => (y.nivel || 0) - (x.nivel || 0))
  const chip = (h) => <li key={h.id} className="asignia-hab-chip" title={`${h.nombre}: nivel ${h.nivel ?? '—'} de 10`}><span>{h.nombre}</span><strong>{h.nivel ?? '—'}</strong></li>
  return (
    <div className="asignia-habilidades">
      <ul className="asignia-hab-chips" aria-label="Habilidades con su nivel de 1 a 10">{orden.slice(0, 3).map(chip)}</ul>
      {orden.length > 3 && (
        <details>
          <summary>+{orden.length - 3} más</summary>
          <ul className="asignia-hab-chips">{orden.slice(3).map(chip)}</ul>
        </details>
      )}
    </div>
  )
}

function EstadoBadge({ estado }) {
  return <MarcaEstado t={ESTADOS[estado]} label={ESTADOS[estado] ? undefined : estado} />
}

// Profesores registrados en la pestaña Profesores a partir de la programación.
function ResumenProfesores({ r }) {
  return (
    <>
      <h4 className="modal-section-title">Profesores ({r.total} en el archivo)</h4>
      <dl className="asignia-resumen-carga">
        <div><dt>Nuevos</dt><dd>{r.nuevos}</dd></div>
        <div><dt>Actualizados</dt><dd>{r.actualizados}</dd></div>
        <div><dt>Sin cambios</dt><dd>{r.sinCambios}</dd></div>
        <div><dt>Filas con error</dt><dd>{r.conError}</dd></div>
      </dl>
      {r.conError > 0 && (
        <>
          <p className="asignia-aviso">Estas filas tienen profesor pero no se pudo registrar: corrige el archivo y vuelve a cargarlo.</p>
          <ul className="asignia-lista-confirmar">
            {r.errores.map((e, i) => (
              <li key={i}><strong>{e.codigo} · {e.curso} (G{e.grupo || '—'})</strong><span>{e.profesor}: {e.motivo}</span></li>
            ))}
          </ul>
          {r.conError > r.errores.length && <p className="asignia-ayuda">…y {r.conError - r.errores.length} más.</p>}
        </>
      )}
    </>
  )
}

// Periodos sugeridos (AAAA-1/AAAA-2 desde el año activo −1 a +2 y los que ya existen).
function usePeriodosSugeridos() {
  const [lista, setLista] = useState([])
  useEffect(() => { obtenerPeriodos().then(r => setLista(r.periodos.map(p => p.periodo))).catch(() => {}) }, [])
  return lista
}

const ListaPeriodos = ({ id, periodos }) => <datalist id={id}>{periodos.map(p => <option key={p} value={p} />)}</datalist>

// Filas del periodo que ya estaban cargadas y no vinieron en este archivo. Suelen ser
// la versión vieja de una fila a la que le cambiaron la sede, el programa, el plan, el
// código, el grupo, el agrupamiento o la jornada: en la tabla quedan como un duplicado.
// Por eso aquí se ofrece borrarlas, pero nunca se borran solas.
function SobrantesCarga({ resumen, onBorrado }) {
  const [borrando, setBorrando] = useState(false)
  const filas = resumen.sobrantes || []
  const conProfesor = filas.filter(c => c.profesor_nombre).length

  const borrar = async () => {
    const ok = await confirmAccion({
      title: `¿Borrar ${resumen.noEnArchivo} curso(s) que no vinieron en el archivo?`,
      text: `Salen de la programación ${resumen.periodo} junto con sus postulaciones${conProfesor ? ` (${conProfesor} con profesor asignado)` : ''}. Hazlo solo si este archivo es la programación completa del periodo: si cargaste un archivo parcial, borrarías lo que falta en él.`,
      icon: 'warning',
      confirmButtonText: 'Sí, borrarlos',
    })
    if (!ok) return
    setBorrando(true)
    try {
      const r = await borrarCursosLote(resumen.periodo, filas.map(c => c.id))
      toastExito(`${r.borrados} curso(s) borrados`)
      onBorrado()
    } catch (e) { alertError(e.message) }
    setBorrando(false)
  }

  return (
    <div className="asignia-aviso">
      <strong>{resumen.noEnArchivo} curso(s) del periodo ya estaban cargados y no vienen en este archivo.</strong> Se dejaron
      como estaban. Si en el Excel les cambiaste la sede, el programa, el plan, el código, el grupo, el agrupamiento o la jornada,
      estas son las filas viejas y conviene borrarlas para no verlas repetidas.
      <ul className="asignia-cruces-carga">
        {filas.slice(0, 15).map(c => (
          <li key={c.id}>
            {c.codigo} {c.curso} · grupo {c.grupo || '—'} · {c.sede || '—'} · {c.jornada || '—'}
            {c.profesor_nombre ? ` · ${c.profesor_nombre}` : ''}
          </li>
        ))}
      </ul>
      {filas.length > 15 && <span>… y {filas.length - 15} más.</span>}
      <div className="modal-actions">
        <button type="button" className="btn-secondary asignia-btn-peligro" onClick={borrar} disabled={borrando}>
          <Trash2 size={15} /> {borrando ? 'Borrando...' : `Borrar los ${resumen.noEnArchivo} que no vinieron`}
        </button>
      </div>
    </div>
  )
}

function CargaModal({ tipo = 'programacion', onClose, onCargado }) {
  const sugeridos = usePeriodosSugeridos()
  const esProf = tipo === 'profesores'
  const [archivo, setArchivo] = useState(null)
  const [periodo, setPeriodo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [resumen, setResumen] = useState(null)

  const cargar = async () => {
    setEnviando(true)
    try {
      const r = esProf ? await cargarProfesores(archivo) : await cargarProgramacion(archivo, periodo.trim())
      setResumen(r)
      onCargado(r.periodo)
    } catch (e) {
      alertError(e.message)
    }
    setEnviando(false)
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !enviando && onClose()}>
      <div className="modal-box asignia-modal" role="dialog" aria-modal="true" aria-labelledby="asignia-carga-titulo">
        <div className="modal-header">
          <h3 id="asignia-carga-titulo">{esProf
            ? (resumen ? 'Profesores cargados' : 'Cargar base de profesores')
            : (resumen ? 'Programación cargada' : 'Cargar programación académica')}</h3>
          <button className="modal-close" onClick={onClose} disabled={enviando} aria-label="Cerrar">✕</button>
        </div>
        {resumen && esProf ? (
          <div className="modal-form">
            <p className="asignia-ayuda">Hoja "{resumen.hoja}": {resumen.total} profesores leídos.</p>
            <dl className="asignia-resumen-carga">
              <div><dt>Nuevos</dt><dd>{resumen.nuevos}</dd></div>
              <div><dt>Actualizados</dt><dd>{resumen.actualizados}</dd></div>
              <div><dt>Omitidos</dt><dd>{resumen.omitidas}</dd></div>
            </dl>
            {resumen.omitidas > 0 && <p className="asignia-ayuda">Se omiten las filas sin documento, nombre o correo.</p>}
            {resumen.conError > 0 && (
              <div className="asignia-aviso" role="alert">
                <strong>{resumen.conError} dato(s) no se pudieron leer</strong> (el resto del profesor sí se guardó):
                <ul className="asignia-cruces-carga">
                  {resumen.errores.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
                {resumen.conError > resumen.errores.length && <span>… y {resumen.conError - resumen.errores.length} más.</span>}
              </div>
            )}
          </div>
        ) : resumen ? (
          <div className="modal-form">
            <p className="asignia-ayuda">Periodo <strong>{resumen.periodo}</strong>, hoja "{resumen.hoja}": {resumen.total} cursos leídos.</p>
            <dl className="asignia-resumen-carga">
              <div><dt>Nuevos</dt><dd>{resumen.nuevos}</dd></div>
              <div><dt>Actualizados</dt><dd>{resumen.actualizados}</dd></div>
              <div><dt>Sin cambios</dt><dd>{resumen.sinCambios}</dd></div>
              <div><dt>Omitidos</dt><dd>{resumen.omitidas}</dd></div>
            </dl>
            {resumen.sinDocumento > 0 && (
              <p className="asignia-aviso">{resumen.sinDocumento} curso(s) tienen profesor pero sin documento o correo: ese profesor no podrá verlos hasta corregir el archivo y volver a cargarlo.</p>
            )}
            {resumen.inactivos?.length > 0 && (
              <div className="asignia-aviso" role="alert">
                <strong>{resumen.inactivos.length} curso(s) traen un profesor inactivo</strong> y no se le asignaron:
                <ul className="asignia-cruces-carga">
                  {resumen.inactivos.slice(0, 30).map((c, i) => <li key={i}>{c.codigo} {c.curso} (grupo {c.grupo || '—'}): {c.profesor}</li>)}
                </ul>
                {resumen.inactivos.length > 30 && <span>… y {resumen.inactivos.length - 30} más.</span>}
              </div>
            )}
            {resumen.noEnArchivo > 0 && <SobrantesCarga resumen={resumen} onBorrado={() => { onCargado(resumen.periodo); setResumen({ ...resumen, noEnArchivo: 0, sobrantes: [] }) }} />}
            {resumen.cruces?.total > 0 && (
              <div className="asignia-aviso" role="alert">
                <strong>{resumen.cruces.total} cruce(s) de horario en el periodo</strong> (la carga masiva se guarda igual; revísalos en Calendario):
                <ul className="asignia-cruces-carga">
                  {resumen.cruces.lista.map((c, i) => (
                    <li key={i}>{TIPO_CRUCE[c.tipo]} {c.etiqueta} · {c.dia} {c.inicio}–{c.fin}: {c.cursos.join(' y ')}</li>
                  ))}
                </ul>
                {resumen.cruces.total > resumen.cruces.lista.length && <span>… y {resumen.cruces.total - resumen.cruces.lista.length} más.</span>}
              </div>
            )}
            {resumen.profesores && <ResumenProfesores r={resumen.profesores} />}
          </div>
        ) : (
          <div className="modal-form">
            {esProf ? (
              <p className="asignia-ayuda">
                Sube el Excel (.xlsx) con los profesores de la institución. Se lee la pestaña "BD Profesores" (o la primera con columnas
                Identificación/Documento y Profesor) y el correo institucional. Así pueden entrar y postularse también los profesores que
                no tienen cursos en la programación. Si un profesor ya existe, se actualizan sus datos. Columnas opcionales: Celular,
                Tiempo de experiencia como docente universitario (texto libre, ej. "Entre 3 y 4 años": se toma el primer número), Fecha
                de expedición de la cédula, Nivel académico o Nivel de formación (con el mismo nombre de Configuración), Tutor virtual (Sí/No)
                y Evaluación profesoral (último semestre calificado); si vienen vacías no se borra lo que ya estaba guardado.
              </p>
            ) : (
              <p className="asignia-ayuda">
                Sube el Excel (.xlsx) de programación. Se lee la pestaña "PROGRAMACIÓN" (o la primera que tenga columnas Código y Curso).
                Si vuelves a cargar el mismo periodo, se actualizan los cursos y se conserva lo que los profesores ya aceptaron o rechazaron.
              </p>
            )}
            <a className="asignia-enlace-formato" href={esProf ? FORMATO_PROFESORES : FORMATO_PROGRAMACION} download>
              <Download size={15} /> Descargar formato guía
            </a>
            <div className="modal-field">
              <label htmlFor="asignia-archivo">Archivo</label>
              <input id="asignia-archivo" type="file" accept=".xlsx" onChange={(e) => setArchivo(e.target.files?.[0] || null)} />
            </div>
            {!esProf && (
              <div className="modal-field">
                <label htmlFor="asignia-periodo">Periodo (opcional)</label>
                <input id="asignia-periodo" type="text" maxLength={20} placeholder="Ej. 2027-1. Si lo dejas vacío se toma del archivo"
                  list="asignia-periodos-carga" value={periodo} onChange={(e) => setPeriodo(e.target.value)} />
                <ListaPeriodos id="asignia-periodos-carga" periodos={sugeridos} />
              </div>
            )}
          </div>
        )}
        <div className="modal-actions">
          {resumen ? (
            <button className="btn-primary" onClick={onClose}>Cerrar</button>
          ) : (
            <>
              <button className="btn-secondary" onClick={onClose} disabled={enviando}>Cancelar</button>
              <button className="btn-primary" onClick={cargar} disabled={!archivo || enviando}>
                <Upload size={15} /> {enviando ? 'Cargando...' : 'Cargar'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function PostulacionesModal({ cursoId, onClose, onCambio, puedeDecidir }) {
  const [data, setData] = useState(null)

  const cargar = useCallback(() => listarPostulaciones(cursoId)
    .then(setData)
    .catch((e) => { alertError(e.message); onClose() }), [cursoId, onClose])

  useEffect(() => { cargar() }, [cargar])

  const aprobar = async (p) => {
    const ok = await confirmAccion({
      title: '¿Asignar el curso?',
      text: `${data.curso.codigo} ${data.curso.curso} (grupo ${data.curso.grupo || '—'}) quedará asignado y aceptado por ${p.nombre}. Las demás postulaciones de este curso se descartarán.`,
      icon: 'question',
      confirmButtonText: 'Sí, asignar',
    })
    if (!ok) return
    try {
      await aprobarPostulacion(p.id)
      toastExito('Curso asignado')
      onCambio()
      onClose()
    } catch (e) { alertError(e.message) }
  }

  const [rechazoId, setRechazoId] = useState(null) // postulación con el formulario de rechazo abierto

  const abierto = puedeDecidir && data && ['vacio', 'postulado'].includes(data.curso.verificacion)

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box asignia-modal asignia-modal-post" role="dialog" aria-modal="true" aria-labelledby="asignia-post-titulo">
        <div className="modal-header">
          <h3 id="asignia-post-titulo">Postulaciones</h3>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        {!data ? (
          <div className="loading-box"><span className="loader"></span>Cargando...</div>
        ) : (
          <div className="modal-form">
            <section className="asignia-ficha" aria-label="Curso">
              <h4 className="asignia-ficha-titulo">{data.curso.curso}</h4>
              <dl className="asignia-ficha-datos">
                <div><dt>Código</dt><dd>{data.curso.codigo}</dd></div>
                <div><dt>Grupo</dt><dd>{data.curso.grupo || '—'}</dd></div>
                <div><dt>Jornada</dt><dd>{data.curso.jornada || '—'}</dd></div>
                <div><dt>H. semana</dt><dd>{data.curso.horas_semana || '—'}</dd></div>
                <div className="asignia-ficha-ancho"><dt>Programa</dt><dd>{data.curso.programa || '—'}</dd></div>
                <div className="asignia-ficha-ancho"><dt>Sede</dt><dd>{data.curso.sede || '—'}</dd></div>
                <div className="asignia-ficha-completo">
                  <dt>Días y horario</dt>
                  <dd>
                    {(data.curso.horario || []).length === 0 ? 'Sin horario' : (
                      <ul className="asignia-ficha-horario">
                        {data.curso.horario.map((h, i) => (
                          <li key={i}><strong>{h.dia}</strong> {h.hora}{h.aula ? ` · ${h.aula}` : ''}</li>
                        ))}
                      </ul>
                    )}
                  </dd>
                </div>
              </dl>
            </section>
            <h4 className="modal-section-title">Postulaciones ({data.postulaciones.length})</h4>
            {data.postulaciones.length === 0 ? (
              <p className="asignia-ayuda">Este curso no tiene postulaciones.</p>
            ) : (
              <ul className="asignia-post-lista">
                {data.postulaciones.map(p => (
                  <li key={p.id} className="asignia-post-item">
                    <div className="asignia-post-info">
                      <div className="asignia-post-nombre">
                        <strong>{p.nombre}</strong>
                        <MarcaEstado t={ESTADO_POST[p.estado]} label={ESTADO_POST[p.estado] ? undefined : p.estado} />
                        <CoincidenciaDetalle m={p.coincidencia} />
                      </div>
                      <span className="asignia-post-datos">
                        CC {p.documento} · {p.correo} · {new Date(p.created_at).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' })}
                        {' · '}Evaluación profesoral: {p.calificacion_sicau ?? 'sin registrar'}
                      </span>
                      <span className="asignia-acciones"><VerCalificacion profesor={p} periodo={data.curso.periodo} /><VerInduccion profesor={p} /></span>
                      {p.causal && <span className="asignia-post-datos">Motivo: {p.causal}{p.motivo ? ` — "${p.motivo}"` : ''}</span>}
                    </div>
                    {p.estado === 'pendiente' && abierto && rechazoId !== p.id && (
                      <div className="asignia-post-acciones">
                        <button className="btn-secondary asignia-btn-fila asignia-btn-peligro" onClick={() => setRechazoId(p.id)}><XCircle size={15} /> Rechazar</button>
                        <button className="btn-secondary asignia-btn-fila" onClick={() => aprobar(p)}><CheckCircle2 size={15} /> Asignar</button>
                      </div>
                    )}
                    {rechazoId === p.id && (
                      <RechazoPostulacion postulacion={p} onCancelar={() => setRechazoId(null)}
                        onHecho={() => { setRechazoId(null); onCambio(); cargar() }} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  )
}

// Crear (profesor = null) o editar un profesor de la base.
function ProfesorModal({ profesor, catalogos, onClose, onGuardado }) {
  const [form, setForm] = useState({
    documento: profesor?.documento || '', nombre: profesor?.nombre || '',
    correo: profesor?.correo || '', vinculacion: profesor?.vinculacion || '',
    url_imagen_perfil: profesor?.url_imagen_perfil || '', anios_experiencia: profesor?.anios_experiencia ?? 0,
    tipo_estudio: profesor?.tipo_estudio || '',
    nivel_academico_id: profesor?.nivel_academico_id ? String(profesor.nivel_academico_id) : '',
    requerimientos: profesor?.requerimientos || [],
    induccion_realizada: Boolean(profesor?.induccion_realizada),
    calificacion_sicau: profesor?.calificacion_sicau ?? '',
    celular: profesor?.celular || '',
    fecha_expedicion_cedula: profesor?.fecha_expedicion_cedula || '',
  })
  const [guardando, setGuardando] = useState(false)
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  const listo = form.documento.trim() && form.nombre.trim() && form.correo.trim()

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    try {
      if (profesor) await actualizarProfesor(profesor.id, form)
      else await crearProfesor(form)
      toastExito(profesor ? 'Profesor actualizado' : 'Profesor creado')
      onGuardado()
      onClose()
    } catch (err) { alertError(err.message) }
    setGuardando(false)
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !guardando && onClose()}>
      <form className="modal-box asignia-modal" role="dialog" aria-modal="true" aria-labelledby="asignia-prof-titulo" onSubmit={guardar}>
        <div className="modal-header">
          <h3 id="asignia-prof-titulo">{profesor ? 'Editar profesor' : 'Nuevo profesor'}</h3>
          <button type="button" className="modal-close" onClick={onClose} disabled={guardando} aria-label="Cerrar">✕</button>
        </div>
        <div className="modal-form">
          <p className="asignia-ayuda">Con documento y correo el profesor puede entrar a la pantalla pública de Mi cátedra y postularse.</p>
          <div className="modal-row">
            <div className="modal-field">
              <label htmlFor="prof-doc">Documento</label>
              <input id="prof-doc" type="text" inputMode="numeric" maxLength={20} required autoFocus
                value={form.documento} onChange={set('documento')} placeholder="Sin puntos ni espacios" />
            </div>
            <div className="modal-field">
              <label htmlFor="prof-vin">Vinculación (opcional)</label>
              <SelectVinculacion id="prof-vin" value={form.vinculacion} onChange={set('vinculacion')} />
            </div>
          </div>
          <div className="modal-field">
            <label htmlFor="prof-nom">Nombre completo</label>
            <input id="prof-nom" type="text" maxLength={150} required value={form.nombre} onChange={set('nombre')} />
          </div>
          <div className="modal-field">
            <label htmlFor="prof-cor">Correo institucional</label>
            <input id="prof-cor" type="email" maxLength={150} required value={form.correo} onChange={set('correo')} placeholder="nombre@pascualbravo.edu.co" />
          </div>
          {profesor && (
            <p className="asignia-ayuda">Cambiar documento o correo no modifica los cursos ya asignados con los datos anteriores.</p>
          )}

          <h4 className="modal-section-title">Perfil</h4>
          <div className="asignia-perfil-cab">
            <AvatarProfesor url={form.url_imagen_perfil.trim()} nombre={form.nombre} tamano={56} />
            <div className="modal-field" style={{ flex: 1 }}>
              <label htmlFor="prof-img">Enlace de la imagen de perfil (opcional)</label>
              <input id="prof-img" type="url" maxLength={500} value={form.url_imagen_perfil} onChange={set('url_imagen_perfil')} placeholder="https://..." />
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label htmlFor="prof-anios">Años de experiencia</label>
              <input id="prof-anios" type="number" min={0} max={80} step={1} value={form.anios_experiencia} onChange={set('anios_experiencia')} />
            </div>
            <div className="modal-field">
              <label htmlFor="prof-nivel">Nivel académico</label>
              <SelectBuscable id="prof-nivel" value={form.nivel_academico_id} onChange={set('nivel_academico_id')}>
                <option value="">Sin nivel</option>
                {catalogos.niveles.map(n => <option key={n.id} value={n.id}>{n.nombre} ({n.min_horas}–{n.max_horas} h)</option>)}
              </SelectBuscable>
            </div>
          </div>
          <div className="modal-field">
            <label htmlFor="prof-estudio">Tipo de estudio (opcional)</label>
            <input id="prof-estudio" type="text" maxLength={200} value={form.tipo_estudio} onChange={set('tipo_estudio')} placeholder="Ej. Ingeniero de software - Especialista en ciberseguridad" />
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label htmlFor="prof-celular">Número celular (opcional)</label>
              <input id="prof-celular" type="tel" inputMode="numeric" maxLength={15} value={form.celular} onChange={set('celular')} placeholder="3001234567" />
            </div>
            <div className="modal-field">
              <label htmlFor="prof-fechacedula">Fecha de expedición de la cédula (opcional)</label>
              <input id="prof-fechacedula" type="date" value={form.fecha_expedicion_cedula} onChange={set('fecha_expedicion_cedula')} />
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label htmlFor="prof-sicau">Evaluación profesoral (opcional)</label>
              <input id="prof-sicau" type="number" min={0} max={100} step="0.01" value={form.calificacion_sicau}
                onChange={set('calificacion_sicau')} placeholder="Último semestre calificado" />
            </div>
            <div className="modal-field">
              <span className="asignia-ayuda">Tutor virtual</span>
              <label className="cal-config-check" htmlFor="prof-induccion">
                <input id="prof-induccion" type="checkbox" checked={form.induccion_realizada}
                  onChange={(e) => setForm(f => ({ ...f, induccion_realizada: e.target.checked }))} />
                Tiene el certificado de tutor virtual
              </label>
            </div>
          </div>
          <p id="prof-reqs-titulo" className="asignia-ayuda">Requerimientos técnicos/profesionales que cumple (el profesor también puede marcarlos con su nivel desde su pantalla):</p>
          <RequerimientosChecks id="prof-reqs-titulo" catalogo={catalogos.requerimientos} valor={form.requerimientos}
            onChange={(requerimientos) => setForm(f => ({ ...f, requerimientos }))} />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={guardando}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={!listo || guardando}>
            <Save size={15} /> {guardando ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  )
}

function ProfesoresTab({ profesores, carga, periodo, puedeEditar, onCambio, nuevo, onNuevoCerrado, catalogos, redacto }) {
  const [editando, setEditando] = useState(null) // null | 'nuevo' | profesor
  // Lista o catálogo, en la URL (?vista=catalogo) para que F5 conserve la vista.
  const [params, setParams] = useSearchParams()
  const catalogo = params.get('vista') === 'catalogo'
  const verVista = (v) => setParams(v === 'catalogo' ? { tab: 'profesores', vista: v } : { tab: 'profesores' }, { replace: true })
  const [habilidad, setHabilidad] = useState('') // id de la habilidad que debe tener
  const [busqueda, setBusqueda] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  // Cartas de carga mínima del periodo por documento (generada / gestionada).
  const [cartas, setCartas] = useState({})
  useEffect(() => {
    if (!periodo) return
    listarSolicitudesHoras(periodo).then(l => setCartas(Object.fromEntries(l.map(c => [c.documento, c])))).catch(() => {})
  }, [periodo])

  // Base de profesores con su carga (cursos y horas) del periodo mostrado.
  const filas = useMemo(() => profesores.map(p => {
    const c = carga[claveProfesor(p.documento, p.nombre)] || { horas: 0, cursos: 0 }
    const nivel = p.nivel_nombre ? { nombre: p.nivel_nombre, min_horas: p.min_horas, max_horas: p.max_horas } : null
    return { ...p, cursos: c.cursos, horas: fmtHoras(c.horas), horasNum: c.horas, nivel, alerta: alertaHoras(c.horas, nivel) }
  }), [profesores, carga])

  const [rapido, setRapido] = useState(null)
  const base = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const cumple = RAPIDOS.find(r => r.v === rapido)?.cumple
    return filas
      .filter(p => !q || [p.documento, p.nombre, p.correo, p.vinculacion, p.celular, p.tipo_estudio].some(v => (v || '').toLowerCase().includes(q)))
      .filter(p => !cumple || cumple(p))
      .filter(p => !habilidad || (p.habilidades || []).some(h => String(h.id) === habilidad))
  }, [filas, busqueda, rapido, habilidad])
  const { filtered, colProps, anyFilter, clearFilters } = useColumnFilters(base, COL_GETTERS_PROF, () => setPage(1))
  const [orden, setOrden] = useState('') // '' = por nombre · 'menos' · 'mas' (horas del periodo)
  const ordenados = useMemo(() => (orden
    ? [...filtered].sort((a, b) => (orden === 'menos' ? a.horasNum - b.horasNum : b.horasNum - a.horasNum))
    : filtered), [filtered, orden])
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const visibles = ordenados.slice((page - 1) * perPage, page * perPage)

  // Habilidades que tiene al menos un profesor, por nombre.
  const habilidadesUsadas = useMemo(() => [...new Map(filas.flatMap(p => (p.habilidades || []).map(h => [h.id, h.nombre])))]
    .sort((a, b) => a[1].localeCompare(b[1], 'es')), [filas])

  const quitar = async (p) => {
    const ok = await confirmAccion({
      title: '¿Quitar al profesor?',
      text: `${p.nombre} (${p.documento}) saldrá de la base de profesores. Sus cursos y postulaciones del periodo no cambian; si no tiene ninguno, ya no podrá entrar a la pantalla pública.`,
      icon: 'warning',
      confirmButtonText: 'Sí, quitar',
    })
    if (!ok) return
    try {
      await borrarProfesor(p.id)
      toastExito('Profesor quitado')
      onCambio()
    } catch (e) { alertError(e.message) }
  }

  // Desactivar no borra nada: solo bloquea el acceso y las asignaciones nuevas.
  const alternarActivo = async (p) => {
    const activar = p.activo === false
    const motivo = activar
      ? (await confirmAccion({ title: '¿Activar al profesor?', text: `${p.nombre} podrá volver a entrar, postularse y recibir cursos.`, icon: 'question', confirmButtonText: 'Sí, activar' })) && ''
      : await pedirTexto({ title: `Motivo para desactivar a ${p.nombre}`, confirmButtonText: 'Desactivar', maxLength: 300, vacio: 'Escribe el motivo' })
    if (motivo === false || motivo === null) return
    try {
      await cambiarEstadoProfesor(p.id, activar, motivo)
      toastExito(activar ? 'Profesor activado' : 'Profesor desactivado')
      onCambio()
    } catch (e) { alertError(e.message) }
  }

  const modal = (editando || nuevo) && (
    <ProfesorModal profesor={editando || null} catalogos={catalogos} onClose={() => { setEditando(null); onNuevoCerrado() }} onGuardado={onCambio} />
  )

  if (!profesores.length) {
    return (
      <div className="asignia-vacio">
        <p>Aún no hay base de profesores. Usa "Traer de la programación" para registrar los profesores de los cursos cargados, o "Cargar profesores" para subir el Excel (pestaña "BD Profesores"; "Formato guía" trae un ejemplo){puedeEditar ? ' o "Nuevo profesor" para crearlos uno por uno.' : '.'}</p>
        {modal}
      </div>
    )
  }

  return (
    <>
      <div className="filters-bar">
        <div className="filter-input-wrapper">
          <Search size={15} className="filter-icon" />
          <input className="filter-input" placeholder="Buscar documento, nombre, correo, celular, vinculación o estudio..."
            value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setPage(1) }} aria-label="Buscar profesor" />
        </div>
        <SelectBuscable className="filter-select" value={habilidad} onChange={(e) => { setHabilidad(e.target.value); setPage(1) }} aria-label="Filtrar por habilidad">
          <option value="">Todas las habilidades</option>
          {habilidadesUsadas.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </SelectBuscable>
        {(anyFilter || habilidad) && <button className="btn-secondary" onClick={() => { clearFilters(); setHabilidad('') }}>Limpiar filtros</button>}
        <div className="prof-vistas" role="group" aria-label="Forma de ver los profesores">
          {[['lista', 'Lista', List], ['catalogo', 'Catálogo', LayoutGrid]].map(([v, label, Icono]) => {
            const activa = catalogo === (v === 'catalogo')
            return (
              <button key={v} type="button" className={`asignia-rapido${activa ? ' activo' : ''}`} aria-pressed={activa} onClick={() => verVista(v)}>
                <Icono size={15} aria-hidden="true" /> {label}
              </button>
            )
          })}
        </div>
        <ExportMenu title="Mi cátedra profesores" columns={COLUMNAS_PROF_EXPORT} rows={ordenados} allRows={filas} />
        <span className="results-count">{filtered.length} profesor{filtered.length !== 1 ? 'es' : ''}</span>
      </div>
      <div className="asignia-rapidos" role="group" aria-label="Ver solo">
        <span className="asignia-dato">Ver solo:</span>
        {RAPIDOS.map(r => (
          <button key={r.v} type="button" className={`asignia-rapido${rapido === r.v ? ' activo' : ''}`} aria-pressed={rapido === r.v}
            onClick={() => { setRapido(x => (x === r.v ? null : r.v)); setPage(1) }}>
            {r.label} · {filas.filter(r.cumple).length}
          </button>
        ))}
        <span className="asignia-dato">Ordenar:</span>
        {[['menos', 'Menos horas primero'], ['mas', 'Más horas primero']].map(([v, label]) => (
          <button key={v} type="button" className={`asignia-rapido${orden === v ? ' activo' : ''}`} aria-pressed={orden === v}
            onClick={() => { setOrden(x => (x === v ? '' : v)); setPage(1) }}>
            {label}
          </button>
        ))}
      </div>
      {catalogo ? (
        <CatalogoProfesores profesores={visibles} colProps={colProps} periodo={periodo} puedeEditar={puedeEditar} onEditar={setEditando} onAlternar={alternarActivo} />
      ) : (
      <div className="table-wrapper">
        <table className="data-table asignia-tabla asignia-tabla-prof">
          <thead>
            <tr>
              <th><span className="pc-th-filtros"><ColumnFilter label="Profesor" {...colProps('nombre')} /><ColumnFilter label="Contratación" {...colProps('vinculacion')} /></span></th>
              <th><span className="pc-th-filtros"><ColumnFilter label={`Carga ${periodo || ''}`} {...colProps('nivel')} /><ColumnFilter label="Nivel" {...colProps('academico')} /></span></th>
              <th><span className="pc-th-filtros"><ColumnFilter label="Tipo de estudio" {...colProps('estudio')} /><ColumnFilter label="Imparte en" {...colProps('imparte')} /></span></th>
              <th><ColumnFilter label="Tutor virtual" {...colProps('induccion')} /></th>
              <th><ColumnFilter label="Evaluación profesoral" {...colProps('sicau')} /></th>
              <th><ColumnFilter label="Habilidades" {...colProps('habilidades')} /></th>
              <th className="asignia-col-acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibles.length === 0 ? (
              <tr><td colSpan={7} className="asignia-sin-filas">No hay profesores con estos filtros.</td></tr>
            ) : visibles.map(p => (
              <tr key={p.id}>
                <td data-label="Profesor">
                  <CeldaProfesor nombre={p.nombre} documento={p.documento} correo={p.correo} vinculacion={p.vinculacion}
                    avatar={<AvatarProfesor url={p.url_imagen_perfil} nombre={p.nombre} tamano={32} ampliable />}>
                    {p.activo === false && <span className="pc-linea-libre"><MarcaAlerta grave texto="Inactivo" title={p.inactivo_motivo || undefined} /></span>}
                    <span className="pc-linea pc-sec pc-contacto"><CopiarDato texto={p.documento} etiqueta="Documento" /></span>
                    {p.celular && <span className="pc-linea pc-sec pc-contacto"><CopiarDato texto={p.celular} etiqueta="Celular" /></span>}
                  </CeldaProfesor>
                </td>
                <td data-label="Carga">
                  <BarraCarga horas={p.horasNum} cursos={p.cursos} nivel={p.nivel} alerta={p.alerta} />
                  <AlertaHoras soloCarta nivel={p.nivel} horas={p.horasNum} alerta={p.alerta} profesor={p}
                    solicitud={periodo ? { periodo, redacto, carta: cartas[p.documento], onCarta: (c) => setCartas(m => ({ ...m, [c.documento]: c })) } : null} />
                </td>
                <td data-label="Tipo de estudio">
                  <div className="asignia-celda">
                    <span className={p.tipo_estudio ? undefined : 'pc-sec'}>{p.tipo_estudio || 'Sin registrar'}</span>
                    {p.imparte_en && <span className="asignia-dato">Imparte en {p.imparte_en}</span>}
                  </div>
                </td>
                <td data-label="Tutor virtual">
                  <MarcaEstado t={p.induccion_realizada ? TONOS.aceptado : TONOS.responder} label={p.induccion_realizada ? 'Certificado' : 'Sin certificado'} />
                </td>
                <td data-label="Evaluación profesoral">{p.calificacion_sicau != null ? <strong className="pc-principal">{p.calificacion_sicau}</strong> : <span className="pc-sec">Sin registrar</span>}</td>
                <td data-label="Habilidades"><HabilidadesProfesor habilidades={p.habilidades} /></td>
                <td data-label="Acciones" className="asignia-col-acciones">
                  <div className="asignia-acciones">
                    <VerInduccion profesor={p} icono />
                    {periodo && <VerCalificacion profesor={p} periodo={periodo} icono />}
                    {puedeEditar && (
                      <>
                        <button className="btn-icon asignia-accion asignia-tip" onClick={() => setEditando(p)}
                          data-tip="Editar profesor" aria-label={`Editar a ${p.nombre}`}><Pencil size={15} /></button>
                        <button className="btn-icon asignia-accion asignia-tip" onClick={() => alternarActivo(p)}
                          data-tip={p.activo === false ? 'Activar profesor' : 'Desactivar profesor: no podrá entrar ni recibir cursos'}
                          aria-label={`${p.activo === false ? 'Activar' : 'Desactivar'} a ${p.nombre}`}>
                          {p.activo === false ? <UserCheck size={15} /> : <UserX size={15} />}
                        </button>
                        <button className="btn-icon asignia-accion asignia-btn-peligro asignia-tip" onClick={() => quitar(p)}
                          data-tip="Quitar de la base de profesores" aria-label={`Quitar a ${p.nombre}`}><Trash2 size={15} /></button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <Paginacion page={page} totalPages={totalPages} total={filtered.length} perPage={perPage} onPage={setPage} onPerPage={n => { setPerPage(n); setPage(1) }} />
      {modal}
    </>
  )
}

// El profesor ve sus cursos en el enlace por documento + correo: dato que falta en el curso, o ''.
const datoFaltante = (c) => (!c.profesor_nombre ? ''
  : [!c.profesor_documento && 'documento', !c.profesor_correo && 'correo'].filter(Boolean).join(' y '))

export default function AsigniaAdmin() {
  // Permisos por capacidad (se combinan en el rol): asignia_view ver · asignia_load cargar/editar ·
  // asignia_postulaciones decidir postulaciones y liberar · asignia_config configuración · asignia_manage todo.
  const { permissions, profile } = usePermissions()
  const codigos = new Set((permissions?.modules || []).flatMap(m => m.submodules.map(s => s.submodule_code)))
  const todo = codigos.has('asignia_manage')
  const puedeDecidir = todo || codigos.has('asignia_postulaciones')
  const puedeCargar = todo || codigos.has('asignia_load')
  const puedeConfig = todo || codigos.has('asignia_config')
  // La pestaña vive en la URL (?tab=): F5 o un enlace compartido abren la misma.
  const [params, setParams] = useSearchParams()
  const TABS = ['programacion', 'cursos', 'aulas', 'calendario', 'profesores', 'postulaciones', 'tutor', 'configuracion']
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'programacion'
  const setTab = (t) => setParams(t === 'programacion' ? {} : { tab: t }, { replace: true })
  const [data, setData] = useState(null) // null = cargando
  const [tiposGrupo, setTiposGrupo] = useState([]) // de SICAU; vacío mientras no haya endpoint
  const [sicauAbierto, setSicauAbierto] = useState(false)
  useEffect(() => { listarTiposGrupo().then(r => setTiposGrupo(r.tipos)).catch((e) => alertError(e.message)) }, [])
  const [profesores, setProfesores] = useState([])
  const [periodo, setPeriodo] = useState('')
  const [estado, setEstado] = useState('')
  const [sede, setSede] = useState('')
  const [jornada, setJornada] = useState('')
  const [horarioF, setHorarioF] = useState({ dia: '', franja: '', horas: '' }) // día, franja y horas por semana
  const [busqueda, setBusqueda] = useState('')
  const [soloFaltantes, setSoloFaltantes] = useState(false) // cursos cuyo profesor no los ve en su enlace
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [cargaAbierta, setCargaAbierta] = useState(null) // 'programacion' | 'profesores'
  const [postCurso, setPostCurso] = useState(null)
  const [cursoEdit, setCursoEdit] = useState(null) // null | 'nuevo' | curso
  // Sube cuando se guarda una clase: el calendario vuelve a pedir sus datos.
  const [calRecarga, setCalRecarga] = useState(0)
  const [profNuevo, setProfNuevo] = useState(false)
  const [resumenSinc, setResumenSinc] = useState(null) // resultado de "Traer de la programación"
  const [borrandoLote, setBorrandoLote] = useState(false)
  const [masFiltros, setMasFiltros] = useState(false) // sede, jornada, día, horario y horas, plegados

  const cargar = useCallback((p) => listarCursosAsignia(p)
    .then((r) => { setData(r); setPeriodo(r.periodo || '') })
    .catch((e) => { setData({ periodo: null, periodos: [], cursos: [] }); alertError(e.message) }), [])

  const cargarProfes = useCallback(() => listarProfesores()
    .then(setProfesores)
    .catch((e) => alertError(e.message)), [])

  // Catálogos de Mi cátedra: habilidades (las de la pestaña Cursos) y niveles académicos.
  const [catalogos, setCatalogos] = useState({ requerimientos: [], niveles: [] })
  const cargarCatalogos = useCallback(() => Promise.all([listarRequerimientos(), listarNiveles()])
    .then(([requerimientos, niveles]) => setCatalogos({ requerimientos, niveles }))
    .catch((e) => alertError(e.message)), [])

  useEffect(() => { cargar(); cargarProfes(); cargarCatalogos() }, [cargar, cargarProfes, cargarCatalogos])

  const carga = useMemo(() => cargaPorProfesor(data?.cursos || []), [data])
  // Nivel académico de cada profesor de la base, por documento (alerta de horas en Programación).
  const nivelPorDoc = useMemo(() => Object.fromEntries(profesores.filter(p => p.nivel_nombre)
    .map(p => [p.documento, { nombre: p.nivel_nombre, min_horas: p.min_horas, max_horas: p.max_horas }])), [profesores])
  // Cada curso con las horas acumuladas de su profesor en el periodo y su alerta de nivel.
  const cursos = useMemo(() => (data?.cursos || []).map(c => {
    const k = claveProfesor(c.profesor_documento, c.profesor_nombre)
    const horas = carga[k]?.horas || 0
    const nivel = nivelPorDoc[c.profesor_documento] || null
    const tipo = tiposGrupo.find(t => t.id === c.tipo_grupo_id)
    return { ...c, horas_profesor: k ? fmtHoras(horas) : null, nivel_profesor: nivel, alerta_horas: k ? alertaHoras(horas, nivel) : null,
      sicau: c.sicau_estado || 'Sin sincronizar', tipo_grupo: tipo?.nombre || (c.tipo_grupo_id && `ID ${c.tipo_grupo_id}`), datos_sicau: datosSicau(c, tipo) }
  }), [data, carga, nivelPorDoc, tiposGrupo])
  const datosSicauGuardados = (c) => setData(d => ({ ...d, cursos: d.cursos.map(x => (x.id === c.id
    ? { ...x, tipo_estudio: c.tipo_estudio, tipo_grupo_id: c.tipo_grupo_id, capacidad: c.capacidad, sicau_jornada: c.sicau_jornada,
        sicau_vinculacion: c.sicau_vinculacion, tipo_intensidad: c.tipo_intensidad, sicau_estado: c.sicau_estado, updated_at: c.updated_at } : x)) }))
  const conteo = useMemo(() => {
    const c = {}
    cursos.forEach(x => { const k = claveEstado(x); c[k] = (c[k] || 0) + 1 })
    return c
  }, [cursos])
  const faltantes = useMemo(() => cursos.filter(datoFaltante), [cursos])
  const profesFaltantes = new Set(faltantes.map(c => c.profesor_nombre)).size
  const sedes = useMemo(() => [...new Set(cursos.map(c => c.sede).filter(Boolean))].sort(), [cursos])
  const jornadas = useMemo(() => [...new Set(cursos.map(c => c.jornada).filter(Boolean))].sort(), [cursos])
  const horasOpciones = useMemo(() => horasDistintas(cursos), [cursos])
  const setH = (k) => (e) => { setHorarioF(x => ({ ...x, [k]: e.target.value })); setPage(1) }

  const baseFiltrada = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return cursos.filter(c =>
      (!estado || claveEstado(c) === estado) &&
      (!soloFaltantes || datoFaltante(c)) &&
      (!sede || c.sede === sede) &&
      (!jornada || c.jornada === jornada) &&
      cumpleHorario(c, horarioF) &&
      (!q || [c.codigo, c.curso, c.programa, c.grupo, c.sede, c.profesor_nombre, c.profesor_documento, c.profesor_correo]
        .some(v => (v || '').toLowerCase().includes(q))))
  }, [cursos, estado, soloFaltantes, sede, jornada, horarioF, busqueda])
  const { filtered: filtrados, colProps, anyFilter, clearFilters } = useColumnFilters(baseFiltrada, COL_GETTERS, () => setPage(1))

  const totalPages = Math.max(1, Math.ceil(filtrados.length / perPage))
  const visibles = filtrados.slice((page - 1) * perPage, page * perPage)
  // Sobre todas las filas filtradas, no solo la página: la casilla del encabezado marca todas.
  const sel = useSeleccionLote(filtrados)

  const filtrosPlegados = [sede, jornada, horarioF.dia, horarioF.franja, horarioF.horas].filter(Boolean).length
  const hayFiltros = anyFilter || estado || soloFaltantes || sede || jornada || busqueda || Object.values(horarioF).some(Boolean)
  const limpiarTodo = () => { clearFilters(); setEstado(''); setSoloFaltantes(false); setSede(''); setJornada(''); setHorarioF({ dia: '', franja: '', horas: '' }); setBusqueda(''); setPage(1) }
  const cambiarPeriodo = (p) => { setData(null); setPage(1); setSoloFaltantes(false); setSede(''); setJornada(''); setHorarioF({ dia: '', franja: '', horas: '' }); cargar(p) }

  // Registra en la pestaña Profesores a los de la programación ya cargada del periodo.
  const traerProfesores = async () => {
    const ok = await confirmAccion({
      title: '¿Traer los profesores de la programación?',
      text: `Se registran en esta pestaña los profesores de los cursos del periodo ${data.periodo}, identificados por documento. Si ya existen se actualizan sus datos; un dato vacío no borra lo guardado.`,
      icon: 'question',
      confirmButtonText: 'Sí, traerlos',
    })
    if (!ok) return
    try {
      setResumenSinc(await sincronizarProfesores(data.periodo))
      cargarProfes()
    } catch (e) { alertError(e.message) }
  }

  // Tutor Virtual: lo que dice Moodle (certificado Ser+ Digital Docente) queda en la columna de Profesores.
  const [trayendoCert, setTrayendoCert] = useState(false)
  const traerCertificados = async () => {
    setTrayendoCert(true)
    try {
      const r = await sincronizarTutorVirtual()
      await cargarProfes()
      toastExito(`${r.certificados} de ${r.revisados} profesores con certificado en Moodle${r.nuevos.length ? ` (${r.nuevos.length} nuevos)` : ''}`
        + `${r.sinCuenta ? `. ${r.sinCuenta} sin cuenta en Moodle` : ''}${r.sinRespuesta ? `. ${r.sinRespuesta} sin respuesta de Moodle` : ''}`)
    } catch (e) { alertError(e.message) }
    setTrayendoCert(false)
  }

  const copiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(ENLACE_PROFESORES)
      toastExito('Enlace copiado')
    } catch {
      alertError(`No se pudo copiar. El enlace es: ${ENLACE_PROFESORES}`)
    }
  }

  const liberar = async (c) => {
    const ok = await confirmAccion({
      title: '¿Liberar el curso?',
      text: `${c.codigo} ${c.curso} (grupo ${c.grupo || '—'}) quedará vacante${c.profesor_nombre ? ` y ${c.profesor_nombre} dejará de tenerlo asignado` : ''}. Volverá a aparecer como disponible para que cualquier profesor se postule. Las postulaciones pendientes se descartarán.`,
      confirmButtonText: 'Sí, liberar',
    })
    if (!ok) return
    try {
      await liberarCurso(c.id)
      toastExito('Curso liberado')
      cargar(periodo)
    } catch (e) { alertError(e.message) }
  }

  const borrar = async (c) => {
    const ok = await confirmAccion({
      title: '¿Borrar el curso?',
      text: `${c.codigo} ${c.curso} (grupo ${c.grupo || '—'}) saldrá de la programación ${c.periodo}${c.profesor_nombre ? `, junto con la asignación a ${c.profesor_nombre}` : ''} y sus postulaciones. Si vuelve a venir en el Excel se creará de nuevo.${c.sicau !== 'Sin sincronizar' ? ' Ojo: este curso se envió a SICAU y borrarlo aquí NO lo elimina allá.' : ''}`,
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    })
    if (!ok) return
    try {
      await borrarCurso(c.id)
      toastExito('Curso borrado')
      cargar(periodo)
    } catch (e) { alertError(e.message) }
  }

  // Borrado en lote de las filas marcadas. Sirve para limpiar a mano las filas
  // repetidas que deja una carga mal hecha.
  const borrarLote = async () => {
    const cuantos = sel.cuantas
    const conProfesor = sel.filas.filter(c => c.profesor_nombre).length
    const enSicau = sel.filas.filter(c => c.sicau !== 'Sin sincronizar').length
    const ok = await confirmAccion({
      title: `¿Borrar ${cuantos} curso${cuantos !== 1 ? 's' : ''} de la programación?`,
      text: `Sal${cuantos !== 1 ? 'en' : 'e'} de la programación ${periodo} junto con sus postulaciones${conProfesor ? ` (${conProfesor} con profesor asignado)` : ''}. Si vuelven a venir en el Excel se crean de nuevo.${enSicau ? ` Ojo: ${enSicau} se enviaron a SICAU y borrarlos aquí NO los elimina allá.` : ''}`,
      icon: 'warning',
      confirmButtonText: 'Sí, borrar',
    })
    if (!ok) return
    setBorrandoLote(true)
    try {
      const r = await borrarCursosLote(periodo, sel.ids)
      sel.limpiar()
      cargar(periodo)
      toastExito(`${r.borrados} curso${r.borrados !== 1 ? 's borrados' : ' borrado'}`)
    } catch (e) { alertError(e.message) }
    setBorrandoLote(false)
  }

  const esProf = tab === 'profesores'
  const esCursos = tab === 'cursos'
  // Pestañas sin botones de carga en el encabezado.
  const esCal = ['calendario', 'postulaciones', 'configuracion', 'tutor'].includes(tab)

  return (
    <div className="sync-page estilo-hub asignia-page">
      <div className="sync-page-header">
        <div>
          <h2>Mi cátedra</h2>
          <p className="asignia-sub">Programación académica del semestre y verificación de la asignación de profesores.</p>
        </div>
        <div className="asignia-header-acciones">
          <button className="btn-secondary" onClick={copiarEnlace} title={ENLACE_PROFESORES}><Link2 size={15} /> Copiar enlace para profesores</button>
        </div>
      </div>

      <nav className="section-nav" aria-label="Secciones de Mi cátedra">
        <button type="button" className={`section-nav-tab${tab === 'programacion' ? ' active' : ''}`} aria-current={tab === 'programacion' ? 'page' : undefined} onClick={() => setTab('programacion')}>
          <Table2 size={16} /> Programación
        </button>
        <button type="button" className={`section-nav-tab${esCursos ? ' active' : ''}`} aria-current={esCursos ? 'page' : undefined} onClick={() => setTab('cursos')}>
          <BookOpen size={16} /> Cursos
        </button>
        <button type="button" className={`section-nav-tab${tab === 'aulas' ? ' active' : ''}`} aria-current={tab === 'aulas' ? 'page' : undefined} onClick={() => setTab('aulas')}>
          <DoorOpen size={16} /> Aulas
        </button>
        <button type="button" className={`section-nav-tab${tab === 'calendario' ? ' active' : ''}`} aria-current={tab === 'calendario' ? 'page' : undefined} onClick={() => setTab('calendario')}>
          <CalendarDays size={16} /> Calendario
        </button>
        <button type="button" className={`section-nav-tab${esProf ? ' active' : ''}`} aria-current={esProf ? 'page' : undefined} onClick={() => setTab('profesores')}>
          <GraduationCap size={16} /> Profesores ({profesores.length})
        </button>
        <button type="button" className={`section-nav-tab${tab === 'postulaciones' ? ' active' : ''}`} aria-current={tab === 'postulaciones' ? 'page' : undefined} onClick={() => setTab('postulaciones')}>
          <Inbox size={16} /> Postulaciones
        </button>
        <button type="button" className={`section-nav-tab${tab === 'tutor' ? ' active' : ''}`} aria-current={tab === 'tutor' ? 'page' : undefined} onClick={() => setTab('tutor')}>
          <BadgeCheck size={16} /> Tutor Virtual
        </button>
        {puedeConfig && (
          <button type="button" className={`section-nav-tab${tab === 'configuracion' ? ' active' : ''}`} aria-current={tab === 'configuracion' ? 'page' : undefined} onClick={() => setTab('configuracion')}>
            <Settings size={16} /> Configuración
          </button>
        )}
      </nav>

      {puedeCargar && (tab === 'programacion' || esProf) && (
        <div className="asignia-barra-acciones" role="toolbar" aria-label={esProf ? 'Acciones de profesores' : 'Acciones de programación'}>
          <a className="btn-secondary" href={esProf ? FORMATO_PROFESORES : FORMATO_PROGRAMACION} download><Download size={15} /> Formato guía</a>
          {esProf ? (
            <>
              {data?.periodo && <button className="btn-secondary" onClick={traerProfesores}><RefreshCw size={15} /> Traer de la programación</button>}
              <button className="btn-secondary" onClick={traerCertificados} disabled={trayendoCert}>
                <BadgeCheck size={15} /> {trayendoCert ? 'Consultando Moodle…' : 'Traer certificados de Moodle'}
              </button>
              <button className="btn-secondary" onClick={() => setProfNuevo(true)}><UserPlus size={15} /> Nuevo profesor</button>
            </>
          ) : (
            <>
              {data?.periodo && <button className="btn-secondary" onClick={() => setSicauAbierto(true)}><CloudUpload size={15} /> Sincronizar con SICAU</button>}
              <button className="btn-secondary" onClick={() => setCursoEdit('nuevo')}><Plus size={15} /> Nueva programación</button>
            </>
          )}
          <button className="btn-primary" onClick={() => setCargaAbierta(tab)}>
            <Upload size={15} /> {esProf ? 'Cargar profesores' : 'Cargar programación'}
          </button>
        </div>
      )}

      {esCursos ? (
        <CursosCatalogo puedeEditar={puedeCargar} puedeConfig={puedeConfig} onCambio={cargarCatalogos} />
      ) : tab === 'aulas' ? (
        <AulasInventario periodo={data?.periodo} puedeEditar={puedeConfig} />
      ) : tab === 'tutor' ? (
        <SolicitudesTutor puedeDecidir={puedeDecidir} />
      ) : tab === 'configuracion' ? (
        puedeConfig ? <AsigniaConfiguracion periodo={data?.periodo} puedeEditar={puedeConfig} onCatalogos={() => { cargarCatalogos(); cargarProfes(); cargar(periodo) }} /> : null
      ) : esCal ? (
        !data?.periodo ? <div className="asignia-vacio"><p>Aún no hay programación cargada.</p></div>
          : tab === 'calendario' ? <AsigniaCalendario periodo={data.periodo} recarga={calRecarga}
            onEditar={puedeCargar ? (id) => { const c = (data.cursos || []).find(x => x.id === id); if (c) setCursoEdit(c) } : undefined} />
            : <AsigniaPostulaciones periodo={data.periodo} puedeDecidir={puedeDecidir} onCambio={() => cargar(periodo)} />
      ) : esProf ? (
        <ProfesoresTab profesores={profesores} carga={carga} periodo={data?.periodo} puedeEditar={puedeCargar} onCambio={() => { cargarProfes(); cargar(periodo) }}
          nuevo={profNuevo} onNuevoCerrado={() => setProfNuevo(false)} catalogos={catalogos} redacto={profile?.username || ''} />
      ) : data === null ? (
        <div className="loading-box"><span className="loader"></span>Cargando...</div>
      ) : !data.periodo ? (
        <div className="asignia-vacio">
          <p>Aún no hay programación cargada. Usa "Cargar programación" para subir el Excel del semestre ("Formato guía" trae un ejemplo){puedeCargar ? ' o "Nueva programación" para crearla curso por curso.' : '.'}</p>
        </div>
      ) : (
        <>
          <div className="asignia-estados" role="group" aria-label="Filtrar por verificación">
            <button type="button" className={`asignia-estado${!estado ? ' activo' : ''}`} aria-pressed={!estado} onClick={() => { setEstado(''); setPage(1) }}>
              <span className="asignia-estado-num">{cursos.length}</span><span>Todos</span>
            </button>
            {Object.entries(ESTADOS).map(([k, e]) => (
              <button key={k} type="button" className={`asignia-estado ${e.tarjeta}${estado === k ? ' activo' : ''}`} aria-pressed={estado === k} onClick={() => { setEstado(estado === k ? '' : k); setPage(1) }}>
                <span className="asignia-estado-num">{conteo[k] || 0}</span><span>{e.label}</span>
              </button>
            ))}
          </div>

          {faltantes.length > 0 && (
            <div className="asignia-aviso">
              {profesFaltantes} profesor{profesFaltantes !== 1 ? 'es' : ''} no ve{profesFaltantes !== 1 ? 'n' : ''} {faltantes.length} curso{faltantes.length !== 1 ? 's' : ''} en su enlace porque al curso le falta el documento o el correo.{' '}
              <button type="button" className="btn-secondary" aria-pressed={soloFaltantes} onClick={() => { setSoloFaltantes(v => !v); setPage(1) }}>
                {soloFaltantes ? 'Ver todos' : 'Ver esos cursos'}
              </button>
            </div>
          )}

          <div className="filters-bar asignia-filtros-prog">
            <div className="filter-input-wrapper">
              <Search size={15} className="filter-icon" />
              <input className="filter-input" placeholder="Buscar curso, código, grupo, programa, sede, profesor, documento o correo…"
                value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setPage(1) }} aria-label="Buscar" />
            </div>
            <SelectBuscable className="filter-select" value={periodo} onChange={(e) => cambiarPeriodo(e.target.value)} aria-label="Periodo">
              {data.periodos.map(p => <option key={p.periodo} value={p.periodo}>Periodo {p.periodo}</option>)}
            </SelectBuscable>
            <button type="button" className={`btn-secondary asignia-mas-filtros${masFiltros || filtrosPlegados ? ' abierto' : ''}`}
              aria-expanded={masFiltros || filtrosPlegados > 0} aria-controls="asignia-filtros-extra" onClick={() => setMasFiltros(v => !v)}>
              <SlidersHorizontal size={15} /> Más filtros{filtrosPlegados ? ` (${filtrosPlegados})` : ''}
            </button>
            {hayFiltros && <button className="btn-secondary" onClick={limpiarTodo}>Limpiar filtros</button>}
            {puedeCargar && sel.hay && (
              <button type="button" className="btn-secondary asignia-btn-peligro" onClick={borrarLote} disabled={borrandoLote}>
                <Trash2 size={15} /> {borrandoLote ? 'Borrando…' : `Borrar ${sel.cuantas}`}
              </button>
            )}
            <ExportMenu title={`Mi cátedra ${data.periodo}`} columns={COLUMNAS_EXPORT} rows={filtrados} allRows={cursos} />
            <span className="results-count">{filtrados.length} curso{filtrados.length !== 1 ? 's' : ''}{sel.hay ? ` · ${sel.cuantas} seleccionado${sel.cuantas !== 1 ? 's' : ''}` : ''}</span>
            {(masFiltros || filtrosPlegados > 0) && (
              <div id="asignia-filtros-extra" className="asignia-filtros-extra" role="group" aria-label="Más filtros">
                <SelectBuscable className="filter-select" value={sede} onChange={(e) => { setSede(e.target.value); setPage(1) }} aria-label="Sede">
                  <option value="">Todas las sedes</option>
                  {sedes.map(s => <option key={s} value={s}>{s}</option>)}
                </SelectBuscable>
                <SelectBuscable className="filter-select" value={jornada} onChange={(e) => { setJornada(e.target.value); setPage(1) }} aria-label="Jornada">
                  <option value="">Todas las jornadas</option>
                  {jornadas.map(j => <option key={j} value={j}>{j}</option>)}
                </SelectBuscable>
                <SelectBuscable className="filter-select" value={horarioF.dia} onChange={setH('dia')} aria-label="Día de la semana">
                  <option value="">Todos los días</option>
                  {DIAS_SEMANA.map(d => <option key={d} value={d}>{d}</option>)}
                </SelectBuscable>
                <SelectBuscable className="filter-select" value={horarioF.franja} onChange={setH('franja')} aria-label="Horario">
                  <option value="">Todo el horario</option>
                  {FRANJAS.map(f => <option key={f.v} value={f.v}>{f.label}</option>)}
                </SelectBuscable>
                <SelectBuscable className="filter-select" value={horarioF.horas} onChange={setH('horas')} aria-label="Horas por semana">
                  <option value="">Todas las horas</option>
                  {horasOpciones.map(h => <option key={h} value={h}>{h} h/semana</option>)}
                </SelectBuscable>
              </div>
            )}
          </div>

          <div className="table-wrapper">
            <table className="data-table asignia-tabla asignia-tabla-prog">
              <colgroup>
                {puedeCargar && <col className="pc-check" />}
                <col className="pc-curso" /><col className="pc-nivel" /><col className="pc-agrupamiento" /><col className="pc-sicau" /><col className="pc-sicau" /><col className="pc-sede" /><col className="pc-horario" />
                <col className="pc-col-profesor" /><col className="pc-horas" /><col className="pc-estado" /><col className="pc-acciones" />
              </colgroup>
              <thead>
                <tr>
                  {puedeCargar && (
                    <th className="asignia-col-check">
                      <input type="checkbox" aria-label="Seleccionar todos los cursos" title="Seleccionar todos los cursos, de todas las páginas" checked={sel.todas}
                        disabled={filtrados.length === 0} onChange={sel.toggleTodas} />
                    </th>
                  )}
                  <th><span className="pc-th-filtros"><ColumnFilter label="Curso" {...colProps('curso')} /><ColumnFilter label="Programa" {...colProps('programa')} /></span></th>
                  <th className="pc-num"><ColumnFilter label="Nivel" {...colProps('nivel')} /></th>
                  <th><ColumnFilter label="Agrupamiento" {...colProps('agrupamiento')} /></th>
                  <th><span className="pc-th-filtros"><ColumnFilter label="Tipo de grupo" {...colProps('tipoGrupo')} /><ColumnFilter label="Tipo de estudio" {...colProps('tipoEstudio')} /></span></th>
                  <th><span className="pc-th-filtros"><ColumnFilter label="Jornada" {...colProps('jornadaSicau')} /><ColumnFilter label="Vinculación" {...colProps('vinculacionSicau')} /><ColumnFilter label="Intensidad" {...colProps('intensidad')} /></span></th>
                  <th><ColumnFilter label="Sede" {...colProps('sede')} /></th>
                  <th><ColumnFilter label="Horario" {...colProps('horario')} /></th>
                  <th><span className="pc-th-filtros"><ColumnFilter label="Profesor" {...colProps('profesor')} /><ColumnFilter label="Contratación" {...colProps('contratacion')} /></span></th>
                  <th className="pc-num"><ColumnFilter label="Horas" {...colProps('horas')} /></th>
                  <th><span className="pc-th-filtros"><ColumnFilter label="Estado" {...colProps('verificacion')} /><ColumnFilter label="SICAU" {...colProps('sicau')} /></span></th>
                  <th className="pc-acciones-th">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibles.length === 0 ? (
                  <tr><td colSpan={puedeCargar ? 12 : 11} className="asignia-sin-filas">No hay cursos con estos filtros.</td></tr>
                ) : visibles.map(c => (
                  <tr key={c.id}>
                    {puedeCargar && (
                      <td className="asignia-col-check">
                        <input type="checkbox" checked={sel.tiene(c.id)} onChange={() => sel.toggle(c.id)}
                          aria-label={`Seleccionar ${c.codigo} ${c.curso} grupo ${c.grupo || '—'}`} />
                      </td>
                    )}
                    <td data-label="Curso">
                      <div className="pc-celda">
                        <span className="pc-linea pc-codigo"><strong>{c.codigo}</strong>{c.grupo && <span>Grupo {c.grupo}</span>}</span>
                        <span className="pc-linea pc-principal" title={c.curso}>{c.curso}</span>
                        <span className="pc-linea pc-sec" title={[c.programa, c.plan && `Plan ${c.plan}`, c.horas_semana && `${c.horas_semana} h/sem`, c.agrupamiento && `agrupamiento ${c.agrupamiento}`].filter(Boolean).join(', ')}>{c.programa || '—'}</span>
                      </div>
                    </td>
                    <td data-label="Nivel" className="pc-num">{c.nivel || <span className="pc-sec">—</span>}</td>
                    <td data-label="Agrupamiento">{c.agrupamiento || <span className="pc-sec">—</span>}</td>
                    <td data-label="Tipo de grupo y de estudio">
                      <CeldaSicau curso={c} tiposGrupo={tiposGrupo} tiposEstudio={TIPOS_ESTUDIO} puedeEditar={puedeCargar} onGuardado={datosSicauGuardados} />
                    </td>
                    <td data-label="Jornada, vinculación e intensidad">
                      <CeldaSicauEnvio curso={c} puedeEditar={puedeCargar} onGuardado={datosSicauGuardados} />
                    </td>
                    <td data-label="Sede">
                      <div className="pc-celda">
                        <span className="pc-linea pc-principal">{c.sede || '—'}</span>
                        <span className="pc-linea pc-sec">{c.jornada || 'Sin jornada'}</span>
                      </div>
                    </td>
                    <td data-label="Días y horario">
                      {c.horario?.length ? (
                        <div className="pc-celda">
                          {c.horario.slice(0, 3).map((h, i) => (
                            <span key={i} className="pc-linea pc-sesion" title={`${h.dia} ${h.hora}${h.aula ? `, ${h.aula}` : ''}`}>
                              <strong>{h.dia.slice(0, 3)}</strong><span>{h.hora.replace(/:00/g, '').replace(' - ', '–')}</span>{h.aula && <span className="pc-aula">{h.aula}</span>}
                            </span>
                          ))}
                          {c.horario.length > 3 && <span className="pc-linea pc-sec">y {c.horario.length - 3} más</span>}
                        </div>
                      ) : <span className="pc-sec">Sin horario</span>}
                    </td>
                    <td data-label="Profesor">
                      <CeldaProfesor nombre={c.profesor_nombre} documento={c.profesor_documento} correo={c.profesor_correo} vinculacion={c.profesor_vinculacion} coincidencia={c.coincidencia}>
                        {c.profesor_inactivo && <span className="pc-linea-libre"><MarcaAlerta grave texto="Profesor inactivo" title="Libera el curso o actívalo en Profesores" /></span>}
                        {datoFaltante(c) && <span className="pc-linea-libre"><MarcaAlerta grave texto={`Falta ${datoFaltante(c)}: no lo ve en su enlace`} title="Edita el curso y elige al profesor en «Elegir de la base de profesores»" /></span>}
                      </CeldaProfesor>
                    </td>
                    <td data-label="Horas profesor" className="pc-num" title="Suma de horas semanales de los cursos asignados o aceptados del profesor en el periodo">
                      {c.horas_profesor === null ? <span className="pc-sec">—</span> : (
                        <div className="pc-celda pc-celda-num">
                          <strong className="pc-linea">{c.horas_profesor} h</strong>
                          {c.alerta_horas === 'minimo' && <span className="pc-linea"><MarcaAlerta texto={`mín. ${c.nivel_profesor.min_horas}`} title={`${c.nivel_profesor.nombre}: mínimo ${c.nivel_profesor.min_horas} h`} /></span>}
                          {c.alerta_horas === 'maximo' && <span className="pc-linea"><MarcaAlerta grave texto={`tope ${c.nivel_profesor.max_horas}`} title={`${c.nivel_profesor.nombre}: máximo ${c.nivel_profesor.max_horas} h`} /></span>}
                        </div>
                      )}
                    </td>
                    <td data-label="Verificación">
                      <div className="pc-celda">
                        <span className="pc-linea"><EstadoBadge estado={claveEstado(c)} /></span>
                        {c.verificacion === 'rechazado' && <MotivoRechazo motivo={c.motivo_rechazo} profesor={c.profesor_nombre} />}
                        <EstadoSicau curso={c} puedeEditar={puedeCargar} onResuelto={() => cargar(data.periodo)} />
                      </div>
                    </td>
                    <td data-label="Acciones">
                      <div className="asignia-acciones pc-acciones">
                        {(c.postulaciones_pendientes > 0 || c.verificacion === 'postulado') ? (
                          <button className="btn-icon asignia-accion asignia-tip" onClick={() => setPostCurso(c.id)}
                            data-tip={`Ver postulaciones: ${c.postulaciones_pendientes} profesor(es) esperan respuesta`} aria-label={`Ver postulaciones (${c.postulaciones_pendientes} pendientes)`}>
                            <Users size={15} /><span className="asignia-accion-num">{c.postulaciones_pendientes}</span>
                          </button>
                        ) : <span className="pc-hueco" aria-hidden="true" />}
                        {c.verificacion !== 'vacio' && puedeDecidir ? (
                          <button className="btn-icon asignia-accion asignia-tip" onClick={() => liberar(c)}
                            data-tip="Curso ocupado. Clic para liberarlo: se quita al profesor y queda vacante para que otros se postulen"
                            aria-label="Liberar curso: quitar al profesor y dejarlo vacante">
                            <UserMinus size={15} />
                          </button>
                        ) : c.verificacion !== 'vacio' ? (
                          <span className="btn-icon asignia-accion asignia-accion-estado asignia-tip" tabIndex={0}
                            data-tip="Curso ocupado: tiene profesor asignado" aria-label="Curso ocupado">
                            <Lock size={15} />
                          </span>
                        ) : (
                          <span className="btn-icon asignia-accion asignia-accion-estado asignia-tip" tabIndex={0}
                            data-tip="Curso liberado (vacante): los profesores pueden postularse" aria-label="Curso liberado (vacante)">
                            <LockOpen size={15} />
                          </span>
                        )}
                        {puedeCargar && (
                          <>
                            <button className="btn-icon asignia-accion asignia-tip" onClick={() => setCursoEdit(c)}
                              data-tip="Editar programación" aria-label={`Editar ${c.codigo} ${c.curso}`}><Pencil size={15} /></button>
                            <button className="btn-icon asignia-accion asignia-btn-peligro asignia-tip" onClick={() => borrar(c)}
                              data-tip="Borrar curso de la programación" aria-label={`Borrar ${c.codigo} ${c.curso}`}><Trash2 size={15} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion page={page} totalPages={totalPages} total={filtrados.length} perPage={perPage} onPage={setPage} onPerPage={n => { setPerPage(n); setPage(1) }} />
        </>
      )}

      {cargaAbierta && (
        <CargaModal tipo={cargaAbierta} onClose={() => setCargaAbierta(null)}
          onCargado={(p) => (cargaAbierta === 'profesores' ? cargarProfes() : cargar(p))} />
      )}
      {resumenSinc && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setResumenSinc(null)}>
          <div className="modal-box asignia-modal" role="dialog" aria-modal="true" aria-labelledby="asignia-sinc-titulo">
            <div className="modal-header">
              <h3 id="asignia-sinc-titulo">Profesores de la programación {resumenSinc.periodo}</h3>
              <button className="modal-close" onClick={() => setResumenSinc(null)} aria-label="Cerrar">✕</button>
            </div>
            <div className="modal-form"><ResumenProfesores r={resumenSinc} /></div>
            <div className="modal-actions"><button className="btn-primary" onClick={() => setResumenSinc(null)}>Listo</button></div>
          </div>
        </div>
      )}
      {cursoEdit && (
        <ProgramacionModal curso={cursoEdit === 'nuevo' ? null : cursoEdit} periodoPorDefecto={periodo} profesores={profesores} cursosPeriodo={data?.cursos || []}
          onClose={() => setCursoEdit(null)} onGuardado={(p) => { cargar(p || periodo); cargarCatalogos(); setCalRecarga(n => n + 1) }} />
      )}
      {sicauAbierto && <SicauModal periodo={data.periodo} cursos={sel.filas} onClose={() => setSicauAbierto(false)} onFin={() => cargar(data.periodo)} />}
      {postCurso && (
        <PostulacionesModal cursoId={postCurso} puedeDecidir={puedeDecidir} onClose={() => setPostCurso(null)} onCambio={() => cargar(periodo)} />
      )}
    </div>
  )
}
