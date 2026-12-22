import { BookOpen, Database, PlusCircle, AlertTriangle } from 'lucide-react'
import CargaMasiva from '../../../components/CargaMasiva'
import { uploadExcelCursos } from '../../../services/carga/uploadExcelCursos'
import { processExcelCursos } from '../../../services/carga/processExcelCursos'

const COLUMNAS = [
  'codigo_asignatura', 'nombre_asignatura', 'periodo', 'grupo',
  'programa', 'departamento', 'profesor', 'documento_profesor', 'correo_profesor',
  'celular_profesor', 'fecha_inicio', 'fecha_fin',
]

const CAMPOS = [
  { col: 'codigo_asignatura', desc: 'Código de la asignatura (ej. MTG017). Obligatorio.' },
  { col: 'nombre_asignatura', desc: 'Nombre de la asignatura. Obligatorio.' },
  { col: 'periodo', desc: 'Periodo académico (ej. 20271). Obligatorio.' },
  { col: 'grupo', desc: 'Grupo (ej. 100 o G100). Obligatorio.' },
  { col: 'programa / departamento', desc: 'Programa y departamento académico del curso.' },
  { col: 'profesor', desc: 'Nombre completo del profesor (va en el nombre del curso nuevo).' },
  { col: 'documento_profesor / correo_profesor / celular_profesor', desc: 'Datos de contacto del profesor.' },
  { col: 'fecha_inicio / fecha_fin', desc: 'AAAA-MM-DD o DD/MM/AAAA.' },
]

export default function CargaCursos() {
  return (
    <CargaMasiva
      titulo="Carga Masiva de Cursos"
      descripcion="Crea cursos nuevos en Nexo mediante un archivo Excel, para que Sincronización los cree en Moodle."
      icono={BookOpen}
      accept=".xlsx"
      plantillas={[{
        nombre: 'Plantilla de cursos',
        descripcion: 'Una fila por curso nuevo, con todos los datos del curso. Borra el ejemplo antes de cargar.',
        archivo: 'plantilla_cursos.xlsx',
        filas: [
          COLUMNAS,
          ['MTG017', 'Maternidad de Gallinas', '20271', '100', 'Tecnología en Producción Agropecuaria', 'Ciencias Agrarias', 'Nombre Apellido', '1000000000', 'profesor@pascualbravo.edu.co', '3000000000', '2027-02-01', '2027-06-15'],
        ],
        campos: CAMPOS,
      }]}
      nota={<>
        Cada curso queda <b>pendiente</b> con el formato de SICAU (idnumber = código + periodo + grupo) y se crea en Moodle desde Sincronización &gt; Cursos.<br /><br />
        Esta carga <b>solo crea</b>: si el curso ya existe en Moodle, la fila queda en error. Para vincular a Nexo cursos que ya están en Moodle usa Migraciones &gt; Cursos.
      </>}
      subir={uploadExcelCursos}
      procesar={processExcelCursos}
      columnasError={[{ key: 'codigo_asignatura', label: 'Código' }, { key: 'nombre_asignatura', label: 'Asignatura' }]}
      resumen={(r) => [
        { label: 'Registros procesados', valor: (r.creados || 0) + (r.errorCount || 0), tono: 'marca', icono: Database },
        { label: 'Cursos creados', valor: r.creados || 0, tono: 'ok', icono: PlusCircle },
        { label: 'Registros con errores', valor: r.errorCount || 0, tono: 'error', icono: AlertTriangle },
      ]}
    />
  )
}
