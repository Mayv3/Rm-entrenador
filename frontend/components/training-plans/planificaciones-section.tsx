"use client"

import { useState, useMemo, useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { queryKeys } from "@/lib/query-keys"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader } from "@/components/ui/loader"
import {
  Plus, Loader2, ClipboardList, Trash2,
  Search, X, Eye, FileText, MessageCircle, Dumbbell
} from "lucide-react"
import { PlanBuilder } from "./plan-builder"
import { PlantillasDialog } from "./plantillas-dialog"
import { ExerciseListDialog } from "./exercise-list-dialog"
import { ENCUESTA_CIERRE } from "@/lib/encuesta"
import { formatFechaPlan, type PlanificacionListItem } from "@/types/planificaciones"

interface Student { id: number; nombre: string; telefono?: string | null }

// Normaliza un teléfono argentino al formato que espera wa.me: 549 + área + número.
// Acepta variantes: +54 9..., 54..., 0351..., 15..., "3516671026", con espacios/guiones.
function normalizarTelefonoAR(raw?: string | null): string | null {
  if (!raw) return null
  let d = raw.replace(/\D/g, "")
  if (!d) return null
  if (d.startsWith("0054")) d = d.slice(2)   // 00 + 54
  if (d.startsWith("54")) d = d.slice(2)      // código país
  if (d.startsWith("9")) d = d.slice(1)       // 9 de móvil (lo re-agregamos al final)
  if (d.startsWith("0")) d = d.slice(1)       // prefijo nacional 0
  if (d.length < 8) return null               // demasiado corto, inválido
  return `549${d}`
}

function abrirWhatsapp(telefono?: string | null) {
  const num = normalizarTelefonoAR(telefono)
  if (!num) return
  window.open(`https://wa.me/${num}?text=${encodeURIComponent(ENCUESTA_CIERRE)}`, "_blank", "noopener,noreferrer")
}

// Las listas, en el orden en que se muestran.
const GRUPOS = [
  { id: "necesita", title: "Necesitan nueva planificación", accent: "bg-gray-400", text: "text-gray-600 dark:text-gray-300", box: "border-gray-400/60 bg-gray-400/10" },
  { id: "borrador", title: "Borradores o en producción", accent: "bg-yellow-400", text: "text-yellow-700 dark:text-yellow-400", box: "border-yellow-400/60 bg-yellow-400/10" },
  { id: "activa", title: "Activas", accent: "bg-green-500", text: "text-green-700 dark:text-green-400", box: "border-green-500/50 bg-green-500/10" },
  { id: "finalizada", title: "Finalizadas o inactivas", accent: "bg-red-500", text: "text-red-600 dark:text-red-400", box: "border-red-500/50 bg-red-500/10" },
] as const
type GrupoId = (typeof GRUPOS)[number]["id"]

// El pago manda sobre todo lo demás; el estado guardado no se modifica.
function grupoDe(p: PlanificacionListItem): GrupoId {
  if (p.inactivo_por_pago || p.estado === "finalizado") return "finalizada"
  if (p.necesita_nueva) return "necesita"
  return p.estado === "activo" ? "activa" : "borrador"
}

export function PlanificacionesSection({ initialSearch }: { initialSearch?: string | null }) {
  const queryClient = useQueryClient()
  const [activePlanId, setActivePlanId] = useState<number | null>(null)

  useEffect(() => {
    if (initialSearch != null) {
      setSearch(initialSearch)
      setActivePlanId(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSearch])
  const [createOpen, setCreateOpen] = useState(false)
  const [newAlumnoId, setNewAlumnoId] = useState<string>("")
  const [creating, setCreating] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [planToDelete, setPlanToDelete] = useState<{ id: number; nombre: string } | null>(null)
  const [search, setSearch] = useState(initialSearch ?? "")
  const [plantillasOpen, setPlantillasOpen] = useState(false)
  const [ejerciciosOpen, setEjerciciosOpen] = useState(false)
  const [editingPlantillaId, setEditingPlantillaId] = useState<number | null>(null)

  const { data: planificaciones = [], isLoading } = useQuery<PlanificacionListItem[]>({
    queryKey: queryKeys.planificaciones,
    queryFn: async () => {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones`)
      return res.data
    },
    // Los pagos se cargan en otra pestaña: al volver, las listas tienen que estar al día.
    refetchOnMount: "always",
  })

  const { data: students = [] } = useQuery<Student[]>({
    queryKey: queryKeys.students,
    queryFn: async () => {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_URL_BACKEND}/getAllStudents`)
      return res.data
    },
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return planificaciones
    return planificaciones.filter((p) => {
      const alumno = students.find((s) => s.id === p.alumno_id)
      return (
        p.nombre.toLowerCase().includes(q) ||
        (alumno?.nombre.toLowerCase().includes(q) ?? false)
      )
    })
  }, [search, planificaciones, students])

  const openCreate = () => {
    setCreateOpen(true)
    if (students.length > 0) setNewAlumnoId(students[0].id.toString())
  }

  const handleCreate = async () => {
    if (!newAlumnoId) return

    setCreating(true)
    try {
      const res = await axios.post(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones`, {
        alumno_id: Number(newAlumnoId),
      })
      await queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
      setCreateOpen(false)
      setNewAlumnoId("")
      setActivePlanId(res.data.id)
    } catch (err) {
      console.error(err)
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = (id: number, nombre: string) => {
    setPlanToDelete({ id, nombre })
  }

  const confirmDelete = async () => {
    if (!planToDelete) return
    const { id } = planToDelete
    setDeletingId(id)
    try {
      await axios.delete(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/${id}`)
      await queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
      setPlanToDelete(null)
    } catch (err) {
      console.error(err)
    } finally {
      setDeletingId(null)
    }
  }

  // ─── Vista del builder ───
  if (activePlanId !== null) {
    return (
      <PlanBuilder
        key={activePlanId}
        planId={activePlanId}
        plantillaId={editingPlantillaId}
        onBack={() => {
          setActivePlanId(null)
          setEditingPlantillaId(null)
          queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
          queryClient.invalidateQueries({ queryKey: queryKeys.plantillas })
        }}
      />
    )
  }

  // ─── Lista de planificaciones ───
  if (isLoading) return <Loader />

  const nombreDe = (p: PlanificacionListItem) =>
    (students.find((s) => s.id === p.alumno_id)?.nombre ?? p.nombre ?? "").toLowerCase()
  // En Activas, primero las que están por terminar; el resto, alfabético.
  const ordenadas = [...filtered].sort((a, b) =>
    Number(b.casi_completo ?? false) - Number(a.casi_completo ?? false) ||
    nombreDe(a).localeCompare(nombreDe(b), "es"))

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-lg font-semibold flex-1">Planificaciones</h2>
      </div>

      <ExerciseListDialog open={ejerciciosOpen} onOpenChange={setEjerciciosOpen} />

      <PlantillasDialog
        open={plantillasOpen}
        onOpenChange={setPlantillasOpen}
        students={students}
        onAsignada={(planId) => {
          setEditingPlantillaId(null)
          setActivePlanId(planId)
        }}
        onEditar={(workspacePlanId, plantillaId) => {
          setEditingPlantillaId(plantillaId)
          setActivePlanId(workspacePlanId)
        }}
      />

      {/* Buscador + acciones */}
      {planificaciones.length > 0 && (
        <div className="space-y-2">
          <div className="relative md:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Buscar por alumno..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-8 h-9 text-sm"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
              <X className="h-3.5 w-3.5" />
            </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPlantillasOpen(true)}
              className="gap-2 h-9 flex-1 md:flex-none"
            >
              <FileText className="h-4 w-4" />
              Plantillas
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEjerciciosOpen(true)} className="gap-2 h-9 flex-1 md:flex-none">
              <Dumbbell className="h-4 w-4" />
              Ejercicios
            </Button>
            <Button
              size="sm"
              onClick={openCreate}
              className="fixed bottom-24 right-4 z-50 w-16 h-16 rounded-full gap-1 bg-[var(--primary-color)] hover:bg-[var(--primary-color)] text-white active:scale-90 md:active:scale-95 transition-transform duration-100 md:static md:h-9 md:w-auto md:px-3 md:py-2 md:rounded-md"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Nueva planificación</span>
            </Button>
          </div>
        </div>
      )}

      {/* Acciones cuando no hay planificaciones */}
      {planificaciones.length === 0 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPlantillasOpen(true)}
            className="gap-2 h-9"
          >
            <FileText className="h-4 w-4" />
            Plantillas
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEjerciciosOpen(true)} className="gap-2 h-9">
            <Dumbbell className="h-4 w-4" />
            Ejercicios
          </Button>
          <Button
            size="sm"
            onClick={openCreate}
            className="fixed bottom-24 right-4 z-50 w-16 h-16 rounded-full gap-1 bg-[var(--primary-color)] hover:bg-[var(--primary-color)] text-white active:scale-90 md:active:scale-95 transition-transform duration-100 md:static md:h-9 md:w-auto md:px-3 md:py-2 md:rounded-md"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Nueva planificación</span>
          </Button>
        </div>
      )}

      {/* Sin resultados */}
      {planificaciones.length === 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center space-y-3">
          <ClipboardList className="h-10 w-10 mx-auto text-muted-foreground/50" />
          <div>
            <p className="font-medium">Sin planificaciones</p>
            <p className="text-sm text-muted-foreground">Creá la primera planificación para un alumno.</p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed py-12 text-center space-y-2">
          <Search className="h-8 w-8 mx-auto text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">No hay resultados para <span className="font-medium">"{search}"</span></p>
        </div>
      ) : (
        <div className="space-y-6 pb-24">
          {GRUPOS.map((grupo) => {
            const plans = ordenadas.filter((p) => grupoDe(p) === grupo.id)
            if (plans.length === 0) return null
            return (
              <PlanGroup key={grupo.id} grupo={grupo} plans={plans} students={students}
                deletingId={deletingId} onOpen={setActivePlanId} onDelete={handleDelete} />
            )
          })}
        </div>
      )}

      {/* Modal de creación */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-sm">
          <h2 className="text-base font-semibold mb-3">Nueva planificación</h2>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Alumno *</Label>
              <Select value={newAlumnoId} onValueChange={setNewAlumnoId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar alumno" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id.toString()}>{s.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button
              onClick={handleCreate}
              disabled={creating || !newAlumnoId}
              className="bg-[var(--primary-color)] hover:bg-[var(--primary-color)]/90 text-white"
            >
              {creating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Crear y abrir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!planToDelete} onOpenChange={(open) => { if (!open) setPlanToDelete(null) }}>
        <DialogContent className="max-w-sm">
          <h2 className="text-base font-semibold">Eliminar planificación</h2>
          <p className="text-sm text-muted-foreground">
            ¿Seguro que querés eliminar la planificación de <span className="font-medium text-foreground">{planToDelete?.nombre}</span>? Esta acción no se puede deshacer.
          </p>
          <DialogFooter className="flex-row gap-2 sm:gap-2 mt-2">
            <Button variant="outline" className="w-1/2" onClick={() => setPlanToDelete(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              className="w-1/2"
              onClick={confirmDelete}
              disabled={deletingId === planToDelete?.id}
            >
              {deletingId === planToDelete?.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── Grupo de planes ──────────────────────────────────────────────────────────
function PlanGroup({
  grupo, plans, students, deletingId, onOpen, onDelete,
}: {
  grupo: (typeof GRUPOS)[number]
  plans: PlanificacionListItem[]
  students: Student[]
  deletingId: number | null
  onOpen: (id: number) => void
  onDelete: (id: number, nombre: string) => void
}) {
  return (
    <section className={`space-y-2.5 rounded-xl border p-2 ${grupo.box}`}>
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${grupo.accent}`} />
        <h3 className={`text-xs font-semibold uppercase tracking-widest ${grupo.text}`}>{grupo.title}</h3>
        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-card text-muted-foreground">{plans.length}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-start">
        {plans.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            accentClass={grupo.accent}
            students={students}
            deletingId={deletingId}
            onOpen={onOpen}
            onDelete={onDelete}
          />
        ))}
      </div>
    </section>
  )
}

// ─── Card individual ──────────────────────────────────────────────────────────
function PlanCard({
  plan, accentClass, students, deletingId, onOpen, onDelete,
}: {
  plan: PlanificacionListItem
  accentClass: string
  students: Student[]
  deletingId: number | null
  onOpen: (id: number) => void
  onDelete: (id: number, nombre: string) => void
}) {
  const alumno = students.find((s) => s.id === plan.alumno_id)
  const hojas = plan.planificacion_hojas ?? []
  const hojaVisible = hojas.find((h) => h.id === plan.hoja_activa_id) ?? hojas[0]

  return (
    <div
      onClick={() => onOpen(plan.id)}
      className={`group rounded-xl border px-3 py-2 transition-colors cursor-pointer ${
        plan.casi_completo
          ? "bg-green-100 hover:bg-green-200 dark:bg-green-900/30 dark:hover:bg-green-900/40"
          : "bg-card hover:bg-muted/50"
      }`}
    >
    <div className="flex items-center gap-3">
      <div className={`shrink-0 h-7 w-1 rounded-full ${accentClass}`} />
      <div className="shrink-0 h-7 w-7 rounded-lg bg-[var(--primary-color)]/10 border border-[var(--primary-color)]/20 flex items-center justify-center">
        <ClipboardList className="h-3.5 w-3.5 text-[var(--primary-color)]" />
      </div>

      <div className="min-w-0 flex-1 flex items-center gap-2">
        <p className="font-medium text-sm truncate group-hover:text-[var(--primary-color)] transition-colors">
          {alumno?.nombre ?? "Sin alumno"}
        </p>
      </div>

      <div className="flex items-center gap-1.5 min-w-0 shrink">
        {plan.inactivo_por_pago ? (
          <span className="inline-flex items-center text-[10px] font-semibold text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/30 rounded-full px-1.5 py-0.5 whitespace-nowrap">
            Sin pago hace +1 mes
          </span>
        ) : plan.necesita_nueva ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--primary-color)] bg-[var(--primary-color)]/10 border border-[var(--primary-color)]/30 rounded-full px-1.5 py-0.5 max-w-[180px] min-w-0">
            <span className="truncate">Completó la planificación</span>
          </span>
        ) : hojaVisible ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-yellow-700 dark:text-yellow-300 bg-yellow-50/90 dark:bg-yellow-900/25 border border-yellow-200 dark:border-yellow-800 rounded-full px-1.5 py-0.5 max-w-[180px]">
            <Eye className="h-2.5 w-2.5 shrink-0" />
            <span className="truncate">Ve: {hojaVisible.nombre}</span>
          </span>
        ) : (
          <span className="text-[10px] text-muted-foreground italic">Sin hoja activa</span>
        )}
      </div>

      <div
        className="flex items-center shrink-0 opacity-60 group-hover:opacity-100 transition-opacity"
        onClick={(e) => e.stopPropagation()}
      >
        {normalizarTelefonoAR(alumno?.telefono) && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-green-600 hover:bg-green-600/10"
            onClick={() => abrirWhatsapp(alumno?.telefono)}
            title="Enviar encuesta de cierre por WhatsApp"
          >
            <MessageCircle className="h-3.5 w-3.5" />
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          onClick={() => onDelete(plan.id, alumno?.nombre ?? plan.nombre)}
          disabled={deletingId === plan.id}
          title="Eliminar"
        >
          {deletingId === plan.id
            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
            : <Trash2 className="h-3.5 w-3.5" />
          }
        </Button>
      </div>
    </div>
      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[11px] leading-snug">
        <Dato label="Inicio" value={formatFechaPlan(plan.fecha_inicio)} />
        <Dato label="Objetivo personal" value={plan.alumnos?.objetivo} />
        <Dato label="Objetivo del plan" value={plan.objetivo} />
        <Dato label="Detalle" value={plan.detalle} />
      </dl>
    </div>
  )
}

function Dato({ label, value }: { label: string; value?: string | null }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`line-clamp-2 break-words ${value ? "" : "text-muted-foreground/60"}`} title={value ?? undefined}>
        {value || "Sin cargar"}
      </dd>
    </>
  )
}
