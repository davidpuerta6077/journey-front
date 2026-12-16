import { Component } from 'react'
import { TriangleAlert, RefreshCw, Home, Copy, Check } from 'lucide-react'
import '../styles/global/PantallaEstado.css'

// Sin esto, cualquier excepción de render deja la app en pantalla blanca (pasó con
// "Failed to execute 'removeChild' on 'Node'", que lanza el traductor del navegador al
// mover nodos de texto que React luego intenta quitar). Acá se muestra qué pasó, cómo
// seguir y el detalle técnico para copiar y pasarle a soporte.
class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null, info: null, copiado: false }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    this.setState({ info })
    console.error('[ErrorBoundary]', error, info?.componentStack)
  }

  copiarDetalle = async () => {
    const { error, info } = this.state
    const texto = [
      `Error: ${error?.message || error}`,
      `URL: ${window.location.href}`,
      `Fecha: ${new Date().toISOString()}`,
      `Navegador: ${navigator.userAgent}`,
      error?.stack ? `\nStack:\n${error.stack}` : '',
      info?.componentStack ? `\nComponente:${info.componentStack}` : '',
    ].join('\n')
    try {
      await navigator.clipboard.writeText(texto)
      this.setState({ copiado: true })
      setTimeout(() => this.setState({ copiado: false }), 2000)
    } catch {
      /* sin portapapeles (http o permiso denegado): el detalle igual se ve en pantalla */
    }
  }

  render() {
    const { error, info, copiado } = this.state
    if (!error) return this.props.children

    // El traductor del navegador es la causa más común de removeChild/insertBefore:
    // reintentar no sirve si sigue activo, así que se dice qué hacer.
    const esTraductor = /removeChild|insertBefore|The node to be removed/i.test(error?.message || '')

    return (
      <div className="pantalla-estado">
        <div className="pantalla-estado-box">
          <TriangleAlert size={40} className="pantalla-estado-icon pantalla-estado-icon--error" />
          <h2>Algo falló en esta pantalla</h2>
          <p>
            {esTraductor
              ? 'La página se interrumpió mientras otra herramienta modificaba el contenido. Si tienes activada la traducción automática del navegador, desactívala para este sitio y vuelve a cargar.'
              : 'No pudimos terminar de cargar esta sección. Tus datos no se perdieron: vuelve a cargar o regresa al inicio.'}
          </p>

          <div className="pantalla-estado-acciones">
            <button className="btn-primary" onClick={() => window.location.reload()}>
              <RefreshCw size={15} /> Volver a cargar
            </button>
            <a className="btn-secondary" href="/">
              <Home size={15} /> Ir al inicio
            </a>
          </div>

          <details className="pantalla-estado-detalle">
            <summary>Ver detalle técnico</summary>
            <pre>{error?.message || String(error)}{info?.componentStack}</pre>
            <button className="btn-secondary" onClick={this.copiarDetalle}>
              {copiado ? <Check size={14} /> : <Copy size={14} />}
              {copiado ? 'Copiado' : 'Copiar para soporte'}
            </button>
          </details>
        </div>
      </div>
    )
  }
}

export default ErrorBoundary
