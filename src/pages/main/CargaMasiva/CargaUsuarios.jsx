import { Users } from 'lucide-react'
import CargaMasiva from '../../../components/CargaMasiva'
import { uploadExcel } from '../../../services/carga/uploadExcel'
import { processExcel } from '../../../services/carga/processExcel'

const CAMPOS = [
  { col: 'name',      desc: 'Nombre del usuario' },
  { col: 'last_name', desc: 'Apellido del usuario' },
  { col: 'document',  desc: 'Número de documento (se usa como contraseña inicial)' },
  { col: 'email',     desc: 'Correo institucional (se usa como username)' },
]

// Avanzada: los mismos datos del formulario de Módulo Usuarios. Las cuatro
// primeras columnas son las de la básica; el resto es opcional.
const COLUMNAS_AVANZADA = [
  'name', 'last_name', 'document', 'email', 'correo_personal', 'telefono', 'celular',
  'fecha_nacimiento', 'jornada', 'departamento_academico', 'plan_estudios', 'city',
]

const CAMPOS_AVANZADA = [
  ...CAMPOS.map(c => ({ ...c, desc: `Obligatorio. ${c.desc}` })),
  { col: 'correo_personal', desc: 'Opcional. Correo personal.' },
  { col: 'telefono / celular', desc: 'Opcionales.' },
  { col: 'fecha_nacimiento', desc: 'Opcional. Formato AAAA-MM-DD, DD/MM/AAAA o celda de fecha de Excel.' },
  { col: 'jornada', desc: 'Opcional. VIRTUAL, DIURNA o NOCTURNA.' },
  { col: 'departamento_academico', desc: 'Opcional. Escríbelo igual que en el catálogo de departamentos.' },
  { col: 'plan_estudios', desc: 'Opcional. Plan de estudios.' },
  { col: 'city', desc: 'Opcional. Ciudad.' },
]

export default function CargaUsuarios() {
  return (
    <CargaMasiva
      titulo="Carga Masiva de Usuarios"
      descripcion="Carga y procesa múltiples usuarios mediante un archivo Excel."
      icono={Users}
      plantillas={[{
        nombre: 'Plantilla básica',
        descripcion: 'Se utiliza para crear usuarios.',
        archivo: 'plantilla_usuarios.xlsx',
        filas: [CAMPOS.map(c => c.col)],
        campos: CAMPOS,
      }, {
        nombre: 'Plantilla avanzada',
        descripcion: 'Crea usuarios con todos los datos del Módulo Usuarios. Solo las cuatro primeras columnas son obligatorias. Borra la fila de ejemplo.',
        archivo: 'plantilla_usuarios_avanzada.xlsx',
        filas: [
          COLUMNAS_AVANZADA,
          ['Nombre', 'Apellido', '1000000000', 'nombre.apellido@pascualbravo.edu.co', 'personal@gmail.com', '6044480520', '3000000000', '2000-01-31', 'DIURNA', '', '', 'Medellín'],
        ],
        campos: CAMPOS_AVANZADA,
      }]}
      subir={uploadExcel}
      procesar={processExcel}
      columnasError={[{ key: 'document', label: 'Documento' }, { key: 'email', label: 'Correo' }]}
    />
  )
}
