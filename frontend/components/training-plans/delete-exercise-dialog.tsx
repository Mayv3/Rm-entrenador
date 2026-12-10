"use client"

import { useEffect, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { queryKeys } from "@/lib/query-keys"
import { cn } from "@/lib/utils"
import { Loader2, Search, Archive, Replace, Check } from "lucide-react"
import type { Ejercicio } from "@/types/planificaciones"

const B = process.env.NEXT_PUBLIC_URL_BACKEND

interface UsoEjercicio {
  planificaciones: number
  asignaciones: number
  registros: number
  plantillas: number
  en_uso: boolean
}

type Modo = "archivar" | "reemplazar"

interface DeleteExerciseDialogProps {
  ejercicio: Ejercicio | null
  onClose: () => void
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export function DeleteExerciseDialog({ ejercicio, onClose }: DeleteExerciseDialogProps) {
  const queryClient = useQueryClient()
  const [modo, setModo] = useState<Modo>("archivar")
  const [search, setSearch] = useState("")
  const [reemplazoId, setReemplazoId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  const open = !!ejercicio

  useEffect(() => {
    if (open) {
      setModo("archivar")
      setSearch("")
      setReemplazoId(null)
      setErrorMsg("")
    }
  }, [open, ejercicio?.id])

  const { data: uso, isLoading: loadingUso, isError: usoError } = useQuery<UsoEjercicio>({
    queryKey: ["ejercicioUso", ejercicio?.id],
    queryFn: async () => (await axios.get(`${B}/ejercicios/${ejercicio!.id}/uso`)).data,
    enabled: open,
    staleTime: 0,
    gcTime: 0,
  })

  const { data: ejercicios = [] } = useQuery<Ejercicio[]>({
    queryKey: queryKeys.ejercicios,
    queryFn: async () => (await axios.get(`${B}/ejercicios`)).data,
    enabled: open && modo === "reemplazar",
  })

  const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  const candidatos = ejercicios
    .filter((e) => e.id !== ejercicio?.id)
    .filter(
      (e) =>
        normalize(e.nombre).includes(normalize(search)) ||
        normalize(e.grupo_muscular ?? "").includes(normalize(search))
    )
    .slice(0, 50)
  const reemplazo = ejercicios.find((e) => e.id === reemplazoId) ?? null

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.ejercicios })
    queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
    queryClient.invalidateQueries({ queryKey: ["planificacion"] })
    queryClient.invalidateQueries({ queryKey: queryKeys.plantillas })
    queryClient.invalidateQueries({ queryKey: ["plantilla"] })
  }

  const run = async (fn: () => Promise<unknown>, fallback: string) => {
    setBusy(true)
    setErrorMsg("")
    try {
      await fn()
      invalidate()
      onClose()
    } catch (err) {
      console.error(err)
      const msg = axios.isAxiosError(err) ? err.response?.data?.error : null
      setErrorMsg(msg ?? fallback)
    } finally {
      setBusy(false)
    }
  }

  const handleEliminar = () =>
    run(() => axios.delete(`${B}/ejercicios/${ejercicio!.id}`), "No se pudo eliminar el ejercicio.")

  const handleArchivar = () =>
    run(() => axios.post(`${B}/ejercicios/${ejercicio!.id}/archivar`), "No se pudo archivar el ejercicio.")

  const handleReemplazar = () => {
    if (!reemplazoId) return
    return run(
      () => axios.post(`${B}/ejercicios/${ejercicio!.id}/reemplazar`, { reemplazo_id: reemplazoId }),
      "No se pudo reemplazar el ejercicio."
    )
  }

  const detalleUso = uso
    ? [
        uso.planificaciones > 0 && plural(uso.planificaciones, "planificación", "planificaciones"),
        uso.plantillas > 0 && plural(uso.plantillas, "plantilla", "plantillas"),
        uso.registros > 0 && plural(uso.registros, "registro de alumnos", "registros de alumnos"),
      ].filter(Boolean) as string[]
    : []

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) onClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Eliminar ejercicio</DialogTitle>
        </DialogHeader>

        {loadingUso ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : usoError || !uso ? (
          <p className="text-sm text-red-600 dark:text-red-400">No se pudo verificar si el ejercicio está en uso.</p>
        ) : !uso.en_uso ? (
          <p className="text-sm text-muted-foreground">
            ¿Eliminar <span className="font-medium text-foreground">{ejercicio?.nombre}</span>? No está en ningún plan ni
            plantilla, se borra definitivamente.
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{ejercicio?.nombre}</span> está en uso:{" "}
              {detalleUso.join(", ")}. ¿Qué querés hacer?
            </p>

            <div className="space-y-2">
              <OpcionModo
                activo={modo === "archivar"}
                onClick={() => setModo("archivar")}
                icon={<Archive className="h-4 w-4" />}
                titulo="Quitar de la lista"
                descripcion="Deja de aparecer en la librería. Los planes, plantillas e historial de los alumnos no cambian."
              />
              <OpcionModo
                activo={modo === "reemplazar"}
                onClick={() => setModo("reemplazar")}
                icon={<Replace className="h-4 w-4" />}
                titulo="Reemplazar por otro y eliminar"
                descripcion="Útil para duplicados. Todos los planes, plantillas y registros pasan al ejercicio elegido."
              />
            </div>

            {modo === "reemplazar" && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    placeholder="Buscar ejercicio de reemplazo..."
                    className="pl-8 h-9 text-sm"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="max-h-48 overflow-y-auto rounded-lg border divide-y">
                  {candidatos.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">Sin resultados</p>
                  ) : (
                    candidatos.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => setReemplazoId(e.id)}
                        className={cn(
                          "w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-muted",
                          reemplazoId === e.id && "bg-[var(--primary-color)]/10"
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm truncate">{e.nombre}</p>
                          <p className="text-[11px] text-muted-foreground truncate">{e.grupo_muscular || "Sin grupo"}</p>
                        </div>
                        {reemplazoId === e.id && <Check className="h-4 w-4 text-[var(--primary-color)] shrink-0" />}
                      </button>
                    ))
                  )}
                </div>
                {reemplazo && (
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{ejercicio?.nombre}</span> se reemplaza por{" "}
                    <span className="font-medium text-foreground">{reemplazo.nombre}</span> y se elimina. No se puede
                    deshacer.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {errorMsg && <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancelar</Button>
          {uso && !uso.en_uso && (
            <Button variant="destructive" onClick={handleEliminar} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Eliminar
            </Button>
          )}
          {uso?.en_uso && modo === "archivar" && (
            <Button
              className="bg-[var(--primary-color)] hover:bg-[var(--primary-color)]/90 text-white"
              onClick={handleArchivar}
              disabled={busy}
            >
              {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Quitar de la lista
            </Button>
          )}
          {uso?.en_uso && modo === "reemplazar" && (
            <Button variant="destructive" onClick={handleReemplazar} disabled={busy || !reemplazoId}>
              {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Reemplazar y eliminar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function OpcionModo({
  activo, onClick, icon, titulo, descripcion,
}: {
  activo: boolean
  onClick: () => void
  icon: React.ReactNode
  titulo: string
  descripcion: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full flex gap-3 rounded-lg border p-3 text-left transition-colors",
        activo ? "border-[var(--primary-color)] bg-[var(--primary-color)]/5" : "hover:bg-muted"
      )}
    >
      <span className={cn("mt-0.5 shrink-0", activo ? "text-[var(--primary-color)]" : "text-muted-foreground")}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{titulo}</span>
        <span className="block text-xs text-muted-foreground">{descripcion}</span>
      </span>
    </button>
  )
}
