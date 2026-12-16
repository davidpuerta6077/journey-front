import { Component } from 'react'
import { TriangleAlert, RefreshCw, Home } from 'lucide-react'
import '../styles/global/PantallaEstado.css'

// Sin esto, cualquier excepción de render deja la app en pantalla blanca (pasó con
// "Failed to execute 'removeChild' on 'Node'", que lanza el traductor del navegador al
// mover nodos de texto que React luego intenta quitar). Acá se muestra qué pasó y cómo
// seguir; el detalle técnico no se le muestra al usuario, queda en la consola.
class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    // El traductor del navegador es la causa más común de removeChild/insertBefore:
    // reintentar no sirve si sigue activo, así que se dice qué hacer.
    const esTraductor = /removeChild|insertBefore|The node to be removed/i.test(error?.message || '')

    return (
      <div className="pantalla-estado">
        <div className="pantalla-estado-box">
          <div className="pantalla-estado-badge pantalla-estado-badge--error">
            <TriangleAlert size={28} strokeWidth={1.75} />
          </div>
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
        </div>
      </div>
    )
  }
}

export default ErrorBoundary
