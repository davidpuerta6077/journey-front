import { useEffect, useMemo, useState } from 'react'
import { Eye, Pencil, CalendarDays, Search } from 'lucide-react'
import { DIAS_CAL, sumarDias, hhmm, minutos, razonDe } from './calendarioUtil'
import DetalleCruce from './DetalleCruce'

// Vista general sin filtro: con cientos de clases los bloques no caben, así que
// cada celda (día × hora) dice cuántas clases hay y cuántos cruces; el clic abre
// un modal con los cruces de esa hora (uno a la vez) y las demás clases plegadas.
export default function MapaSemana({
  sesiones, cruces, lunes, sinClase = {}, horaInicio = '06:00', horaFin = '22:00', onSelect, porSesion,
  sesionesPorId, todas, onFiltrar, onEditar,
}) {
  const [celda, setCelda] = useState(null)
  const [crucePos, setCrucePos] = useState(0)
  const [verOtras, setVerOtras] = useState(false)
  const [buscar, setBuscar] = useState('')
  const abrir = (c) => { setCelda(c); setCrucePos(0); setVerOtras(false); setBuscar('') }

  const [ini, fin] = useMemo(() => {
    let a = minutos(horaInicio)
    let b = minutos(horaFin)
    for (const s of sesiones) { a = Math.min(a, s.inicioMin); b = Math.max(b, s.finMin) }
    return [Math.floor(a / 60) * 60, Math.ceil(b / 60) * 60]
  }, [sesiones, horaInicio, horaFin])

  const horas = []
  for (let m = ini; m < fin; m += 60) horas.push(m)

  const dias = DIAS_CAL.map(d => {
    const fecha = lunes ? sumarDias(lunes, d.num - 1) : null
    return { ...d, sinClase: fecha ? sinClase[fecha] : null }
  })

  const enHora = (s, d, h) => s.diaNum === d && s.inicioMin < h + 60 && s.finMin > h
  const datos = useMemo(() => {
    const m = new Map()
    let max = 0
    for (const d of DIAS_CAL) {
      for (const h of horas) {
        const clases = sesiones.filter(s => enHora(s, d.num, h))
        const cr = cruces.filter(c => c.diaNum === d.num && minutos(c.inicio) < h + 60 && minutos(c.fin) > h)
        const info = {
          clases,
          cruces: cr.sort((x, y) => (x.gravedad === 'imposible' ? 0 : 1) - (y.gravedad === 'imposible' ? 0 : 1)),
          imposibles: cr.filter(c => c.gravedad === 'imposible').length,
          alumnos: cr.filter(c => c.gravedad === 'alumnos').length,
        }
        max = Math.max(max, clases.length)
        m.set(`${d.num}|${h}`, info)
      }
    }
    return { m, max }
  }, [sesiones, cruces, ini, fin]) // eslint-disable-line react-hooks/exhaustive-deps

  const elegida = celda && datos.m.get(`${celda.d}|${celda.h}`)
  const diaElegido = celda && DIAS_CAL.find(d => d.num === celda.d)
  // Esc cierra el modal de la casilla, salvo que esté abierto el detalle de una clase encima.
  useEffect(() => {
    if (!celda) return undefined
    const tecla = (e) => { if (e.key === 'Escape' && !document.querySelector('[aria-labelledby="cal-detalle-titulo"]')) setCelda(null) }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [celda])

  return (
    <div className="mapa">
      <div className="mapa-scroll">
        <table className="mapa-tabla">
          <thead>
            <tr>
              <th scope="col" className="mapa-col-hora"><span className="sr-only">Hora</span></th>
              {dias.map(d => <th key={d.num} scope="col">{d.nombre}</th>)}
            </tr>
          </thead>
          <tbody>
            {horas.map(h => (
              <tr key={h}>
                <th scope="row">{hhmm(h)}</th>
                {dias.map(d => {
                  if (d.sinClase) return <td key={d.num} className="mapa-sin-clase">{h === horas[0] ? (d.sinClase.tipo === 'festivo' ? 'Festivo' : 'Sin clase') : ''}</td>
                  const info = datos.m.get(`${d.num}|${h}`)
                  const n = info.clases.length
                  const sel = celda && celda.d === d.num && celda.h === h
                  return (
                    <td key={d.num}>
                      <button type="button" disabled={!n}
                        className={`mapa-celda${info.imposibles ? ' mapa-con-imposible' : info.alumnos ? ' mapa-con-grupo' : ''}${sel ? ' mapa-sel' : ''}`}
                        aria-pressed={sel}
                        aria-label={`${d.nombre} ${hhmm(h)}: ${n} clases${info.imposibles ? `, ${info.imposibles} cruces imposibles` : ''}${info.alumnos ? `, ${info.alumnos} posibles cruces de grupo` : ''}`}
                        onClick={() => abrir(sel ? null : { d: d.num, h })}>
                        <span className="mapa-num">{n || ''}</span>
                        {(info.imposibles > 0 || info.alumnos > 0) && (
                          <span className="mapa-marcas">
                            {info.imposibles > 0 && <span className="mapa-marca mapa-imposible">{info.imposibles} imposible{info.imposibles > 1 ? 's' : ''}</span>}
                            {info.alumnos > 0 && <span className="mapa-marca mapa-alumnos">{info.alumnos} de grupo</span>}
                          </span>
                        )}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mapa-leyenda" aria-label="Leyenda del mapa">
        <li><span className="mapa-muestra mapa-con-imposible" aria-hidden="true" />Hay un cruce imposible (profesor o aula)</li>
        <li><span className="mapa-muestra mapa-con-grupo" aria-hidden="true" />Hay un posible cruce de grupo</li>
      </ul>

      {elegida && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setCelda(null)}>
          <div className="modal-box asignia-modal mapa-modal" role="dialog" aria-modal="true" aria-labelledby="mapa-modal-titulo">
            <div className="modal-header">
              <h3 id="mapa-modal-titulo">{diaElegido.nombre}, {hhmm(celda.h)}–{hhmm(celda.h + 60)}</h3>
              <button className="modal-close" onClick={() => setCelda(null)} aria-label="Cerrar">✕</button>
            </div>
            <div className="modal-form">
              {elegida.cruces.length > 0 && (
                <>
                  <div className="mapa-cruces-tabs" role="tablist" aria-label="Cruces en esta hora">
                    {elegida.cruces.map((c, k) => {
                      const r = razonDe(c, sesionesPorId.get(c.sesiones[0]))
                      return (
                        <button key={c.id} type="button" role="tab" aria-selected={k === crucePos}
                          className={`mapa-cruce-tab cruces-g-${c.gravedad}${k === crucePos ? ' activo' : ''}`} onClick={() => setCrucePos(k)}>
                          <r.Icono size={14} aria-hidden="true" />
                          <span>{r.titulo}</span>
                          <strong title={r.valor}>{r.valor}</strong>
                        </button>
                      )
                    })}
                  </div>
                  <DetalleCruce key={elegida.cruces[crucePos]?.id} c={elegida.cruces[crucePos] || elegida.cruces[0]} sesionesPorId={sesionesPorId}
                    todas={todas} jornada={{ inicio: horaInicio, fin: horaFin }}
                    onFiltrar={(x) => { setCelda(null); onFiltrar(x) }}
                    onEditar={onEditar && ((id) => { onEditar(id) })} />
                </>
              )}
              {elegida.cruces.length === 0 && <p className="mapa-modal-resumen">Sin cruces en esta hora.</p>}

              <button type="button" className="mapa-otras-toggle" aria-expanded={verOtras || !elegida.cruces.length}
                onClick={() => setVerOtras(v => !v)}>
                {verOtras || !elegida.cruces.length ? 'Ocultar' : 'Ver'} las {elegida.clases.length} clases de esta hora
              </button>
              {(verOtras || !elegida.cruces.length) && (
                <>
                  <div className="filter-input-wrapper mapa-buscar">
                    <Search size={15} className="filter-icon" />
                    <input className="filter-input" placeholder="Buscar curso, profesor o aula" value={buscar}
                      onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar en las clases de esta hora" />
                  </div>
                  <ul className="mapa-clases">
                    {[...elegida.clases]
                      .filter(s => !buscar.trim() || [s.curso, s.codigo, s.profesor_nombre, s.aula].some(v => String(v || '').toLowerCase().includes(buscar.trim().toLowerCase())))
                      .sort((a, b) => (porSesion.has(b.id) - porSesion.has(a.id)) || a.inicioMin - b.inicioMin).map(s => {
                        const cr = porSesion.get(s.id) || []
                        const g = cr.some(c => c.gravedad === 'imposible') ? 'imposible' : cr.length ? 'alumnos' : null
                        return (
                          <li key={s.id} className={`mapa-clase${g ? ` mapa-clase-${g}` : ''}`}>
                            <span className="mapa-clase-hora">{s.inicio}–{s.fin}</span>
                            <span className="mapa-clase-curso"><strong>{s.curso}</strong><span>{s.codigo}{s.grupo ? `, grupo ${s.grupo}` : ''}</span></span>
                            <span className="mapa-clase-dato">{s.profesor_nombre || 'Sin profesor'}</span>
                            <span className="mapa-clase-dato">{s.aula || s.modalidad}</span>
                            <span className={g ? `mapa-marca mapa-${g}` : 'mapa-marca-vacia'}>{g === 'imposible' ? 'Imposible' : g ? 'De grupo' : ''}</span>
                            <span className="mapa-clase-acciones">
                              <button type="button" className="btn-icon" onClick={() => onSelect(s)} aria-label={`Ver ${s.curso}`} title="Ver detalle"><Eye size={15} /></button>
                              {onEditar && <button type="button" className="btn-icon" onClick={() => onEditar(s.curso_id)} aria-label={`Editar ${s.curso}`} title="Editar"><Pencil size={15} /></button>}
                              {s.profesor_documento && (
                                <button type="button" className="btn-icon" onClick={() => { setCelda(null); onFiltrar({ profesor: s.profesor_documento }) }}
                                  aria-label={`Horario de ${s.profesor_nombre}`} title="Horario del profesor"><CalendarDays size={15} /></button>
                              )}
                            </span>
                          </li>
                        )
                      })}
                  </ul>
                </>
              )}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setCelda(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
