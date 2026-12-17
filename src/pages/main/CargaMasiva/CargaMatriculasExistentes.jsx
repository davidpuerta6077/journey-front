import { ClipboardCheck } from 'lucide-react'
import CargaMasiva from '../../../components/CargaMasiva'
import { uploadExcelMatriculasExistentes } from '../../../services/carga/uploadExcelMatriculasExistentes'
import { processExcelMatriculasExistentes } from '../../../services/carga/processExcelMatriculasExistentes'

const COLUMNAS = [
  'idnumber', 'correo_institucional', 'rol', 'estado', 'periodo',
  'nombre_asignatura', 'programa', 'fecha_creacion', 'documento',
]

const CAMPOS = [
  { col: 'idnumber', desc: 'Obligatorio. Es el idnumber del curso en Moodle (se ve en Módulos > Cursos); el curso ya tiene que estar migrado a Nexo.' },
  { col: 'correo_institucional', desc: 'Obligatorio. El usuario ya tiene que estar en Nexo (migra primero el periodo en Migrar Usuarios).' },
  { col: 'rol', desc: 'Obligatorio: gestor, editingteacher, teacher, student o revisor.' },
  { col: 'estado', desc: 'Estado académico tal como viene de SIADI: Matriculado, Suspendido, Finalizada o Desmatriculado. Si va vacío queda Matriculado.' },
  { col: 'periodo', desc: 'Opcional; si va vacío se toma del curso.' },
  { col: 'nombre_asignatura / programa', desc: 'Opcionales; si van vacíos se toman del curso.' },
  { col: 'fecha_creacion', desc: 'Opcional: fecha de creación en SIADI (DD/MM/AAAA o AAAA-MM-DD).' },
  { col: 'documento', desc: 'Opcional; solo acompaña al reporte de errores para identificar al estudiante.' },
]

export default function CargaMatriculasExistentes() {
  return (
    <CargaMasiva
      titulo="Migrar Matrículas"
      descripcion="Trae a Nexo matrículas que ya existen en Moodle (del sistema anterior), verificándolas contra el curso. Sube un archivo por periodo."
      icono={ClipboardCheck}
      accept=".xlsx"
      obligatorias={['idnumber', 'correo_institucional', 'rol']}
      textoProcesar={(n) => `Migrar ${n.toLocaleString('es-CO')} matrículas`}
      textoSubiendo="Leyendo archivo..."
      reanudable
      columnasError={[{ key: 'idnumber', label: 'Curso (idnumber)' }, { key: 'correo_institucional', label: 'Correo institucional' }]}
      plantillas={[{
        nombre: 'Plantilla para migrar matrículas',
        descripcion: 'Una fila por matrícula que ya está en Moodle. Obligatorios: idnumber, correo institucional y rol. Borra la fila de ejemplo.',
        archivo: 'plantilla_migrar_matriculas.xlsx',
        filas: [
          COLUMNAS,
          ['MTG01720271G100', 'nombre.apellido123@pascualbravo.edu.co', 'student', 'Matriculado', '20271', 'Maternidad de Gallinas', 'Tecnología Agropecuaria', '15/01/2027', '1000000000'],
        ],
        campos: CAMPOS,
      }]}
      nota={<>
        El curso y el usuario <b>ya deben estar en Nexo</b>: el orden es Migrar Usuarios &gt; Migrar Cursos &gt; Migrar Matrículas.
        Si falta cualquiera de los dos, la fila queda en el reporte de errores.
        Cada matrícula se verifica <b>contra el curso en Moodle</b>: si el estudiante ya aparece matriculado, entra <b>sincronizada</b>;
        si no aparece (p. ej. está suspendida, o Moodle no responde para ese curso), se guarda como <b>histórico</b>.
        Migrar nunca crea nada en Moodle, así que <b>nada de lo que subas aquí pasa a Sincronización</b>: queda para consulta en Módulo Matrículas.
        Para matrículas nuevas que sí deban crearse en Moodle usa Carga Masiva &gt; Matrículas.
        Las que ya estén en Nexo no se duplican: quedan en el reporte de errores.
      </>}
      subir={uploadExcelMatriculasExistentes}
      procesar={processExcelMatriculasExistentes}
      resumen={(r) => [
        { label: 'Registros procesados', valor: (r.vinculadas || 0) + (r.historicas || 0) + (r.errorCount || 0), tono: 'marca' },
        { label: 'Vinculadas a Moodle', valor: r.vinculadas || 0, tono: 'ok' },
        { label: 'Guardadas como histórico', valor: r.historicas || 0, tono: 'info' },
        { label: 'Registros con errores', valor: r.errorCount || 0, tono: 'error' },
      ]}
    />
  )
}
