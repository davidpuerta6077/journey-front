// Catálogos de SICAU. Jornada y vinculación se envían por su id; la intensidad, por su nombre.
// Mismas listas y reglas que journey-api/api/asignia/sicau.js.
export const JORNADAS_SICAU = [
  { id: 1, nombre: 'DIURNA', texto: 'Diurna' },
  { id: 2, nombre: 'NOCTURNA', texto: 'Nocturna' },
  { id: 3, nombre: 'FIN DE SEMANA', texto: 'Fin de Semana' },
  { id: 4, nombre: 'VIRTUAL', texto: 'Virtual' },
  { id: 5, nombre: 'JORNADA ÚNICA', texto: 'Jornada Única' },
]
export const VINCULACIONES_SICAU = [
  { id: 1, nombre: 'Cátedra' },
  { id: 2, nombre: 'Ocasional' },
  { id: 3, nombre: 'De Carrera' },
]
export const INTENSIDADES_SICAU = ['Descentralizacion Posgrado', 'Descentralizacion Pregrado', 'Dirigido', 'Intersemestral', 'Nivelatorio',
  'Nivelatorio Posgrado', 'Posgrado', 'Pregrado', 'Virtual Posgrado', 'Profesionalizacion Electrica', 'Regionalización', 'Virtual',
  'Tecnicos Laborales', 'Profesionalizacion Diseño', 'Bachillerato 2', 'Bachillerato 4', 'Bachillerato 6', 'PIC Regiones',
  'Regiones - Modular', 'Intersemestral Posgrado']

const simple = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
const idDe = (lista, texto) => lista.find(x => simple(x.nombre) === simple(texto))?.id ?? ''
export const nombreDe = (lista, id) => lista.find(x => x.id === id)?.nombre || ''

// Lo que se enviará de un curso: manda lo elegido en la tabla; si no, sale del tipo de grupo o la
// jornada de la programación, del profesor (vacante = Cátedra) y del programa.
export function datosSicau(c, tipo) {
  const vinculacion = simple(c.profesor_vinculacion) === 'carrera' ? 'De Carrera' : c.profesor_vinculacion
  return {
    jornada: c.sicau_jornada ?? tipo?.jornada ?? (simple(c.jornada) === 'unica' ? 5 : idDe(JORNADAS_SICAU, c.jornada)),
    vinculacion: c.sicau_vinculacion ?? (c.profesor_nombre ? idDe(VINCULACIONES_SICAU, vinculacion) : 1),
    intensidad: c.tipo_intensidad || (/especializacion|maestria|doctorado/.test(simple(c.programa)) ? 'Posgrado' : 'Pregrado'),
  }
}
