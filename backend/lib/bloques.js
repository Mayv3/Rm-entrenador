// Tipos de bloque de entrenamiento. Los ejercicios con el mismo `orden` y un tipo forman un bloque.
export const TIPOS_BLOQUE = ["aerobico", "core", "complex", "wod", "amrap", "tabata"]

// Devuelve { tipo_bloque, es_aerobico } coherentes a partir de lo que mande el cliente.
// `es_aerobico` queda en true cuando hay tipo: el registro del alumno (tilde único) lo usa
// para todos los tipos de bloque. Acepta el campo legado es_aerobico (= tipo "aerobico").
export function normalizarBloque(e = {}) {
  let tipo = e.tipo_bloque
  if (tipo === undefined) tipo = e.es_aerobico ? "aerobico" : null
  if (!TIPOS_BLOQUE.includes(tipo)) tipo = null
  return { tipo_bloque: tipo, es_aerobico: tipo !== null }
}
