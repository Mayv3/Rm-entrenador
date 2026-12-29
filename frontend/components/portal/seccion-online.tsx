"use client"

import { useRef, useState } from "react"
import "@fontsource/anton/latin.css"
import { ChevronLeft, ChevronRight, Play, Send } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { BLOQUES_ONLINE, urlSegura, useContenidoOnline,useTextosOnline, type ContenidoOnline } from "@/lib/contenido-online"

const WHATSAPP_URL = "https://wa.me/543516671026"
// El verde de la marca oscurecido: el texto blanco encima se lee bien en los dos temas.
const LLENO = "bg-[color-mix(in_srgb,var(--primary-color)_68%,black)] text-white"
const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-card"
const DISPLAY = "font-['Anton',Impact,sans-serif] tabular-nums"

const youtubeId = (url: string) => url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)?.[1]

/** Miniatura del video; toda la imagen es el link. Reserva su lugar antes de cargar. */
function Miniatura({ url, titulo, test = false }: { url: string; titulo: string; test?: boolean }) {
  const [rota, setRota] = useState(false)
  const href = urlSegura(url)
  const id = href && youtubeId(href)
  const play = test
    ? "h-11 w-11 bg-black/80 text-white group-hover:bg-black"
    : `h-14 w-14 transition-transform group-hover:scale-105 group-active:scale-95 ${LLENO}`
  if (!href) return null
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Ver video: ${titulo}`}
      className={`group relative block aspect-video overflow-hidden bg-zinc-900 ${test ? "focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white" : "rounded-lg"} ${FOCO}`}>
      {id && !rota && (
        <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" onError={() => setRota(true)}
          className="h-full w-full object-cover" />
      )}
      <span className={test ? "absolute right-3 top-3" : "absolute inset-0 flex items-center justify-center"}>
        <span className={`flex items-center justify-center rounded-full shadow-lg ${play}`}>
          <Play className="ml-0.5 h-6 w-6" fill="currentColor" />
        </span>
      </span>
    </a>
  )
}

/** Los tests como paso a paso: un ejercicio por paso y el envío al final. */
function PasoAPaso({ tests, cierre }: { tests: ContenidoOnline[]; cierre?: string }) {
  const [paso, setPaso] = useState(0)
  const ultimo = tests.length // el paso de envío
  const actual = Math.min(paso, ultimo)
  const test = tests[actual]
  const pasos = useRef<HTMLElement>(null)

  function cambiarPaso(indice: number) {
    setPaso(indice)
    const boton = pasos.current?.querySelectorAll("button")[indice]
    boton?.focus({ preventScroll: true })
    boton?.scrollIntoView({ block: "nearest", behavior: "instant" })
  }

  return (
    <>
      <nav ref={pasos} aria-label="Pasos" className="flex flex-wrap px-2">
        {[...tests.map((t) => t.titulo), "Enviar los videos"].map((nombre, i) => (
          <button key={i} type="button" onClick={() => setPaso(i)}
            aria-label={`Paso ${i + 1}: ${nombre}`} aria-current={i === actual ? "step" : undefined}
            className={`flex h-12 scroll-mt-28 min-w-9 flex-1 items-center justify-center border-b-4 text-xl ${FOCO} ${DISPLAY} ${
              i === actual
                ? "border-[var(--primary-color)] text-foreground"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            }`}>
            {i === ultimo ? <Send aria-hidden="true" className="h-5 w-5" /> : i + 1}
          </button>
        ))}
      </nav>

      <div aria-live="polite" aria-atomic="true" className="[overflow-wrap:anywhere]">
        {test ? (
          <article key={test.id}>
            {test.url && <Miniatura url={test.url} titulo={test.titulo} test />}
            <div className="space-y-3 px-4 pt-4 xs:px-6">
              <h3 className={`text-2xl leading-tight text-balance xs:text-3xl ${DISPLAY}`}>{test.titulo}</h3>
              {(test.angulo || test.repeticiones) && (
                <div className="border-l-[3px] border-[var(--primary-color)] pl-3">
                  <span className="sr-only">Cómo grabarte</span>
                  {test.angulo && <p className="font-bold leading-snug">{test.angulo}</p>}
                  {test.repeticiones && <p className="font-bold leading-snug">{test.repeticiones}</p>}
                </div>
              )}
              {test.detalle && <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{test.detalle}</p>}
            </div>
          </article>
        ) : (
          <article className="space-y-4 border-t border-border px-4 pt-6 xs:px-6">
            <h3 className={`text-2xl xs:text-3xl ${DISPLAY}`}>Enviá tus videos</h3>
            {cierre && <p className="whitespace-pre-wrap leading-relaxed">{cierre}</p>}
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer"
              className={`flex h-12 items-center justify-center rounded-lg font-bold ${LLENO} ${FOCO}`}>
              Abrir WhatsApp
            </a>
          </article>
        )}
      </div>

      <div className="flex gap-3 p-4 pt-5 xs:px-6">
        <button type="button" onClick={() => cambiarPaso(actual - 1)} disabled={actual === 0}
          className={`flex h-12 items-center gap-1 rounded-lg pr-3 text-sm font-bold disabled:opacity-40 ${FOCO}`}>
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          Anterior
        </button>
        {test && (
          <button type="button" onClick={() => cambiarPaso(actual + 1)}
            className={`ml-auto flex h-12 min-w-[52%] items-center justify-center gap-1 rounded-lg px-2 text-sm font-bold ${LLENO} ${FOCO}`}>
            Siguiente
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>
    </>
  )
}

/** Portal del alumno online: tests paso a paso y videos sueltos del gym. */
export function SeccionOnline() {
  const contenido = useContenidoOnline()
  const textos = useTextosOnline()
  const [bloqueTests, bloqueVideos] = BLOQUES_ONLINE

  const marco = "overflow-hidden rounded-xl border border-[var(--primary-color)]/40 bg-card shadow-sm"

  if (contenido.isLoading || textos.isLoading) {
    return (
      <section className={`${marco} space-y-3 p-4`} aria-busy="true" aria-label="Cargando los tests">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="aspect-video w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-12 w-full" />
      </section>
    )
  }

  if (contenido.isError) {
    return (
      <section className={`${marco} p-4`}>
        <p className="text-sm text-muted-foreground">No se pudieron cargar los tests. Revisá tu conexión y volvé a entrar.</p>
      </section>
    )
  }

  const tests = contenido.data?.filter((i) => i.tipo === "test") ?? []
  const videos = contenido.data?.filter((i) => i.tipo === "video") ?? []

  return (
    <section className={marco}>
      <header className="px-4 pb-1 pt-5 xs:px-6">
        <h2 className="text-xl font-bold leading-tight text-balance">{textos.data?.titulo || bloqueTests.titulo}</h2>
        {textos.data?.intro && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{textos.data.intro}</p>}
      </header>

      {tests.length > 0
        ? <PasoAPaso tests={tests} cierre={textos.data?.cierre} />
        : <p className="px-4 pb-4 text-sm text-muted-foreground">{bloqueTests.vacio}</p>}

      {videos.length > 0 && (
        <div className="space-y-4 border-t border-border p-4">
          <h3 className="text-base font-bold">{bloqueVideos.titulo}</h3>
          {videos.map((video) => (
            <article key={video.id} className="space-y-2">
              {video.url && <Miniatura url={video.url} titulo={video.titulo} />}
              <p className="text-sm font-bold break-words">{video.titulo}</p>
              {video.detalle && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{video.detalle}</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
