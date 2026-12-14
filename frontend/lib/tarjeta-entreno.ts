// La tarjeta de resumen del día es un SVG: se muestra tal cual y se convierte a PNG para compartir.

import { CUERPOS, type VistaCuerpo } from "./cuerpo-paths"
import { NOMBRE_MUSCULO, type Musculo } from "./musculos"

export const TARJETA_ANCHO = 1080
export const TARJETA_ALTO = 1920 // formato historia (9:16)

const VERDE = "#22b567"
const FONDO = "#0c1210"
const CUERPO = "#2b3531"
const MUSCULO_APAGADO = "#3d4a44"
const PELO = "#1f2925"
const CONTORNO = "#55685e"

export interface DatosTarjeta {
  subtitulo: string
  minutos: number | null // null: no se pudo medir y no se muestra
  musculos: Musculo[]
  mujer: boolean
  // Logo y letra van como data URL: algo externo no se vería al convertir la tarjeta a PNG.
  logo?: string
  letra?: string
}

const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const duracion = (min: number) => (min < 60 ? `${min} MIN` : `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")} HS`)

// Nombre de cada zona del dibujo → músculo nuestro. Las que no figuran (cabeza, manos...) no se pintan.
const MUSCULO_DE_ZONA: Record<string, Musculo> = {
  chest: "pecho",
  abs: "abdomen",
  obliques: "abdomen",
  biceps: "biceps",
  triceps: "triceps",
  deltoids: "hombros",
  trapezius: "espalda",
  "upper-back": "espalda",
  "lower-back": "lumbares",
  gluteal: "gluteos",
  quadriceps: "cuadriceps",
  hamstring: "isquios",
  adductors: "aductores",
  calves: "gemelos",
}

// Cada dibujo trae margen vacío: se recorta al cuerpo para que se vea lo más grande posible.
const RECORTE = {
  hombre: { frente: "43 90 642 1267", espalda: "763 91 642 1267" },
  mujer: { frente: "-6 -6 653 1445", espalda: "816 -6 653 1445" },
}

function figura(vista: VistaCuerpo, recorte: string, activos: Set<Musculo>, x: number) {
  const zonas = Object.entries(vista.partes)
    .map(([zona, trazos]) => {
      const musculo = MUSCULO_DE_ZONA[zona]
      const color = musculo ? (activos.has(musculo) ? VERDE : MUSCULO_APAGADO) : zona === "hair" ? PELO : CUERPO
      return `<g fill="${color}">${trazos.map((d) => `<path d="${d}"/>`).join("")}</g>`
    })
    .join("")
  return `<svg x="${x}" y="330" width="530" height="1060" viewBox="${recorte}">${zonas}<path d="${vista.contorno}" fill="none" stroke="${CONTORNO}" stroke-width="3"/></svg>`
}

// Parte la lista de músculos en renglones que entren en el ancho.
function renglones(nombres: string[], max = 50) {
  const salida: string[] = []
  for (const nombre of nombres) {
    const ultimo = salida[salida.length - 1]
    if (ultimo && `${ultimo} · ${nombre}`.length <= max) salida[salida.length - 1] = `${ultimo} · ${nombre}`
    else salida.push(nombre)
  }
  return salida
}

export function tarjetaSvg({ subtitulo, minutos, musculos, mujer, logo, letra }: DatosTarjeta): string {
  const activos = new Set(musculos)
  const sexo = mujer ? "mujer" : "hombre"
  const lista = renglones(musculos.map((m) => NOMBRE_MUSCULO[m]))
    .slice(0, 3)
    .map((r, i) => `<text x="540" y="${1505 + i * 62}" font-size="38" font-weight="700" fill="#6fe3a1">${r}</text>`)
    .join("")

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TARJETA_ANCHO}" height="${TARJETA_ALTO}" viewBox="0 0 ${TARJETA_ANCHO} ${TARJETA_ALTO}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" text-anchor="middle">
    <defs>
      ${letra ? `<style>@font-face { font-family: 'Encabezado'; src: url(${letra}); }</style>` : ""}
      <radialGradient id="brillo" cx="540" cy="860" r="820" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="${VERDE}" stop-opacity="0.26"/>
        <stop offset="1" stop-color="${VERDE}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${TARJETA_ANCHO}" height="${TARJETA_ALTO}" fill="${FONDO}"/>
    <rect width="${TARJETA_ANCHO}" height="${TARJETA_ALTO}" fill="url(#brillo)"/>
    <g font-family="Encabezado, Comfortaa, system-ui, sans-serif" font-weight="700">
      <text x="544" y="142" font-size="58" letter-spacing="8" fill="#fff">¡DÍA COMPLETADO!</text>
      ${minutos ? `<text x="543" y="226" font-size="34" letter-spacing="6" fill="#6fe3a1">${duracion(minutos)} DE ENTRENAMIENTO</text>` : ""}
      <text x="542" y="286" font-size="27" letter-spacing="4" fill="#9db2a7">${escapar(subtitulo)}</text>
    </g>
    ${figura(CUERPOS[sexo].frente, RECORTE[sexo].frente, activos, 8)}
    ${figura(CUERPOS[sexo].espalda, RECORTE[sexo].espalda, activos, 542)}
    ${lista}
    ${logo ? `<image href="${logo}" x="285" y="1690" width="510" height="193"/>` : ""}
  </svg>`
}
