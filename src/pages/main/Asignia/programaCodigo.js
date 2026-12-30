// El catálogo de programas no trae el código ("128 …"), la programación sí: al crear a mano se
// toma el nombre que ya usan los cursos del periodo, para no partir el programa en dos.
const CON_CODIGO = /^\s*\d+/
const base = (s) => String(s || '').replace(/^\s*\d+\s*-?\s*/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
const esVirtual = (jornada) => /virtual/i.test(jornada || '')

// Nombres con código de ese programa (la oferta virtual puede llamarse "… Virtual").
export function variantesPrograma(cursos, nombre) {
  const k = base(nombre)
  if (!k) return []
  return [...new Set(cursos.map(c => c.programa)
    .filter(p => CON_CODIGO.test(p || '') && (base(p) === k || base(p) === `${k} virtual`)))].sort()
}

// El código separa la oferta virtual de la presencial: manda la jornada y después el plan.
export function programaSugerido(cursos, nombre, jornada, plan) {
  if (!nombre || CON_CODIGO.test(nombre)) return nombre
  const variantes = variantesPrograma(cursos, nombre)
  if (variantes.length < 2) return variantes[0] || nombre
  if (!jornada) return nombre
  const datos = variantes.map(v => {
    const suyos = cursos.filter(c => c.programa === v)
    return {
      v, total: suyos.length,
      virtual: suyos.filter(c => esVirtual(c.jornada)).length * 2 > suyos.length,
      delPlan: suyos.filter(c => plan && c.plan === plan).length,
    }
  })
  const mismos = datos.filter(d => d.virtual === esVirtual(jornada))
  return (mismos.length ? mismos : datos).sort((a, b) => b.delPlan - a.delPlan || b.total - a.total)[0].v
}
