// Cronómetro de cada entrenamiento. Vive en el teléfono (sigue contando aunque cierre la app)
// y se manda al servidor cuando el alumno completa el día.

export interface Cronometro {
  inicio: number
  fin?: number
}

const MAXIMO_MS = 4 * 60 * 60_000
// Si abrió el día, no cargó nada y volvió más tarde, solo lo había mirado.
const SOLO_MIRO_MS = 30 * 60_000

export const claveCronometro = (studentId: number, hojaId: number, diaId: number, semana: number) =>
  `rmCrono-${studentId}-${hojaId}-${diaId}-${semana}`

export function leerCronometro(clave: string): Cronometro | null {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? "null")
  } catch {
    return null
  }
}

function guardar(clave: string, cronometro: Cronometro) {
  try { localStorage.setItem(clave, JSON.stringify(cronometro)) } catch {}
}

// Se llama al abrir un día sin completar. Devuelve desde cuándo está contando, o null si no corre.
export function arrancarCronometro(clave: string, sinDatos: boolean): number | null {
  const actual = leerCronometro(clave)
  if (actual?.fin) return null
  if (actual && Date.now() - actual.inicio < (sinDatos ? SOLO_MIRO_MS : MAXIMO_MS)) return actual.inicio
  // Un día ya empezado sin cronómetro (p. ej. en otro teléfono) mediría solo una parte.
  if (!actual && !sinDatos) return null
  const inicio = Date.now()
  guardar(clave, { inicio })
  return inicio
}

// Frena la primera vez; las siguientes devuelve el mismo resultado.
export function frenarCronometro(clave: string): Cronometro | null {
  const actual = leerCronometro(clave)
  if (!actual || actual.fin) return actual
  const frenado = { ...actual, fin: Date.now() }
  guardar(clave, frenado)
  return frenado
}
