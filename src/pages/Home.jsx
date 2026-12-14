import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from 'react-oidc-context'
import '../styles/global/Global.css'
import '../styles/global/Home.css'
import { fetchSettings } from '../services/settings/fetchSettings'
import { usePermissions } from '../services/PermissionsContext'
import { menuItems } from '../components/sidenav/SideNavItems'
import { filterMenuByPermissions } from '../components/sidenav/FilterMenu'
// Tarjetas de "Herramientas frecuentes": fondo blanco, así que usan el set
// "Para fondo claros" (mismo criterio que el logo positivo del nav).
import iconNexoClaro from '../assets/Recursos/Iconos/Para fondo claros/SVG/nexo.svg'
// C0deX es un constructor de páginas: ícono de plantilla de página en vez del birrete del set
import iconCodexClaro from '../assets/Recursos/Iconos/Para fondo claros/SVG/codex_constructor.svg'
import iconVisorClaro from '../assets/Recursos/Iconos/Para fondo claros/SVG/visor_1.svg'
import iconHubClaro from '../assets/Recursos/Iconos/Para fondo claros/SVG/hub_1.svg'
import iconBebrasClaro from '../assets/Recursos/Iconos/Para fondo claros/SVG/bebras_1.svg'
import iconOnixClaro from '../assets/Recursos/Iconos/Para fondo claros/SVG/inforemes_onix.svg'
import iconEncuestasClaro from '../assets/Recursos/Iconos/Para fondo claros/SVG/encuestas_1.svg'
import iconSoporteClaro from '../assets/Recursos/Iconos/Para fondo claros/SVG/centro_de_soporte_1.svg'
import iconAdminClaro from '../assets/Recursos/Iconos/Para fondo claros/SVG/administrador_1.svg'
import { usosDe } from '../services/usoApps'
import AtomWidget from '../components/atom/AtomWidget'
import HomeAlertas from './HomeAlertas'

/* ---------- Herramientas frecuentes ----------
   Las 6 aplicaciones que más abre la persona (services/usoApps.js las cuenta desde el menú);
   si aún no hay historial se completan con las de siempre. Destino e ícono salen del mismo
   ítem del sidebar (SideNavItems.jsx); las que tienen ícono en imagen usan su versión clara. */
const CANTIDAD_HERRAMIENTAS = 6
const POR_DEFECTO = ['Nexo', 'C0deX', 'Visor', 'Proyectos', 'Campus Bebras', 'Onix-IA', 'Mi cátedra', 'Acudex']
const ICONO_CLARO = {
  Nexo: iconNexoClaro, C0deX: iconCodexClaro, Visor: iconVisorClaro, Proyectos: iconHubClaro, 'Campus Bebras': iconBebrasClaro,
  'Onix-IA': iconOnixClaro, Encuestas: iconEncuestasClaro, 'Centro de soporte': iconSoporteClaro, Administrador: iconAdminClaro,
}
const primerPath = (item) => item.path || item.children?.map(primerPath).find(Boolean)

function herramientasFrecuentes(menuPermitido, usos) {
  const candidatas = menuPermitido
    .filter(m => m.label !== 'Home' && !m.comingSoon && (m.href || primerPath(m)))
    .map(m => ({ name: m.label, icon: ICONO_CLARO[m.label] || m.icon, href: m.href, path: m.href ? null : primerPath(m) }))
  const preferencia = (n) => { const i = POR_DEFECTO.indexOf(n); return i === -1 ? POR_DEFECTO.length : i }
  return candidatas
    .sort((x, y) => (usos[y.name] || 0) - (usos[x.name] || 0) || preferencia(x.name) - preferencia(y.name))
    .slice(0, CANTIDAD_HERRAMIENTAS)
}

/* ---------- Página ---------- */
const FRASE_DEFAULT = 'Lorem ipsum dolor sit amet, consectetuer adipiscing elit, sed diam nonummy nibh euismod'

function saludoPorHora() {
  const hora = new Date().getHours()
  if (hora < 12) return 'Buenos días'
  if (hora < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

export default function Home() {
  const auth = useAuth()
  const navigate = useNavigate()
  const { profile, permissions } = usePermissions()
  const userName = profile?.username || auth.user?.profile?.email || 'Usuario'
  // Mismo filtro que arma el sidebar (SideNavMain.jsx): se reusa la función,
  // no la lógica, para no duplicar reglas (ej. Nexo no tiene submoduleCode
  // propio, solo moduleCode — filterMenuByPermissions ya sabe resolver eso).
  const allowedModuleCodes = permissions?.modules?.map(m => m.module_code) || []
  const allowedPairs = new Set(
    (permissions?.modules || []).flatMap(m => m.submodules.map(s => `${m.module_code}::${s.submodule_code}`))
  )
  const menuPermitido = filterMenuByPermissions(menuItems, allowedModuleCodes, allowedPairs)
  const etiquetasPermitidas = new Set(menuPermitido.map(m => m.label))
  const toolsVisibles = herramientasFrecuentes(menuPermitido, usosDe(auth.user?.profile?.email))
  const [frase, setFrase] = useState(FRASE_DEFAULT)
  useEffect(() => {
    fetchSettings('home')
      .then(settings => {
        const frase_bienvenida = settings.find(s => s.clave === 'frase_bienvenida')?.valor
        if (frase_bienvenida) setFrase(frase_bienvenida)
      })
      .catch(() => {})
  }, [])

  const [texto, autor] = frase.split(/\s*By:\s*/i)

  return (
    <div className="hub-home">
      <section className="hub-welcome">
        <div className="hub-welcome-text">
          <h1>{saludoPorHora()}, {userName}</h1>
          <blockquote className="hub-welcome-quote">
            <p>{texto.trim()}</p>
            {autor && <span>— {autor.trim()}</span>}
          </blockquote>
        </div>
      </section>

      <HomeAlertas conOnix={etiquetasPermitidas.has('Onix-IA')} conNexo={etiquetasPermitidas.has('Nexo')} />

      <section className="hub-tools">
        <h2 className="hub-title">Herramientas frecuentes</h2>
        <div className="hub-tools-row">
          {toolsVisibles.map((t) => {
            const content = (
              <>
                {typeof t.icon === 'string'
                  ? <span className="hub-tool-icon" style={{ '--icon': `url("${t.icon}")` }} />
                  : <t.icon size={32} className="hub-tool-icon-svg" aria-hidden="true" />}
                {t.name}
              </>
            )
            return t.href ? (
              <a key={t.name} href={t.href} target="_blank" rel="noopener noreferrer" className="hub-card hub-tool-card">
                {content}
              </a>
            ) : (
              <button key={t.name} type="button" className="hub-card hub-tool-card" onClick={() => navigate(t.path)}>
                {content}
              </button>
            )
          })}
        </div>
      </section>

      <AtomWidget />
    </div>
  )
}
