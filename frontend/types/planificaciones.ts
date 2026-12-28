import type React from "react"

export interface Ejercicio {
  id: number
  nombre: string
  grupo_muscular: string | null
  video_url: string | null
  es_base: boolean
  archivado?: boolean
}

export interface TipoEjercicio {
  id: number
  nombre: string
}

export interface MovilidadItem {
  id: number
  hoja_id: number
  nombre: string
  imagen_url: string | null
  orden: number
}

export interface PlanSemana {
  id: number
  planificacion_ejercicio_id: number
  semana: number
  dosis: string | null
  rpe: number | null
  notas_profesor: string | null
}

// El profe dosifica de a dos semanas. La par se guarda vacía y hereda de la impar.
export const PARES_SEMANAS = [[1, 2], [3, 4], [5, 6]] as const
export const AVISO_DOSIFICACION = "La dosificación es por bloques: semanas 1 y 2, 3 y 4, 5 y 6."

/** "2026-12-28" → "28/12/2026", sin pasar por Date (evita correr el día por la zona horaria). */
export const formatFechaPlan = (fecha: string | null | undefined) =>
  fecha ? fecha.slice(0, 10).split("-").reverse().join("/") : "Sin definir"

/** Valor de una columna unificada. Si la semana par tiene un valor propio distinto, muestra los dos. */
export function unirSemanas(impar: string | null | undefined, par: string | null | undefined) {
  if (!par || par === impar) return impar ?? ""
  return `${impar || "—"} / ${par}`
}

// Los ejercicios con el mismo `orden` y un tipo de bloque forman un bloque: una sola dosificación
// para todos y un único tilde del alumno.
export const TIPOS_BLOQUE = [
  { value: "aerobico", label: "Aeróbico" },
  { value: "core", label: "Core" },
  { value: "complex", label: "Complex" },
  { value: "wod", label: "WOD" },
  { value: "amrap", label: "AMRAP" },
  { value: "tabata", label: "Tabata" },
] as const
export type TipoBloque = (typeof TIPOS_BLOQUE)[number]["value"]

export const tipoBloqueLabel = (tipo: string | null | undefined): string =>
  TIPOS_BLOQUE.find((t) => t.value === tipo)?.label ?? "Aeróbico"

export interface PlanEjercicio {
  id: number
  planificacion_dia_id: number
  ejercicio_id: number
  categoria: string
  orden: number
  series: number
  /** true cuando el ejercicio va en un bloque (tipo_bloque no nulo). */
  es_aerobico: boolean
  tipo_bloque: TipoBloque | null
  notas_profesor: string | null
  ejercicios: Ejercicio
  semanas: PlanSemana[]
}

export interface PlanDia {
  id: number
  hoja_id: number
  numero_dia: number
  nombre: string
  orden: number
  ejercicios: PlanEjercicio[]
}

export interface PlanHoja {
  id: number
  planificacion_id: number
  nombre: string
  numero: number
  estado: "activa" | "completada"
  created_at: string
  dias: PlanDia[]
  movilidad: MovilidadItem[]
}

export interface Planificacion {
  id: number
  nombre: string
  alumno_id: number | null
  hoja_activa_id: number | null
  semanas: number
  estado: string
  created_at: string
  fecha_inicio?: string | null
  objetivo?: string | null
  detalle?: string | null
  alumnos?: { id: number; nombre: string; objetivo?: string | null } | null
  hojas: PlanHoja[]
}

export interface PlanificacionListItem {
  id: number
  nombre: string
  alumno_id: number | null
  hoja_activa_id: number | null
  estado: string
  created_at: string
  fecha_inicio?: string | null
  objetivo?: string | null
  detalle?: string | null
  alumnos?: { id: number; nombre: string; objetivo?: string | null } | null
  /** Más de un mes sin pagar. Lo calcula el backend; no es un estado guardado. */
  inactivo_por_pago?: boolean
  planificacion_hojas?: { id: number; nombre: string; numero: number; estado: string }[]
  necesita_nueva?: boolean
  casi_completo?: boolean
}

export const CATEGORIAS = ["ACTIVADOR"] as const
export type Categoria = (typeof CATEGORIAS)[number]

export const CATEGORIA_COLORS: Record<string, string> = {
  ACTIVADOR: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
}

// Usa variables CSS definidas en globals.css (soportan dark mode automáticamente)
export const CATEGORIA_ROW_STYLE: Record<string, React.CSSProperties> = {
  ACTIVADOR: { backgroundColor: "var(--cat-activador-bg)", color: "var(--cat-activador-color)" },
}
