import { useState, useEffect, useMemo } from 'react'
import { Save, Plus, X, Minus } from 'lucide-react'
import { simularCruces } from '../../../services/asignia/simularCruces'
import { crearCurso } from '../../../services/asignia/crearCurso'
import { actualizarCurso } from '../../../services/asignia/actualizarCurso'
import { obtenerPeriodos } from '../../../services/asignia/obtenerPeriodos'
import { listarAulas } from '../../../services/asignia/listarAulas'
import { ocupacionAulas } from '../../../services/asignia/ocupacionAulas'
import { listarDepartamentos } from '../../../services/courseCatalog/listarDepartamentos'
import { listarProgramas } from '../../../services/courseCatalog/listarProgramas'
import { listarAsignaturas } from '../../../services/courseCatalog/listarAsignaturas'
import { TIPO_CRUCE } from './calendario/calendarioUtil'
import { etiquetaBloque, mismaSede } from './aulasUtil'
import { alertError, confirmAccion, toastExito } from '../../../services/alerts'
import SelectBuscable from '../../../components/SelectBuscable'
import SelectVinculacion from './SelectVinculacion'
import { JORNADAS_SICAU } from './sicauCatalogos'
import { variantesPrograma, programaSugerido } from './programaCodigo'
import '../../../styles/main/Asignia/Aulas.css'

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
// Horas elegibles de una franja sin aula del inventario: cada 30 min de 06:00 a 22:00.
const HORAS_FRANJA = Array.from({ length: 33 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
const hh = (h, m) => `${String(Number(h)).padStart(2, '0')}:${m || '00'}`
// "08:00 - 10:00" o "7:30-9:00" -> { ini: '08:00', fin: '10:00' }; texto ilegible -> vacíos.
function partirHora(txt) {
  const m = String(txt || '').match(/(\d{1,2})(?::(\d{2}))?\s*-\s*(\d{1,2})(?::(\d{2}))?/)
  return m ? { ini: hh(m[1], m[2]), fin: hh(m[3], m[4]) } : { ini: '', fin: '' }
}
const opcionesHora = (extra) => (extra && !HORAS_FRANJA.includes(extra) ? [...HORAS_FRANJA, extra].sort() : HORAS_FRANJA)
const MAX_GRUPOS = 12
// Campos libres del curso (programa, curso, código y grupo se eligen aparte).
const CAMPOS_CURSO = [
  ['sede', 'Sede'], ['plan', 'Plan'], ['nivel', 'Nivel'], ['agrupamiento', 'Agrupamiento'],
  ['jornada', 'Jornada'], ['creditos', 'Créditos'], ['horas_semana', 'H. semana'], ['espacio', 'Espacio'],
]
// Campos con sugerencias de lo ya usado en el periodo, para no crear variantes ("Nocturna" / "nocturna").
const CON_SUGERENCIAS = ['sede', 'plan', 'nivel']
const clave = (s) => String(s || '').replace(/^\s*\d+\s*-?\s*/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
const OTRA = '__otra'
const franjaVacia = () => ({ dia: '', aula: '', aulaTexto: '', bloque: '', ini: '', fin: '', hora: '' })

// Franja guardada -> estado del formulario: si el aula está en el inventario y la hora
// es exactamente un bloque, se muestra como bloque; si no, hora libre y aula escrita.
function franjaDesde(h, aulasPorCodigo) {
  const { ini, fin } = partirHora(h.hora)
  const cod = String(h.aula || '').trim().toUpperCase()
  const aula = aulasPorCodigo.get(cod)
  if (aula && ini && fin === etiquetaBloque(ini).slice(-5)) return { ...franjaVacia(), dia: h.dia, aula: cod, bloque: ini, hora: h.hora }
  return { ...franjaVacia(), dia: h.dia, aula: h.aula ? OTRA : '', aulaTexto: h.aula || '', ini, fin, hora: h.hora }
}

// Crear (curso = null) uno o varios grupos de una asignatura, o editar un curso de la
// programación. Departamento, programa y asignatura salen del catálogo global; el aula,
// del inventario del departamento, con sus bloques libres en el periodo.
export default function ProgramacionModal({ curso, periodoPorDefecto, profesores, cursosPeriodo = [], onClose, onGuardado }) {
  const [sugeridos, setSugeridos] = useState([])
  const [form, setForm] = useState(() => ({
    periodo: curso?.periodo || periodoPorDefecto || '',
    ...Object.fromEntries(CAMPOS_CURSO.map(([k]) => [k, curso?.[k] || ''])),
    programa: curso?.programa || '', curso: curso?.curso || '', codigo: curso?.codigo || '',
    profesor_nombre: curso?.profesor_nombre || '', profesor_documento: curso?.profesor_documento || '',
    profesor_correo: curso?.profesor_correo || '', vinculacion: curso?.vinculacion || '',
  }))
  const [cat, setCat] = useState(null) // { departamentos, programas, asignaturas, aulas }
  const [depId, setDepId] = useState('')
  const [progId, setProgId] = useState('')
  const [variante, setVariante] = useState('') // nombre con código elegido a mano ('' = el sugerido)
  const [asigId, setAsigId] = useState('') // '' | id | 'actual' (lo que se edita no está en el catálogo)
  const [grupos, setGrupos] = useState(() => [{ grupo: curso?.grupo || '1', horario: [] }])
  const [ocupacion, setOcupacion] = useState({ periodo: null, datos: {} })
  const [guardando, setGuardando] = useState(false)

  useEffect(() => { obtenerPeriodos().then(r => setSugeridos(r.periodos.map(p => p.periodo))).catch(() => {}) }, [])
  useEffect(() => {
    Promise.all([listarDepartamentos(), listarProgramas(), listarAsignaturas(), listarAulas()])
      .then(([departamentos, programas, asignaturas, a]) => {
        setCat({ departamentos, programas, asignaturas, aulas: a.aulas })
        const porCodigo = new Map(a.aulas.filter(x => mismaSede(x.sede, curso?.sede)).map(x => [x.codigo, x]))
        const horario = curso?.horario?.length ? curso.horario.map(h => franjaDesde(h, porCodigo)) : [franjaVacia()]
        setGrupos(g => [{ ...g[0], horario }])
        if (!curso) return
        const prog = programas.find(p => clave(p.nombre) && clave(curso.programa).startsWith(clave(p.nombre)))
        if (prog) { setProgId(String(prog.id)); setDepId(String(prog.departamento_id)) }
        const asig = asignaturas.find(x => x.codigos.includes(String(curso.codigo).toUpperCase()))
        setAsigId(asig ? String(asig.id) : 'actual')
      })
      .catch(e => { setCat({ departamentos: [], programas: [], asignaturas: [], aulas: [] }); alertError(e.message) })
  }, [curso])
  const periodo = form.periodo.trim()
  useEffect(() => {
    if (!periodo) return
    const t = setTimeout(() => ocupacionAulas(periodo).then(r => setOcupacion({ periodo, datos: r.ocupacion })).catch(() => {}), 300)
    return () => clearTimeout(t)
  }, [periodo])

  const sugerencias = useMemo(() => Object.fromEntries(CON_SUGERENCIAS.map(k => [k,
    [...new Set(cursosPeriodo.map(c => String(c[k] || '').trim()).filter(Boolean))].sort()])), [cursosPeriodo])
  // Las de SICAU, más la que ya tenga el curso si es otra (p. ej. Remoto).
  const jornadas = [...new Set([...JORNADAS_SICAU.map(j => j.texto), form.jornada].filter(Boolean))]
  const programasDep = useMemo(() => (cat?.programas || []).filter(p => !depId || String(p.departamento_id) === depId), [cat, depId])
  const asignaturasProg = useMemo(() => (cat?.asignaturas || []).filter(a => a.programas.some(p => String(p.id) === progId)), [cat, progId])
  const asignatura = (cat?.asignaturas || []).find(a => String(a.id) === asigId)
  // Aulas de la sede del curso: las del departamento y las compartidas (sin departamento).
  const aulasDep = useMemo(() => (cat?.aulas || []).filter(a => mismaSede(a.sede, form.sede)
    && (!a.departamento_id || String(a.departamento_id) === depId)), [cat, depId, form.sede])
  const aulaDe = (cod) => aulasDep.find(a => a.codigo === cod) || (cat?.aulas || []).find(a => a.codigo === cod && mismaSede(a.sede, form.sede))
  const ocupadas = ocupacion.periodo === periodo ? ocupacion.datos : {}

  const variantes = variantesPrograma(cursosPeriodo, form.programa)
  const programaFinal = variante || programaSugerido(cursosPeriodo, form.programa, form.jornada, form.plan)
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  const elegirDep = (e) => { setDepId(e.target.value); setProgId(''); setAsigId(''); setVariante(''); setForm(f => ({ ...f, programa: '', curso: '', codigo: '' })) }
  const elegirProg = (e) => {
    const p = (cat?.programas || []).find(x => String(x.id) === e.target.value)
    setProgId(e.target.value); setAsigId(''); setVariante('')
    if (p && !depId) setDepId(String(p.departamento_id))
    setForm(f => ({ ...f, programa: p?.nombre || '', curso: '', codigo: '' }))
  }
  // Siguiente número de grupo libre de ese código en el periodo (al crear).
  const gruposLibres = (codigo, n) => {
    const usados = new Set(cursosPeriodo.filter(c => c.codigo === codigo).map(c => String(c.grupo)))
    const libres = []
    for (let g = 1; libres.length < n && g < 100; g++) if (!usados.has(String(g))) libres.push(String(g))
    return libres
  }
  const elegirAsig = (e) => {
    const a = (cat?.asignaturas || []).find(x => String(x.id) === e.target.value)
    setAsigId(e.target.value)
    if (!a) return
    const codigo = a.codigos.length === 1 ? a.codigos[0] : ''
    setForm(f => ({ ...f, curso: a.nombre, codigo }))
    if (!curso && codigo) setGrupos(gs => { const l = gruposLibres(codigo, gs.length); return gs.map((g, i) => ({ ...g, grupo: l[i] || g.grupo })) })
  }
  const elegirCodigo = (e) => {
    const codigo = e.target.value
    setForm(f => ({ ...f, codigo }))
    if (!curso && codigo) setGrupos(gs => { const l = gruposLibres(codigo, gs.length); return gs.map((g, i) => ({ ...g, grupo: l[i] || g.grupo })) })
  }
  const cambiarCantidad = (n) => setGrupos(gs => {
    const cant = Math.max(1, Math.min(MAX_GRUPOS, n))
    if (cant <= gs.length) return gs.slice(0, cant)
    const usados = new Set(gs.map(g => g.grupo))
    const libres = gruposLibres(form.codigo, cant + gs.length).filter(g => !usados.has(g))
    return [...gs, ...Array.from({ length: cant - gs.length }, (_, i) => ({ grupo: libres[i] || String(gs.length + i + 1), horario: [franjaVacia()] }))]
  })
  const setGrupo = (gi, cambio) => setGrupos(gs => gs.map((g, j) => (j === gi ? { ...g, ...cambio } : g)))
  const setF = (gi, i, k) => (e) => setGrupos(gs => gs.map((g, j) => {
    if (j !== gi) return g
    return { ...g, horario: g.horario.map((x, n) => {
      if (n !== i) return x
      const nuevo = { ...x, [k]: e.target.value }
      if (k === 'ini' && nuevo.fin && nuevo.fin <= nuevo.ini) nuevo.fin = ''
      if (k === 'aula' || k === 'dia') nuevo.bloque = ''
      return nuevo
    }) }
  }))

  // Bloques de un aula del inventario en un día: libres, ocupados por otro curso o
  // elegidos en otra franja de este mismo formulario.
  const opcionesBloque = (gi, i, f) => {
    const aula = aulaDe(f.aula)
    if (!aula || !f.dia) return []
    return (aula.disponibilidad?.[f.dia] || []).map(b => {
      const otro = (ocupadas[aula.id]?.[f.dia]?.[b] || []).find(u => u.curso_id !== curso?.id)
      const enForm = grupos.some((g, gj) => g.horario.some((x, j) => (gj !== gi || j !== i) && x.aula === aula.codigo && x.dia === f.dia && x.bloque === b))
      return { b, ocupado: otro ? `ocupado por ${otro.curso} G${otro.grupo || '—'}` : enForm ? 'elegido en este formulario' : '' }
    })
  }

  const elegirProfesor = (e) => {
    const p = profesores.find(x => String(x.id) === e.target.value)
    if (p) setForm(f => ({ ...f, profesor_nombre: p.nombre, profesor_documento: p.documento, profesor_correo: p.correo, vinculacion: p.vinculacion || '' }))
  }
  const sinProfesor = () => setForm(f => ({ ...f, profesor_nombre: '', profesor_documento: '', profesor_correo: '', vinculacion: '' }))
  const varios = !curso && grupos.length > 1
  const listo = periodo && form.codigo.trim() && form.curso.trim() && grupos.every(g => String(g.grupo).trim())

  // Franjas del formulario -> lo que guarda la API ({ dia, hora, aula }).
  const horarioDe = (g) => g.horario.map(f => {
    if (f.aula && f.aula !== OTRA) return { dia: f.dia, aula: f.aula, hora: f.bloque ? etiquetaBloque(f.bloque) : '' }
    const aula = f.aula === OTRA ? f.aulaTexto.trim() : ''
    return { dia: f.dia, aula, hora: f.ini && f.fin ? `${f.ini} - ${f.fin}` : (f.ini || f.fin ? '' : f.hora) }
  }).filter(h => h.dia || h.hora || h.aula)

  const revisarCruces = async (datos, id) => {
    if (!datos.horario.length) return true
    const sim = await simularCruces({ ...datos, id }).catch(() => null)
    if (!sim?.cruces.length) return true
    const otra = (c) => sim.sesionesRelacionadas.find(s => c.sesiones.includes(s.id))
    const lineas = (lista) => lista.slice(0, 6).map(c => {
      const o = otra(c)
      return `• ${TIPO_CRUCE[c.tipo]} ${c.dia} ${c.inicio}–${c.fin}: ${o ? `${o.codigo} ${o.curso} (G${o.grupo || '—'})` : 'otro curso'} · ${c.etiqueta}`
    }).join('\n') + (lista.length > 6 ? '\n…' : '')
    const bloquean = sim.cruces.filter(c => c.tipo === 'profesor' || c.tipo === 'aula')
    if (bloquean.length) {
      alertError(`No se puede guardar el grupo ${datos.grupo || ''}: el horario se cruza (profesor o aula).\n${lineas(bloquean)}\n\nCambia el día, la hora, el aula o el profesor.`)
      return false
    }
    return confirmAccion({
      title: `Posible cruce de grupo (${sim.cruces.length})`,
      text: `${lineas(sim.cruces)}\n\n¿Guardar de todas formas?`,
      confirmButtonText: 'Guardar de todas formas',
    })
  }

  const guardar = async (e) => {
    e.preventDefault()
    for (const [gi, g] of grupos.entries()) {
      const i = g.horario.findIndex(f => (!f.aula || f.aula === OTRA) && ((f.ini && !f.fin) || (!f.ini && f.fin)))
      if (i >= 0) { alertError(`Grupo ${g.grupo || gi + 1}, franja ${i + 1}: elige la hora de inicio y la de fin.`); return }
      const j = g.horario.findIndex(f => f.aula && f.aula !== OTRA && (!f.dia || !f.bloque))
      if (j >= 0) { alertError(`Grupo ${g.grupo || gi + 1}, franja ${j + 1}: elige el día y el bloque del aula.`); return }
    }
    setGuardando(true)
    const base = varios ? { ...form, profesor_nombre: '', profesor_documento: '', profesor_correo: '', vinculacion: '' } : form
    let creados = 0
    try {
      for (const g of grupos) {
        const datos = { ...base, programa: programaFinal, grupo: String(g.grupo).trim(), horario: horarioDe(g) }
        if (!(await revisarCruces(datos, curso?.id))) break
        const r = curso ? await actualizarCurso(curso.id, datos) : await crearCurso(datos)
        creados++
        if (curso) { toastExito('Programación actualizada'); onGuardado(r.periodo); onClose(); return }
      }
    } catch (err) { alertError(creados ? `Se crearon ${creados} de ${grupos.length} grupos. ${err.message}` : err.message) }
    if (creados) {
      toastExito(creados === 1 ? 'Programación creada' : `${creados} grupos creados`)
      onGuardado(periodo)
      if (creados === grupos.length) { onClose(); return }
      setGrupos(gs => gs.slice(creados)) // quedan en el formulario los que faltan
    }
    setGuardando(false)
  }

  const cambiaProfesor = curso && curso.profesor_nombre && (
    form.profesor_nombre !== curso.profesor_nombre || form.profesor_documento.replace(/\D/g, '') !== curso.profesor_documento)

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !guardando && onClose()}>
      <form className="modal-box asignia-modal asignia-modal-post asignia-modal-curso" role="dialog" aria-modal="true" aria-labelledby="asignia-curso-titulo" onSubmit={guardar}>
        <div className="modal-header">
          <h3 id="asignia-curso-titulo">{curso ? 'Editar programación' : 'Nueva programación'}</h3>
          <button type="button" className="modal-close" onClick={onClose} disabled={guardando} aria-label="Cerrar">✕</button>
        </div>
        <div className="modal-form">
          <h4 className="modal-section-title">Asignatura</h4>
          <div className="asignia-form-grid">
            <div className="modal-field">
              <label htmlFor="cur-periodo">Periodo *</label>
              <input id="cur-periodo" type="text" maxLength={20} required disabled={Boolean(curso)} value={form.periodo} onChange={set('periodo')} placeholder="Ej. 2027-1" list="asignia-periodos-curso" />
              <datalist id="asignia-periodos-curso">{sugeridos.map(p => <option key={p} value={p} />)}</datalist>
            </div>
            <div className="modal-field">
              <label htmlFor="cur-dep">Departamento</label>
              <SelectBuscable id="cur-dep" aria-label="Departamento" value={depId} onChange={elegirDep} disabled={!cat}>
                <option value="">{cat ? 'Todos los departamentos' : 'Cargando...'}</option>
                {(cat?.departamentos || []).map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
              </SelectBuscable>
            </div>
            <div className="modal-field asignia-form-ancho">
              <label htmlFor="cur-prog">Programa *</label>
              <SelectBuscable id="cur-prog" aria-label="Programa" required value={progId} onChange={elegirProg} disabled={!cat}>
                <option value="">{curso && !progId && form.programa ? `${form.programa} (no está en el catálogo)` : 'Elige el programa'}</option>
                {programasDep.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </SelectBuscable>
            </div>
            {variantes.length > 0 && (
              <div className="modal-field asignia-form-ancho">
                <label htmlFor="cur-prog-codigo">Se guardará como</label>
                <SelectBuscable id="cur-prog-codigo" aria-label="Programa con código" value={programaFinal} onChange={(e) => setVariante(e.target.value)}>
                  {!variantes.includes(programaFinal) && <option value={programaFinal}>{programaFinal} (sin código: elige la jornada)</option>}
                  {variantes.map(v => <option key={v} value={v}>{v}</option>)}
                </SelectBuscable>
              </div>
            )}
            <div className="modal-field asignia-form-ancho">
              <label htmlFor="cur-curso">Asignatura *</label>
              <SelectBuscable id="cur-curso" aria-label="Asignatura" required value={asigId} onChange={elegirAsig} disabled={!progId && asigId !== 'actual'}>
                <option value="">{progId ? (asignaturasProg.length ? 'Elige la asignatura' : 'Este programa no tiene asignaturas en el catálogo') : 'Primero elige el programa'}</option>
                {asigId === 'actual' && <option value="actual">{form.curso} (no está en el catálogo)</option>}
                {asignaturasProg.map(a => <option key={a.id} value={a.id}>{a.nombre} · {a.codigos.join(' / ')}</option>)}
              </SelectBuscable>
            </div>
            <div className="modal-field">
              <label htmlFor="cur-codigo">Código *</label>
              <SelectBuscable id="cur-codigo" aria-label="Código" required value={form.codigo} onChange={elegirCodigo} disabled={!asigId}>
                <option value="">{asigId ? 'Elige el código' : 'Primero la asignatura'}</option>
                {asigId === 'actual' && <option value={form.codigo}>{form.codigo}</option>}
                {(asignatura?.codigos || []).map(cod => <option key={cod} value={cod}>{cod}</option>)}
              </SelectBuscable>
            </div>
            {CAMPOS_CURSO.map(([k, label]) => (
              <div key={k} className={`modal-field${k === 'espacio' ? ' asignia-form-ancho' : ''}`}>
                <label htmlFor={`cur-${k}`}>{label}</label>
                {k === 'jornada' ? (
                  <SelectBuscable id="cur-jornada" aria-label="Jornada" value={form.jornada} onChange={set('jornada')}>
                    <option value="">Elige la jornada</option>
                    {jornadas.map(j => <option key={j} value={j}>{j}</option>)}
                  </SelectBuscable>
                ) : (
                  <>
                    <input id={`cur-${k}`} type="text" maxLength={200} value={form[k]} onChange={set(k)}
                      list={sugerencias[k]?.length ? `cur-${k}-lista` : undefined} autoComplete="off" />
                    {sugerencias[k]?.length > 0 && <datalist id={`cur-${k}-lista`}>{sugerencias[k].map(v => <option key={v} value={v} />)}</datalist>}
                  </>
                )}
              </div>
            ))}
          </div>
          <p className="asignia-ayuda">Departamentos, programas y asignaturas son los del catálogo global, que se edita en <a href="/admin/configuracion?seccion=catalogo" target="_blank" rel="noreferrer">Configuración de Bravo Hub &gt; Asignaturas y programas</a>. Las habilidades y los años mínimos se toman de la pestaña Cursos.</p>

          <div className="prog-grupos-cabeza">
            <h4 className="modal-section-title">{curso ? 'Grupo, días y horario' : 'Grupos, días y horario'}</h4>
            {!curso && (
              <div className="prog-cantidad" role="group" aria-label="Cantidad de grupos">
                <span id="prog-cant-label">Grupos</span>
                <button type="button" className="btn-icon" onClick={() => cambiarCantidad(grupos.length - 1)} disabled={grupos.length <= 1} aria-label="Un grupo menos"><Minus size={15} /></button>
                <output aria-labelledby="prog-cant-label">{grupos.length}</output>
                <button type="button" className="btn-icon" onClick={() => cambiarCantidad(grupos.length + 1)} disabled={grupos.length >= MAX_GRUPOS} aria-label="Un grupo más"><Plus size={15} /></button>
              </div>
            )}
          </div>
          {depId && !aulasDep.length && <p className="asignia-ayuda">Este departamento no tiene aulas en el inventario (pestaña Aulas): escribe el aula a mano o déjala vacía.</p>}
          {!depId && <p className="asignia-ayuda">Elige el programa para ver las aulas de su departamento.</p>}

          {grupos.map((g, gi) => (
            <fieldset key={gi} className="prog-grupo">
              <legend>
                <label htmlFor={`prog-g-${gi}`}>Grupo</label>
                <input id={`prog-g-${gi}`} type="text" maxLength={20} required value={g.grupo} onChange={(e) => setGrupo(gi, { grupo: e.target.value })} />
              </legend>
              <div className="asignia-horario-edit">
                {g.horario.map((f, i) => {
                  const enInventario = f.aula && f.aula !== OTRA
                  const n = `del grupo ${g.grupo || gi + 1}, franja ${i + 1}`
                  return (
                    <div key={i} className="asignia-horario-fila prog-franja">
                      <select aria-label={`Día ${n}`} value={f.dia} onChange={setF(gi, i, 'dia')}>
                        <option value="">Día</option>
                        {DIAS.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                      <select aria-label={`Aula ${n}`} value={f.aula} onChange={setF(gi, i, 'aula')}>
                        <option value="">Sin aula</option>
                        {aulasDep.map(a => <option key={a.id} value={a.codigo}>{a.codigo} · {a.tipo || a.nombre}{a.capacidad ? ` (${a.capacidad})` : ''}{a.departamento_id ? '' : ' · compartida'}</option>)}
                        <option value={OTRA}>Otra (escribirla)</option>
                      </select>
                      {enInventario ? (
                        <select aria-label={`Bloque ${n}`} value={f.bloque} onChange={setF(gi, i, 'bloque')} disabled={!f.dia} className="prog-bloque">
                          <option value="">{f.dia ? 'Bloque' : 'Elige el día'}</option>
                          {opcionesBloque(gi, i, f).map(({ b, ocupado }) => (
                            <option key={b} value={b} disabled={Boolean(ocupado)}>{etiquetaBloque(b)}{ocupado ? ` · ${ocupado}` : ''}</option>
                          ))}
                        </select>
                      ) : (
                        <div className="prog-horas">
                          <select aria-label={`Hora de inicio ${n}`} value={f.ini} onChange={setF(gi, i, 'ini')}>
                            <option value="">Inicio</option>
                            {opcionesHora(f.ini).map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                          <select aria-label={`Hora de fin ${n}`} value={f.fin} onChange={setF(gi, i, 'fin')} disabled={!f.ini}>
                            <option value="">Fin</option>
                            {opcionesHora(f.fin).filter(t => t > f.ini).map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                      )}
                      {f.aula === OTRA
                        ? <input type="text" aria-label={`Aula escrita ${n}`} placeholder="Aula (fuera del inventario, p. ej. Virtual)" maxLength={60} value={f.aulaTexto} onChange={setF(gi, i, 'aulaTexto')} />
                        : <span className="prog-franja-nota">{enInventario && f.dia && !opcionesBloque(gi, i, f).length ? 'El aula no está disponible ese día' : ''}</span>}
                      <button type="button" className="btn-icon asignia-accion" aria-label={`Quitar franja ${n}`}
                        onClick={() => setGrupo(gi, { horario: g.horario.filter((_, j) => j !== i) })}><X size={15} /></button>
                      {f.hora && !enInventario && !f.ini && <span className="asignia-dato asignia-hora-original">Horario guardado: «{f.hora}». Elige inicio y fin para cambiarlo.</span>}
                    </div>
                  )
                })}
                <button type="button" className="btn-secondary asignia-btn-fila" onClick={() => setGrupo(gi, { horario: [...g.horario, franjaVacia()] })}>
                  <Plus size={15} /> Agregar franja
                </button>
              </div>
            </fieldset>
          ))}
          <p className="asignia-ayuda">Con un aula del inventario la clase va en bloques de 2 horas (una clase de 4 horas = dos franjas). Los bloques ocupados en el periodo aparecen deshabilitados.</p>

          <h4 className="modal-section-title">Profesor</h4>
          {varios ? (
            <p className="asignia-ayuda">Con varios grupos, se crean sin profesor ("Disponibles" para postulaciones). Asigna el profesor de cada grupo después, desde Editar.</p>
          ) : (
            <>
              {profesores.length > 0 && (
                <div className="modal-field">
                  <label htmlFor="cur-base">Elegir de la base de profesores</label>
                  <SelectBuscable id="cur-base" value="" onChange={elegirProfesor}>
                    <option value="">Selecciona para llenar los datos...</option>
                    {profesores.map(p => <option key={p.id} value={p.id} disabled={p.activo === false}>{p.nombre} · {p.documento}{p.activo === false ? ' (inactivo)' : ''}</option>)}
                  </SelectBuscable>
                </div>
              )}
              <div className="asignia-form-grid">
                <div className="modal-field asignia-form-ancho">
                  <label htmlFor="cur-pnom">Nombre</label>
                  <input id="cur-pnom" type="text" maxLength={150} value={form.profesor_nombre} onChange={set('profesor_nombre')} placeholder="Vacío = curso sin profesor" />
                </div>
                <div className="modal-field">
                  <label htmlFor="cur-pdoc">Documento</label>
                  <input id="cur-pdoc" type="text" inputMode="numeric" maxLength={20} required={Boolean(form.profesor_nombre.trim())} value={form.profesor_documento} onChange={set('profesor_documento')} />
                </div>
                <div className="modal-field">
                  <label htmlFor="cur-pvin">Vinculación</label>
                  <SelectVinculacion id="cur-pvin" value={form.vinculacion} onChange={set('vinculacion')} />
                </div>
                <div className="modal-field asignia-form-ancho">
                  <label htmlFor="cur-pcor">Correo institucional</label>
                  <input id="cur-pcor" type="email" maxLength={150} required={Boolean(form.profesor_nombre.trim())} value={form.profesor_correo} onChange={set('profesor_correo')} />
                </div>
              </div>
              {form.profesor_nombre && (
                <button type="button" className="btn-secondary asignia-btn-fila asignia-btn-peligro asignia-btn-solo" onClick={sinProfesor}><X size={15} /> Dejar sin profesor</button>
              )}
              <p className="asignia-ayuda">
                {curso
                  ? (cambiaProfesor
                    ? 'Cambiaste el profesor: el curso quedará "Por responder" hasta que el nuevo profesor lo acepte o rechace. Se pierde la respuesta anterior.'
                    : 'Si no cambias el profesor, el curso conserva su estado de verificación.')
                  : 'Con profesor el curso queda "Por responder" (el profesor lo acepta o rechaza); sin profesor queda "Disponible" para postulaciones.'}
              </p>
            </>
          )}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={guardando}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={!listo || guardando}>
            <Save size={15} /> {guardando ? 'Guardando...' : varios ? `Crear ${grupos.length} grupos` : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  )
}
