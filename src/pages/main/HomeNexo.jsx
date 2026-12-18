import { useNavigate } from 'react-router-dom'
import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  Users, BookOpen, GraduationCap, RefreshCw,
  Search, ArrowUpRight, Workflow,
} from 'lucide-react'
import { fetchIndicadoresNexo } from '../../services/home/fetchIndicadoresNexo'
import ChartBase from '../../components/charts/ChartBase'
import SelectBuscable from '../../components/SelectBuscable'
import NexoEstadoSync from './NexoEstadoSync'
import { colors, exportingOptions } from '../../components/charts/chartTheme'
import '../../styles/main/NexoHome.css'

const numero = (n) => (n || 0).toLocaleString('es-CO')

// Resumen general: serie real (GET /admin/nexo-indicadores) con el total de usuarios,
// cursos y matrículas en Nexo al cierre de cada día del rango.
const RANGOS = [
  { key: 7, label: '7 días' },
  { key: 30, label: '30 días' },
  { key: 90, label: '90 días' },
]

const HERRAMIENTAS = [
  { label: 'Usuarios', icon: Users, path: '/modulos/usuarios' },
  { label: 'Matrículas', icon: GraduationCap, path: '/modulos/matriculas' },
  { label: 'Cursos', icon: BookOpen, path: '/modulos/cursos' },
  { label: 'Sincronización', icon: RefreshCw, path: '/sync/usuarios' },
]

function KpiCard({ icon: Icon, accent, iconColor, value, label, delta, neutral }) {
  return (
    <div className="nexo-card nexo-kpi-card">
      <div className="nexo-kpi-icon" style={{ '--nexo-kpi-accent': accent, color: iconColor }}>
        <Icon size={22} strokeWidth={1.75} />
      </div>
      <div className="nexo-kpi-body">
        <span className="nexo-kpi-value">{value}</span>
        <span className="nexo-kpi-label">{label}</span>
        <span className={`nexo-kpi-delta ${neutral ? 'is-neutral' : ''}`}>{delta}</span>
      </div>
    </div>
  )
}

export default function HomeNexo() {
  const navigate = useNavigate()
  const [datos, setDatos] = useState({ serie: [], pendientes: { usuarios: 0, cursos: 0, matriculas: 0 } })
  const [errorIndicadores, setErrorIndicadores] = useState(false)
  const [loadingIndicadores, setLoadingIndicadores] = useState(true)
  const [rango, setRango] = useState(30)
  // Filtros del resumen: las opciones las manda la API con los indicadores.
  const [periodo, setPeriodo] = useState('')
  const [departamento, setDepartamento] = useState('')
  const [programa, setPrograma] = useState('')
  const [busqueda, setBusqueda] = useState('')

  const cargarIndicadores = useCallback(async (dias, filtros) => {
    setLoadingIndicadores(true)
    try {
      setDatos(await fetchIndicadoresNexo(dias, filtros))
      setErrorIndicadores(false)
    } catch {
      setErrorIndicadores(true)
    }
    setLoadingIndicadores(false)
  }, [])

  useEffect(() => {
    cargarIndicadores(rango, { periodo, departamento, programa })
  }, [cargarIndicadores, rango, periodo, departamento, programa])

  const ultimo = datos.serie[datos.serie.length - 1] || { usuarios: 0, cursos: 0, matriculas: 0 }
  const indicadores = { usuarios: ultimo.usuarios, cursos: ultimo.cursos, matriculas: ultimo.matriculas }
  const pendientes = datos.pendientes
  const totalPendientes = pendientes.usuarios + pendientes.cursos + pendientes.matriculas

  const trend = useMemo(() => ({
    categorias: datos.serie.map(p => new Date(p.dia).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' })),
    usuarios: datos.serie.map(p => p.usuarios),
    cursos: datos.serie.map(p => p.cursos),
    matriculas: datos.serie.map(p => p.matriculas),
  }), [datos])

  const opcionesFiltro = datos.filtros || { periodos: [], departamentos: [], programas: [] }
  const hayFiltro = Boolean(periodo || departamento || programa)

  // Variación real entre el primer y el último día del rango elegido.
  const variacion = (serie) => {
    if (errorIndicadores) return 'Sin datos'
    if (serie.length < 2) return '—'
    const nuevos = serie[serie.length - 1] - serie[0]
    if (!nuevos) return `Sin cambios en ${rango} días`
    const pct = serie[0] ? ` (${nuevos > 0 ? '+' : ''}${Math.round((nuevos / serie[0]) * 100)}%)` : ''
    return `${nuevos > 0 ? '+' : ''}${numero(nuevos)} en ${rango} días${pct}`
  }

  const chartOptions = {
    chart: { type: 'line', height: 260, spacingTop: 34 },
    exporting: exportingOptions('resumen-general-nexo'),
    xAxis: { categories: trend.categorias },
    yAxis: [
      { title: { text: undefined }, min: 0, allowDecimals: false },
      { title: { text: undefined }, min: 0, allowDecimals: false, opposite: true, gridLineWidth: 0 },
    ],
    tooltip: { shared: true },
    plotOptions: { line: { marker: { radius: 3 }, lineWidth: 2.5 } },
    series: [
      { name: 'Usuarios', data: trend.usuarios, color: colors.primary, yAxis: 0 },
      { name: 'Matrículas', data: trend.matriculas, color: colors.navy, yAxis: 0 },
      { name: 'Cursos', data: trend.cursos, color: colors.yellow, yAxis: 1 },
    ],
  }

  const handleBuscarSubmit = (e) => {
    e.preventDefault()
    navigate('/busqueda', { state: { q: busqueda } })
  }

  return (
    <div className="nexo-home">

      {/* ── Encabezado ── */}
      <div className="nexo-home-header">
        <div>
          <h1 className="nexo-marca"><Workflow size={30} strokeWidth={2.25} aria-hidden="true" /><span>Nexo</span></h1>
          <p>Gestiona, sincroniza y mantén la información de tus procesos académicos en un solo lugar.</p>
        </div>
        <div className="nexo-home-header-actions">
          <form className="nexo-input-wrap nexo-search-wrap" onSubmit={handleBuscarSubmit}>
            <Search size={15} />
            <input
              type="text"
              placeholder="Buscar en Nexo…"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
            />
          </form>
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="nexo-kpi-row">
        <KpiCard
          icon={Users} accent="var(--nexo-primary)"
          value={loadingIndicadores ? '—' : numero(indicadores.usuarios)}
          label="Usuarios"
          delta={variacion(trend.usuarios)}
        />
        <KpiCard
          icon={BookOpen} accent="var(--nexo-primary)"
          value={loadingIndicadores ? '—' : numero(indicadores.cursos)}
          label="Cursos"
          delta={variacion(trend.cursos)}
        />
        <KpiCard
          icon={GraduationCap} accent="var(--nexo-primary)"
          value={loadingIndicadores ? '—' : numero(indicadores.matriculas)}
          label="Matrículas"
          delta={variacion(trend.matriculas)}
        />
        <KpiCard
          icon={RefreshCw} accent="var(--nexo-yellow)" iconColor="var(--nexo-navy)"
          value={loadingIndicadores ? '—' : numero(totalPendientes)}
          label="Pendientes por sincronizar"
          delta={errorIndicadores ? 'Sin datos' : [[pendientes.usuarios, 'usuario', 'usuarios'], [pendientes.cursos, 'curso', 'cursos'], [pendientes.matriculas, 'matrícula', 'matrículas']].map(([n, uno, varios]) => `${numero(n)} ${n === 1 ? uno : varios}`).join(' · ')}
          neutral
        />
      </div>

      {/* ── Resumen / Herramientas / Sincronización con Moodle ── */}
      <div className="nexo-main-grid">

        <div className="nexo-card nexo-panel">
          <div className="nexo-panel-head">
            <h3 className="nexo-panel-title">Resumen general</h3>
            <div className="nexo-range-tabs">
              {RANGOS.map(r => (
                <button key={r.key} type="button" className={rango === r.key ? 'active' : ''} onClick={() => setRango(r.key)}>
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="filters-bar nexo-filtros">
            <SelectBuscable className="filter-select" value={periodo} aria-label="Periodo" onChange={e => setPeriodo(e.target.value)}>
              <option value="">Todos los periodos</option>
              {opcionesFiltro.periodos.map(p => <option key={p} value={p}>{p}</option>)}
            </SelectBuscable>
            <SelectBuscable className="filter-select" value={departamento} aria-label="Departamento" onChange={e => setDepartamento(e.target.value)}>
              <option value="">Todos los departamentos</option>
              {opcionesFiltro.departamentos.map(d => <option key={d} value={d}>{d}</option>)}
            </SelectBuscable>
            <SelectBuscable className="filter-select" value={programa} aria-label="Programa" onChange={e => setPrograma(e.target.value)}>
              <option value="">Todos los programas</option>
              {opcionesFiltro.programas.map(p => <option key={p} value={p}>{p}</option>)}
            </SelectBuscable>
            {hayFiltro && (
              <button type="button" className="btn-secondary"
                onClick={() => { setPeriodo(''); setDepartamento(''); setPrograma('') }}>Limpiar filtros</button>
            )}
          </div>

          <ChartBase options={chartOptions} />

          <div className="nexo-trend-summary">
            <div className="nexo-trend-summary-item">
              <span className="nexo-trend-summary-label"><span className="nexo-trend-summary-dot" style={{ background: 'var(--nexo-primary)' }} />Usuarios</span>
              <span className="nexo-trend-summary-value">{numero(indicadores.usuarios)}</span>
            </div>
            <div className="nexo-trend-summary-item">
              <span className="nexo-trend-summary-label"><span className="nexo-trend-summary-dot" style={{ background: 'var(--nexo-yellow)' }} />Cursos</span>
              <span className="nexo-trend-summary-value">{numero(indicadores.cursos)}</span>
            </div>
            <div className="nexo-trend-summary-item">
              <span className="nexo-trend-summary-label"><span className="nexo-trend-summary-dot" style={{ background: 'var(--nexo-navy)' }} />Matrículas</span>
              <span className="nexo-trend-summary-value">{numero(indicadores.matriculas)}</span>
            </div>
          </div>
        </div>

        <div className="nexo-main-grid-right">
          <div className="nexo-card nexo-panel">
            <div className="nexo-panel-head">
              <h3 className="nexo-panel-title">Herramientas principales</h3>
            </div>
            <div className="nexo-tools-grid">
              {HERRAMIENTAS.map(h => {
                const Icon = h.icon
                return (
                  <button key={h.path} type="button" className="nexo-tool-item" onClick={() => navigate(h.path)}>
                    <span className="nexo-tool-icon"><Icon size={16} strokeWidth={1.75} /></span>
                    <span>{h.label}</span>
                    <ArrowUpRight size={14} className="nexo-tool-arrow" />
                  </button>
                )
              })}
            </div>
          </div>

          <NexoEstadoSync
            filas={datos.estadoSync}
            cargando={loadingIndicadores}
            error={errorIndicadores}
            filtrosTexto={hayFiltro ? [periodo && `Periodo ${periodo}`, departamento, programa].filter(Boolean).join(' · ') : 'Toda la información de Nexo'}
          />
        </div>
      </div>

    </div>
  )
}
