import { useLocation, useNavigate, Link } from 'react-router-dom'
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react'
import { usePermissions } from '../services/PermissionsContext'
import '../styles/global/PantallaEstado.css'

const NoAutorizado = () => {
    const navigate = useNavigate()
    const { state } = useLocation()
    const { permissions } = usePermissions()

    return (
        <div className="pantalla-estado">
            <div className="pantalla-estado-box">
                <div className="pantalla-estado-badge">
                    <ShieldAlert size={28} strokeWidth={1.75} />
                </div>
                <h2>No tienes permiso para esta sección</h2>
                <p>
                    Tu rol no incluye el acceso a esta parte del Hub. Si la necesitas para tu
                    trabajo, pídele a un administrador que te lo habilite.
                </p>

                <div className="pantalla-estado-datos">
                    {permissions?.role && <span>Tu rol: <strong>{permissions.role}</strong></span>}
                    {state?.seccion && <span>Sección: <strong>{state.seccion}</strong></span>}
                </div>

                <div className="pantalla-estado-acciones">
                    <button className="btn-primary" onClick={() => navigate(-1)}>
                        <ArrowLeft size={15} /> Volver
                    </button>
                    <Link className="btn-secondary" to="/">
                        <Home size={15} /> Ir al inicio
                    </Link>
                </div>

                <p className="pantalla-estado-ayuda">
                    Los permisos se asignan por rol en Administrador &gt; Permisos.
                </p>
            </div>
        </div>
    )
}

export default NoAutorizado
