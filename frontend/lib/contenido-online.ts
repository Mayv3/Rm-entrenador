import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import { queryKeys } from "@/lib/query-keys"

export interface ContenidoOnline {
  id: number
  tipo: "test" | "video"
  titulo: string
  /** En los tests: qué hay que cuidar. */
  detalle: string | null
  angulo?: string | null
  repeticiones?: string | null
  url: string | null
}

/** La URL guardada solo si es http o https: la tabla se puede escribir sin pasar por el backend. */
export function urlSegura(url?: string | null): string | null {
  try {
    const u = new URL(url ?? "")
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null
  } catch {
    return null
  }
}

export const CONTENIDO_ONLINE_URL = `${process.env.NEXT_PUBLIC_URL_BACKEND}/online-contenido`

export interface TextosOnline {
  titulo: string
  intro: string
  cierre: string
}

export const TEXTOS_ONLINE_URL = `${process.env.NEXT_PUBLIC_URL_BACKEND}/online-textos`

export const useTextosOnline = () =>
  useQuery<TextosOnline>({
    queryKey: queryKeys.textosOnline,
    queryFn: () => axios.get<TextosOnline>(TEXTOS_ONLINE_URL).then((r) => r.data),
  })

export const BLOQUES_ONLINE = [
  { tipo: "test", titulo: "Tests que te pide tu entrenador", vacio: "Todavía no hay tests cargados." },
  { tipo: "video", titulo: "Videos del gym", vacio: "Todavía no hay videos cargados." },
] as const

export const useContenidoOnline = () =>
  useQuery<ContenidoOnline[]>({
    queryKey: queryKeys.contenidoOnline,
    queryFn: () => axios.get<ContenidoOnline[]>(CONTENIDO_ONLINE_URL).then((r) => r.data),
  })
