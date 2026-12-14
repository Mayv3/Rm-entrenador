"use client"

import { useEffect, useState } from "react"
import axios from "axios"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { Loader2, Share2 } from "lucide-react"
import logo from "@/assets/LOGO-RODRIGO-VERDE.png"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { claveCronometro, leerCronometro, type Cronometro } from "@/lib/cronometro"
import { formatFechaEntreno } from "@/lib/fecha-entreno"
import { musculosTrabajados } from "@/lib/musculos"
import { TARJETA_ALTO, TARJETA_ANCHO, tarjetaSvg } from "@/lib/tarjeta-entreno"

export interface EjercicioHecho {
  nombre: string
  grupo: string
  series: number
}

interface SesionGuardada {
  sesion: { created_at: string; iniciado_at?: string | null; finalizado_at?: string | null } | null
  registros: { created_at: string }[]
}

// Usa el cronómetro de este teléfono o, si se abre desde otro, el que quedó guardado.
// Sin cronómetro (días anteriores) se estima: desde que abrió el día hasta el último
// ejercicio cargado. Un número poco creíble no se muestra.
function minutosEntrenados(crono: Cronometro | null, data: SesionGuardada | undefined): number | null {
  const entre = (desde: number, hasta: number, minimo: number, maximo: number) => {
    const minutos = Math.round((hasta - desde) / 60000)
    return minutos >= minimo && minutos <= maximo ? minutos : null
  }
  if (crono?.fin) return entre(crono.inicio, crono.fin, 5, 240)
  if (!data?.sesion) return null
  const inicio = new Date(data.sesion.iniciado_at ?? data.sesion.created_at).getTime()
  if (data.sesion.finalizado_at) return entre(inicio, new Date(data.sesion.finalizado_at).getTime(), 5, 240)
  if (!data.registros.length) return null
  return entre(inicio, Math.max(...data.registros.map((r) => new Date(r.created_at).getTime())), 10, 180)
}

async function aPng(src: string): Promise<File> {
  const imagen = new Image()
  imagen.src = src
  await imagen.decode()
  const lienzo = document.createElement("canvas")
  lienzo.width = TARJETA_ANCHO
  lienzo.height = TARJETA_ALTO
  lienzo.getContext("2d")!.drawImage(imagen, 0, 0)
  const blob = await new Promise<Blob>((ok, error) => lienzo.toBlob((b) => (b ? ok(b) : error()), "image/png"))
  return new File([blob], "mi-entrenamiento.png", { type: "image/png" })
}

async function comoDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob()
  return new Promise((ok, error) => {
    const lector = new FileReader()
    lector.onload = () => ok(lector.result as string)
    lector.onerror = error
    lector.readAsDataURL(blob)
  })
}

// La misma letra de la app (Comfortaa). Una imagen SVG no ve las fuentes de la página.
async function cargarLetra(): Promise<string | undefined> {
  const css = await (await fetch("https://fonts.googleapis.com/css2?family=Comfortaa:wght@700&display=swap")).text()
  const url = css.split("/* latin */")[1]?.match(/url\((https:[^)]+)\)/)?.[1]
  return url && comoDataUrl(url)
}

function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo)
  const link = document.createElement("a")
  link.href = url
  link.download = archivo.name
  link.click()
  URL.revokeObjectURL(url)
}

export function ResumenEntrenoDialog({
  open, onOpenChange, planId, studentId, hojaId, diaId, semana, titulo, ejercicios, mujer,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  planId: number
  studentId: number
  hojaId: number
  diaId: number
  semana: number
  titulo: string
  ejercicios: EjercicioHecho[]
  mujer: boolean
}) {
  const { data, isFetching } = useQuery<SesionGuardada>({
    queryKey: ["portalResumenEntreno", planId, studentId, hojaId, diaId, semana],
    queryFn: () =>
      axios
        .get(`${process.env.NEXT_PUBLIC_URL_BACKEND}/portal/planificaciones/${planId}/sesiones`, {
          params: { alumno_id: studentId, hoja_id: hojaId, dia_id: diaId, semana },
        })
        .then((r) => r.data),
    enabled: open,
    staleTime: 0,
  })

  const { data: recursos, isLoading: cargandoRecursos } = useQuery({
    queryKey: ["recursosTarjeta"],
    // Si la letra no se puede bajar, la tarjeta sale igual con la del teléfono.
    queryFn: async () => ({
      logo: await comoDataUrl(logo.src),
      letra: await cargarLetra().catch(() => undefined),
    }),
    enabled: open,
    staleTime: Infinity,
  })
  const cargando = isFetching || cargandoRecursos

  const fecha = data?.sesion ? formatFechaEntreno(data.sesion) : null
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    tarjetaSvg({
      subtitulo: [`Semana ${semana}`, fecha].filter(Boolean).join(" · "),
      minutos: minutosEntrenados(open ? leerCronometro(claveCronometro(studentId, hojaId, diaId, semana)) : null, data),
      musculos: musculosTrabajados(ejercicios),
      mujer,
      ...recursos,
    })
  )}`

  // El PNG se prepara antes: el celular solo deja compartir justo al tocar el botón.
  const [png, setPng] = useState<File | null>(null)
  useEffect(() => {
    setPng(null)
    if (!open || cargando) return
    let vigente = true
    aPng(src)
      .then((archivo) => vigente && setPng(archivo))
      .catch(() => {})
    return () => { vigente = false }
  }, [open, cargando, src])

  const compartir = async () => {
    if (!png) return
    if (!navigator.canShare?.({ files: [png] })) return descargar(png)
    try {
      await navigator.share({ files: [png] })
    } catch (error) {
      if ((error as Error).name !== "AbortError") toast.error("No se pudo compartir la imagen.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* El marco va del mismo color que la tarjeta, para que se vea como una sola pantalla. */}
      <DialogContent className="w-[96vw] max-w-md gap-2 rounded-3xl border-white/10 bg-[#0c1210] p-2 text-white">
        <DialogTitle className="sr-only">Tu entrenamiento</DialogTitle>
        <div className="mx-auto w-full" style={{ maxWidth: `calc((100dvh - 6rem) * ${TARJETA_ANCHO / TARJETA_ALTO})` }}>
          {cargando ? (
            <div className="flex aspect-[9/16] items-center justify-center rounded-2xl bg-white/5">
              <Loader2 className="h-6 w-6 animate-spin text-white/60" />
            </div>
          ) : (
            <img src={src} alt={`Resumen de ${titulo}`} className="aspect-[9/16] w-full rounded-2xl" />
          )}
        </div>
        <Button onClick={compartir} disabled={!png} className="h-12 rounded-2xl text-base bg-[var(--primary-color)] hover:bg-[var(--primary-color)]/90 text-white font-bold">
          <Share2 className="h-4 w-4 mr-2" />
          Compartir
        </Button>
      </DialogContent>
    </Dialog>
  )
}
