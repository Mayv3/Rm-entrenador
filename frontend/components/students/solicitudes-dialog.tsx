"use client"

import { useState } from "react"
import axios from "axios"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Check, Copy, Inbox, Loader2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader } from "@/components/ui/loader"
import { usePlanes } from "@/hooks/use-planes"
import { formatDate } from "@/lib/payment-utils"
import { queryKeys } from "@/lib/query-keys"

export interface Solicitud {
  id: number
  nombre: string
  telefono: string
  email: string
  fecha_de_nacimiento: string
  sexo: string
  online?: boolean
  contacto_emergencia_nombre: string
  contacto_emergencia_telefono: string
  salud: string | null
  objetivo: string | null
  respuestas: { pregunta: string; respuesta: string }[] | null
  estado: "pendiente" | "aprobada" | "rechazada"
  created_at: string
}

export function useSolicitudes() {
  return useQuery({
    queryKey: queryKeys.solicitudes,
    queryFn: () =>
      axios.get<Solicitud[]>(`${process.env.NEXT_PUBLIC_URL_BACKEND}/solicitudes-alta`).then((r) => r.data),
    refetchInterval: 60_000,
  })
}

function Dato({ label, value }: { label: string; value: string | null }) {
  if (!value) return null
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words whitespace-pre-wrap">{value}</dd>
    </div>
  )
}

function SolicitudCard({ solicitud }: { solicitud: Solicitud }) {
  const queryClient = useQueryClient()
  const { data: planes = [] } = usePlanes()
  const [modalidad, setModalidad] = useState("")

  const resolver = useMutation({
    mutationFn: (accion: "aprobar" | "rechazar") =>
      axios.post(`${process.env.NEXT_PUBLIC_URL_BACKEND}/solicitudes-alta/${solicitud.id}/${accion}`, { modalidad }),
    onSuccess: (_res, accion) => {
      toast.success(accion === "aprobar" ? `${solicitud.nombre} ya es alumno` : "Solicitud rechazada")
      if (accion === "aprobar") queryClient.invalidateQueries({ queryKey: queryKeys.students })
    },
    onError: (err) => {
      toast.error((axios.isAxiosError(err) && err.response?.data?.message) || "No se pudo completar la acción")
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.solicitudes }),
  })

  return (
    <li className="rounded-xl border bg-card p-4 grid gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-semibold truncate">{solicitud.nombre}</h3>
        <span className="text-xs text-muted-foreground shrink-0">
          {new Date(solicitud.created_at).toLocaleDateString("es-AR")}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
        <Dato label="WhatsApp" value={solicitud.telefono} />
        <Dato label="Email" value={solicitud.email} />
        <Dato label="Nacimiento" value={formatDate(solicitud.fecha_de_nacimiento)} />
        <Dato label="Sexo" value={solicitud.sexo} />
        <Dato label="Entrena" value={solicitud.online ? "Online" : "Presencial"} />
        <Dato label="Emergencia" value={solicitud.contacto_emergencia_nombre} />
        <Dato label="Tel. emergencia" value={solicitud.contacto_emergencia_telefono} />
        <div className="col-span-2"><Dato label="Salud" value={solicitud.salud} /></div>
        <div className="col-span-2"><Dato label="Objetivo" value={solicitud.objetivo} /></div>
      </dl>

      {!!solicitud.respuestas?.length && (
        <details className="rounded-lg border bg-muted/30 px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">Ver ficha de diagnóstico</summary>
          <dl className="mt-3 grid gap-2">
            {solicitud.respuestas.map((r) => <Dato key={r.pregunta} label={r.pregunta} value={r.respuesta} />)}
          </dl>
        </details>
      )}

      {solicitud.estado !== "aprobada" && (
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={modalidad} onValueChange={setModalidad}>
          <SelectTrigger className="h-9 w-full sm:flex-1" aria-label="Tipo de plan">
            <SelectValue placeholder="Tipo de plan" />
          </SelectTrigger>
          <SelectContent>
            {planes.filter((p) => p.parent_id == null).map((p) => (
              <SelectItem key={p.id} value={p.nombre}>{p.nombre}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Button
            size="sm"
            className="flex-1 h-9 bg-green-600 hover:bg-green-700 text-white"
            disabled={!modalidad || resolver.isPending}
            onClick={() => resolver.mutate("aprobar")}
          >
            {resolver.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="h-4 w-4 mr-1" /> Aprobar</>}
          </Button>
          {solicitud.estado === "pendiente" && (
            <Button
              size="sm"
              variant="outline"
              className="flex-1 h-9 text-red-600"
              disabled={resolver.isPending}
              onClick={() => resolver.mutate("rechazar")}
            >
              <X className="h-4 w-4 mr-1" /> Rechazar
            </Button>
          )}
        </div>
      </div>
      )}
    </li>
  )
}

const TITULOS = { pendiente: "Pendientes", aprobada: "Aprobadas", rechazada: "Rechazadas" }

export function SolicitudesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { data: solicitudes = [], isLoading, isError } = useSolicitudes()
  const [estado, setEstado] = useState<Solicitud["estado"]>("pendiente")
  const visibles = solicitudes.filter((s) => s.estado === estado)

  const copiarLink = async () => {
    const link = `${window.location.origin}/alta`
    try {
      await navigator.clipboard.writeText(link)
      toast.success("Link copiado")
    } catch {
      toast.error(`No se pudo copiar. El link es ${link}`)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-xl flex flex-col p-0 gap-0 max-h-[calc(100dvh-5rem)]">
        <DialogHeader className="px-5 pt-5 pb-3 border-b shrink-0">
          <DialogTitle className="text-base flex items-center gap-2">
            <Inbox className="h-4 w-4 text-[var(--primary-color)]" />
            Solicitudes de alta
          </DialogTitle>
          <Button variant="outline" size="sm" className="mt-2" onClick={copiarLink}>
            <Copy className="h-4 w-4 mr-2" /> Copiar link del formulario
          </Button>
          <div className="flex gap-2 pt-1">
            {(["pendiente", "aprobada", "rechazada"] as const).map((e) => (
              <button
                key={e}
                onClick={() => setEstado(e)}
                className={`flex-1 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                  estado === e
                    ? "bg-[var(--primary-color)] text-white border-[var(--primary-color)]"
                    : "bg-background text-muted-foreground border-border"
                }`}
              >
                {TITULOS[e]} ({solicitudes.filter((s) => s.estado === e).length})
              </button>
            ))}
          </div>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 px-5 py-4">
          {isLoading ? (
            <div className="flex justify-center py-10"><Loader /></div>
          ) : isError ? (
            <p className="text-sm text-red-500 text-center py-8">No se pudieron cargar las solicitudes.</p>
          ) : visibles.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No hay solicitudes {TITULOS[estado].toLowerCase()}.
            </p>
          ) : (
            <ul className="grid gap-3">
              {visibles.map((s) => <SolicitudCard key={s.id} solicitud={s} />)}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
