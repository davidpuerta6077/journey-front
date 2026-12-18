import { UserCheck } from 'lucide-react'
import CargaMasiva from '../../../components/CargaMasiva'
import { uploadExcelUsuariosExistentes } from '../../../services/carga/uploadExcelUsuariosExistentes'
import { processExcelUsuariosExistentes } from '../../../services/carga/processExcelUsuariosExistentes'

const COLUMNAS = [
  'documento', 'nombres', 'apellidos', 'correo_institucional', 'correo_personal',
  'telefono', 'celular', 'jornada', 'plan_estudios', 'departamento',
]

const CAMPOS = [
  { col: 'documento', desc: 'Obligatorio. Es el idnumber con el que se busca al usuario en Moodle si el correo no coincide. Importante: también queda como su contraseña inicial en Nexo.' },
  { col: 'nombres / apellidos', desc: 'Obligatorios. Se guardan normalizados (Nombre Apellido).' },
  { col: 'correo_institucional', desc: 'Obligatorio. Es la primera búsqueda contra Moodle y el correo con el que queda en Nexo.' },
  { col: 'correo_personal', desc: 'Opcional.' },
  { col: 'telefono / celular', desc: 'Opcionales.' },
  { col: 'jornada / plan_estudios / departamento', desc: 'Opcionales; si van vacíos quedan sin dato y se completan luego desde SICAU.' },
]

export default function CargaUsuariosExistentes() {
  return (
    <CargaMasiva
      titulo="Migrar Usuarios"
      descripcion="Trae a Nexo usuarios que ya existen en Moodle (del sistema anterior), vinculándolos con su cuenta. Sube un archivo por periodo."
      icono={UserCheck}
      accept=".xlsx"
      obligatorias={['documento', 'nombres', 'apellidos', 'correo_institucional']}
      textoProcesar={(n) => `Migrar ${n.toLocaleString('es-CO')} usuarios`}
      textoSubiendo="Leyendo archivo..."
      reanudable
      columnasError={[{ key: 'documento', label: 'Documento' }, { key: 'correo_institucional', label: 'Correo institucional' }]}
      plantillas={[{
        nombre: 'Plantilla para migrar usuarios',
        descripcion: 'Una fila por usuario. Obligatorios: documento, nombres, apellidos y correo institucional. Borra la fila de ejemplo.',
        archivo: 'plantilla_migrar_usuarios.xlsx',
        filas: [
          COLUMNAS,
          ['1000000000', 'Nombre', 'Apellido', 'nombre.apellido123@pascualbravo.edu.co', 'personal@gmail.com', '', '3000000000', '', '', ''],
        ],
        campos: CAMPOS,
      }]}
      nota={<>
        Cada usuario se busca en Moodle <b>por correo institucional</b> y, si no aparece, <b>por documento</b> (idnumber).
        Si se encuentra, queda en Nexo con su cuenta de Moodle vinculada y <b>sincronizado</b>.
        Si no se encuentra, se guarda igual como <b>histórico</b> para consultarlo en Módulo Usuarios, pero <b>no pasa a Sincronización</b>:
        migrar nunca crea cuentas en Moodle. Para usuarios nuevos que sí deban crearse allá, usa Carga Masiva &gt; Usuarios.
        Los que ya estén en Nexo (por correo o documento) quedan en el reporte de errores, no se duplican.
        El archivo se lee en tu navegador y se envía por lotes, así que puedes subir un periodo completo sin que se corte.
      </>}
      subir={uploadExcelUsuariosExistentes}
      procesar={processExcelUsuariosExistentes}
      resumen={(r) => [
        { label: 'Registros procesados', valor: (r.vinculados || 0) + (r.historicos || 0) + (r.errorCount || 0), tono: 'marca' },
        { label: 'Vinculados a Moodle', valor: r.vinculados || 0, tono: 'ok' },
        { label: 'Guardados como histórico', valor: r.historicos || 0, tono: 'info' },
        { label: 'Registros con errores', valor: r.errorCount || 0, tono: 'error' },
      ]}
    />
  )
}
