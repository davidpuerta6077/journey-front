import 'highcharts/modules/sankey'
import ChartBase from '../../components/charts/ChartBase'
import { exportingOptions } from '../../components/charts/chartTheme'

// Home de Nexo: "Flujo hacia Moodle". Nexo es el puente entre los datos académicos y
// Moodle; el diagrama (sankey, mismo motor y tarjeta que el Resumen general) muestra
// cómo cada entidad se reparte entre En Moodle, Pendiente e Histórico (migrado, nunca
// va a Moodle). El grosor de cada corriente es el conteo real. Usa los mismos filtros
// que el Resumen general: la API manda `estadoSync` junto con la serie.

const numero = (n) => (n || 0).toLocaleString('es-CO')
const pctTexto = (v) => {
  if (!v) return '0 %'
  if (v < 1) return '<1 %'
  // Sin redondear hacia arriba: 99,996 % con 1 pendiente no es "100 %".
  if (v > 99 && v < 100) return `${(Math.floor(v * 10) / 10).toFixed(1).replace('.', ',')} %`
  return `${Math.round(v)} %`
}

const ENTIDADES = [
  { key: 'usuarios',   label: 'Usuarios' },
  { key: 'cursos',     label: 'Cursos' },
  { key: 'matriculas', label: 'Matrículas' },
]
// Degradado de marca (el de los íconos lucide) para lo que llega a Moodle; amarillo
// Nexo para lo pendiente; gris suave para lo histórico. Cada destino lleva su nombre
// visible en el nodo: el color nunca es la única pista.
const degradado = (a, b) => ({ linearGradient: { x1: 0, y1: 0, x2: 1, y2: 0 }, stops: [[0, a], [1, b]] })
const DESTINOS = [
  { key: 'sincronizado', label: 'En Moodle', color: degradado('#5b7cfa', '#9b6cff'), punto: 'linear-gradient(to right top, #5b7cfa, #9b6cff)' },
  { key: 'pendiente',    label: 'Pendiente', color: degradado('#f9ec8f', '#f2c94c'), punto: '#f2c94c' },
  { key: 'historico',    label: 'Histórico', color: degradado('#d3d9e8', '#b4bdd3'), punto: '#b4bdd3' },
]
const NODO_ORIGEN = degradado('#5b7cfa', '#7f74fd')

// Partículas que viajan por las corrientes que llegan a Moodle. Highcharts dibuja cada
// corriente como una forma cerrada (curva superior de ida, curva inferior de vuelta);
// la línea central es el promedio de las dos y por ahí viajan las partículas.
const SVG = 'http://www.w3.org/2000/svg'
function lineaCentral(d) {
  // Forma: M, C (ida), una o más L, C (vuelta), Z. Se toman la primera y la última
  // curva y el punto justo antes de la de vuelta, sin depender de cuántas L haya.
  const seg = Array.isArray(d) ? d : []
  const m = seg[0]
  const iC2 = seg.map(x => x[0]).lastIndexOf('C')
  const c1 = seg.find(x => x[0] === 'C'), c2 = seg[iC2], l = seg[iC2 - 1]
  if (!m || m[0] !== 'M' || !c1 || !c2 || c1 === c2 || !l) return null
  const p0 = [m[1], m[2]], a1 = [c1[1], c1[2]], a2 = [c1[3], c1[4]], p3 = [c1[5], c1[6]]
  const q3 = [l[l.length - 2], l[l.length - 1]], b2 = [c2[1], c2[2]], b1 = [c2[3], c2[4]], q0 = [c2[5], c2[6]]
  const med = (u, v) => `${(u[0] + v[0]) / 2} ${(u[1] + v[1]) / 2}`
  return `M ${med(p0, q0)} C ${med(a1, b1)} ${med(a2, b2)} ${med(p3, q3)}`
}
function dibujarParticulas(chart) {
  const serie = chart.series[0]
  if (!serie?.group) return
  serie.group.element.querySelector('.nexo-flujo-chispas')?.remove()
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const capa = document.createElementNS(SVG, 'g')
  capa.setAttribute('class', 'nexo-flujo-chispas')
  capa.setAttribute('aria-hidden', 'true')
  serie.points.filter(p => !p.isNode && p.to === 'sincronizado').forEach((p, i) => {
    const eje = lineaCentral(p.shapeArgs?.d)
    if (!eje) return
    const d = p.shapeArgs.d
    const grosor = Math.abs(d[0][2] - d[d.map(x => x[0]).lastIndexOf('C')][6]) || 6
    const cuantas = Math.max(2, Math.min(7, Math.round(grosor / 9)))
    const dur = 2.6 + i * 0.35
    for (let k = 0; k < cuantas; k++) {
      const c = document.createElementNS(SVG, 'circle')
      c.setAttribute('r', String(Math.min(3.2, 1.8 + grosor / 50)))
      c.setAttribute('class', 'nexo-flujo-chispa')
      // Repartidas a lo ancho de la corriente, no todas por el centro.
      const desv = ((k % 3) - 1) * Math.min(grosor * 0.25, 10)
      c.setAttribute('transform', `translate(0 ${desv})`)
      const mov = document.createElementNS(SVG, 'animateMotion')
      mov.setAttribute('path', eje)
      mov.setAttribute('dur', `${dur}s`)
      mov.setAttribute('begin', `${-(dur / cuantas) * k}s`)
      mov.setAttribute('repeatCount', 'indefinite')
      c.appendChild(mov)
      capa.appendChild(c)
    }
  })
  serie.group.element.appendChild(capa)
}

export default function NexoEstadoSync({ filas = [], cargando, error, filtrosTexto, alto = 300 }) {
  const porEntidad = Object.fromEntries(filas.map(f => [f.entidad, f]))
  const datos = ENTIDADES.map(e => {
    const f = porEntidad[e.key] || { sincronizado: 0, pendiente: 0, historico: 0 }
    return { ...e, ...f, total: f.sincronizado + f.pendiente + f.historico }
  })
  const totalDestino = Object.fromEntries(DESTINOS.map(e => [e.key, datos.reduce((s, d) => s + d[e.key], 0)]))
  const debeIr = totalDestino.sincronizado + totalDestino.pendiente
  const alDia = debeIr ? (totalDestino.sincronizado / debeIr) * 100 : 0
  const vacio = !cargando && !error && datos.every(d => d.total === 0)

  const enlaces = datos.flatMap(d => DESTINOS
    .filter(e => d[e.key] > 0)
    // Peso = parte dentro de la entidad (cada entidad mide lo mismo): con conteos
    // crudos, 2.379 cursos desaparecían al lado de 133.610 matrículas. El conteo real
    // va en las etiquetas y en el tooltip.
    .map(e => ({ from: d.key, to: e.key, weight: Math.max((d[e.key] / d.total) * 100, 0.6), n: d[e.key], color: e.color, parte: (d[e.key] / d.total) * 100 })))
  const sumaNodo = { ...Object.fromEntries(datos.map(d => [d.key, d.total])), ...totalDestino }

  const options = {
    chart: { height: alto, spacingTop: 34, marginLeft: 92, marginRight: 96, events: { render() { dibujarParticulas(this) } } },
    exporting: exportingOptions('flujo-hacia-moodle'),
    accessibility: { point: { valueDescriptionFormat: '{point.fromNode.name} a {point.toNode.name}: {point.n}' } },
    tooltip: {
      useHTML: true,
      formatter() {
        const p = this.point
        if (p.isNode) return `<b>${p.name}</b><br/>${numero(sumaNodo[p.id])} registros`
        return `<span style="font-size:0.78em">${p.fromNode.name} → ${p.toNode.name}</span><br/><b>${numero(p.n)}</b> · ${pctTexto(p.parte)} de ${p.fromNode.name.toLowerCase()}`
      },
    },
    plotOptions: {
      sankey: {
        nodeWidth: 6,
        nodePadding: 22,
        minLinkWidth: 3,
        linkOpacity: 0.55,
        curveFactor: 0.42,
        borderWidth: 0,
        states: { hover: { linkOpacity: 0.9 }, inactive: { linkOpacity: 0.15 } },
        dataLabels: {
          enabled: true,
          nodeFormatter() {
            return `<span style="font-weight:600">${this.point.name}</span><br/><span style="opacity:0.7;font-weight:400">${numero(sumaNodo[this.point.id])}</span>`
          },
          style: { fontSize: '12px', textOutline: 'none', color: 'var(--text-primary, #1e293b)' },
          useHTML: false,
          padding: 6,
        },
      },
    },
    series: [{
      type: 'sankey',
      name: 'Flujo hacia Moodle',
            nodes: [
        ...ENTIDADES.map(e => ({ id: e.key, name: e.label, color: NODO_ORIGEN, column: 0, dataLabels: { align: 'right', x: -14, crop: false, overflow: 'allow' } })),
        ...DESTINOS.map(e => ({ id: e.key, name: e.label, color: e.color, column: 1, dataLabels: { align: 'left', x: 14, crop: false, overflow: 'allow' } })),
      ],
      data: enlaces,
    }],
  }

  return (
    <div className="nexo-card nexo-panel nexo-flujo">
      <div className="nexo-panel-head">
        <h3 className="nexo-panel-title">Flujo hacia Moodle</h3>
        <span className="nexo-flujo-alcance">{filtrosTexto}</span>
      </div>

      {error && <p className="nexo-flujo-nota">No se pudo cargar el estado de sincronización.</p>}
      {vacio && <p className="nexo-flujo-nota">No hay registros con estos filtros.</p>}
      {!error && !vacio && <ChartBase options={options} />}

      {/* Misma fila de totales que el Resumen general, a la misma altura. */}
      <div className="nexo-trend-summary nexo-flujo-resumen">
        <div className="nexo-trend-summary-item">
          <span className="nexo-trend-summary-label">Al día con Moodle</span>
          <span className="nexo-trend-summary-value">{cargando || error ? '—' : pctTexto(alDia)}</span>
        </div>
        {DESTINOS.map(e => (
          <div key={e.key} className="nexo-trend-summary-item">
            <span className="nexo-trend-summary-label"><span className="nexo-trend-summary-dot" style={{ background: e.punto }} />{e.label}</span>
            <span className="nexo-trend-summary-value">{cargando || error ? '—' : numero(totalDestino[e.key])}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
