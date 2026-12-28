"use client"

import { ExternalLink, MessageSquare } from "lucide-react"
import { BLOQUES_ONLINE, useContenidoOnline, useTextosOnline } from "@/lib/contenido-online"

/** Portal del alumno online: tests pedidos, videos del gym y por dónde mandarlos. */
export function SeccionOnline() {
  const { data = [], isLoading, isError } = useContenidoOnline()
  const { data: textos } = useTextosOnline()

  return (
    <section className="rounded-xl border border-[var(--primary-color)]/40 bg-card shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h2 className="text-sm font-bold tracking-tight">Entrenamiento online</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Grabate y mandale los videos a tu entrenador por WhatsApp.</p>
      </div>

      {isLoading ? (
        <p className="px-4 py-3 text-xs text-muted-foreground">Cargando…</p>
      ) : isError ? (
        <p className="px-4 py-3 text-xs text-muted-foreground">No se pudo cargar. Probá de nuevo en un rato.</p>
      ) : (
        BLOQUES_ONLINE.map((bloque) => {
          const items = data.filter((i) => i.tipo === bloque.tipo)
          const esTest = bloque.tipo === "test"
          // Los tests ya traen su video: el bloque de videos sueltos solo aparece si hay alguno.
          if (!esTest && items.length === 0) return null
          return (
            <div key={bloque.tipo} className="px-4 py-3 border-b border-border">
              <h3 className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">{(esTest && textos?.titulo) || bloque.titulo}</h3>
              {esTest && textos?.intro && <p className="text-xs text-muted-foreground whitespace-pre-wrap mb-1">{textos.intro}</p>}
              {items.length === 0 ? (
                <p className="text-xs text-muted-foreground">{bloque.vacio}</p>
              ) : (
                <ol className="divide-y divide-border/60">
                  {items.map((item, n) => (
                    <li key={item.id} className="py-2">
                      <p className="text-sm font-semibold break-words">{esTest && `${n + 1}. `}{item.titulo}</p>
                      {item.detalle && <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words">{item.detalle}</p>}
                      {item.url && (
                        <a href={item.url} target="_blank" rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-color)]">
                          <ExternalLink className="h-3.5 w-3.5" />
                          Ver video
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              {esTest && textos?.cierre && <p className="text-xs font-medium whitespace-pre-wrap mt-2">{textos.cierre}</p>}
            </div>
          )
        })
      )}

      <a href="https://wa.me/543516671026" target="_blank" rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[var(--primary-color)] hover:bg-muted/40">
        <MessageSquare className="h-4 w-4" />
        Enviar por WhatsApp
      </a>
    </section>
  )
}
