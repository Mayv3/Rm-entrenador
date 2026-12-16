import { diasTop, mesesTop, type Recap } from "./rm-recap"
import logo from "../assets/LOGO-RM.png"

const W = 1080
const H = 1920
const PAD = 80
const INK = "#0c1210"
const PAPER = "#f5faf7"
const plural = (n: number, uno: string, varios: string) => n + " " + (n === 1 ? uno : varios)

// Las variables del recap (--accent-fill) usan oklch relativo: se resuelven con un elemento de prueba.
function resolverColor(origen: HTMLElement, valor: string, respaldo: string) {
  const sonda = document.createElement("span")
  sonda.style.cssText = `position:absolute;visibility:hidden;background:${valor}`
  origen.appendChild(sonda)
  const color = getComputedStyle(sonda).backgroundColor
  sonda.remove()
  return color && color !== "rgba(0, 0, 0, 0)" ? color : respaldo
}

function texto(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, opts: {
  font: string, color: string, align?: CanvasTextAlign, alpha?: number, espaciado?: number, ancho?: number, skew?: boolean,
}) {
  ctx.save()
  ctx.font = opts.font
  ctx.fillStyle = opts.color
  ctx.textAlign = opts.align ?? "left"
  ctx.globalAlpha = opts.alpha ?? 1
  if ("letterSpacing" in ctx) ctx.letterSpacing = (opts.espaciado ?? 0) + "px"
  // Achica la letra hasta que entre en el ancho disponible.
  if (opts.ancho) {
    let size = Number(/(\d+)px/.exec(opts.font)?.[1])
    while (ctx.measureText(s).width > opts.ancho && size > 20) {
      size -= 2
      ctx.font = opts.font.replace(/\d+px/, size + "px")
    }
  }
  if (opts.skew) ctx.setTransform(1, 0, -0.105, 1, y * 0.105, 0)
  ctx.fillText(s, x, y, opts.ancho)
  ctx.restore()
}

export async function crearImagenRecap(d: Recap, nombre: string, origen: HTMLElement): Promise<Blob> {
  await Promise.all([document.fonts.load("120px Anton"), document.fonts.load("700 40px Comfortaa")])
  const primario = getComputedStyle(origen).getPropertyValue("--primary-color").trim() || "#10b981"
  const acento = resolverColor(origen, "var(--accent-fill)", primario)

  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("canvas")

  ctx.fillStyle = INK
  ctx.fillRect(0, 0, W, H)
  const brillo = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, 1100)
  brillo.addColorStop(0, acento)
  brillo.addColorStop(1, INK)
  ctx.save()
  ctx.globalAlpha = 0.3
  ctx.fillStyle = brillo
  ctx.fillRect(0, 0, W, H)
  ctx.restore()

  // Logo de RM Entrenador, arriba al centro (recorte del área visible del PNG).
  const imagen = new Image()
  imagen.src = logo.src
  await imagen.decode()
  const escala = imagen.naturalWidth / 1543
  const [sx, sy, sw, sh] = [410, 275, 735, 555].map(n => n * escala)
  const altoLogo = 126
  ctx.drawImage(imagen, sx, sy, sw, sh, PAD, 192, altoLogo * sw / sh, altoLogo)
  texto(ctx, "RECAP " + d.anio, W - PAD, 246, { font: "54px Anton", color: PAPER, align: "right", skew: true })
  texto(ctx, nombre, W - PAD, 306, { font: "700 38px Comfortaa", color: PAPER, alpha: 0.8, align: "right", ancho: 660 })

  texto(ctx, String(d.dias), W / 2 - 14, 622, { font: "300px Anton", color: acento, align: "center", skew: true })
  texto(ctx, d.dias === 1 ? "DÍA ENTRENADO" : "DÍAS ENTRENADOS", W / 2, 710, { font: "60px Anton", color: PAPER, espaciado: 4, align: "center" })

  // En caso de empate, tanto el título como el calendario usan el primer mes ganador.
  const mejor = mesesTop(d.meses)
  const mes = d.meses.indexOf(mejor.dias)
  const ancho = W - PAD * 2
  ctx.fillStyle = acento
  ctx.beginPath()
  ctx.roundRect(PAD, 780, ancho, 410, 42)
  ctx.fill()
  const x = PAD + 44
  const etiqueta = { font: "700 25px Comfortaa", color: INK, espaciado: 2 }
  texto(ctx, "MI MEJOR MES", x, 850, etiqueta)
  texto(ctx, mejor.nombres[0].toUpperCase(), x, 957, { font: "100px Anton", color: INK, ancho: 425 })
  texto(ctx, plural(mejor.dias, "día", "días"), x, 1015, { font: "700 38px Comfortaa", color: INK })
  texto(ctx, "DÍA PROTAGONISTA", x, 1090, etiqueta)
  texto(ctx, diasTop(d.diasSemana).texto, x, 1150, { font: "50px Anton", color: INK, ancho: 425 })

  const paso = 52
  const centro = W - PAD - 224
  const columna = (i: number) => centro + (i % 7 - 3) * paso
  const primero = (new Date(Date.UTC(d.anio, mes, 1)).getUTCDay() + 6) % 7
  const cantidad = new Date(Date.UTC(d.anio, mes + 1, 0)).getUTCDate()
  const filas = Math.ceil((primero + cantidad) / 7)
  const inicio = 985 - filas * paso / 2
  const fechas = new Set(d.fechas)
  const prefijo = d.anio + "-" + String(mes + 1).padStart(2, "0") + "-"
  Array.from("LMXJVSD").forEach((letra, i) => {
    texto(ctx, letra, columna(i), inicio + 9, { font: "700 24px Comfortaa", color: INK, align: "center" })
  })
  for (let dia = 1; dia <= cantidad; dia++) {
    const celda = primero + dia - 1
    const y = inicio + (1 + Math.floor(celda / 7)) * paso
    const hecho = fechas.has(prefijo + String(dia).padStart(2, "0"))
    if (hecho) {
      ctx.fillStyle = INK
      ctx.beginPath()
      ctx.arc(columna(celda), y, 23, 0, Math.PI * 2)
      ctx.fill()
    }
    texto(ctx, String(dia), columna(celda), y + 9, {
      font: "700 25px Comfortaa", color: hecho ? PAPER : INK, alpha: hecho ? 1 : 0.62, align: "center",
    })
  }

  const datos: [string, string, string][] = []
  if (d.favorito) datos.push(["Ejercicio favorito", d.favorito.nombre, "M12 2 L15 9 23 10 17 15 19 23 12 19 5 23 7 15 1 10 9 9 Z"])
  if (d.progreso) datos.push(["Mayor progreso", d.progreso.nombre, "M2 19 L10 11 14 15 22 5 M14 5 H22 V13"])
  if (d.reto) datos.push(["Más intenso", d.reto.nombre, "M14 1 L3 14 H11 L10 23 21 10 H13 Z"])
  if (d.musculo) datos.push(["Grupo muscular", d.musculo.nombre, "M1 10 V14 M5 6 V18 M5 12 H19 M19 6 V18 M23 10 V14"])

  datos.forEach(([clave, valor, icono], i) => {
    const solo = i % 2 === 0 && i === datos.length - 1
    const anchoDato = solo ? ancho : (ancho - 48) / 2
    const izquierda = PAD + (i % 2) * (anchoDato + 48)
    const arriba = 1250 + Math.floor(i / 2) * 215
    ctx.fillStyle = "rgba(245,250,247,.22)"
    ctx.fillRect(izquierda, arriba, anchoDato, 2)
    ctx.save()
    ctx.translate(izquierda + 2, arriba + 32)
    ctx.scale(1.5, 1.5)
    ctx.strokeStyle = acento
    ctx.lineJoin = ctx.lineCap = "round"
    ctx.lineWidth = 2
    ctx.stroke(new Path2D(icono))
    ctx.restore()
    texto(ctx, clave, izquierda + 54, arriba + 62, { font: "700 30px Comfortaa", color: acento })

    // Equilibrar ambas líneas y mantener el mismo tamaño de letra en las dos.
    const nombreDato = valor.trim()
    ctx.font = "54px Anton"
    const medir = (s: string) => ctx.measureText(s).width
    let maximo = medir(nombreDato)
    let lineas = [nombreDato]
    if (maximo > anchoDato) {
      for (const corte of nombreDato.matchAll(/\s+/g)) {
        const partes = [nombreDato.slice(0, corte.index), nombreDato.slice(corte.index + corte[0].length)]
        const largo = Math.max(...partes.map(medir))
        if (largo < maximo) {
          maximo = largo
          lineas = partes
        }
      }
    }
    const tamano = Math.max(30, Math.floor(54 * Math.min(1, anchoDato / maximo)))
    lineas.forEach((linea, j) => {
      texto(ctx, linea, izquierda, arriba + 130 + j * (tamano + 8), { font: tamano + "px Anton", color: PAPER, ancho: anchoDato })
    })
  })
  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("blob")), "image/png"))
}
