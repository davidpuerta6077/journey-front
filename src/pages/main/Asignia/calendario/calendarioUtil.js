import { UserRound, DoorOpen, Users } from 'lucide-react'
// Utilidades del calendario de Asignia. Fechas como texto 'YYYY-MM-DD' con
// aritmética en UTC (día calendario); "hoy" se toma en America/Bogota.

export const DIAS_CAL = [
  { num: 1, nombre: 'Lunes', corto: 'Lun' },
  { num: 2, nombre: 'Martes', corto: 'Mar' },
  { num: 3, nombre: 'Miércoles', corto: 'Mié' },
  { num: 4, nombre: 'Jueves', corto: 'Jue' },
  { num: 5, nombre: 'Viernes', corto: 'Vie' },
  { num: 6, nombre: 'Sábado', corto: 'Sáb' },
  { num: 7, nombre: 'Domingo', corto: 'Dom' },
]
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export const TIPO_CRUCE = {
  profesor: 'Cruce de profesor',
  aula: 'Cruce de aula',
  grupo: 'Posible cruce de grupo',
}

// Criterios del filtro "Cruzar por": se exigen todos a la vez (Y).
export const CRITERIOS = [
  ['profesor', 'Profesor'], ['aula', 'Aula'], ['sede', 'Sede'],
  ['programa', 'Programa'], ['plan', 'Plan'], ['nivel', 'Nivel'], ['jornada', 'Jornada'],
]
export const NOMBRE_CRITERIO = Object.fromEntries(CRITERIOS)

// Qué tan grave es el choque, con la frase que explica por qué.
export const GRAVEDAD = {
  imposible: { etiqueta: 'Imposible', badge: 'badge-error' },
  alumnos: { etiqueta: 'Posible cruce de grupo', badge: 'badge-pending' },
}

const fecha = (iso) => new Date(`${iso}T00:00:00Z`)
const iso = (d) => d.toISOString().slice(0, 10)

export const sumarDias = (s, n) => iso(new Date(fecha(s).getTime() + n * 86400000))
export const hoyBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())
export const diaSemana = (s) => fecha(s).getUTCDay() || 7 // 1 = lunes ... 7 = domingo
export const lunesDe = (s) => sumarDias(s, 1 - diaSemana(s))
export const minutos = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number)
  return h * 60 + (m || 0)
}
export const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

// Lunes de cada semana del semestre (la primera puede empezar antes de fecha_inicio).
export function semanasDelSemestre(semestre) {
  if (!semestre?.fecha_inicio || !semestre?.fecha_fin) return []
  const out = []
  for (let l = lunesDe(semestre.fecha_inicio); l <= semestre.fecha_fin; l = sumarDias(l, 7)) out.push(l)
  return out
}

// "9 – 15 de marzo de 2026", "30 de marzo – 5 de abril de 2026", "28 dic 2026 – 3 ene 2027"
export function rangoSemana(lunes) {
  const a = fecha(lunes)
  const b = fecha(sumarDias(lunes, 6))
  const [da, ma, ya] = [a.getUTCDate(), a.getUTCMonth(), a.getUTCFullYear()]
  const [db, mb, yb] = [b.getUTCDate(), b.getUTCMonth(), b.getUTCFullYear()]
  if (ya !== yb) return `${da} ${MESES_CORTOS[ma]} ${ya} – ${db} ${MESES_CORTOS[mb]} ${yb}`
  if (ma !== mb) return `${da} de ${MESES[ma]} – ${db} de ${MESES[mb]} de ${yb}`
  return `${da} – ${db} de ${MESES[mb]} de ${yb}`
}
export const fechaCorta = (s) => { const d = fecha(s); return `${d.getUTCDate()} ${MESES_CORTOS[d.getUTCMonth()]}` }
export const fechaLarga = (s) => { const d = fecha(s); return `${DIAS_CAL[(d.getUTCDay() || 7) - 1]?.nombre || 'Domingo'} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}` }

// { 'YYYY-MM-DD': { nombre, tipo: 'festivo'|'semana' } } de los días sin clase.
export function diasSinClase(noLaborables = [], semanas = []) {
  const m = {}
  for (const s of semanas) {
    if (s.sin_clase === false) continue
    for (let d = s.fecha_inicio; d <= s.fecha_fin; d = sumarDias(d, 1)) m[d] = { nombre: s.nombre, tipo: 'semana' }
  }
  for (const n of noLaborables) if (n.activo !== false && n.tipo !== 'institucional') m[n.fecha] = { nombre: n.nombre, tipo: n.tipo }
  return m
}

// Días marcados pero con clase: semanas especiales (p. ej. parciales) y días
// institucionales (avisos, p. ej. una entrega): { 'YYYY-MM-DD': texto }.
export function diasMarcados(semanas = [], noLaborables = []) {
  const m = {}
  for (const s of semanas) {
    if (s.sin_clase !== false) continue
    for (let d = s.fecha_inicio; d <= s.fecha_fin; d = sumarDias(d, 1)) m[d] = s.nombre
  }
  for (const n of noLaborables) {
    if (n.activo === false || n.tipo !== 'institucional') continue
    m[n.fecha] = [`Institucional: ${n.nombre}`, m[n.fecha]].filter(Boolean).join(' · ')
  }
  return m
}

// Color estable por clave (asignatura o profesor): 12 tonos pastel definidos en CSS.
export const N_COLORES = 12
export function colorDe(clave) {
  let h = 0
  for (const ch of String(clave || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h % N_COLORES
}

// Reparte en carriles las sesiones de un día que se solapan, para dibujarlas lado
// a lado: devuelve Map(id -> { carril, carriles }). Cada grupo de sesiones
// encadenadas por solapes comparte el mismo número de carriles.
export function carriles(sesiones) {
  const orden = [...sesiones].sort((a, b) => a.inicioMin - b.inicioMin || b.finMin - a.finMin)
  const res = new Map()
  let grupo = []
  let finGrupo = -1
  const cerrar = () => {
    const fines = [] // fin del último bloque de cada carril
    for (const s of grupo) {
      let c = fines.findIndex(f => f <= s.inicioMin)
      if (c === -1) { c = fines.length; fines.push(0) }
      fines[c] = s.finMin
      res.set(s.id, { carril: c, carriles: 0 })
    }
    for (const s of grupo) res.get(s.id).carriles = fines.length
    grupo = []
  }
  for (const s of orden) {
    if (grupo.length && s.inicioMin >= finGrupo) cerrar()
    if (!grupo.length) finGrupo = s.finMin
    grupo.push(s)
    finGrupo = Math.max(finGrupo, s.finMin)
  }
  if (grupo.length) cerrar()
  return res
}

// Map(idSesión -> [cruces]) para marcar los bloques en conflicto.
export function crucesPorSesion(cruces = []) {
  const m = new Map()
  for (const c of cruces) {
    for (const id of c.sesiones) {
      if (!m.has(id)) m.set(id, [])
      m.get(id).push(c)
    }
  }
  return m
}

const fmtNum = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
export const fmtHoras = (n) => (n === null || n === undefined ? '—' : `${fmtNum(n)} h`)

// Junta los cruces de alumnos que son un mismo choque: si A-B, A-C y B-C son de la
// misma cohorte el mismo día, es UNA decisión (tres clases a la vez), no tres.
// Los imposibles (profesor/aula) se dejan por par. Devuelve objetos con la misma forma
// que un cruce (sesiones con todas las clases, inicio/fin = tramo que se pisa) más `pares`.
export function agruparCruces(cruces = []) {
  const imposibles = cruces.filter(c => c.gravedad !== 'alumnos').map(c => ({ ...c, pares: [c] }))
  const porClave = new Map()
  for (const c of cruces.filter(x => x.gravedad === 'alumnos')) {
    const k = `${c.diaNum}|${c.etiqueta}`
    if (!porClave.has(k)) porClave.set(k, [])
    porClave.get(k).push(c)
  }
  const grupos = []
  for (const lista of porClave.values()) {
    // Componentes conexas por sesiones compartidas.
    const padre = new Map()
    const raiz = (x) => { while (padre.get(x) !== x) x = padre.get(x); return x }
    for (const c of lista) for (const id of c.sesiones) if (!padre.has(id)) padre.set(id, id)
    for (const c of lista) padre.set(raiz(c.sesiones[0]), raiz(c.sesiones[1]))
    const comp = new Map()
    for (const c of lista) {
      const r = raiz(c.sesiones[0])
      if (!comp.has(r)) comp.set(r, [])
      comp.get(r).push(c)
    }
    for (const pares of comp.values()) {
      const ids = [...new Set(pares.flatMap(p => p.sesiones))]
      const ini = pares.map(p => p.inicio).sort()[0]
      const fin = pares.map(p => p.fin).sort().at(-1)
      grupos.push({ ...pares[0], id: pares.map(p => p.id).join('|'), sesiones: ids, inicio: ini, fin, pares })
    }
  }
  grupos.sort((x, y) => x.diaNum - y.diaNum || x.inicio.localeCompare(y.inicio))
  return [...imposibles, ...grupos]
}

const sinPuntos = (t) => String(t || '').replaceAll(' · ', ', ')

// Qué choca: el profesor, el salón o el grupo (mismo programa, plan, nivel, jornada y agrupamiento).
export function razonDe(c, a) {
  if (c.coincidencias.includes('profesor')) return { Icono: UserRound, titulo: 'Mismo profesor', valor: a?.profesor_nombre || 'Profesor', campo: 'profesor' }
  if (c.coincidencias.includes('aula')) return { Icono: DoorOpen, titulo: 'Misma aula', valor: a?.aula || 'Aula', campo: 'aula' }
  return { Icono: Users, titulo: 'Mismo grupo', valor: sinPuntos(c.etiqueta), campo: 'cohorte' }
}

const esPresencial = (s) => s.aula && s.modalidad !== 'Virtual' && !/virtual|remot/i.test(s.aula)

// Aulas de la misma sede que nadie usa ese día entre ini y fin (minutos). Las aulas
// salen de la programación del periodo (las que alguna clase usa).
export function aulasLibres(todas, sede, diaNum, ini, fin) {
  const deSede = new Set(todas.filter(s => esPresencial(s) && s.sede === sede).map(s => s.aula))
  for (const s of todas) {
    if (s.diaNum === diaNum && s.sede === sede && s.inicioMin < fin && s.finMin > ini) deSede.delete(s.aula)
  }
  return [...deSede].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
}

// Franjas libres del profesor cada día (lunes a domingo) dentro de la jornada, de al menos `dur` minutos.
export function huecosProfesor(todas, documento, dur, jIni, jFin) {
  const suyas = todas.filter(s => s.profesor_documento === documento)
  return DIAS_CAL.map(d => {
    const ocupado = suyas.filter(s => s.diaNum === d.num).sort((a, b) => a.inicioMin - b.inicioMin)
    const libres = []
    let t = jIni
    for (const s of ocupado) {
      if (s.inicioMin - t >= dur) libres.push([t, s.inicioMin])
      t = Math.max(t, s.finMin)
    }
    if (jFin - t >= dur) libres.push([t, jFin])
    return { ...d, libres, ocupado }
  })
}

// Meses (YYYY-MM) que toca el semestre.
export function mesesDelSemestre(semestre) {
  if (!semestre?.fecha_inicio || !semestre?.fecha_fin) return []
  const out = []
  let [y, m] = semestre.fecha_inicio.slice(0, 7).split('-').map(Number)
  const fin = semestre.fecha_fin.slice(0, 7)
  for (;;) {
    const k = `${y}-${String(m).padStart(2, '0')}`
    out.push(k)
    if (k >= fin) break
    m += 1; if (m > 12) { m = 1; y += 1 }
  }
  return out
}
export const nombreMes = (k) => `${MESES[Number(k.slice(5)) - 1]} de ${k.slice(0, 4)}`
