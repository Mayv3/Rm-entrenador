// Tipos y helpers de presentación del RM Recap. El cálculo vive en el backend (backend/lib/recap.js)
// y el resultado se lee ya procesado de la tabla alumno_recaps.

export type Recap = {
  anio: number
  meses: number[]
  diasSemana: number[]
  dias: number
  fechas: string[]
  racha: number
  progreso: { nombre: string, reps: number, inicio: number, record: number } | null
  musculo: { nombre: string, series: number } | null
  favorito: { nombre: string, series: number } | null
  reto: { nombre: string, rpe: number, series: number } | null
}

const MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ")

// Mes(es) con más días entrenados, listos para mostrar ("Abril y septiembre", "5 meses").
export function mesesTop(meses: number[]) {
  const dias = Math.max(...meses)
  const nombres = MESES.filter((_, i) => meses[i] === dias)
  const texto = nombres.length > 3 ? nombres.length + " meses" : new Intl.ListFormat("es").format(nombres)
  return { dias, nombres, texto: texto.charAt(0).toUpperCase() + texto.slice(1) }
}

export const DIAS_SEMANA = "lunes martes miércoles jueves viernes sábado domingo".split(" ")

// Día(s) de la semana con más entrenamientos, listos para mostrar ("Lunes y miércoles").
export function diasTop(diasSemana: number[]) {
  const dias = Math.max(...diasSemana)
  const nombres = DIAS_SEMANA.filter((_, i) => diasSemana[i] === dias)
  const texto = nombres.length > 3 ? nombres.length + " días" : new Intl.ListFormat("es").format(nombres)
  return { dias, nombres, texto: texto.charAt(0).toUpperCase() + texto.slice(1) }
}
