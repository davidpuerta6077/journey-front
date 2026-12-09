import { BookOpen, Database, ArrowRightLeft, AlertTriangle } from 'lucide-react'
import CargaMasiva from '../../../components/CargaMasiva'
import { uploadExcelCursosExistentes } from '../../../services/carga/uploadExcelCursosExistentes'
import { processExcelCursosExistentes } from '../../../services/carga/processExcelCursosExistentes'

const COLUMNAS = [
  'nombre_corto_moodle', 'idnumber', 'codigo_asignatura', 'nombre_asignatura', 'periodo', 'grupo',
  'programa', 'departamento', 'profesor', 'documento_profesor', 'correo_profesor',
  'fecha_inicio', 'fecha_fin',
]

const CAMPOS = [
  { col: 'nombre_corto_moodle / idnumber', desc: 'Al menos uno de los dos: con qué encontrar el curso en Moodle (ya tiene que existir). idnumber es el que se usa para matricular.' },
  { col: 'codigo_asignatura', desc: 'Código de la asignatura (ej. MTG017). Obligatorio.' },
  { col: 'nombre_asignatura', desc: 'Nombre de la asignatura. Obligatorio.' },
  { col: 'periodo / grupo', desc: 'Opcionales (ya suelen venir dentro del idnumber).' },
  { col: 'programa / departamento', desc: 'Opcionales.' },
  { col: 'profesor', desc: 'Nombre completo del profesor (opcional; si va vacío, el curso no trae profesor en Nexo).' },
  { col: 'documento_profesor / correo_profesor', desc: 'Opcionales.' },
  { col: 'fecha_inicio / fecha_fin', desc: 'Opcionales, AAAA-MM-DD o DD/MM/AAAA. Si van vacías se toman de Moodle.' },
]

export default function CargaCursosExistentes() {
  return (
    <CargaMasiva
      titulo="Carga Masiva de Cursos Existentes"
      descripcion="Vincula a Nexo cursos que ya existen en Moodle (de SIADI u otro origen), con sus datos académicos. Nunca crea cursos nuevos."
      icono={BookOpen}
      accept=".xlsx"
      plantillas={[{
        nombre: 'Plantilla de cursos existentes',
        descripcion: 'Una fila por curso que ya está en Moodle. Usa idnumber si ya lo tienes (ej. desde matrículas).',
        archivo: 'plantilla_cursos_existentes.xlsx',
        filas: [
          COLUMNAS,
          ['', 'MTG01720271G100', 'MTG017', 'Maternidad de Gallinas', '20271', '100', 'Tecnología Agropecuaria', '', 'Nombre Apellido', '1000000000', 'profesor@pascualbravo.edu.co', '', ''],
        ],
        campos: CAMPOS,
      }]}
      nota={<>
        El curso <b>ya debe existir en Moodle</b>: se busca por <b>idnumber</b> (o <b>nombre_corto_moodle</b>) y se vincula a Nexo con los datos académicos de la fila.
        Nombre completo, nombre corto, categoría, profesor y fechas salen de Moodle si no los llenas. Si no se encuentra el curso, la fila queda en error — para crear uno nuevo usa Carga Masiva &gt; Cursos.
      </>}
      subir={uploadExcelCursosExistentes}
      procesar={processExcelCursosExistentes}
      resumen={(r) => [
        { label: 'Registros procesados', valor: (r.migrados || 0) + (r.errorCount || 0), tono: 'marca', icono: Database },
        { label: 'Cursos vinculados', valor: r.migrados || 0, tono: 'ok', icono: ArrowRightLeft },
        { label: 'Registros con errores', valor: r.errorCount || 0, tono: 'error', icono: AlertTriangle },
      ]}
    />
  )
}
