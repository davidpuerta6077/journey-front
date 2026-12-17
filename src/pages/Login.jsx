import { useAuth } from "react-oidc-context";
import { useEffect, useRef, useState } from "react";
import { LogIn } from "lucide-react";
import logoBravoHub from '../assets/Recursos/Iconos/Para fondo claros/SVG/bravo_hub_positivo.svg'
import logoPascual from '../assets/Recursos/Iconos/Para fondo claros/SVG/logo_pascual_positivo.svg'
import '../styles/global/Login.css'
import config from "../config.js";

// Fotos de la sede en S3 (Login-1 a Login-4): se elige una al azar en cada carga
// de la página. Si alguna no carga, el fondo se queda solo con las formas.
const FOTOS = 4;
const fotoLogin = (n) => `https://media.pascualbravovirtual.edu.co/repositorio/campus_integrado/login/Login-${n}.jpg`;

// Fondo: formas curvas en las esquinas + la foto institucional difuminada a la
// derecha. Es decoración pura, por eso va oculto para lectores de pantalla.
function FondoInstitucional() {
  const [foto] = useState(() => fotoLogin(1 + Math.floor(Math.random() * FOTOS)));
  const [cargada, setCargada] = useState(false);

  return (
    <div className="login-fondo" aria-hidden="true">
      <span className="login-forma login-forma-anillo" />
      <span className="login-forma login-forma-circulo" />
      <span className="login-forma login-forma-burbuja" />
      <svg className="login-curva" viewBox="0 0 400 200" preserveAspectRatio="none">
        <path d="M0,200 C120,40 280,10 400,90" fill="none" stroke="#F9EC8F" strokeWidth="5" />
      </svg>
      <div className="login-foto-marco">
        <img
          className={`login-foto${cargada ? ' is-visible' : ''}`}
          src={foto}
          alt=""
          loading="eager"
          onLoad={() => setCargada(true)}
        />
      </div>
    </div>
  );
}

// Marco común: el fondo y el logo institucional no cambian entre los estados
// (cargando, error, sesión abierta y el acceso normal).
function Pantalla({ children }) {
  return (
    <div className="login-pagina">
      <FondoInstitucional />
      <header className="login-encabezado">
        <img src={logoPascual} alt="Institución Universitaria Pascual Bravo" className="login-logo-pascual" />
      </header>
      <main className="login-tarjeta">{children}</main>
    </div>
  );
}

function IdentidadBravoHub() {
  return (
    <>
      <img src={logoBravoHub} alt="Bravo Hub" className="login-logo-hub" />
      <div className="login-divisor"><span /></div>
    </>
  );
}

function Login() {
  const auth = useAuth();
  // Errores de oidc-client-ts (state corrupto por volver atrás, token de otra
  // sesión, etc.) dejaban al usuario en un mensaje sin salida, obligando a
  // borrar localStorage/cookies a mano. Se limpia la sesión sola y se
  // reintenta el login una vez; si vuelve a fallar, ahí sí se pide reintentar.
  const reintentoAutomatico = useRef(false);
  useEffect(() => {
    if (!auth.error || reintentoAutomatico.current) return;
    reintentoAutomatico.current = true;
    auth.removeUser()
      .catch(() => {})
      .finally(() => {
        auth.clearStaleState().catch(() => {});
        auth.signinRedirect();
      });
  }, [auth.error]);

  const signOutRedirect = () => {
    const clientId = "5hpvb84h2hm3rfsf6mbfs936hc";
    const logoutUri = `${config.aws.redirect_uri}/login`;
    const cognitoDomain = "https://us-east-1ynphsrvag.auth.us-east-1.amazoncognito.com";

    auth.removeUser();
    window.location.href = `${cognitoDomain}/logout?client_id=${clientId}&logout_uri=${encodeURIComponent(logoutUri)}`;
  };

  if (auth.isLoading) {
    return (
      <Pantalla>
        <IdentidadBravoHub />
        <span className="loader login-loader"></span>
      </Pantalla>
    );
  }

  if (auth.error) {
    return (
      <Pantalla>
        <IdentidadBravoHub />
        <p className="login-mensaje">Renovando la sesión...</p>
        <button
          className="login-boton"
          onClick={() => { reintentoAutomatico.current = true; auth.removeUser().finally(() => auth.signinRedirect()); }}
        >
          <LogIn size={22} aria-hidden="true" />
          <span className="login-boton-sep" />
          Reintentar
        </button>
      </Pantalla>
    );
  }

  if (auth.isAuthenticated) {
    return (
      <Pantalla>
        <IdentidadBravoHub />
        <p className="login-mensaje">Ya has iniciado sesión</p>
        <button className="login-boton login-boton-salir" onClick={signOutRedirect}>
          Cerrar sesión
        </button>
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <IdentidadBravoHub />
      <p className="login-mensaje">Accede a tus herramientas institucionales</p>
      <button className="login-boton" onClick={() => auth.signinRedirect()}>
        <LogIn size={22} aria-hidden="true" />
        <span className="login-boton-sep" />
        Iniciar sesión
      </button>
    </Pantalla>
  );
}

export default Login;
