import { useState } from 'react'
import { BookOpen, GraduationCap } from 'lucide-react'
import { sincronizarSicau } from '../../../services/asignia/sincronizarSicau'
import { confirmAccion } from '../../../services/alerts'

const LOTE = 100
const TITULO = { cursos: 'Cursos', profesores: 'Profesores' }

function ListaCursos({ items }) {
  return (
    <ul className="asignia-lista-confirmar">
      {items.map((x, i) => <li key={i}><strong>{x.curso}</strong><span>{x.motivo}</span></li>)}
    </ul>
  )
}

// Envía a SICAU los cursos seleccionados en la tabla o sus docentes, por lotes. Mientras SICAU no
// entregue los endpoints, la API devuelve los registros sin enviarlos y salen por consola.
export default function SicauModal({ periodo, cursos, onClose, onFin }) {
  const [enviando, setEnviando] = useState(null) // 'cursos' | 'profesores'
  const [progreso, setProgreso] = useState({ hechos: 0, total: 0 })
  const [res, setRes] = useState(null)
  const ids = {
    cursos: cursos.map(c => c.id),
    profesores: cursos.filter(c => ['asignado', 'aceptado'].includes(c.verificacion)).map(c => c.id),
  }

  const sincronizar = async (tipo) => {
    const lista = ids[tipo]
    const que = tipo === 'cursos' ? `${lista.length} curso${lista.length !== 1 ? 's' : ''}`
      : `los docentes de ${lista.length} curso${lista.length !== 1 ? 's' : ''}`
    const ok = await confirmAccion({
      title: `¿Enviar ${que} a SICAU?`,
      text: `Periodo ${periodo}. Solo se envía lo que seleccionaste en la tabla.`,
      icon: 'question',
      confirmButtonText: 'Sí, enviar',
    })
    if (!ok) return
    const r = { tipo, registros: [], errores: [], avisos: [], fallos: [], sincronizados: 0, simulado: false }
    setRes(null)
    setEnviando(tipo)
    setProgreso({ hechos: 0, total: lista.length })
    for (let i = 0; i < lista.length; i += LOTE) {
      const lote = lista.slice(i, i + LOTE)
      const rango = `${TITULO[tipo]} ${i + 1} a ${i + lote.length}`
      try {
        const x = await sincronizarSicau(tipo, periodo, lote)
        r.registros.push(...x.registros)
        r.errores.push(...x.errores)
        r.avisos.push(...x.avisos)
        r.sincronizados += x.sincronizados
        r.simulado = r.simulado || x.simulado
        if (x.error) r.fallos.push({ curso: rango, motivo: x.error })
      } catch (e) {
        r.fallos.push({ curso: rango, motivo: e.message })
      }
      setProgreso({ hechos: i + lote.length, total: lista.length })
    }
    console.log(`[SICAU] ${TITULO[tipo]} ${periodo} (${r.registros.length})`, r.registros)
    setEnviando(null)
    setRes(r)
    if (r.sincronizados) onFin()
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
              <p className="asignia-ayuda">Sincroniza primero los cursos y después los profesores.</p>
            </>
          ) : (
            <p className="asignia-aviso">No hay cursos seleccionados. Cierra esta ventana y márcalos en la tabla; la casilla del encabezado los marca todos.</p>
          )}
          <div className="sicau-opciones">
            <button type="button" className="btn-primary" onClick={() => sincronizar('cursos')} disabled={Boolean(enviando) || !ids.cursos.length}>
              <BookOpen size={15} /> Sincronizar cursos ({ids.cursos.length})
            </button>
            <button type="button" className="btn-primary" onClick={() => sincronizar('profesores')} disabled={Boolean(enviando) || !ids.profesores.length}>
              <GraduationCap size={15} /> Sincronizar profesores ({ids.profesores.length})
            </button>
          </div>

          {(enviando || res) && (
            <div className="sicau-progreso">
              <div className="sicau-progreso-riel" role="progressbar" aria-valuemin={0} aria-valuemax={progreso.total} aria-valuenow={progreso.hechos}
                aria-label={`${progreso.hechos} de ${progreso.total} procesados`}>
                <div style={{ width: `${pct}%` }} />
              </div>
              <span className="asignia-ayuda">{enviando ? 'Procesando' : 'Procesados'} {progreso.hechos} de {progreso.total} ({pct}%)</span>
            </div>
          )}

          {res && (
            <div role="status" className="sicau-resultado">
              {res.simulado && <p className="asignia-aviso">Prueba: no se envió nada a SICAU porque aún no está configurado su endpoint. Los {res.registros.length} registros están en la consola del navegador (F12) y ningún estado cambió.</p>}
              <dl className="asignia-resumen-carga">
                <div><dt>Generados</dt><dd>{res.registros.length}</dd></div>
                <div><dt>Sincronizados</dt><dd>{res.sincronizados}</dd></div>
                <div><dt>Con error</dt><dd>{res.errores.length}</dd></div>
                <div><dt>Incompletos</dt><dd>{res.avisos.length}</dd></div>
              </dl>
              {res.fallos.length > 0 && (
                <>
                  <h4 className="modal-section-title">Lotes que no llegaron a SICAU</h4>
                  <ListaCursos items={res.fallos} />
                  <p className="asignia-ayuda">Puedes volver a sincronizar: cada curso va con su id de Journey para que SICAU actualice el mismo registro.</p>
                </>
              )}
              {res.errores.length > 0 && (
                <>
                  <h4 className="modal-section-title">No se incluyeron ({res.errores.length})</h4>
                  <ListaCursos items={res.errores} />
                </>
              )}
              {res.avisos.length > 0 && (
                <details>
                  <summary>Ver incompletos ({res.avisos.length})</summary>
                  <ListaCursos items={res.avisos} />
                </details>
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
