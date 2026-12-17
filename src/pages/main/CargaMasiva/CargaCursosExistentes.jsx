import { BookCheck } from 'lucide-react'
import CargaMasiva from '../../../components/CargaMasiva'
import { uploadExcelCursosExistentes } from '../../../services/carga/uploadExcelCursosExistentes'
import { processExcelCursosExistentes } from '../../../services/carga/processExcelCursosExistentes'

const COLUMNAS = [
  'idnumber', 'codigo_asignatura', 'nombre_asignatura', 'periodo', 'grupo',
  'programa', 'departamento', 'profesor', 'documento_profesor', 'correo_profesor',
  'fecha_inicio', 'fecha_fin',
]

const CAMPOS = [
  { col: 'idnumber', desc: 'Lo único obligatorio: con él se encuentra el curso en Moodle (ya tiene que existir) y es el mismo que se usa para matricular. Si va vacío, se arma con codigo_asignatura + periodo + grupo.' },
  { col: 'codigo_asignatura / nombre_asignatura', desc: 'Opcionales: si van vacíos se toman de las matrículas de SIADI con ese código, o de Moodle.' },
  { col: 'periodo / grupo', desc: 'Opcionales (suelen venir dentro del idnumber o de las matrículas).' },
  { col: 'programa / departamento', desc: 'Opcionales; el programa se completa con las matrículas si va vacío.' },
  { col: 'profesor', desc: 'Nombre completo del profesor (opcional; si va vacío, el curso no trae profesor en Nexo).' },
  { col: 'documento_profesor / correo_profesor', desc: 'Opcionales.' },
  { col: 'fecha_inicio / fecha_fin', desc: 'Opcionales, AAAA-MM-DD o DD/MM/AAAA. Si van vacías se toman de Moodle.' },
]

export default function CargaCursosExistentes() {
  return (
    <CargaMasiva
      titulo="Migrar Cursos"
      descripcion="Vincula a Nexo cursos que ya existen en Moodle (de SIADI u otro origen), con sus datos académicos. Los que no estén en Moodle se crean como históricos."
      icono={BookCheck}
      accept=".xlsx"
      obligatorias={[]}
      textoProcesar={(n) => `Migrar ${n.toLocaleString('es-CO')} cursos`}
      reanudable
      columnasError={[{ key: 'idnumber', label: 'idnumber' }, { key: 'nombre_asignatura', label: 'Asignatura' }]}
      plantillas={[{
        nombre: 'Plantilla para migrar cursos',
        descripcion: 'Una fila por curso que ya está en Moodle. Basta el idnumber; lo demás es opcional. Borra la fila de ejemplo.',
        archivo: 'plantilla_migrar_cursos.xlsx',
        filas: [
          COLUMNAS,
          ['MTG01720271G100', 'MTG017', 'Maternidad de Gallinas', '20271', '100', 'Tecnología Agropecuaria', '', 'Nombre Apellido', '1000000000', 'profesor@pascualbravo.edu.co', '', ''],
        ],
        campos: CAMPOS,
      }]}
      nota={<>
        El curso <b>ya debe existir en Moodle</b>: se busca por <b>idnumber</b> (lo único obligatorio) y se vincula a Nexo.
        Los datos académicos que no llenes se completan <b>cruzando con las matrículas</b> de SIADI que tengan ese mismo código (asignatura, programa, periodo); nombre completo, nombre corto, categoría y fechas salen de Moodle.
        Si el curso <b>no está en Moodle</b> (semestres viejos de SIADI), se crea en Nexo con la etiqueta <b>Histórico</b>: no se sincroniza
        y sirve para colgarle las matrículas. Para crear cursos nuevos que sí deben ir a Moodle usa Carga Masiva &gt; Cursos.
      </>}
      subir={uploadExcelCursosExistentes}
      procesar={processExcelCursosExistentes}
      resumen={(r) => [
        { label: 'Registros procesados', valor: (r.migrados || 0) + (r.historicos || 0) + (r.errorCount || 0), tono: 'marca' },
        { label: 'Cursos vinculados', valor: r.migrados || 0, tono: 'ok' },
        { label: 'Históricos creados', valor: r.historicos || 0, tono: 'info' },
        { label: 'Registros con errores', valor: r.errorCount || 0, tono: 'error' },
      ]}
    />
  )
}
