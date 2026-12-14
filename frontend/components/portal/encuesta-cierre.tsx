"use client"

import axios from "axios"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ClipboardCheck, Loader2, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ENCUESTA_CIERRE, WHATSAPP_ENTRENADOR } from "@/lib/encuesta"

// Cartel fijo para volver a abrir la encuesta si el alumno la dejó para más tarde.
export function EncuestaAviso({ onAbrir }: { onAbrir: () => void }) {
  return (
    <button
      type="button"
      onClick={onAbrir}
      className="w-full flex items-center gap-3 rounded-2xl border border-[var(--primary-color)] bg-[var(--primary-color)]/10 p-3 text-left active:scale-[0.98] transition-transform"
    >
      <ClipboardCheck className="h-5 w-5 shrink-0 text-[var(--primary-color)]" />
      <span className="text-sm">
        <span className="block font-bold">Te falta la encuesta de cierre</span>
        <span className="block text-xs text-muted-foreground">Respondela para desbloquear el último día.</span>
      </span>
    </button>
  )
}

export function EncuestaDialog({
  open, onOpenChange, hojaId, studentId,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  hojaId: number
  studentId: number
}) {
  const queryClient = useQueryClient()
  const marcarEnviada = useMutation({
    mutationFn: () =>
      axios.post(`${process.env.NEXT_PUBLIC_URL_BACKEND}/portal/hojas/${hojaId}/encuesta`, { alumno_id: studentId }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["portalPlanificacion", studentId] })
      onOpenChange(false)
      toast.success("¡Gracias! Ya podés hacer el último día.")
    },
    onError: () => toast.error("No se pudo desbloquear. Tocá el botón de nuevo."),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[90vw] max-w-sm rounded-2xl">
        <DialogHeader className="items-center text-center sm:text-center">
          <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--primary-color)]/15">
            <ClipboardCheck className="h-6 w-6 text-[var(--primary-color)]" />
          </div>
          <DialogTitle>¡Estás en la última semana!</DialogTitle>
          <DialogDescription>
            Antes de hacer el último día, respondé la encuesta de cierre. Se abre WhatsApp con las preguntas: contestalas y enviá el mensaje.
          </DialogDescription>
        </DialogHeader>

        <Button asChild className="h-11 bg-[var(--primary-color)] hover:bg-[var(--primary-color)]/90 text-white font-bold">
          {/* Es un link (no window.open) para que el celular no lo bloquee como ventana emergente. */}
          <a
            href={`https://wa.me/${WHATSAPP_ENTRENADOR}?text=${encodeURIComponent(ENCUESTA_CIERRE)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => marcarEnviada.mutate()}
          >
            {marcarEnviada.isPending
              ? <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              : <MessageCircle className="h-4 w-4 mr-2" />}
            Responder por WhatsApp
          </a>
        </Button>
        <Button variant="ghost" onClick={() => onOpenChange(false)}>Más tarde</Button>
      </DialogContent>
    </Dialog>
  )
}
