import { Mail, Phone, IdCard, GraduationCap, BookOpen, Pencil, UserX, UserCheck } from 'lucide-react'
import ColumnFilter from '../../../components/ColumnFilter'
import { AvatarProfesor, CopiarDato, MarcaAlerta } from './PerfilProfesor'

// Mismos filtros de la lista: comparten estado, así se conservan al cambiar de vista.
const FILTROS = [
  ['nombre', 'Profesor'], ['documento', 'Cédula'], ['vinculacion', 'Contratación'], ['academico', 'Nivel académico'],
  ['imparte', 'Imparte en'], ['estudio', 'Tipo de estudio'], ['horas', 'Horas'], ['induccion', 'Tutor virtual'],
  ['sicau', 'Evaluación profesoral'], ['habilidades', 'N.º de habilidades'],
]

// Catálogo de profesores: una tarjeta por profesor con foto, cédula, contacto y formación.
export default function CatalogoProfesores({ profesores, colProps, periodo, puedeEditar, onEditar, onAlternar }) {
  return (
    <>
      <div className="prof-filtros" role="group" aria-label="Filtros del catálogo">
        {FILTROS.map(([k, label]) => <ColumnFilter key={k} label={label} {...colProps(k)} />)}
      </div>
      {profesores.length === 0 ? <p className="asignia-sin-filas">No hay profesores con estos filtros.</p> : (
        <ul className="prof-catalogo">
          {profesores.map(p => (
            <li key={p.id} className="prof-tarjeta">
              {puedeEditar && (
                <button type="button" className="btn-icon prof-tarjeta-editar" onClick={() => onEditar(p)} title="Editar profesor" aria-label={`Editar a ${p.nombre}`}><Pencil size={15} /></button>
              )}
              {puedeEditar && (
                <button type="button" className="btn-icon prof-tarjeta-estado" onClick={() => onAlternar(p)}
                  title={p.activo === false ? 'Activar profesor' : 'Desactivar profesor'} aria-label={`${p.activo === false ? 'Activar' : 'Desactivar'} a ${p.nombre}`}>
                  {p.activo === false ? <UserCheck size={15} /> : <UserX size={15} />}
                </button>
              )}
              <AvatarProfesor url={p.url_imagen_perfil} nombre={p.nombre} tamano={112} ampliable />
              <h4 className="prof-tarjeta-nombre">{p.nombre}</h4>
              {p.activo === false && <MarcaAlerta grave texto="Inactivo" title={p.inactivo_motivo || undefined} />}
              <p className="prof-tarjeta-estudio">{p.tipo_estudio || 'Tipo de estudio sin registrar'}</p>
              <ul className="prof-tarjeta-datos">
                <li><IdCard size={15} aria-label="Cédula" /><CopiarDato texto={p.documento} etiqueta="Documento" /></li>
                <li><Mail size={15} aria-label="Correo" />{p.correo ? <CopiarDato texto={p.correo} etiqueta="Correo" /> : 'Sin correo'}</li>
                <li><Phone size={15} aria-label="Celular" />{p.celular ? <CopiarDato texto={p.celular} etiqueta="Celular" /> : 'Sin celular'}</li>
                <li><GraduationCap size={15} aria-label="Nivel académico" />{p.nivel?.nombre || 'Sin nivel académico'}{p.imparte_en ? `, imparte en ${p.imparte_en}` : ''}</li>
                <li><BookOpen size={15} aria-label={`Carga ${periodo || ''}`} />{p.cursos} curso{p.cursos !== 1 ? 's' : ''}, {p.horas} h{p.vinculacion ? ` · ${p.vinculacion}` : ''}</li>
              </ul>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
