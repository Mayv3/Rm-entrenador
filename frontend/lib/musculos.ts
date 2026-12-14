// Qué músculos trabaja cada ejercicio, según su grupo y su nombre.

export const NOMBRE_MUSCULO = {
  pecho: "Pecho",
  espalda: "Espalda",
  hombros: "Hombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  abdomen: "Abdomen",
  lumbares: "Lumbares",
  gluteos: "Glúteos",
  cuadriceps: "Cuádriceps",
  isquios: "Isquios",
  aductores: "Aductores",
  gemelos: "Gemelos",
} as const

export type Musculo = keyof typeof NOMBRE_MUSCULO

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim()

// Grupos que ya dicen el músculo: mandan sobre el nombre.
const GRUPO_DIRECTO: Record<string, Musculo[]> = {
  core: ["abdomen"],
  gluteos: ["gluteos"],
  isquios: ["isquios"],
  biceps: ["biceps"],
  hombros: ["hombros"],
  triceps: ["triceps"],
  gemelos: ["gemelos"],
  cuadriceps: ["cuadriceps"],
}

// Para los grupos amplios (deportivos, propio peso, empuje...) se mira el nombre.
// Gana la primera regla que coincide.
const REGLAS: [RegExp, Musculo[]][] = [
  [/foam|masaje|flexibilidad|movilidad/, []],
  [/rotacion (externa|interna)|face ?pull|\bwy\b|ywt|\b[ty] en trx|retraccion escapular/, ["hombros", "espalda"]],
  [/rotacion con|woodchop|gray cook/, ["abdomen"]],
  [/burpee/, ["cuadriceps", "gluteos", "pecho", "triceps"]],
  [/thruster/, ["cuadriceps", "gluteos", "hombros"]],
  [/push press|remo al menton|sobre cabeza|angelitos/, ["hombros"]],
  [/flexiones pino|press hombro|z press/, ["hombros", "triceps"]],
  [/flexiones|fondos/, ["pecho", "triceps", "hombros"]],
  [/apertura|cruce de polea|peck/, ["pecho"]],
  [/clean/, ["hombros", "espalda", "gluteos", "cuadriceps"]],
  [/press/, ["pecho", "triceps", "hombros"]],
  [/pull ?over/, ["espalda"]],
  [/dominada|jalon|remo|seal row/, ["espalda", "biceps"]],
  [/aducc|aductor/, ["aductores"]],
  [/clamshell|abducc/, ["gluteos"]],
  [/isquio.*banco|caminata de isquios|femoral|nordic/, ["isquios"]],
  [/hip thrust|empuje de cadera|puente/, ["gluteos", "isquios"]],
  [/peso muerto(?!.*salto)|buenos dias|jeferson/, ["isquios", "gluteos", "lumbares"]],
  [/swing/, ["gluteos", "isquios", "lumbares"]],
  [/gemelo|pantorrilla|pogo|repiqueteo|skipping/, ["gemelos"]],
  [/lanzamiento/, ["hombros", "abdomen"]],
  [/salto|jump|cmj|drop|carrera|desplazamiento|piston|primer paso|caida|crossover|squat|frog|soga|\bstep (alternado|frontal)|entro y salgo/, ["cuadriceps", "gluteos", "gemelos"]],
  [/sillon de cuadriceps/, ["cuadriceps"]],
  [/sentadilla|estocada|prensa|subida al|pistol/, ["cuadriceps", "gluteos"]],
]

const GRUPO_AMPLIO: Record<string, Musculo[]> = {
  empuje: ["pecho", "triceps", "hombros"],
  traccion: ["espalda", "biceps"],
  rodilla: ["cuadriceps", "gluteos"],
  cadera: ["isquios", "gluteos"],
}

export function musculosDe(nombre: string, grupo: string): Musculo[] {
  const g = sinAcentos(grupo)
  if (GRUPO_DIRECTO[g]) return GRUPO_DIRECTO[g]
  const n = sinAcentos(nombre)
  return REGLAS.find(([patron]) => patron.test(n))?.[1] ?? GRUPO_AMPLIO[g] ?? []
}

// Músculos de un entrenamiento, del que más series tuvo al que menos.
export function musculosTrabajados(ejercicios: { nombre: string; grupo: string; series: number }[]): Musculo[] {
  const peso = new Map<Musculo, number>()
  for (const ej of ejercicios) {
    for (const m of musculosDe(ej.nombre, ej.grupo)) peso.set(m, (peso.get(m) ?? 0) + Math.max(1, ej.series))
  }
  return [...peso.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m)
}
