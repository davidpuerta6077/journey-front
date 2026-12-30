import { useEffect, useState } from 'react'
import { BookOpen, GraduationCap } from 'lucide-react'
import { sincronizarSicau } from '../../../services/asignia/sincronizarSicau'
import { asignarDocentesSicau } from '../../../services/asignia/asignarDocentesSicau'
import { previsualizarSicau } from '../../../services/asignia/previsualizarSicau'
import { confirmAccion } from '../../../services/alerts'
import { JORNADAS_SICAU, VINCULACIONES_SICAU, nombreDe } from './sicauCatalogos'

const LOTE = 100

const DIA = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const RESULTADO = {
  creado: 'SICAU creó el curso.',
  rechazado: 'SICAU no creó el curso. Puedes corregirlo y volver a enviarlo.',
  dudoso: 'El curso quedó "Por confirmar". Revisa en SICAU si el grupo se creó e indícalo en la columna Estado.',
}
const RESULTADO_DOCENTE = { enviado: 'Asignado', rechazado: 'SICAU lo rechazó', dudoso: 'Por confirmar: revisa en SICAU' }

function ListaCursos({ items }) {
  return (
    <ul className="asignia-lista-confirmar">
      {items.map((x, i) => <li key={i}><strong>{x.curso}</strong><span>{x.motivo}</span></li>)}
    </ul>
  )
}

// De los cursos marcados, crea en SICAU los que tengan la información completa. Cursos y docentes van
// de a uno por solicitud (para no duplicar grupos); los docentes, solo de cursos ya creados en SICAU.
export default function SicauModal({ periodo, cursos, onClose, onFin }) {
  const [enviando, setEnviando] = useState(null) // 'cursos' | 'profesores'
  const [previa, setPrevia] = useState(null) // { listos, errores } | { fallo }
  const [creado, setCreado] = useState(null) // { resultados, fallos, sinEnviar } del envío de cursos
  const [eliminado, setEliminado] = useState(false)
  const [corregido, setCorregido] = useState(false)
  const [progreso, setProgreso] = useState({ hechos: 0, total: 0 })
  const [res, setRes] = useState(null)
  const ids = {
    cursos: cursos.map(c => c.id),
    profesores: cursos.filter(c => ['asignado', 'aceptado'].includes(c.verificacion)).map(c => c.id),
  }
  const marcados = ids.cursos.join(',')

  useEffect(() => {
    let vigente = true
    const revisar = async () => {
      const lista = marcados ? marcados.split(',').map(Number) : []
      const r = { listos: [], errores: [] }
      try {
        for (let i = 0; i < lista.length; i += LOTE) {
          const x = await previsualizarSicau(periodo, lista.slice(i, i + LOTE))
          r.listos.push(...x.listos)
          r.errores.push(...x.errores)
        }
        if (vigente) setPrevia(r)
      } catch (e) {
        if (vigente) setPrevia({ fallo: e.message })
      }
    }
    revisar()
    return () => { vigente = false }
  }, [periodo, marcados])

  const listos = previa?.listos ?? []
  const modificados = listos.filter(x => x.modificado).length
  // Los que cambiaron después de crearse solo van si se confirma que ya se eliminó el grupo anterior.
  const porEnviar = eliminado ? listos : listos.filter(x => !x.modificado)
  const listo = listos.length === 1 ? listos[0] : null

  const crear = async () => {
    const lista = porEnviar
    const uno = lista.length === 1
    const ok = await confirmAccion({
      title: `¿Enviar ${lista.length} curso${uno ? '' : 's'} a SICAU?`,
      text: uno ? `${lista[0].curso}, periodo ${periodo}. Se creará un grupo nuevo en SICAU.`
        : `Periodo ${periodo}. Se creará un grupo nuevo en SICAU por cada curso; se envían de a uno.`,
      icon: 'question',
      confirmButtonText: 'Sí, enviar',
    })
    if (!ok) return
    const r = { resultados: [], fallos: [], sinEnviar: 0 }
    setRes(null)
    setCreado(null)
    setEnviando('cursos')
    setProgreso({ hechos: 0, total: lista.length })
    // Se detiene en el primero sin respuesta clara, igual que con los docentes.
    for (const [i, x] of lista.entries()) {
      let sinRespuesta
      try {
        const y = await sincronizarSicau('cursos', periodo, [x.curso_id], x.modificado ? { eliminado } : {})
        r.resultados.push(y)
        sinRespuesta = y.resultado === 'dudoso' || !y.respuesta
      } catch (e) {
        sinRespuesta = true
        r.fallos.push({ curso: x.curso, motivo: e.message })
      }
      setProgreso({ hechos: i + 1, total: lista.length })
      if (sinRespuesta) {
        r.sinEnviar = lista.length - i - 1
        break
      }
    }
    setEnviando(null)
    setCreado(r)
    onFin()
  }

  const sincronizarDocentes = async () => {
    const lista = ids.profesores
    const ok = await confirmAccion({
      title: `¿Enviar los docentes de ${lista.length} curso${lista.length !== 1 ? 's' : ''} a SICAU?`,
      text: `Periodo ${periodo}. Solo se asignan los de cursos ya creados en SICAU; se envía un docente por llamada.`,
      icon: 'question',
      confirmButtonText: 'Sí, enviar',
    })
    if (!ok) return
    const r = { resultados: [], errores: [], fallos: [], enviados: 0, sinEnviar: 0 }
    setRes(null)
    setCreado(null)
    setEnviando('profesores')
    setProgreso({ hechos: 0, total: lista.length })
    // Un docente por solicitud: SICAU puede tardar 15 s y el API Gateway corta a los 30 s; además la barra avanza con cada uno.
    // Se detiene en el primero sin respuesta clara: con SICAU caído, todos quedarían "Por confirmar".
    for (const [i, id] of lista.entries()) {
      let sinRespuesta
      try {
        const x = await asignarDocentesSicau(periodo, [id], corregido ? { corregido } : {})
        r.resultados.push(...x.resultados)
        r.errores.push(...x.errores)
        r.enviados += x.enviados
        sinRespuesta = x.resultados.some(y => y.resultado === 'dudoso' || !y.respuesta)
      } catch (e) {
        sinRespuesta = true
        const c = cursos.find(x => x.id === id)
        r.fallos.push({ curso: `${c.codigo} ${c.curso} (grupo ${c.grupo || '—'})`, motivo: e.message })
      }
      setProgreso({ hechos: i + 1, total: lista.length })
      if (sinRespuesta) {
        r.sinEnviar = lista.length - i - 1
        break
      }
    }
    setEnviando(null)
    setRes(r)
    onFin()
  }

  const pct = progreso.total ? Math.round((progreso.hechos / progreso.total) * 100) : 0
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !enviando && onClose()}>
      <div className="modal-box asignia-modal" role="dialog" aria-modal="true" aria-labelledby="sicau-titulo">
        <div className="modal-header">
          <h3 id="sicau-titulo">Sincronizar con SICAU</h3>
          <button type="button" className="modal-close" onClick={onClose} disabled={Boolean(enviando)} aria-label="Cerrar">✕</button>
        </div>
        <div className="modal-form">
          {cursos.length ? (
            <>
              <p>Seleccionaste <strong>{cursos.length} curso{cursos.length !== 1 ? 's' : ''}</strong> del periodo {periodo}. Con profesor asignado o aceptado: <strong>{ids.profesores.length}</strong>.</p>
              {!previa && <p className="asignia-ayuda" role="status">Revisando cuáles están completos…</p>}
              {previa?.fallo && <p className="asignia-aviso">{previa.fallo}</p>}
              {previa?.listos && (
                <p>Completos para enviar: <strong>{previa.listos.length}</strong>. No se envían: <strong>{previa.errores.length}</strong>.</p>
              )}
              {previa?.errores?.length > 0 && (
                <details>
                  <summary>Ver los que no se envían ({previa.errores.length})</summary>
                  <ListaCursos items={previa.errores} />
                </details>
              )}
              {listo && !creado && (
                <>
                  <h4 className="modal-section-title">Se enviará: {listo.curso}</h4>
                  <dl className="asignia-resumen-carga">
                    <div><dt>Periodo</dt><dd>{listo.datos.Periodo}</dd></div>
                    <div><dt>Tipo de grupo</dt><dd>{listo.datos.NombreDeTipoDeGrupo}</dd></div>
                    <div><dt>Tipo de intensidad</dt><dd>{listo.datos.NombreDeTipoDeIntensidad}</dd></div>
                    <div><dt>Jornada</dt><dd>{nombreDe(JORNADAS_SICAU, listo.datos.Jornada) || listo.datos.Jornada}</dd></div>
                    <div><dt>Vinculación</dt><dd>{nombreDe(VINCULACIONES_SICAU, listo.datos.Franjas[0].TipoDeVinculacion)}</dd></div>
                    <div><dt>Capacidad</dt><dd>{listo.datos.Capacidad}</dd></div>
                  </dl>
                  <p className="asignia-ayuda">{listo.datos.Franjas.map(f => `${DIA[f.Dia]} ${f.HoraInicial} a ${f.HoraFinal}`).join(', ')}</p>
                </>
              )}
              {modificados > 0 && !creado && (
                <label className="asignia-aviso">
                  <input type="checkbox" checked={eliminado} disabled={Boolean(enviando)} onChange={(e) => setEliminado(e.target.checked)} /> {modificados === 1 ? '1 curso cambió' : `${modificados} cursos cambiaron`} después de crearse. Ya eliminé en SICAU el grupo anterior.
                </label>
              )}
            </>
          ) : (
            <p className="asignia-aviso">No hay cursos seleccionados. Cierra esta ventana y márcalos en la tabla; la casilla del encabezado los marca todos.</p>
          )}
          <div className="sicau-opciones">
            <button type="button" className="btn-primary" onClick={crear} disabled={Boolean(enviando) || Boolean(creado) || !porEnviar.length}>
              <BookOpen size={15} /> {enviando === 'cursos' ? 'Enviando…' : `Sincronizar cursos (${porEnviar.length})`}
            </button>
            <button type="button" className="btn-primary" onClick={sincronizarDocentes} disabled={Boolean(enviando) || !ids.profesores.length}>
              <GraduationCap size={15} /> Sincronizar profesores ({ids.profesores.length})
            </button>
          </div>

          {(enviando || res || creado) && (
            <div className="sicau-progreso">
              <div className="sicau-progreso-riel" role="progressbar" aria-valuemin={0} aria-valuemax={progreso.total} aria-valuenow={progreso.hechos}
                aria-label={`${progreso.hechos} de ${progreso.total} procesados`}>
                <div style={{ width: `${pct}%` }} />
              </div>
              <span className="asignia-ayuda">{enviando ? 'Procesando' : 'Procesados'} {progreso.hechos} de {progreso.total} ({pct}%)</span>
            </div>
          )}

          {creado && (
            <div role="status" className="sicau-resultado">
              <dl className="asignia-resumen-carga">
                <div><dt>Creados</dt><dd>{creado.resultados.filter(x => x.resultado === 'creado').length}</dd></div>
                <div><dt>Rechazados</dt><dd>{creado.resultados.filter(x => x.resultado === 'rechazado').length}</dd></div>
                <div><dt>Por confirmar</dt><dd>{creado.resultados.filter(x => x.resultado === 'dudoso').length}</dd></div>
              </dl>
              {creado.sinEnviar > 0 && (
                <p className="asignia-aviso">El envío se detuvo porque SICAU no respondió con claridad. Quedaron {creado.sinEnviar} sin enviar; puedes reintentar cuando responda.</p>
              )}
              {creado.fallos.length > 0 && (
                <>
                  <h4 className="modal-section-title">Sin respuesta del servidor: revisa su estado en la tabla</h4>
                  <ListaCursos items={creado.fallos} />
                </>
              )}
              {creado.resultados.length > 0 && (
                <details open={creado.resultados.some(x => x.resultado !== 'creado')}>
                  <summary>Resultado por curso ({creado.resultados.length})</summary>
                  <ListaCursos items={creado.resultados.map(x => ({ curso: x.curso, motivo: `${RESULTADO[x.resultado]}${x.numero ? ` Grupo ${x.numero}.` : ''}${x.mensaje ? ` ${x.mensaje}` : ''}` }))} />
                </details>
              )}
              {creado.resultados.length === 1 && creado.resultados[0].respuesta && (
                <details>
                  <summary>Respuesta de SICAU</summary>
                  <pre className="sicau-respuesta">{creado.resultados[0].respuesta}</pre>
                </details>
              )}
            </div>
          )}

          <label className="asignia-ayuda">
            <input type="checkbox" checked={corregido} disabled={Boolean(enviando)} onChange={(e) => setCorregido(e.target.checked)} /> Ya corregí en SICAU la asignación anterior de los docentes que cambiaron (amarillo en la tabla).
          </label>

          {res && (
            <div role="status" className="sicau-resultado">
              <dl className="asignia-resumen-carga">
                <div><dt>Asignados</dt><dd>{res.enviados}</dd></div>
                <div><dt>No asignados</dt><dd>{res.resultados.length - res.enviados}</dd></div>
                <div><dt>No se enviaron</dt><dd>{res.errores.length}</dd></div>
              </dl>
              {res.sinEnviar > 0 && (
                <p className="asignia-aviso">El envío se detuvo porque SICAU no respondió con claridad. Quedaron {res.sinEnviar} sin enviar; puedes reintentar cuando responda.</p>
              )}
              {res.fallos.length > 0 && (
                <>
                  <h4 className="modal-section-title">Sin respuesta del servidor: revisa su estado en la tabla</h4>
                  <ListaCursos items={res.fallos} />
                </>
              )}
              {res.resultados.length > 0 && (
                <details open={res.resultados.some(x => x.resultado !== 'enviado')}>
                  <summary>Respuesta de SICAU ({res.resultados.length})</summary>
                  <ListaCursos items={res.resultados.map(x => ({ curso: x.curso, motivo: `${RESULTADO_DOCENTE[x.resultado]}${x.mensaje ? `: ${x.mensaje}` : ''}` }))} />
                </details>
              )}
              {res.errores.length > 0 && (
                <>
                  <h4 className="modal-section-title">No se enviaron ({res.errores.length})</h4>
                  <ListaCursos items={res.errores} />
                </>
              )}
            </div>
          )}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={Boolean(enviando)}>Cerrar</button>
        </div>
      </div>
    </div>
  )
}
