"use client"

import { MessageSquare, Phone, Siren } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  alumnoNombre: string
  contactoNombre?: string | null
  contactoTelefono?: string | null
  salud?: string | null
  onEdit: () => void
}

export function EmergencyContactDialog({ open, onOpenChange, alumnoNombre, contactoNombre, contactoTelefono, salud, onEdit }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[90vw] max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Siren className="h-4 w-4 text-red-500" />
            Emergencia — {alumnoNombre}
          </DialogTitle>
        </DialogHeader>

        {salud && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-red-500">Salud</p>
            <p className="text-sm whitespace-pre-wrap break-words">{salud}</p>
          </div>
        )}

        {contactoTelefono ? (
          <div className="grid gap-4">
            <div className="rounded-lg border bg-muted/30 p-3">
              <p className="text-sm font-medium">{contactoNombre || "Sin nombre"}</p>
              <p className="text-lg font-semibold tabular-nums">{contactoTelefono}</p>
            </div>
            <div className="flex gap-2">
              <Button asChild className="flex-1 bg-red-600 hover:bg-red-700 text-white">
                <a href={`tel:${contactoTelefono.replace(/[^\d+]/g, "")}`}>
                  <Phone className="h-4 w-4 mr-2" /> Llamar
                </a>
              </Button>
              <Button asChild className="flex-1 bg-green-600 hover:bg-green-700 text-white">
                <a href={`https://wa.me/${contactoTelefono.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">
                  <MessageSquare className="h-4 w-4 mr-2" /> WhatsApp
                </a>
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 text-center">
            <p className="text-sm text-muted-foreground">Todavía no tiene un contacto de emergencia cargado.</p>
            <Button variant="outline" onClick={onEdit}>Cargar contacto</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
