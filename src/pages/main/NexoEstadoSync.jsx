import 'highcharts/modules/sankey'
import ChartBase from '../../components/charts/ChartBase'
import { colors, exportingOptions } from '../../components/charts/chartTheme'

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
// Colores de estado (con etiqueta siempre visible en el nodo: nunca solo color).
const DESTINOS = [
  { key: 'sincronizado', label: 'En Moodle', color: '#2f8f5b' },
  { key: 'pendiente',    label: 'Pendiente', color: '#e9a317' },
  { key: 'historico',    label: 'Histórico', color: '#aab4cc' },
]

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
    chart: { height: alto, spacingTop: 34, marginLeft: 92, marginRight: 96 },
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
        nodeWidth: 14,
        nodePadding: 22,
        minLinkWidth: 3,
        linkOpacity: 0.42,
        curveFactor: 0.42,
        borderWidth: 0,
        states: { hover: { linkOpacity: 0.85 }, inactive: { linkOpacity: 0.12 } },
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
        ...ENTIDADES.map(e => ({ id: e.key, name: e.label, color: colors.navy, column: 0, dataLabels: { align: 'right', x: -14, crop: false, overflow: 'allow' } })),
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
            <span className="nexo-trend-summary-label"><span className="nexo-trend-summary-dot" style={{ background: e.color }} />{e.label}</span>
            <span className="nexo-trend-summary-value">{cargando || error ? '—' : numero(totalDestino[e.key])}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
