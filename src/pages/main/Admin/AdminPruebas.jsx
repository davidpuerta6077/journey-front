import { useDeferredValue, useEffect, useState } from 'react'
import { Check, X, Minus, Clock, Copy, Loader2, Play, ChevronDown } from 'lucide-react'
import { fetchPruebas } from '../../../services/admin/fetchPruebas'
import { ejecutarPruebas } from '../../../services/admin/ejecutarPruebas'
import '../../../styles/main/Admin/AdminPruebas.css'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

// La conclusión que se lee primero: qué pasó y qué significa.
function conclusion(datos) {
  if (!datos.disponible) return { tono: 'neutro', titulo: 'Desactivadas en producción', texto: 'Las pruebas se ejecutan en local y en el ambiente de pruebas, antes de publicar.' }
  const { modulos } = datos
  if (datos.estado === 'ejecutando') {
    const actual = modulos.find((m) => m.situacion === 'revisando')
    const listos = modulos.filter((m) => ['terminado', 'error'].includes(m.situacion)).length
    return {
      tono: 'espera',
      titulo: actual ? `Revisando ${actual.modulo}…` : 'Revisando las reglas…',
      texto: datos.alcance
        ? 'Los demás módulos conservan su último resultado.'
        : `Van ${listos} de ${modulos.length} módulos. Cada resultado aparece abajo apenas termina. Puedes salir de esta página y volver luego.`,
    }
  }
  if (datos.estado !== 'terminado') return { tono: 'neutro', titulo: 'Aún no hay resultados', texto: 'Ejecuta todas las pruebas, o solo las del módulo que cambiaste, para saber si las reglas del sistema siguen funcionando.' }
  const { fallidas, pendientes } = datos.totales
  const conFalla = modulos.filter((m) => cuantas(m.pruebas, 'fallida'))
  const sinTerminar = modulos.filter((m) => m.situacion === 'error').length
  const sinRevisar = modulos.filter((m) => m.situacion === 'sin_ejecutar').length
  const notas = [
    sinTerminar && fallidas > 0 && `La revisión de ${plural(sinTerminar, 'módulo', 'módulos')} no terminó.`,
    sinRevisar > 0 && `Falta revisar ${plural(sinRevisar, 'módulo', 'módulos')}.`,
    pendientes > 0 && `Hay ${plural(pendientes, 'punto', 'puntos')} por corregir que ya se conocían.`,
  ].filter(Boolean).map((t) => ` ${t}`).join('')
  if (fallidas) {
    return {
      tono: 'falla',
      titulo: `${plural(fallidas, 'prueba falló', 'pruebas fallaron')} en ${conFalla.length === 1 ? conFalla[0].modulo : `${conFalla.length} módulos`}`,
      texto: `Revísalo antes de publicar.${notas}`,
    }
  }
  if (sinTerminar) return { tono: 'falla', titulo: `No se pudo revisar ${plural(sinTerminar, 'módulo', 'módulos')}`, texto: `No significa que una regla esté dañada: la revisión no alcanzó a terminar. Abre el módulo para ver el motivo o ejecútalo de nuevo.${notas}` }
  if (sinRevisar) return { tono: 'neutro', titulo: 'Lo revisado está en orden', texto: `Ninguna regla se rompió en lo que se ejecutó.${notas}` }
  return { tono: 'bien', titulo: 'Ninguna regla se rompió', texto: `Las reglas revisadas dieron el resultado esperado.${notas}` }
}

// Grupo de la lista en el que va cada módulo según su último resultado.
const GRUPOS = ['Con fallas', 'No terminaron', 'Por corregir', 'Todo en orden', 'Sin revisar']
function grupoDe({ situacion, pruebas }) {
  if (situacion === 'error') return 'No terminaron'
  if (cuantas(pruebas, 'fallida')) return 'Con fallas'
  if (cuantas(pruebas, 'pendiente')) return 'Por corregir'
  return pruebas.length ? 'Todo en orden' : 'Sin revisar'
}

// Los módulos que no han cambiado llegan sin sus pruebas: se conservan las que ya estaban en pantalla.
function unir(previo, nuevo) {
  const antes = new Map((previo?.modulos || []).map((m) => [m.modulo, m]))
  return {
    ...nuevo,
    modulos: (nuevo.modulos || []).map((m) => (m.sin_cambios ? { ...m, pruebas: antes.get(m.modulo)?.pruebas || [], revisa: antes.get(m.modulo)?.revisa || {} } : m)),
  }
}

// Código de la prueba con sus números de línea; resalta la línea donde se detuvo.
function Codigo({ codigo, lineaFalla, nombre }) {
  return (
    <div className="pruebas-codigo" tabIndex={0} role="region" aria-label={`Código de: ${nombre}`}>
      <code>
        {codigo.texto.split('\n').map((texto, i) => {
          const linea = codigo.desde + i
          return (
            <span key={linea} className={linea === lineaFalla ? 'es-falla' : undefined}>
              <i aria-hidden="true">{linea}</i>{texto || ' '}
            </span>
          )
        })}
      </code>
    </div>
  )
}

function Copiar({ texto, etiqueta }) {
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1800)
    } catch (err) {
      console.error(err)
    }
  }
  return (
    <button type="button" className="pruebas-copiar" onClick={copiar} aria-label={etiqueta} title={etiqueta}>
      {copiado ? <Check size={14} /> : <Copy size={14} />} {copiado ? 'Copiado' : 'Copiar'}
    </button>
  )
}

const EN_PALABRAS = { true: 'Sí', false: 'No', '[]': 'Ninguno', '': '(vacío)' }
const legible = (texto) => EN_PALABRAS[texto] ?? (texto.replace(/^'([\s\S]*)'$/, '$1') || '(vacío)')

// Los dos cuadros de toda prueba: lo que se esperaba y lo que salió, fila por fila.
function Cuadros({ filas, bien }) {
  const [todas, setTodas] = useState(false)
  const visibles = todas ? filas : filas.slice(0, 3)
  return (
    <>
      <table className="pruebas-cuadros">
        <thead>
          <tr>
            <th scope="col"><Check size={15} aria-hidden="true" /> Se esperaba</th>
            <th scope="col" className={bien ? undefined : 'es-mal'}>{bien ? <Check size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />} Resultado</th>
          </tr>
        </thead>
        <tbody>
          {visibles.map((f, i) => (
            <tr key={i}>
              <td><pre>{legible(f.esperado)}</pre></td>
              <td className={bien ? undefined : 'es-mal'}><pre>{legible(f.obtenido)}</pre></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!todas && filas.length > 3 && (
        <button type="button" className="pruebas-enlace" onClick={() => setTodas(true)}>Ver {plural(filas.length - 3, 'resultado más', 'resultados más')}</button>
      )}
    </>
  )
}

function DetallePrueba({ prueba, revisa }) {
  const [tecnico, setTecnico] = useState(false)
  const lineaFalla = prueba.rastro.find((r) => r.archivo.endsWith(prueba.archivo))?.linea
  const comando = `node --test test/${prueba.archivo}`
  const bien = prueba.estado === 'aprobada'
  const filas = bien ? prueba.comprobaciones || [] : prueba.esperado !== null && prueba.obtenido !== null ? [prueba] : []
  return (
    <div className="pruebas-detalle">
      {filas.length > 0 && <Cuadros filas={filas} bien={bien} />}
      <details className="pruebas-tecnico" onToggle={(e) => setTecnico(e.currentTarget.open)}>
        <summary>Código y datos técnicos</summary>
        {tecnico && (
          <>
            <dl className="pruebas-ficha">
              <div><dt>Prueba</dt><dd><code>test/{prueba.archivo}{prueba.linea ? `:${prueba.linea}` : ''}</code></dd></div>
              {revisa.length > 0 && <div><dt>Código que revisa</dt><dd>{revisa.map((r) => <code key={r}>{r}</code>)}</dd></div>}
              {prueba.rastro.length > 0 && <div><dt>Dónde se detuvo</dt><dd>{prueba.rastro.map((r, i) => <code key={i}>{r.archivo}:{r.linea}</code>)}</dd></div>}
              <div><dt>Para repetirla</dt><dd><code>{comando}</code> <Copiar texto={comando} etiqueta="Copiar el comando" /></dd></div>
            </dl>
            {prueba.codigo && <Codigo codigo={prueba.codigo} lineaFalla={lineaFalla} nombre={prueba.nombre} />}
            {prueba.error && <pre className="pruebas-error">{prueba.error}</pre>}
          </>
        )}
      </details>
    </div>
  )
}

const ICONOS = { aprobada: Check, fallida: X, pendiente: Clock, omitida: Minus }
const ESTADOS = { aprobada: 'Pasó', fallida: 'Falló', pendiente: 'Por corregir', omitida: 'Sin revisar' }

// Las pruebas de rutas se titulan solo con la ruta: el permiso y el registro van en los cuadros.
const leerRuta = (nombre) => nombre.match(/^(GET|POST|PUT|PATCH|DELETE) (\S+) (?:es pública|exige )/)

// Mayúscula inicial, salvo que empiece por el nombre de una función (bloquesDe).
const titulo = (nombre) => (/^[a-záéíóúñ]+(?![\wáéíóúñ])/.test(nombre) ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : nombre)

function Prueba({ prueba, revisa }) {
  const [abierta, setAbierta] = useState(true) // los cuadros se ven sin otro clic
  const Icono = ICONOS[prueba.estado]
  const [, metodo, ruta] = leerRuta(prueba.nombre) || []
  return (
    <li>
      <button type="button" className="pruebas-fila" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
        <Icono size={18} className={`pruebas-icono es-${prueba.estado}`} role="img" aria-label={ESTADOS[prueba.estado]} />
        <span>
          {ruta ? <span className="pruebas-ruta"><b>{metodo}</b> {ruta}</span> : <span className="pruebas-nombre">{titulo(prueba.nombre)}</span>}
          {prueba.motivo && <span className="pruebas-problema">{prueba.motivo}</span>}
        </span>
        <ChevronDown size={16} className="pruebas-flecha" aria-hidden="true" />
      </button>
      {abierta && <DetallePrueba prueba={prueba} revisa={revisa[prueba.archivo] || []} />}
    </li>
  )
}

function Lista({ pruebas, revisa }) {
  return <ul className="pruebas-lista">{pruebas.map((p) => <Prueba key={`${p.archivo}-${p.linea}-${p.nombre}`} prueba={p} revisa={revisa} />)}</ul>
}

function Tema({ tema, pruebas, revisa, abiertoAlInicio }) {
  const [abierto, setAbierto] = useState(abiertoAlInicio)
  return (
    <section className="pruebas-tema">
      <h5><button type="button" className="pruebas-tema-boton" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        <ChevronDown size={16} className="pruebas-flecha" aria-hidden="true" />
        <span>{tema}</span>
        <span className="pruebas-dato">{plural(pruebas.length, 'prueba', 'pruebas')}</span>
      </button></h5>
      {abierto && <Lista pruebas={pruebas} revisa={revisa} />}
    </section>
  )
}

const cuantas = (pruebas, estado) => pruebas.filter((p) => p.estado === estado).length

// Dentro del módulo van primero los problemas; lo que está bien queda agrupado por tema.
function EstadoModulo({ situacion, avance, pruebas, visibles, parcial }) {
  const fallidas = cuantas(pruebas, 'fallida')
  const pendientes = cuantas(pruebas, 'pendiente')
  if (situacion === 'revisando') return <span className="es-revisando"><Loader2 size={15} className="pruebas-girar" aria-hidden="true" /> Revisando{avance ? ` ${avance} %` : '…'}</span>
  if (situacion === 'en_espera') return <span className="pruebas-dato"><Clock size={14} aria-hidden="true" /> En espera</span>
  if (situacion === 'error') return <span className="es-fallida">No terminó</span>
  if (!pruebas.length) return <span className="pruebas-dato">Sin revisar</span>
  if (parcial || (!fallidas && !pendientes)) return <span className="es-aprobada"><Check size={15} aria-hidden="true" /> {plural(visibles.length, 'prueba', 'pruebas')}</span>
  return (
    <>
      {fallidas > 0 && <span className="es-fallida">{plural(fallidas, 'falló', 'fallaron')}</span>}
      {pendientes > 0 && <span className="es-pendiente">{pendientes} por corregir</span>}
    </>
  )
}

function Modulo({ modulo, descripcion, situacion, avance, error, revisa, pruebas, visibles, filtrando, parcial, ocupado, onEjecutar }) {
  const [abierto, setAbierto] = useState(false)
  const vacio = !visibles.length && !error
  const mostrar = (abierto || filtrando) && !vacio
  const problemas = ['fallida', 'pendiente'].flatMap((e) => visibles.filter((p) => p.estado === e))
  const resto = visibles.filter((p) => !problemas.includes(p))
  const temas = [...new Set(resto.map((p) => p.tema || p.archivo))]
  return (
    <div className={`pruebas-modulo${mostrar ? ' abierto' : ''}`}>
      <div className="pruebas-modulo-fila">
        <h4><button type="button" className="pruebas-modulo-boton" aria-expanded={mostrar} disabled={filtrando || vacio} onClick={() => setAbierto(!abierto)}>
          <span className="pruebas-modulo-nombre">{modulo}</span>
          <span className="pruebas-modulo-descripcion">{descripcion}</span>
          <span className="pruebas-modulo-estado">
            <EstadoModulo situacion={situacion} avance={avance} pruebas={pruebas} visibles={visibles} parcial={parcial} />
          </span>
          <ChevronDown size={18} className="pruebas-flecha" aria-hidden="true" />
        </button></h4>
        <button type="button" className="pruebas-ejecutar" disabled={ocupado} aria-label={`Ejecutar solo ${modulo}`} title={`Ejecutar solo ${modulo}`} onClick={() => onEjecutar(modulo)}>
          <Play size={14} aria-hidden="true" /> Ejecutar
        </button>
      </div>
      {mostrar && (
        <div className="pruebas-modulo-detalle">
          {error && <pre className="pruebas-error">{error}</pre>}
          {problemas.length > 0 && <Lista pruebas={problemas} revisa={revisa} />}
          {temas.map((t) => (
            <Tema
              key={`${t}-${filtrando}`} tema={t} revisa={revisa} abiertoAlInicio={filtrando || (temas.length === 1 && !problemas.length)}
              pruebas={resto.filter((p) => (p.tema || p.archivo) === t)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

const FILTROS = [['', 'Todas', 'total'], ['fallida', 'Fallaron', 'fallidas'], ['pendiente', 'Por corregir', 'pendientes'], ['aprobada', 'Pasaron', 'aprobadas']]

export default function AdminPruebas() {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [iniciando, setIniciando] = useState(false)
  const [intento, setIntento] = useState(0)
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('')
  const buscado = useDeferredValue(busqueda) // escribir no espera a que se pinten los resultados

  // Carga el último resultado y, mientras haya una ejecución en curso, lo consulta cada 2 s.
  useEffect(() => {
    let activo = true
    let timer
    let desde
    const consultar = async () => {
      try {
        const r = await fetchPruebas(desde)
        if (!activo) return
        desde = r.consultado_en
        setDatos((previo) => unir(previo, r))
        setError('')
        if (r.estado === 'ejecutando') timer = setTimeout(consultar, 2000)
      } catch (err) {
        if (activo) setError(err.message)
      }
    }
    consultar()
    return () => { activo = false; clearTimeout(timer) }
  }, [intento])

  const ejecutar = async (modulo) => {
    setIniciando(true)
    setError('')
    try {
      setDatos(unir(null, await ejecutarPruebas(modulo)))
      setIntento((n) => n + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setIniciando(false)
    }
  }

  const ejecutando = datos?.estado === 'ejecutando'
  const modulos = datos?.disponible ? datos.modulos : []
  const totales = datos?.totales
  const texto = buscado.trim().toLowerCase()
  // Si tras otra ejecución ya no hay pruebas del estado elegido, se muestran todas.
  const activo = modulos.some((m) => cuantas(m.pruebas, filtro)) ? filtro : ''
  const encontrados = modulos
    .map((m) => ({
      ...m,
      visibles: m.pruebas.filter((p) => (!activo || p.estado === activo)
        && (!texto || [m.modulo, p.tema || '', p.nombre, p.archivo, ...(m.revisa[p.archivo] || [])].some((t) => t.toLowerCase().includes(texto)))),
    }))
    .filter((m) => m.visibles.length > 0 || (!activo && !m.pruebas.length && m.modulo.toLowerCase().includes(texto)))
  // Mientras se ejecutan todos no se agrupan, para que las filas no salten de lugar.
  const grupos = activo || (ejecutando && !datos.alcance) || datos?.estado === 'sin_ejecutar'
    ? [['', encontrados]]
    : GRUPOS.map((g) => [g, encontrados.filter((m) => grupoDe(m) === g)]).filter(([, lista]) => lista.length > 0)
  const resumen = datos && conclusion(datos)

  return (
    <div className="sync-page pruebas-page">
      <div className="sync-page-header">
        <div>
          <h2>Pruebas unitarias</h2>
          <p className="pruebas-intro">Revisa si una actualización rompió alguna regla del sistema.</p>
        </div>
      </div>

      {error && (
        <div className="pruebas-aviso" role="alert">
          <span>{error}</span>
          <button type="button" className="btn-secondary" onClick={() => setIntento((n) => n + 1)}>Reintentar</button>
        </div>
      )}
      {!datos && !error && <div className="loading-box">Cargando…</div>}

      {datos && (
        <section className={`pruebas-conclusion es-${resumen.tono}`}>
          <div className="pruebas-conclusion-texto" role="status">
            <h3>
              {resumen.tono === 'bien' && <Check size={26} aria-hidden="true" />}
              {resumen.tono === 'falla' && <X size={26} aria-hidden="true" />}
              {resumen.tono === 'espera' && <Loader2 size={26} className="pruebas-girar" aria-hidden="true" />}
              {resumen.titulo}
            </h3>
            <p>{resumen.texto}</p>
            {ejecutando && <progress className="pruebas-avance" max="100" value={datos.avance} aria-label="Avance de la revisión" />}
            {datos.iniciado_en && !ejecutando && (
              <p className="pruebas-fecha">
                Última revisión: {new Date(datos.iniciado_en).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' })}
                {datos.alcance ? `, solo ${datos.alcance}` : ''}{datos.iniciado_por ? `, por ${datos.iniciado_por}` : ''}
              </p>
            )}
          </div>
          {datos.disponible && (
            <button type="button" className="btn-primary" onClick={() => ejecutar()} disabled={ejecutando || iniciando}>
              <Play size={16} /> {ejecutando ? 'Ejecutando…' : 'Ejecutar todas'}
            </button>
          )}
        </section>
      )}

      {modulos.length > 0 && (
        <section className="pruebas-seccion">
          <div className="pruebas-filtros">
            {totales?.total > 0 && <div className="pruebas-estados" role="group" aria-label="Mostrar pruebas">
              {FILTROS.filter(([valor, , total]) => !valor || totales[total] > 0).map(([valor, nombre, total]) => (
                <button key={nombre} type="button" className={valor ? `es-${valor}` : ''} aria-pressed={activo === valor} onClick={() => setFiltro(valor)}>
                  {nombre} <b>{totales[total]}</b>
                </button>
              ))}
            </div>}
            <input
              type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar una app, regla o ruta" aria-label="Buscar una app, regla o ruta"
            />
          </div>
          {grupos.map(([titulo, lista]) => (
            <div key={titulo} className="pruebas-grupo">
              {titulo && <h3>{titulo}</h3>}
              <div className="pruebas-modulos">
                {lista.map((m) => <Modulo key={m.modulo} {...m} ocupado={ejecutando || iniciando} onEjecutar={ejecutar} parcial={Boolean(texto || activo)} filtrando={Boolean(texto) || ['fallida', 'pendiente'].includes(activo)} />)}
              </div>
            </div>
          ))}
          {encontrados.length === 0 && <p className="pruebas-vacio">Nada coincide con «{busqueda}».</p>}
          <p className="pruebas-nota">
            Las pruebas usan datos simulados: revisan las reglas del código, no la conexión real con la base de datos ni con Moodle.
          </p>
        </section>
      )}
    </div>
  )
}
