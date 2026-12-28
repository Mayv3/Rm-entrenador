"use client"

import { useState } from "react"
import "@fontsource/anton/latin.css"
import { ChevronLeft, ChevronRight, MessageSquare, Play, Repeat, Send, Video } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { BLOQUES_ONLINE, useContenidoOnline, useTextosOnline, type ContenidoOnline } from "@/lib/contenido-online"

const WHATSAPP_URL = "https://wa.me/543516671026"
// El verde de la marca oscurecido: el texto blanco encima se lee bien en los dos temas.
const LLENO = "bg-[color-mix(in_srgb,var(--primary-color)_68%,black)] text-white"
const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-card"
const NUMERO = "font-['Anton',Impact,sans-serif] tabular-nums"

const youtubeId = (url: string) => url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)?.[1]

/** Miniatura del video; toda la imagen es el link. Reserva su lugar antes de cargar. */
function Miniatura({ url, titulo }: { url: string; titulo: string }) {
  const [rota, setRota] = useState(false)
  const id = youtubeId(url)
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Ver video: ${titulo}`}
      className={`group relative block aspect-video overflow-hidden rounded-lg bg-zinc-900 ${FOCO}`}>
      {id && !rota && (
        <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" onError={() => setRota(true)}
          className="h-full w-full object-cover" />
      )}
      <span className="absolute inset-0 flex items-center justify-center">
        <span className={`flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-transform group-hover:scale-105 group-active:scale-95 ${LLENO}`}>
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
  // Todos los pasos ocupan la misma celda: la altura es la del más largo y los botones no se mueven.
  const celda = (i: number) => `[grid-area:1/1] min-w-0 ${i === actual ? "" : "invisible"}`

  return (
    <>
      <nav aria-label="Pasos" className="flex flex-wrap gap-1 px-4 pb-3">
        {[...tests.map((t) => t.titulo), "Enviar los videos"].map((nombre, i) => (
          <button key={i} type="button" onClick={() => setPaso(i)}
            aria-label={`Paso ${i + 1}: ${nombre}`} aria-current={i === actual ? "step" : undefined}
            className={`flex h-11 min-w-9 flex-1 items-center justify-center rounded-lg text-lg transition-colors ${FOCO} ${NUMERO} ${
              i === actual ? LLENO : i < actual ? "bg-[var(--primary-color)]/20 text-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
            }`}>
            {i === ultimo ? <Send className="h-4 w-4" /> : i + 1}
          </button>
        ))}
      </nav>

      <div className="grid px-4">
        {tests.map((test, i) => (
          <article key={test.id} className={celda(i)}>
            {test.url && <Miniatura url={test.url} titulo={test.titulo} />}
            <div className="mt-3 flex items-start gap-3">
              <span className={`text-5xl leading-none text-[var(--primary-color)] ${NUMERO}`} aria-hidden="true">{i + 1}</span>
              <h3 className="min-w-0 self-center text-lg font-bold leading-tight text-balance break-words">{test.titulo}</h3>
            </div>
            {(test.angulo || test.repeticiones) && (
              <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 rounded-lg bg-muted px-3 py-2.5 text-sm font-bold">
                {test.angulo && (
                  <div className="flex items-center gap-2">
                    <dt><Video className="h-4 w-4 text-[var(--primary-color)]" aria-label="Cómo grabarte" /></dt>
                    <dd>{test.angulo}</dd>
                  </div>
                )}
                {test.repeticiones && (
                  <div className="flex items-center gap-2">
                    <dt><Repeat className="h-4 w-4 text-[var(--primary-color)]" aria-label="Repeticiones" /></dt>
                    <dd>{test.repeticiones}</dd>
                  </div>
                )}
              </dl>
            )}
            {test.detalle && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{test.detalle}</p>}
          </article>
        ))}

        <article className={`flex flex-col items-center justify-center gap-4 py-6 text-center ${celda(ultimo)}`}>
          <span className={`flex h-16 w-16 items-center justify-center rounded-full ${LLENO}`}>
            <Send className="h-7 w-7" />
          </span>
          <h3 className="text-lg font-bold">Enviá tus videos</h3>
          {cierre && <p className="max-w-sm whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{cierre}</p>}
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer"
            className={`flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-bold active:scale-[0.98] ${LLENO} ${FOCO}`}>
            <MessageSquare className="h-4 w-4" />
            Abrir WhatsApp
          </a>
        </article>
      </div>

      <div className="flex gap-2 p-4">
        <button type="button" onClick={() => setPaso(actual - 1)} disabled={actual === 0}
          className={`flex h-12 items-center gap-1 rounded-lg border border-border px-4 text-sm font-bold disabled:opacity-40 ${FOCO}`}>
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </button>
        <button type="button" onClick={() => setPaso(actual + 1)} disabled={actual === ultimo}
          className={`flex h-12 flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--primary-color)]/15 text-sm font-bold text-foreground hover:bg-[var(--primary-color)]/25 disabled:opacity-40 ${FOCO}`}>
          Siguiente
          <ChevronRight className="h-4 w-4" />
        </button>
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
      <header className="px-4 pb-3 pt-4">
        <h2 className="text-lg font-bold leading-tight text-balance">{textos.data?.titulo || bloqueTests.titulo}</h2>
        {textos.data?.intro && <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{textos.data.intro}</p>}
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
