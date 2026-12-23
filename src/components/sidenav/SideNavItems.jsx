import {
  RefreshCw, BookOpen, FileText,
  Activity, Upload, Shield, Globe, BarChart2, Settings,
  ClipboardList, FlaskConical, History,
  Users, GraduationCap, UserX, Bell, LayoutGrid, ListChecks, LayoutTemplate, Database, Server, Mountain,
  ShieldCheck, KeyRound, CalendarCheck, UserCheck, BookCheck, ClipboardCheck, Workflow, Mail,
  ArrowLeftRight, TestTube
} from 'lucide-react'
import BeaverIcon from './BeaverIcon'

// Iconos de marca "Bravo Hub" (mockup): el sidebar tiene fondo navy fijo
// siempre (ver --menu-bg en Layout.css, no reacciona al tema claro/oscuro
// de la app), así que acá se usa siempre el set "Para fondo oscuros" -mismo
// criterio que el logo del nav, que sí cambia con el tema porque el nav sí
// cambia de fondo-. Los items sin asset provisto (Monitoreo, Laboratorios
// Virtuales, Formularios de Asistencia, Ver Logs, Integración, Reportes,
// Estadísticas, Configuración) se quedan con su ícono de lucide-react.
import iconInicio from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/inicio.svg'
import iconCentroSoporte from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/centro_de_soporte.svg'
import iconHub from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/hub.svg'
import iconVisor from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/visor.svg'
import iconMatomo from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/matomo.svg'
import iconZabbix from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/zabbix.svg'
import iconPm2 from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/pm2.svg'
import iconRags from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/rags.svg'
import iconInformesOnix from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/informe_onix.svg'
import iconEncuestas from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/encuestas.svg'
import iconAdministrador from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/administrador.svg'
import iconUsuarios from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/usuarios.svg'
import iconRoles from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/roles.svg'
import iconModulos from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/modulos.svg'
import iconPermisos from '../../assets/Recursos/Iconos/Para fondo oscuros/SVG/permisos.svg'

export const menuItems = [
  // Home no se pinta en el menú (se llega con clic en el logo Bravo Hub); se deja aquí para el buscador
  { label: 'Home', icon: iconInicio, path: '/', inicio: true },
  { label: 'Nexo', icon: Workflow, nexoApp: true, moduleCode: 'nexo_sync', path: '/HomeNexo', children: [
      // Orden del flujo real de sincronización: primero los usuarios, luego los cursos
      // donde se matriculan, después las matrículas y al final sus novedades.
      { label: 'Sincronización', icon: RefreshCw, children: [
          { label: 'Usuarios', icon: Users, path: '/sync/usuarios', submoduleCode: 'sync_users' },
          { label: 'Cursos', icon: BookOpen, path: '/sync/cursos', submoduleCode: 'sync_courses' },
          { label: 'Matrículas', icon: GraduationCap, path: '/sync/matriculas', submoduleCode: 'sync_enrollments' },
          { label: 'Novedades', icon: Bell, path: '/sync/novedades', submoduleCode: 'sync_enrollments_novedades' },
      ]},
      { label: 'Módulos', icon: LayoutGrid, children: [
          { label: 'Usuarios', icon: Users, path: '/modulos/usuarios', submoduleCode: 'module_users' },
          { label: 'Cursos', icon: BookOpen, path: '/modulos/cursos', submoduleCode: 'module_courses' },
          { label: 'Matrículas', icon: GraduationCap, path: '/modulos/matriculas', submoduleCode: 'module_enrollments' },
      ]},
      // Carga Masiva CREA registros nuevos; Migraciones solo VINCULA a Nexo lo que ya
      // existe en Moodle. Son dos grupos separados porque subir el archivo de migración
      // en el módulo de creación deja cursos/usuarios duplicados en estado pendiente.
      { label: 'Carga Masiva', icon: Upload, children: [
          { label: 'Usuarios', icon: Users, path: '/carga/usuarios', submoduleCode: 'bulk_upload_users' },
          { label: 'Cursos', icon: BookOpen, path: '/carga/cursos', submoduleCode: 'bulk_upload_courses' },
          { label: 'Matrículas', icon: GraduationCap, path: '/carga/matriculas', submoduleCode: 'bulk_upload_enrollments' },
          { label: 'Cancelaciones', icon: UserX, path: '/carga/cancelaciones', submoduleCode: 'bulk_upload_unenrollments' },
      ]},
      { label: 'Migraciones', icon: ArrowLeftRight, children: [
          { label: 'Usuarios', icon: UserCheck, path: '/migraciones/usuarios', submoduleCode: 'bulk_upload_users_existentes' },
          { label: 'Cursos', icon: BookCheck, path: '/migraciones/cursos', submoduleCode: 'bulk_upload_courses_existentes' },
          { label: 'Matrículas', icon: ClipboardCheck, path: '/migraciones/matriculas', submoduleCode: 'bulk_upload_enrollments_existentes' },
      ]},
      { label: 'Asignaturas y Programas', icon: Database, path: '/catalogo/cursos', submoduleCode: 'course_catalog' },
      { label: 'Reglas', icon: Shield, children: [
          { label: 'Reglas activas', icon: ListChecks, path: '/reglas/activas', submoduleCode: 'rules_active' },
          { label: 'Plantillas', icon: LayoutTemplate, path: '/reglas/plantillas', submoduleCode: 'rules_templates' },
      ]},
      // Búsqueda no va en el menú: se abre desde el buscador del inicio de Nexo (/busqueda).
      { label: 'Correos', icon: Mail, path: '/correos', submoduleCode: 'nexo_correos' },
  ]},

  { type: 'divider' },

  // Desarrollos integrados
  { label: 'Onix-IA', icon: iconInformesOnix, beta: true, path: '/informes', moduleCode: 'onix_reports', submoduleCode: 'onix_reports_use' },
  { label: 'Acudex', icon: ClipboardList, path: '/formularios', moduleCode: 'attendance_forms', submoduleCode: 'attendance_forms_manage' },
  { label: 'C0deX', icon: LayoutTemplate, path: '/codex', moduleCode: 'codex', submoduleCode: 'codex_use' },
  // Basta cualquiera de los permisos de Mi cátedra (código interno asignia_*). La lista
  // es la misma que valida la ruta en App.jsx: con solo el moduleCode, un rol con
  // cualquier permiso del módulo veía el ítem aunque la ruta luego se lo negara.
  { label: 'Mi cátedra', icon: CalendarCheck, path: '/mi-catedra', moduleCode: 'asignia',
    submoduleCode: ['asignia_view', 'asignia_load', 'asignia_postulaciones', 'asignia_config', 'asignia_manage'] },

  { type: 'divider' },

  // Enlaces externos (los enlaces configurables del menú se insertan en 'extraLinks')
  { label: 'Proyectos', icon: iconHub, moduleCode: 'hub', submoduleCode: 'access', href: 'https://hub.pascualbravovirtual.edu.co/login' },
  { label: 'Visor', icon: iconVisor, moduleCode: 'visor', submoduleCode: 'access', href: 'https://seguimiento.pascualbravovirtual.edu.co/' },
  // Sin moduleCode: son páginas de login, visibles para todos los roles
  { label: 'Campus Pascual', icon: GraduationCap, href: 'https://campus.pascualbravovirtual.edu.co/logincampus/login.html' },
  { label: 'Campus Regiones', icon: Mountain, href: 'https://regiones.pascualbravovirtual.edu.co/loginRegiones/login.html' },
  { label: 'Campus Bebras', icon: BeaverIcon, moduleCode: 'bebras', submoduleCode: 'access', href: 'https://bebras.pascualbravovirtual.edu.co/Siadi/public/' },
  { label: 'Encuestas', icon: iconEncuestas, moduleCode: 'surveys', submoduleCode: 'access', href: 'https://encuestas.pascualbravovirtual.edu.co/index.php/admin/authentication/sa/login' },
  { type: 'extraLinks' },

  { type: 'divider' },

  // Próximamente
  { label: 'Monitoreo', icon: Activity, moduleCode: 'monitoring', submoduleCode: 'access', children: [
      { label: 'Matomo', icon: iconMatomo, comingSoon: true },
      { label: 'Zabbix', icon: iconZabbix, comingSoon: true },
      { label: 'PM2', icon: iconPm2, comingSoon: true },
      { label: 'Bases de Datos', icon: Database, comingSoon: true },
  ]},
  { label: 'Rags', icon: iconRags, moduleCode: 'rags', submoduleCode: 'access', comingSoon: true },
  { label: 'Laboratorios Virtuales', icon: FlaskConical, moduleCode: 'virtual_labs', submoduleCode: 'virtual_labs_grades', comingSoon: true },

  { type: 'divider' },

  { label: 'Centro de soporte', icon: iconCentroSoporte, moduleCode: 'support_center', submoduleCode: 'access', href: 'https://soporte.pascualbravovirtual.edu.co/scp/login.php' },

  // navIcon: ícono para la barra superior de la sección (SectionNav, fondo blanco), donde
  // los SVG de marca "para fondo oscuro" del sidebar no se ven
  { label: 'Administrador', icon: iconAdministrador, moduleCode: 'admin', children: [
      { label: 'Usuarios',      icon: iconUsuarios, navIcon: Users,       path: '/admin/usuarios',      submoduleCode: 'admin_users' },
      { label: 'Roles',         icon: iconRoles,    navIcon: ShieldCheck, path: '/admin/roles',         submoduleCode: 'admin_roles' },
      { label: 'Módulos',       icon: iconModulos,  navIcon: LayoutGrid,  path: '/admin/modulos',       submoduleCode: 'admin_modules' },
      { label: 'Permisos',      icon: iconPermisos, navIcon: KeyRound,    path: '/admin/permisos',      submoduleCode: 'admin_permissions' },
      { label: 'Ver Logs',      icon: History, path: '/admin/logs',         submoduleCode: 'admin_logs' },
      { label: 'Pruebas unitarias', icon: TestTube, path: '/admin/pruebas', submoduleCode: 'admin_tests' },
      { label: 'Integración',   icon: Globe, children: [
          { label: 'Estado de APIs', icon: Server, path: '/admin/integracion/apis', submoduleCode: 'integration_apis' },
      ]},
      { label: 'Reportes',      icon: FileText,    path: '/admin/reportes',      submoduleCode: 'reports' },
      { label: 'Estadísticas',  icon: BarChart2,   path: '/admin/estadisticas',  submoduleCode: 'statistics' },
      { label: 'Configuración', icon: Settings,    path: '/admin/configuracion', submoduleCode: 'settings' },
  ]},
]
