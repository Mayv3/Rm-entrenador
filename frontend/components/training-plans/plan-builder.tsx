"use client"

import { useState, useEffect, useRef, useCallback, useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import axios from "axios"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader } from "@/components/ui/loader"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { queryKeys } from "@/lib/query-keys"
import { ArrowLeft, Plus, Loader2, Save, Eye, EyeOff, Trash2, TrendingUp, AlertTriangle, CheckCircle2, StickyNote, CalendarDays, FileText, ClipboardList, Pencil, Check, Copy, RotateCcw, FileDown } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { PlanCalendarioDialog } from "./plan-calendario-dialog"
import { DayBlock } from "./day-block"
import { ExerciseLibraryPanel } from "./exercise-library-panel"
import { ExerciseLibrarySheet } from "./exercise-library-sheet"
import { ExerciseListDialog } from "./exercise-list-dialog"
import { MovilidadSection } from "./movilidad-section"
import { PlanProgresoDialog } from "./plan-progreso-dialog"
import { exportPlanToPdf } from "./export-plan-pdf"
import type { Planificacion, Ejercicio, TipoBloque } from "@/types/planificaciones"
import { CATEGORIA_ROW_STYLE, PARES_SEMANAS, unirSemanas, AVISO_DOSIFICACION } from "@/types/planificaciones"


export type SemanaLocal = { dosis: string; rpe: string; notas: string }
export type EjercicioLocal = { categoria: string; notas_profesor: string; series: number; es_aerobico: boolean; tipo_bloque: TipoBloque | null; semanas: Record<number, SemanaLocal> }
export type PendingEjercicio = {
  tempId: string
  ejercicio: Ejercicio
  categoria: string
  notas_profesor: string
  series: number
  tipo_bloque: TipoBloque | null
  dosis: Record<number, string>
  rpe: Record<number, string>
  notas: Record<number, string>
  orden: number
}

// Tipo de bloque guardado de un ejercicio (los aeróbicos viejos sin tipo cuentan como "aerobico").
const tipoBloqueGuardado = (ej: { tipo_bloque?: TipoBloque | null; es_aerobico?: boolean }): TipoBloque | null =>
  ej.tipo_bloque ?? (ej.es_aerobico ? "aerobico" : null)

interface PlanBuilderProps {
  planId: number
  onBack: () => void
  plantillaId?: number | null
}

export function PlanBuilder({ planId, onBack, plantillaId }: PlanBuilderProps) {
  const queryClient = useQueryClient()
  const [savingMeta, setSavingMeta] = useState(false)
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle")
  const saveStatusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [newDiaNombre, setNewDiaNombre] = useState("")
  const [activeDayId, setActiveDayId] = useState<number | null>(null)
  const [activeHojaId, setActiveHojaId] = useState<number | null>(null)
  const [creatingHoja, setCreatingHoja] = useState(false)
  const [editingHojaId, setEditingHojaId] = useState<number | null>(null)
  const [editingHojaNombre, setEditingHojaNombre] = useState("")
  const [duplicatingHojaId, setDuplicatingHojaId] = useState<number | null>(null)
  const [duplicatingDiaId, setDuplicatingDiaId] = useState<number | null>(null)
  const [hojaToDelete, setHojaToDelete] = useState<{ id: number; nombre: string } | null>(null)
  const [trashOpen, setTrashOpen] = useState(false)
  const [restoringId, setRestoringId] = useState<number | null>(null)
  const [libSheetOpen, setLibSheetOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [exerciseListOpen, setExerciseListOpen] = useState(false)
  const [progresoOpen, setProgresoOpen] = useState(false)
  const [calendarioOpen, setCalendarioOpen] = useState(false)
  const [movilidadCollapseSignal, setMovilidadCollapseSignal] = useState(0)
  const [saveAsTemplateOpen, setSaveAsTemplateOpen] = useState(false)
  const [templateNombre, setTemplateNombre] = useState("")
  const [templateDesc, setTemplateDesc] = useState("")
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)

  const { data: hojasEliminadas = [], isLoading: loadingTrash, refetch: refetchTrash } = useQuery<{ id: number; nombre: string; numero: number; deleted_at: string }[]>({
    queryKey: ["hojasEliminadas", planId],
    queryFn: async () => {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/${planId}/hojas/eliminadas`)
      return res.data
    },
    enabled: trashOpen,
  })

  const handleRestoreHoja = async (hojaId: number) => {
    setRestoringId(hojaId)
    try {
      await axios.post(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/hojas/${hojaId}/restore`)
      await queryClient.invalidateQueries({ queryKey: queryKeys.planificacionById(planId) })
      await queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
      await refetchTrash()
    } catch (err) {
      console.error(err)
      alert("No se pudo restaurar la hoja. Intentá de nuevo.")
    } finally {
      setRestoringId(null)
    }
  }

  const handleSaveAsTemplate = async () => {
    if (!templateNombre.trim()) return
    setSavingTemplate(true)
    try {
      await axios.post(`${process.env.NEXT_PUBLIC_URL_BACKEND}/plantillas`, {
        nombre: templateNombre.trim(),
        descripcion: templateDesc.trim() || null,
        from_plan_id: planId,
        from_hoja_id: activeHojaId,
      })
      await queryClient.invalidateQueries({ queryKey: queryKeys.plantillas })
      setSaveAsTemplateOpen(false)
      setTemplateNombre("")
      setTemplateDesc("")
    } catch (err) {
      console.error(err)
    } finally {
      setSavingTemplate(false)
    }
  }

  // Estado centralizado: dosis, rpe y categoría de todos los ejercicios ya guardados
  const [localData, setLocalData] = useState<Record<number, EjercicioLocal>>({})
  // Ejercicios pendientes por día
  const [pendingByDay, setPendingByDay] = useState<Record<number, PendingEjercicio[]>>({})
  // Orden personalizado de ejercicios por día (diaId → [planEjId, ...])
  const [orderByDay, setOrderByDay] = useState<Record<number, Record<number, number>>>({})
  // IDs de ejercicios a eliminar al guardar
  const [pendingDeletes, setPendingDeletes] = useState<number[]>([])
  const [isDirty, setIsDirty] = useState(false)
  const initialized = useRef(false)
  const replacingEjIdRef = useRef<number | null>(null)
  // Movilidad local por hoja (preserva cambios no guardados al cambiar de hoja)
  const [movByHoja, setMovByHoja] = useState<Record<number, { nombre: string; imagen_url: string }[]>>({})

  const { data: plan, isLoading } = useQuery<Planificacion>({
    queryKey: queryKeys.planificacionById(planId),
    queryFn: async () => {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/${planId}`)
      return res.data
    },
  })

  // Inicializar estado local solo la primera vez (o cuando cambia planId)
  useEffect(() => {
    if (!plan || !plan.hojas || initialized.current) return
    const data: Record<number, EjercicioLocal> = {}
    plan.hojas.flatMap((h) => h.dias).forEach((dia) => {
      dia.ejercicios.forEach((ej) => {
        data[ej.id] = {
          categoria: ej.categoria,
          notas_profesor: ej.notas_profesor ?? "",
          series: ej.series ?? 3,
          es_aerobico: tipoBloqueGuardado(ej) !== null,
          tipo_bloque: tipoBloqueGuardado(ej),
          semanas: Object.fromEntries(
            ej.semanas.map((s) => [s.semana, { dosis: s.dosis ?? "", rpe: s.rpe?.toString() ?? "", notas: s.notas_profesor ?? "" }])
          ),
        }
      })
    })
    // Merge: conservar ediciones locales aún no guardadas de filas ya conocidas
    setLocalData((prev) => ({ ...data, ...prev }))
    // Inicializar movilidad por hoja (solo hojas que aún no tienen estado local)
    setMovByHoja((prev) => {
      const next = { ...prev }
      plan.hojas.forEach((hoja) => {
        if (!(hoja.id in next)) {
          next[hoja.id] = (hoja.movilidad ?? []).map((i) => ({ nombre: i.nombre, imagen_url: i.imagen_url ?? "" }))
        }
      })
      return next
    })
    initialized.current = true
  }, [plan])

  // Auto-seleccionar hoja activa
  useEffect(() => {
    if (!plan?.hojas?.length || activeHojaId !== null) return
    // prefer the last 'activa' hoja, or just the last one
    const activa = [...plan.hojas].reverse().find((h) => h.estado === "activa") ?? plan.hojas[plan.hojas.length - 1]
    setActiveHojaId(activa.id)
  }, [plan?.hojas])

  // Cuando cambia activeHojaId, resetear activeDayId
  useEffect(() => {
    setActiveDayId(null)
  }, [activeHojaId])

  // Auto-seleccionar primer día de la hoja activa
  useEffect(() => {
    const activeHoja = plan?.hojas?.find((h) => h.id === activeHojaId)
    if (activeHoja?.dias?.length && activeDayId === null) {
      setActiveDayId(activeHoja.dias[0].id)
    }
  }, [activeHojaId, plan?.hojas])

  // Cuando se agrega un nuevo ejercicio guardado tras refetch, incorporarlo al estado local
  useEffect(() => {
    if (!plan || !plan.hojas || !initialized.current) return
    plan.hojas.flatMap((h) => h.dias).forEach((dia) => {
      dia.ejercicios.forEach((ej) => {
        if (!localData[ej.id]) {
          setLocalData((prev) => ({
            ...prev,
            [ej.id]: {
              categoria: ej.categoria,
              notas_profesor: ej.notas_profesor ?? "",
              series: ej.series ?? 3,
              es_aerobico: tipoBloqueGuardado(ej) !== null,
              tipo_bloque: tipoBloqueGuardado(ej),
              semanas: Object.fromEntries(
                ej.semanas.map((s) => [s.semana, { dosis: s.dosis ?? "", rpe: s.rpe?.toString() ?? "", notas: s.notas_profesor ?? "" }])
              ),
            },
          }))
        }
      })
    })
  }, [plan])

  const refetch = () => queryClient.invalidateQueries({ queryKey: queryKeys.planificacionById(planId) })

  const markDirty = () => setIsDirty(true)

  // ── Cambios en semanas ──────────────────────────────────────────────────────
  const handleSemanaChange = (planEjId: number, semana: number, field: "dosis" | "rpe" | "notas", value: string) => {
    setLocalData((prev) => {
      const newSemanas = { ...prev[planEjId]?.semanas }
      if (field === "dosis") {
        if (semana % 2 === 1) {
          for (let s = semana; s <= 5; s += 2) {
            newSemanas[s] = { ...newSemanas[s], dosis: value }
            // La par queda vacía para heredar de la impar.
            newSemanas[s + 1] = { ...newSemanas[s + 1], dosis: "" }
          }
        } else {
          newSemanas[semana] = { ...newSemanas[semana], dosis: value }
        }
      } else if (field === "rpe") {
        const baseRpe = parseInt(value)
        if (semana % 2 === 1 && !isNaN(baseRpe)) {
          let step = 0
          for (let s = semana; s <= 5; s += 2) {
            newSemanas[s] = { ...newSemanas[s], rpe: String(Math.min(baseRpe + step, 10)) }
            newSemanas[s + 1] = { ...newSemanas[s + 1], rpe: "" }
            step++
          }
        } else {
          newSemanas[semana] = { ...newSemanas[semana], rpe: value }
          if (semana % 2 === 1) newSemanas[semana + 1] = { ...newSemanas[semana + 1], rpe: "" }
        }
      } else {
        newSemanas[semana] = { ...newSemanas[semana], notas: value }
      }
      return { ...prev, [planEjId]: { ...prev[planEjId], semanas: newSemanas } }
    })
    markDirty()
  }

  // ── Cambios en categoría ────────────────────────────────────────────────────
  const handleCategoriaChange = (planEjId: number, categoria: string) => {
    setLocalData((prev) => ({
      ...prev,
      [planEjId]: { ...prev[planEjId], categoria },
    }))
    markDirty()
  }

  // ── Cambios en notas del profesor ───────────────────────────────────────────
  const handleNotasProfesorChange = (planEjId: number, value: string) => {
    setLocalData((prev) => ({
      ...prev,
      [planEjId]: { ...prev[planEjId], notas_profesor: value },
    }))
    markDirty()
  }

  // ── Cambios en cantidad de series ────────────────────────────────────────────
  const handleSeriesChange = (planEjId: number, series: number) => {
    setLocalData((prev) => ({
      ...prev,
      [planEjId]: { ...prev[planEjId], series },
    }))
    markDirty()
  }

  // ── Cambios en el tipo de bloque ─────────────────────────────────────────────
  // es_aerobico queda en true siempre que haya tipo: el registro del alumno lo usa para todos los bloques.
  const handleTipoBloqueChange = (planEjId: number, tipo_bloque: TipoBloque | null) => {
    setLocalData((prev) => ({
      ...prev,
      [planEjId]: { ...prev[planEjId], tipo_bloque, es_aerobico: tipo_bloque !== null },
    }))
    markDirty()
  }

  // ── Pendientes por día ──────────────────────────────────────────────────────
  const handlePendingChange = (diaId: number, pending: PendingEjercicio[]) => {
    setPendingByDay((prev) => ({ ...prev, [diaId]: pending }))
    if (pending.length > 0) markDirty()
  }

  const handleOrderChange = (diaId: number, planEjId: number, orden: number) => {
    setOrderByDay((prev) => ({
      ...prev,
      [diaId]: { ...prev[diaId], [planEjId]: orden },
    }))
    markDirty()
  }

  const handleDeleteEj = (planEjId: number) => {
    setPendingDeletes((prev) => [...prev, planEjId])
    markDirty()
  }

  const setSaveStatusWithAutoClear = useCallback((status: "saved" | "error") => {
    setSaveStatus(status)
    if (saveStatusTimerRef.current) clearTimeout(saveStatusTimerRef.current)
    saveStatusTimerRef.current = setTimeout(() => setSaveStatus("idle"), 3000)
  }, [])

  // ── Guardar todo ────────────────────────────────────────────────────────────
  const handleGuardar = async () => {
    if (!plan) return

    // Optimistic: limpiar dirty y mostrar saving inmediatamente
    setIsDirty(false)
    setSaveStatus("saving")

    // Snapshot del estado actual para enviar en background (sin tocar la UI todavía)
    const snapshotPendingByDay = { ...pendingByDay }
    const snapshotLocalData = { ...localData }
    const snapshotOrderByDay = { ...orderByDay }
    const snapshotPendingDeletes = [...pendingDeletes]

    try {
      // Construir semanas y categorías de ejercicios ya persistidos
      const semanas: { planificacion_ejercicio_id: number; semana: number; dosis: string | null; rpe: number | null; notas_profesor: string | null }[] = []
      const categorias: { planificacion_ejercicio_id: number; categoria: string }[] = []
      const notasProfesor: { planificacion_ejercicio_id: number; notas_profesor: string }[] = []
      const seriesUpdates: { planificacion_ejercicio_id: number; series: number }[] = []
      const bloqueUpdates: { planificacion_ejercicio_id: number; tipo_bloque: TipoBloque | null }[] = []

      plan.hojas.flatMap((h) => h.dias).forEach((dia) => {
        dia.ejercicios.forEach((ej) => {
          const local = snapshotLocalData[ej.id]
          if (!local) return
          if (local.categoria !== ej.categoria) {
            categorias.push({ planificacion_ejercicio_id: ej.id, categoria: local.categoria })
          }
          if ((local.notas_profesor ?? "") !== (ej.notas_profesor ?? "")) {
            notasProfesor.push({ planificacion_ejercicio_id: ej.id, notas_profesor: local.notas_profesor ?? "" })
          }
          if ((local.series ?? 3) !== (ej.series ?? 3)) {
            seriesUpdates.push({ planificacion_ejercicio_id: ej.id, series: local.series ?? 3 })
          }
          if ((local.tipo_bloque ?? null) !== tipoBloqueGuardado(ej)) {
            bloqueUpdates.push({ planificacion_ejercicio_id: ej.id, tipo_bloque: local.tipo_bloque ?? null })
          }
          for (let s = 1; s <= 6; s++) {
            const localSem = local.semanas[s]
            const serverSem = ej.semanas.find((sw) => sw.semana === s)
            const dosisChanged = (localSem?.dosis ?? "") !== (serverSem?.dosis ?? "")
            const rpeChanged = (localSem?.rpe ?? "") !== (serverSem?.rpe?.toString() ?? "")
            const notasChanged = (localSem?.notas ?? "") !== (serverSem?.notas_profesor ?? "")
            if (dosisChanged || rpeChanged || notasChanged) {
              semanas.push({
                planificacion_ejercicio_id: ej.id,
                semana: s,
                dosis: localSem?.dosis || null,
                rpe: localSem?.rpe ? Number(localSem.rpe) : null,
                notas_profesor: localSem?.notas || null,
              })
            }
          }
        })
      })

      const pendingByDayPayload: Record<string, { ejercicio_id: number; categoria: string; orden: number; series: number; tipo_bloque: TipoBloque | null; notas_profesor: string | null; semanas: { semana: number; dosis: string | null; rpe: number | null; notas_profesor: string | null }[] }[]> = {}
      for (const [diaId, pending] of Object.entries(snapshotPendingByDay)) {
        if (!pending.length) continue
        pendingByDayPayload[diaId] = [...pending]
          .map((p, i) => ({
            ejercicio_id: p.ejercicio.id,
            categoria: p.categoria || "",
            orden: p.orden ?? i,
            series: p.series ?? 3,
            tipo_bloque: p.tipo_bloque ?? null,
            notas_profesor: p.notas_profesor || null,
            semanas: [1, 2, 3, 4, 5, 6].map((s) => ({
              semana: s,
              dosis: p.dosis[s] || null,
              rpe: p.rpe[s] ? Number(p.rpe[s]) : null,
              notas_profesor: p.notas[s] || null,
            })),
          }))
      }

      const ordenItems = Object.entries(snapshotOrderByDay).flatMap(([, orderMap]) =>
        Object.entries(orderMap).map(([planEjId, orden]) => ({ id: Number(planEjId), orden }))
      )

      // Un solo request — todas las ops corren en paralelo en el backend
      await axios.post(
        `${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/${planId}/save-all`,
        {
          pendingByDay: pendingByDayPayload,
          semanas,
          categorias,
          notasProfesor,
          seriesUpdates,
          bloqueUpdates,
          deletes: snapshotPendingDeletes,
          orden: ordenItems,
        }
      )

      // Limpiar estado inmediatamente y mostrar "guardado"
      setPendingByDay({})
      setOrderByDay({})
      setPendingDeletes([])
      setSaveStatusWithAutoClear("saved")

      // Refetch en background — no bloqueamos la UI
      initialized.current = false
      refetch()
      queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })

      // Si es workspace de plantilla, sincronizar jsonb
      if (plantillaId) {
        axios.post(`${process.env.NEXT_PUBLIC_URL_BACKEND}/plantillas/${plantillaId}/sync`)
          .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.plantillas }))
          .catch((err) => console.error("sync plantilla fail:", err))
      }
    } catch (err) {
      console.error(err)
      // Revertir estado en caso de error
      setIsDirty(true)
      setPendingByDay(snapshotPendingByDay)
      setOrderByDay(snapshotOrderByDay)
      setPendingDeletes(snapshotPendingDeletes)
      setSaveStatusWithAutoClear("error")
    }
  }

  const handleSaveMeta = async (field: "nombre" | "alumno_id" | "estado" | "fecha_inicio" | "objetivo" | "detalle", value: string | number | null) => {
    if (!plan) return
    setSavingMeta(true)
    try {
      await axios.put(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/${planId}`, {
        nombre: plan.nombre, alumno_id: plan.alumno_id, estado: plan.estado, [field]: value,
      })
      await refetch()
      await queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
    } catch (err) { console.error(err) }
    finally { setSavingMeta(false) }
  }

  const handleSetHojaActiva = (hojaId: number | null) => {
    if (!plan) return
    // Actualizar cache optimistamente
    queryClient.setQueryData<Planificacion>(queryKeys.planificacionById(planId), (old) =>
      old ? { ...old, hoja_activa_id: hojaId } : old
    )
    // Request en background
    axios.put(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/${planId}`, {
      nombre: plan.nombre,
      alumno_id: plan.alumno_id,
      estado: plan.estado,
      hoja_activa_id: hojaId,
    }).then(() => {
      queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
    }).catch(console.error)
  }

  const handleRenameHoja = (hojaId: number, nombre: string) => {
    const trimmed = nombre.trim()
    setEditingHojaId(null)
    if (!plan || !trimmed) return
    const hoja = plan.hojas.find((h) => h.id === hojaId)
    if (!hoja || hoja.nombre === trimmed) return
    // Optimistic cache update
    queryClient.setQueryData<Planificacion>(queryKeys.planificacionById(planId), (old) =>
      old ? { ...old, hojas: old.hojas.map((h) => (h.id === hojaId ? { ...h, nombre: trimmed } : h)) } : old
    )
    axios.put(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/hojas/${hojaId}`, {
      nombre: trimmed,
      estado: hoja.estado,
    }).then(() => {
      queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
    }).catch(console.error)
  }

  const handleDuplicateHoja = async (hojaId: number) => {
    if (!plan || duplicatingHojaId) return
    setDuplicatingHojaId(hojaId)
    try {
      const res = await axios.post(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/hojas/${hojaId}/duplicate`)
      initialized.current = false
      await refetch()
      await queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
      setActiveHojaId(res.data.id)
      setActiveDayId(null)
    } catch (err) {
      console.error(err)
    } finally {
      setDuplicatingHojaId(null)
    }
  }

  const handleDuplicateDia = async (diaId: number) => {
    if (!plan || duplicatingDiaId) return
    setDuplicatingDiaId(diaId)
    try {
      await axios.post(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/dias/${diaId}/duplicate`)
      initialized.current = false
      await refetch()
      await queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
    } catch (err) {
      console.error(err)
    } finally {
      setDuplicatingDiaId(null)
    }
  }

  const confirmDeleteHoja = () => {
    if (!plan || !hojaToDelete) return
    const hojaId = hojaToDelete.id
    setHojaToDelete(null)
    // Actualizar UI y cache optimistamente
    const remaining = plan.hojas.filter((h) => h.id !== hojaId)
    if (activeHojaId === hojaId) {
      setActiveHojaId(remaining.length > 0 ? remaining[remaining.length - 1].id : null)
      setActiveDayId(null)
    }
    queryClient.setQueryData<Planificacion>(queryKeys.planificacionById(planId), (old) =>
      old ? { ...old, hojas: remaining } : old
    )
    // Request en background
    axios.delete(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/hojas/${hojaId}`)
      .then(() => {
        queryClient.invalidateQueries({ queryKey: queryKeys.planificaciones })
        queryClient.invalidateQueries({ queryKey: ["hojasEliminadas", planId] })
      })
      .catch((err) => {
        console.error(err)
        // Revertir optimismo: restaurar verdad del backend y avisar
        queryClient.invalidateQueries({ queryKey: queryKeys.planificacionById(planId) })
        alert("No se pudo eliminar la hoja. Intentá de nuevo.")
      })
  }

  const handleCreateHoja = async () => {
    if (!plan) return
    setCreatingHoja(true)
    try {
      const numero = plan.hojas.length + 1
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/${planId}/hojas`,
        { nombre: `Hoja ${numero}`, numero }
      )
      setActiveHojaId(res.data.id)
      setActiveDayId(null)
      await refetch()
    } catch (err) { console.error(err) }
    finally { setCreatingHoja(false) }
  }

  const handleAddDia = async () => {
    if (!newDiaNombre.trim() || !activeHojaId) return

    const activeHoja = plan?.hojas.find((h) => h.id === activeHojaId)
    const numeroDia = (activeHoja?.dias.length ?? 0) + 1
    const nombre = newDiaNombre.trim()
    const tempId = -(Date.now()) // ID temporal negativo

    // Optimistic: agregar día al cache inmediatamente
    const tempDia = { id: tempId, hoja_id: activeHojaId, numero_dia: numeroDia, nombre, orden: numeroDia - 1, ejercicios: [] }
    queryClient.setQueryData<Planificacion>(queryKeys.planificacionById(planId), (old) => {
      if (!old) return old
      return {
        ...old,
        hojas: old.hojas.map((h) =>
          h.id === activeHojaId ? { ...h, dias: [...h.dias, tempDia] } : h
        ),
      }
    })
    setNewDiaNombre("")
    setActiveDayId(tempId)

    try {
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/hojas/${activeHojaId}/dias`,
        { numero_dia: numeroDia, nombre, orden: numeroDia - 1 }
      )
      // Reemplazar temp ID con el real
      queryClient.setQueryData<Planificacion>(queryKeys.planificacionById(planId), (old) => {
        if (!old) return old
        return {
          ...old,
          hojas: old.hojas.map((h) =>
            h.id === activeHojaId
              ? { ...h, dias: h.dias.map((d) => d.id === tempId ? { ...d, id: res.data.id } : d) }
              : h
          ),
        }
      })
      setActiveDayId(res.data.id)
    } catch (err) {
      console.error(err)
      // Revertir en caso de error
      queryClient.setQueryData<Planificacion>(queryKeys.planificacionById(planId), (old) => {
        if (!old) return old
        return {
          ...old,
          hojas: old.hojas.map((h) =>
            h.id === activeHojaId ? { ...h, dias: h.dias.filter((d) => d.id !== tempId) } : h
          ),
        }
      })
      setNewDiaNombre(nombre)
      setActiveDayId(null)
    }
  }

  const handleExportPdf = async () => {
    const hoja = plan?.hojas?.find((h) => h.id === activeHojaId) ?? plan?.hojas?.[0]
    if (!plan || !hoja) return
    setExportingPdf(true)
    try {
      await exportPlanToPdf({ plan, hoja, localData, pendingByDay, orderByDay, pendingDeletes })
    } catch (err) {
      console.error(err)
      alert("No se pudo generar el PDF. Intentá de nuevo.")
    } finally {
      setExportingPdf(false)
    }
  }

  const handleReplaceEj = (planEjId: number) => {
    replacingEjIdRef.current = planEjId
    setLibSheetOpen(true)
  }

  const handleExerciseSelect = async (ejercicio: Ejercicio) => {
    const planEjId = replacingEjIdRef.current
    if (planEjId !== null) {
      replacingEjIdRef.current = null

      // Optimistic: actualizar cache inmediatamente
      setLibSheetOpen(false)
      queryClient.setQueryData<Planificacion>(queryKeys.planificacionById(planId), (old) => {
        if (!old) return old
        return {
          ...old,
          hojas: old.hojas.map((h) => ({
            ...h,
            dias: h.dias.map((d) => ({
              ...d,
              ejercicios: d.ejercicios.map((ej) =>
                ej.id === planEjId
                  ? { ...ej, ejercicio_id: ejercicio.id, ejercicios: ejercicio }
                  : ej
              ),
            })),
          })),
        }
      })

      // API en paralelo (no await, refetch al final para confirmar)
      axios.put(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/ejercicios/${planEjId}`, {
        ejercicio_id: ejercicio.id,
      }).then(() => {
        // No re-inicializar localData: el id de planificacion_ejercicios no cambia
        // y hacerlo descartaría la dosificación editada y aún sin guardar.
        refetch()
      }).catch((err) => {
        console.error(err)
        refetch()
      })
      return
    }

    const activeHoja = plan?.hojas?.find((h) => h.id === activeHojaId) ?? plan?.hojas?.[0]
    const targetId = activeDayId ?? activeHoja?.dias?.[0]?.id ?? null
    if (!targetId) return
    if (!activeDayId) setActiveDayId(targetId)
    window.dispatchEvent(new CustomEvent("add-exercise-to-day", {
      detail: { dayId: targetId, ejercicio }
    }))
  }

  const handleMoveDia = async (diaId: number, direction: -1 | 1) => {
    if (!activeHojaId) return

    const planActual = queryClient.getQueryData<Planificacion>(queryKeys.planificacionById(planId))
    const hojaActiva = planActual?.hojas.find((h) => h.id === activeHojaId)
    if (!hojaActiva) return

    const currentIndex = hojaActiva.dias.findIndex((d) => d.id === diaId)
    const targetIndex = currentIndex + direction
    if (currentIndex === -1 || targetIndex < 0 || targetIndex >= hojaActiva.dias.length) return

    const diasReordenados = [...hojaActiva.dias]
    const [movido] = diasReordenados.splice(currentIndex, 1)
    diasReordenados.splice(targetIndex, 0, movido)

    const diasNormalizados = diasReordenados.map((d, index) => ({
      ...d,
      numero_dia: index + 1,
      orden: index,
    }))

    queryClient.setQueryData<Planificacion>(queryKeys.planificacionById(planId), (old) => {
      if (!old) return old
      return {
        ...old,
        hojas: old.hojas.map((h) => (h.id === activeHojaId ? { ...h, dias: diasNormalizados } : h)),
      }
    })

    try {
      await Promise.all(
        diasNormalizados
          .filter((d) => d.id > 0)
          .map((d) =>
            axios.put(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/dias/${d.id}`, {
              nombre: d.nombre,
              orden: d.orden,
              numero_dia: d.numero_dia,
            })
          )
      )
    } catch (err) {
      console.error(err)
      queryClient.invalidateQueries({ queryKey: queryKeys.planificacionById(planId) })
    }
  }

  const volumenPorGrupo = useMemo(() => {
    const hoja = plan?.hojas?.find((h) => h.id === activeHojaId)
    if (!hoja) return [] as { grupo: string; series: number }[]
    const map = new Map<string, number>()
    // Fuente: la columna `series` del ejercicio (es la cantidad de series que el alumno ve y
    // entrena en el portal). Parsear la dosis era frágil: "12-10" sin prefijo "3 x" sumaba 12.
    // Los activadores (accesorios solo-vista) no cuentan como volumen efectivo.
    const esActivador = (cat: string | null | undefined) => (cat ?? "").toUpperCase() === "ACTIVADOR"
    for (const dia of hoja.dias) {
      for (const ej of dia.ejercicios) {
        const local = localData[ej.id]
        if (esActivador(local?.categoria ?? ej.categoria)) continue
        const grupo = ej.ejercicios?.grupo_muscular ?? "Sin grupo"
        const series = local?.series ?? ej.series ?? 3
        if (series > 0) map.set(grupo, (map.get(grupo) ?? 0) + series)
      }
      for (const p of pendingByDay[dia.id] ?? []) {
        if (esActivador(p.categoria)) continue
        const grupo = p.ejercicio.grupo_muscular ?? "Sin grupo"
        const series = p.series ?? 3
        if (series > 0) map.set(grupo, (map.get(grupo) ?? 0) + series)
      }
    }
    return Array.from(map.entries())
      .map(([grupo, series]) => ({ grupo, series }))
      .sort((a, b) => b.series - a.series)
  }, [plan, activeHojaId, localData, pendingByDay])

  if (isLoading || !plan) return <Loader />
  if (!plan.hojas) return (
    <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground text-sm">
      <p>Error al cargar el plan. Aplicá la migración de base de datos y recargá.</p>
      <Button variant="outline" size="sm" onClick={onBack}>Volver</Button>
    </div>
  )

  const activeHoja = plan.hojas.find((h) => h.id === activeHojaId)
  const activeDay = activeHoja?.dias.find((d) => d.id === activeDayId)
  const allDias = plan.hojas.flatMap((h) => h.dias)

  return (
      <div className="flex flex-col gap-5 h-full pb-2">
      {/* ─── Cabecera ─── */}
      <Button variant="ghost" size="sm" onClick={onBack} className="shrink-0 gap-1.5 text-muted-foreground mt-0.5 w-full justify-start md:w-auto">
        <ArrowLeft className="h-4 w-4" />
        Volver
      </Button>

      {plantillaId && (
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--primary-color)] bg-[var(--primary-color)]/10 border border-[var(--primary-color)]/30 rounded-lg px-3 py-2">
          <FileText className="h-3.5 w-3.5" />
          Editando plantilla — los cambios se sincronizan al guardar
        </div>
      )}

      <div className="rounded-xl border bg-card p-3 md:p-0 md:rounded-none md:border-0 md:bg-transparent">
        <div className="flex-1 min-w-0 flex items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <PlanNameEditor value={plan.nombre} onSave={(v) => handleSaveMeta("nombre", v)} disabled={savingMeta} />
          </div>
          {!plantillaId && (
            <Select value={plan.estado} onValueChange={(v) => handleSaveMeta("estado", v)}>
              <SelectTrigger className="w-28 h-8 text-sm shrink-0"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="borrador">Borrador</SelectItem>
                <SelectItem value="activo">Activo</SelectItem>
                <SelectItem value="finalizado">Finalizado</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>

        {!plantillaId && (
          <PlanDatos key={plan.id} plan={plan} onSave={handleSaveMeta} />
        )}
      </div>

      <p className="text-xs text-muted-foreground -mt-2">{AVISO_DOSIFICACION}</p>

      {/* ─── Tabs de hojas ─── */}
      <div className="flex items-center gap-2 overflow-x-auto md:overflow-visible flex-nowrap md:flex-wrap border-b pb-3 px-0.5 relative">
        {[...plan.hojas].reverse().map((hoja) => {
          const esVisible = plan.hoja_activa_id === hoja.id
          const esActiva = activeHojaId === hoja.id
          const esEditando = editingHojaId === hoja.id
          return (
            <div key={hoja.id} className="group/tab flex items-center gap-0.5 shrink-0">
              {esEditando ? (
                <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full border ${esActiva ? "border-[var(--primary-color)] bg-[var(--primary-color)]/10" : "border-border bg-muted/50"}`}>
                  <input
                    autoFocus
                    value={editingHojaNombre}
                    onChange={(e) => setEditingHojaNombre(e.target.value)}
                    onBlur={() => handleRenameHoja(hoja.id, editingHojaNombre)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleRenameHoja(hoja.id, editingHojaNombre)
                      if (e.key === "Escape") setEditingHojaId(null)
                    }}
                    className="w-24 bg-transparent text-xs font-medium outline-none"
                  />
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleRenameHoja(hoja.id, editingHojaNombre)}
                    className="rounded-full p-0.5 text-[var(--primary-color)] shrink-0"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
              <button
                onClick={() => { setActiveHojaId(hoja.id); setActiveDayId(null) }}
                onDoubleClick={() => { setEditingHojaNombre(hoja.nombre); setEditingHojaId(hoja.id) }}
                title="Doble click para renombrar"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                  esActiva
                    ? "bg-[var(--primary-color)] text-white border-[var(--primary-color)]"
                    : "bg-muted/50 text-muted-foreground border-border hover:border-[var(--primary-color)]/50 hover:text-foreground"
                }`}
              >
                {hoja.nombre}
                {hoja.estado === "completada" && <span className="opacity-60">✓</span>}
                <span className={`text-[10px] ${esActiva ? "opacity-70" : "opacity-50"}`}>
                  {hoja.dias.length}d
                </span>
              </button>
              )}

              {/* Acciones: siempre visibles en mobile, hover en desktop */}
              {!esEditando && (
              <div className={`flex items-center gap-1 overflow-hidden transition-all duration-150 md:group-hover/tab:max-w-[128px] ${esVisible ? "max-w-[128px] md:max-w-[24px]" : "max-w-[128px] md:max-w-0"}`}>
                <button
                  onClick={() => { setEditingHojaNombre(hoja.nombre); setEditingHojaId(hoja.id) }}
                  title="Renombrar hoja"
                  className="rounded-full p-1 text-muted-foreground hover:text-foreground transition-colors shrink-0"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {!plantillaId && (
                  <button
                    onClick={() => handleDuplicateHoja(hoja.id)}
                    disabled={duplicatingHojaId !== null}
                    title="Duplicar hoja"
                    className="rounded-full p-1 text-muted-foreground hover:text-foreground transition-colors shrink-0 disabled:opacity-50"
                  >
                    {duplicatingHojaId === hoja.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                )}
                <button
                  onClick={() => handleSetHojaActiva(esVisible ? null : hoja.id)}
                  title={esVisible ? "Alumno ve esta hoja — click para ocultar" : "Mostrar esta hoja al alumno"}
                  className={`rounded-full p-1 transition-colors shrink-0 ${esVisible ? "text-yellow-400" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {esVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>

                {plan.hojas.length > 1 && (
                  <button
                    onClick={() => setHojaToDelete({ id: hoja.id, nombre: hoja.nombre })}
                    title="Eliminar hoja"
                    className="rounded-full p-1 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              )}
            </div>
          )
        })}

        <Button
          onClick={handleGuardar}
          disabled={!isDirty || saveStatus === "saving"}
          className={`md:flex hidden shrink-0 gap-1.5 ml-auto bg-[var(--primary-color)] hover:bg-[var(--primary-color)]/90 text-white transition-opacity duration-300 ${isDirty ? "opacity-100" : "opacity-40"}`}
        >
          {saveStatus === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saveStatus === "saving" ? "Guardando..." : "Guardar"}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-0.5 md:flex md:items-center md:gap-2.5">
        {!plantillaId && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleCreateHoja}
            disabled={creatingHoja}
            className="h-11 px-4 text-xs border-dashed gap-2 shrink-0 md:h-8 md:px-3 md:text-xs md:gap-1.5"
          >
            {creatingHoja ? <Loader2 className="h-4 w-4 animate-spin md:h-3 md:w-3" /> : <Plus className="h-4 w-4 md:h-3 md:w-3" />}
            Nueva hoja
          </Button>
        )}

        <Button
          size="sm"
          variant="outline"
          onClick={() => setPreviewOpen(true)}
          className="h-11 px-4 text-xs gap-2 shrink-0 md:h-8 md:px-3 md:text-xs md:gap-1.5 md:ml-auto"
        >
          <Eye className="h-4 w-4 md:h-3.5 md:w-3.5" />
          Preview
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={handleExportPdf}
          disabled={!activeHoja || exportingPdf}
          title="Descargar la hoja activa en PDF"
          className="h-11 px-4 text-xs gap-2 shrink-0 md:h-8 md:px-3 md:text-xs md:gap-1.5"
        >
          {exportingPdf ? (
            <Loader2 className="h-4 w-4 animate-spin md:h-3.5 md:w-3.5" />
          ) : (
            <FileDown className="h-4 w-4 md:h-3.5 md:w-3.5" />
          )}
          {exportingPdf ? "Generando..." : "Descargar PDF"}
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={() => setExerciseListOpen(true)}
          className="h-11 px-4 text-xs gap-2 shrink-0 md:h-8 md:px-3 md:text-xs md:gap-1.5"
        >
          <ClipboardList className="h-4 w-4 md:h-3.5 md:w-3.5" />
          Lista de ejercicios
        </Button>

        {!plantillaId && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setProgresoOpen(true)}
              className="h-11 px-4 text-xs gap-2 shrink-0 md:h-8 md:px-3 md:text-xs md:gap-1.5 bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/30"
            >
              <TrendingUp className="h-4 w-4 md:h-3.5 md:w-3.5" />
              Progreso
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setCalendarioOpen(true)}
              className="h-11 px-4 text-xs gap-2 shrink-0 md:h-8 md:px-3 md:text-xs md:gap-1.5 bg-[var(--primary-color)]/10 border-[var(--primary-color)]/30 text-[var(--primary-color)] hover:bg-[var(--primary-color)]/20"
            >
              <CalendarDays className="h-4 w-4 md:h-3.5 md:w-3.5" />
              Asistencia
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => { setTrashOpen(true); refetchTrash() }}
              className="h-11 px-4 text-xs gap-2 shrink-0 md:h-8 md:px-3 md:text-xs md:gap-1.5"
            >
              <Trash2 className="h-4 w-4 md:h-3.5 md:w-3.5" />
              Papelera
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setTemplateNombre(plan?.nombre ?? "")
                setSaveAsTemplateOpen(true)
              }}
              className="h-11 px-4 text-xs gap-2 shrink-0 md:h-8 md:px-3 md:text-xs md:gap-1.5"
            >
              <FileText className="h-4 w-4 md:h-3.5 md:w-3.5" />
              Guardar como plantilla
            </Button>
          </>
        )}

        <Button
          size="sm"
          onClick={handleGuardar}
          disabled={!isDirty || saveStatus === "saving"}
          className={`col-span-2 md:hidden h-11 px-4 text-sm gap-2 shrink-0 bg-[var(--primary-color)] hover:bg-[var(--primary-color)]/90 text-white transition-opacity duration-300 ${isDirty ? "opacity-100" : "opacity-40"}`}
        >
          {saveStatus === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saveStatus === "saving" ? "Guardando..." : "Guardar"}
        </Button>
      </div>

      <div className="flex-1 min-h-0 min-w-0 flex gap-4">
        {/* ─── Días ─── */}
        <div className="flex-1 min-h-0 min-w-0 space-y-4 overflow-y-auto pb-4 pr-1">

          {/* Aviso unsaved — solo desktop */}
          {isDirty && (
            <div className="hidden md:flex items-center gap-2 text-sm text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg px-3 py-2">
              <span>⚠️ No guardaste todavia gorriau</span>
            </div>
          )}

          {activeHoja && (
            <MovilidadSection
              hojaId={activeHoja.id}
              items={movByHoja[activeHoja.id] ?? activeHoja.movilidad ?? []}
              onItemsChange={(items) => setMovByHoja((prev) => ({ ...prev, [activeHoja.id]: items }))}
              onSaved={refetch}
              onExpand={() => setActiveDayId(null)}
              collapseSignal={movilidadCollapseSignal}
            />
          )}

          {!activeHoja ? (
            <div className="rounded-xl border border-dashed py-12 text-center text-muted-foreground text-sm">
              Seleccioná una hoja o creá la primera.
            </div>
          ) : activeHoja.dias.length === 0 ? (
            <div className="rounded-xl border border-dashed py-12 text-center text-muted-foreground text-sm">
              No hay días en esta hoja. Agregá el primero abajo.
            </div>
          ) : (
            activeHoja.dias.map((dia, index) => (
              <DayBlock
                key={dia.id}
                dia={dia}
                planId={planId}
                localData={localData}
                pending={pendingByDay[dia.id] ?? []}
                isActive={activeDayId === dia.id}
                onActivate={() => { setActiveDayId(dia.id); setMovilidadCollapseSignal((n) => n + 1) }}
                onDeleted={() => {
                  if (activeDayId === dia.id) setActiveDayId(null)
                }}
                onSemanaChange={handleSemanaChange}
                onCategoriaChange={handleCategoriaChange}
                onNotasProfesorChange={handleNotasProfesorChange}
                onSeriesChange={handleSeriesChange}
                onTipoBloqueChange={handleTipoBloqueChange}
                onPendingChange={(p) => handlePendingChange(dia.id, p)}
                onOrderChange={(planEjId, orden) => handleOrderChange(dia.id, planEjId, orden)}
                onDeleteEj={handleDeleteEj}
                onReplaceEj={handleReplaceEj}
                canMoveUp={index > 0}
                canMoveDown={index < activeHoja.dias.length - 1}
                onMoveUp={() => handleMoveDia(dia.id, -1)}
                onMoveDown={() => handleMoveDia(dia.id, 1)}
                onDuplicate={() => handleDuplicateDia(dia.id)}
                duplicating={duplicatingDiaId === dia.id}
                onOpenLibrary={() => {
                  replacingEjIdRef.current = null
                  setActiveDayId(dia.id)
                  setMovilidadCollapseSignal((n) => n + 1)
                  setLibSheetOpen(true)
                }}
              />
            ))
          )}

          <div className="flex flex-col md:flex-row md:items-center gap-2.5 pt-2">
            <Input
              placeholder="Nombre del día (ej: Empuje, Tirón, Piernas...)"
              value={newDiaNombre}
              onChange={(e) => setNewDiaNombre(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleAddDia() }}
              className="flex-1 min-w-0"
              disabled={!activeHojaId}
            />
            <Button onClick={handleAddDia} disabled={!newDiaNombre.trim() || !activeHojaId}
              className="shrink-0 w-full md:w-auto bg-[var(--primary-color)] hover:bg-[var(--primary-color)]/90 text-white gap-2">
              <Plus className="h-4 w-4" />
              Agregar día
            </Button>
          </div>

          {activeHoja && volumenPorGrupo.length > 0 && (
            <div className="rounded-xl border bg-card overflow-hidden mt-1">
              <div className="px-4 py-2 border-b bg-muted/30 flex items-center gap-2">
                <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Volumen semanal por grupo
                </span>
              </div>
              <div className="divide-y">
                {volumenPorGrupo.map(({ grupo, series }) => (
                  <div key={grupo} className="px-4 py-2 flex items-center justify-between text-sm">
                    <span className="font-medium capitalize">{grupo}</span>
                    <span className="font-bold tabular-nums">
                      {series}
                      <span className="text-xs font-normal text-muted-foreground ml-1">
                        {series === 1 ? "serie semanal" : "series semanales"}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ExerciseLibrarySheet
        open={libSheetOpen}
        onOpenChange={(v) => {
          if (!v) replacingEjIdRef.current = null
          setLibSheetOpen(v)
        }}
        onSelect={handleExerciseSelect}
        dayName={activeDay?.nombre ?? null}
        title={replacingEjIdRef.current != null ? "Reemplazar ejercicio" : undefined}
      />

      {/* ─── Preview ─── */}
      <PlanPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        activeHoja={activeHoja}
        localData={localData}
        pendingByDay={pendingByDay}
        movilidadItems={activeHoja ? (movByHoja[activeHoja.id] ?? activeHoja.movilidad.map((m) => ({ nombre: m.nombre, imagen_url: m.imagen_url ?? "" }))) : []}
      />

      <ExerciseListDialog
        open={exerciseListOpen}
        onOpenChange={setExerciseListOpen}
        planId={planId}
      />

      <PlanProgresoDialog
        open={progresoOpen}
        onOpenChange={setProgresoOpen}
        planId={planId}
        plan={plan}
        activeHoja={activeHoja}
        localData={localData}
      />

      <PlanCalendarioDialog
        open={calendarioOpen}
        onOpenChange={setCalendarioOpen}
        planId={planId}
        alumnoId={plan.alumno_id ?? null}
        alumnoNombre={plan.alumnos?.nombre ?? null}
      />

      <Dialog open={!!hojaToDelete} onOpenChange={(open) => { if (!open) setHojaToDelete(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Eliminar hoja</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            ¿Seguro que querés eliminar <span className="font-medium text-foreground">{hojaToDelete?.nombre}</span>? Se quitará del plan junto con sus días y ejercicios. Esta acción no se puede deshacer.
          </p>
          <DialogFooter className="flex-row gap-2 sm:gap-2">
            <Button variant="outline" className="w-1/2" onClick={() => setHojaToDelete(null)}>Cancelar</Button>
            <Button variant="destructive" className="w-1/2" onClick={confirmDeleteHoja}>Eliminar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={trashOpen} onOpenChange={setTrashOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="h-4 w-4" /> Papelera de hojas
            </DialogTitle>
          </DialogHeader>
          {loadingTrash ? (
            <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : hojasEliminadas.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No hay hojas eliminadas</p>
          ) : (
            <div className="flex flex-col gap-2 max-h-80 overflow-y-auto pr-1">
              {hojasEliminadas.map((h) => (
                <div key={h.id} className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/40">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{h.nombre}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Eliminada {(() => { try { return format(new Date(h.deleted_at), "d MMM yyyy · HH:mm", { locale: es }) } catch { return "—" } })()}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0 gap-1.5"
                    disabled={restoringId === h.id}
                    onClick={() => handleRestoreHoja(h.id)}
                  >
                    {restoringId === h.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                    Restaurar
                  </Button>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={saveAsTemplateOpen} onOpenChange={setSaveAsTemplateOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Guardar como plantilla</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Guarda este plan como plantilla reutilizable. Asigná luego a cualquier alumno.
          </p>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="text-xs">Nombre *</Label>
              <Input
                value={templateNombre}
                onChange={(e) => setTemplateNombre(e.target.value)}
                placeholder="Ej: Hipertrofia 6 semanas"
              />
            </div>
            <div>
              <Label className="text-xs">Descripción</Label>
              <Input
                value={templateDesc}
                onChange={(e) => setTemplateDesc(e.target.value)}
                placeholder="Opcional"
              />
            </div>
          </div>
          <DialogFooter className="mt-3">
            <Button variant="outline" onClick={() => setSaveAsTemplateOpen(false)}>Cancelar</Button>
            <Button
              onClick={handleSaveAsTemplate}
              disabled={!templateNombre.trim() || savingTemplate}
              className="bg-[var(--primary-color)] hover:bg-[var(--primary-color)]/90 text-white"
            >
              {savingTemplate && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

const SEMANAS_PREVIEW = [1, 2, 3, 4, 5, 6]

function PlanPreviewDialog({
  open, onOpenChange, activeHoja, localData, pendingByDay, movilidadItems,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  activeHoja: Planificacion["hojas"][number] | undefined
  localData: Record<number, EjercicioLocal>
  pendingByDay: Record<number, PendingEjercicio[]>
  movilidadItems: { nombre: string; imagen_url: string }[]
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl flex flex-col p-0 max-h-[calc(100dvh-5rem)]">
        <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
          <DialogTitle className="text-base">
            Preview — {activeHoja?.nombre ?? ""}
          </DialogTitle>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 px-2 sm:px-6 py-5 space-y-8">
          {!activeHoja ? (
            <p className="text-sm text-muted-foreground text-center py-10">Sin hoja seleccionada.</p>
          ) : (
            <>
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="text-sm font-semibold">Movilidad</h3>
                  <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
                    {movilidadItems.filter((i) => i.nombre.trim()).length} ejerc.
                  </span>
                </div>

                {movilidadItems.filter((i) => i.nombre.trim()).length === 0 ? (
                  <p className="text-xs text-muted-foreground italic pl-1">Sin movilidad.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {movilidadItems
                      .filter((i) => i.nombre.trim())
                      .map((item, idx) => (
                        <div key={`${item.nombre}-${idx}`} className="rounded-lg border overflow-hidden bg-card">
                          <div className="aspect-video bg-muted/30 overflow-hidden flex items-center justify-center">
                            {item.imagen_url ? (
                              <img src={item.imagen_url} alt={item.nombre} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-[10px] text-muted-foreground">Sin imagen</span>
                            )}
                          </div>
                          <div className="px-2 py-1.5">
                            <p className="text-xs font-medium truncate" title={item.nombre}>{item.nombre}</p>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {activeHoja.dias.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-10">Sin días en esta hoja.</p>
              ) : (
            activeHoja.dias.map((dia) => {
              const pending = pendingByDay[dia.id] ?? []
              const savedEjs = [...dia.ejercicios]
                .sort((a, b) => a.orden - b.orden)
                .map((ej) => ({
                  key: String(ej.id),
                  nombre: ej.ejercicios.nombre,
                  categoria: localData[ej.id]?.categoria ?? ej.categoria,
                  semanas: localData[ej.id]?.semanas ?? {},
                  orden: ej.orden,
                  isPending: false,
                }))
              const pendingEjs = pending.map((p) => ({
                key: p.tempId,
                nombre: p.ejercicio.nombre,
                categoria: p.categoria,
                semanas: Object.fromEntries(
                  SEMANAS_PREVIEW.map((s) => [s, { dosis: p.dosis[s] ?? "", rpe: p.rpe[s] ?? "" }])
                ) as Record<number, { dosis: string; rpe: string }>,
                orden: p.orden,
                isPending: true,
              }))
              const allEjs = [...savedEjs, ...pendingEjs].sort((a, b) => {
                const aActivador = (a.categoria ?? "").toUpperCase() === "ACTIVADOR"
                const bActivador = (b.categoria ?? "").toUpperCase() === "ACTIVADOR"
                if (aActivador !== bActivador) return aActivador ? -1 : 1
                return a.orden - b.orden
              })

              return (
                <div key={dia.id}>
                  <div className="flex items-center gap-2 mb-3">
                    <h3 className="text-sm font-semibold">
                      DÍA {dia.numero_dia} — {dia.nombre}
                    </h3>
                    <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
                      {allEjs.length} ejerc.
                    </span>
                  </div>

                  {allEjs.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic pl-1">Sin ejercicios.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full text-xs min-w-[700px]">
                        <thead>
                          <tr className="border-b bg-muted/30">
                            <th className="px-3 py-2 text-left font-medium text-muted-foreground">Ejercicio</th>
                            {PARES_SEMANAS.map(([impar, par]) => (
                              <th key={impar} className="px-2 py-2 text-center font-medium text-muted-foreground w-24">
                                Semanas {impar} y {par}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {allEjs.map((ej) => (
                            <tr key={ej.key} style={CATEGORIA_ROW_STYLE[ej.categoria]}>
                              <td className="px-3 py-2 font-medium whitespace-nowrap">
                                {ej.nombre}
                                {ej.isPending && (
                                  <span className="ml-1.5 text-[10px] font-normal text-orange-500 italic">sin guardar</span>
                                )}
                              </td>
                              {PARES_SEMANAS.map(([impar, par]) => {
                                const dosis = unirSemanas(ej.semanas[impar]?.dosis, ej.semanas[par]?.dosis)
                                const rpe = unirSemanas(ej.semanas[impar]?.rpe, ej.semanas[par]?.rpe)
                                return (
                                  <td key={impar} className="px-2 py-2 text-center">
                                    {dosis ? (
                                      <div className="space-y-0.5">
                                        <div className="font-medium">{dosis}</div>
                                        {rpe && (
                                          <div className="text-[10px] text-muted-foreground">RPE {rpe}</div>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-muted-foreground/30">—</span>
                                    )}
                                  </td>
                                )
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )
            })
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Datos del plan: se guardan al salir de cada campo.
function PlanDatos({ plan, onSave }: {
  plan: Planificacion
  onSave: (field: "fecha_inicio" | "objetivo" | "detalle", value: string) => void
}) {
  const guardar = (field: "fecha_inicio" | "objetivo" | "detalle") =>
    (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = e.target.value.trim()
      if (value !== (plan[field] ?? "")) onSave(field, value)
    }
  return (
    <div className="mt-3 grid gap-3 md:grid-cols-[160px_1fr_1fr_1fr]">
      <div className="space-y-1">
        <Label htmlFor="plan-fecha" className="text-xs text-muted-foreground">Fecha de inicio</Label>
        <Input id="plan-fecha" type="date" defaultValue={plan.fecha_inicio ?? ""} onBlur={guardar("fecha_inicio")} className="h-9 text-sm" />
      </div>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Objetivo de la persona</p>
        <p className="text-sm whitespace-pre-wrap break-words max-h-20 overflow-y-auto" title="Se edita en la ficha del alumno">
          {plan.alumnos?.objetivo || <span className="text-muted-foreground">Sin cargar en la ficha del alumno</span>}
        </p>
      </div>
      <div className="space-y-1">
        <Label htmlFor="plan-objetivo" className="text-xs text-muted-foreground">Objetivo de la planificación</Label>
        <Textarea id="plan-objetivo" rows={2} defaultValue={plan.objetivo ?? ""} onBlur={guardar("objetivo")} className="text-sm" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="plan-detalle" className="text-xs text-muted-foreground">Detalle de la planificación</Label>
        <Textarea id="plan-detalle" rows={2} defaultValue={plan.detalle ?? ""} onBlur={guardar("detalle")} className="text-sm" />
      </div>
    </div>
  )
}

function PlanNameEditor({ value, onSave, disabled }: { value: string; onSave: (v: string) => void; disabled: boolean }) {
  const [editing, setEditing] = useState(false)
  const [local, setLocal] = useState(value)
  const commit = () => {
    if (local.trim() && local !== value) onSave(local.trim())
    setEditing(false)
  }
  if (!editing) {
    return (
      <button onClick={() => { setLocal(value); setEditing(true) }}
        className="text-xl font-bold hover:text-[var(--primary-color)] transition-colors text-left">
        {value}
      </button>
    )
  }
  return (
    <div className="flex items-center gap-2">
      <Input autoFocus value={local} onChange={(e) => setLocal(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false) }}
        className="h-8 text-lg font-bold max-w-xs" disabled={disabled} />
      <Button size="sm" variant="ghost" onClick={commit} disabled={disabled} className="h-8 px-2">
        {disabled ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
      </Button>
    </div>
  )
}
