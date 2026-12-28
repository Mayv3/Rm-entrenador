"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Trash2, Youtube, ChevronDown, ChevronUp, Loader2, GripVertical, Pencil, Plus, ArrowUp, ArrowDown, Copy, ListOrdered } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import axios from "axios"
import { useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/lib/query-keys"
import type { Planificacion, TipoBloque } from "@/types/planificaciones"
import { CATEGORIA_ROW_STYLE, PARES_SEMANAS, TIPOS_BLOQUE, tipoBloqueLabel } from "@/types/planificaciones"
import type { PlanDia, PlanEjercicio } from "@/types/planificaciones"
import type { EjercicioLocal, PendingEjercicio } from "./plan-builder"

const DOSIS_INPUT_CLASS = "h-7 text-xs text-center px-1 placeholder:text-gray-300 min-w-[60px] flex-1"
const SERIES_SELECT_CLASS = "h-7 w-14 text-xs px-1 shrink-0 mx-auto"
const RPE_SELECT_CLASS = "h-7 w-10 text-xs px-1 shrink-0"
type OrderOption = { orden: number; label: string }

const esActivador = (categoria: string | null | undefined) => categoria === "ACTIVADOR"

// El nombre se ve siempre entero: si no entra, baja de renglón.
const NOMBRE_EJ_CLASS = "font-medium min-w-0 flex-1 leading-tight break-words"

interface DayBlockProps {
  dia: PlanDia
  planId: number
  localData: Record<number, EjercicioLocal>
  pending: PendingEjercicio[]
  isActive: boolean
  onActivate: () => void
  onDeleted: () => void
  onSemanaChange: (planEjId: number, semana: number, field: "dosis" | "rpe" | "notas", value: string) => void
  onCategoriaChange: (planEjId: number, categoria: string) => void
  onNotasProfesorChange: (planEjId: number, value: string) => void
  onSeriesChange: (planEjId: number, series: number) => void
  onTipoBloqueChange: (planEjId: number, tipo: TipoBloque | null) => void
  onPendingChange: (pending: PendingEjercicio[]) => void
  onOrderChange: (planEjId: number, orden: number) => void
  onDeleteEj: (planEjId: number) => void
  onReplaceEj: (planEjId: number) => void
  onOpenLibrary: () => void
  canMoveUp: boolean
  canMoveDown: boolean
  onMoveUp: () => void
  onMoveDown: () => void
  onDuplicate: () => void
  duplicating: boolean
}

export function DayBlock({
  dia, planId, localData, pending, isActive, onActivate, onDeleted,
  onSemanaChange, onCategoriaChange, onNotasProfesorChange, onSeriesChange, onTipoBloqueChange, onPendingChange, onOrderChange, onDeleteEj, onReplaceEj, onOpenLibrary,
  canMoveUp, canMoveDown, onMoveUp, onMoveDown, onDuplicate, duplicating,
}: DayBlockProps) {
  const queryClient = useQueryClient()
  const [collapsed, setCollapsed] = useState(true)
  const [editingName, setEditingName] = useState(false)
  const [nombre, setNombre] = useState(dia.nombre)
  const [savingName, setSavingName] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  // Orden local de ejercicios guardados (permite DnD)
  const [orderedEjs, setOrderedEjs] = useState<PlanEjercicio[]>(() =>
    [...dia.ejercicios].sort((a, b) => a.orden - b.orden)
  )

  // Sincronizar cuando cambian los ejercicios desde el servidor
  useEffect(() => {
    setOrderedEjs((prev) => {
      const prevIds = new Set(prev.map((e) => e.id))
      const incoming = dia.ejercicios
      // Mantener orden actual, quitar eliminados, agregar nuevos al final
      const kept = prev.filter((e) => incoming.find((i) => i.id === e.id))
      const added = incoming
        .filter((e) => !prevIds.has(e.id))
        .sort((a, b) => a.orden - b.orden)
      // Actualizar datos (dosis/rpe pueden haber cambiado en server)
      const updated = [...kept, ...added].map(
        (e) => incoming.find((i) => i.id === e.id) ?? e
      )
      return updated
    })
  }, [dia.ejercicios])

  const tipoGuardado = (ej: PlanEjercicio): TipoBloque | null => {
    const local = localData[ej.id]
    if (local) return local.tipo_bloque ?? null
    return ej.tipo_bloque ?? (ej.es_aerobico ? "aerobico" : null)
  }
  const esAerobicoGuardado = (ej: PlanEjercicio) => tipoGuardado(ej) !== null

  // Elegir un orden ocupado intercambia los ejercicios, salvo bloque → bloque:
  // ahí comparten el orden y forman un bloque (una dosificación, un tilde del alumno).
  const handleOrdenChange = (planEjId: number, orden: number) => {
    const actual = orderedEjs.find((ej) => ej.id === planEjId)
    if (!actual || actual.orden === orden) return
    const ocupantes = orderedEjs.filter((ej) =>
      ej.id !== planEjId && !esActivador(localData[ej.id]?.categoria ?? ej.categoria) && ej.orden === orden
    )
    const uneBloque = esAerobicoGuardado(actual) && ocupantes.some(esAerobicoGuardado)
    const intercambiado = uneBloque ? undefined : ocupantes[0]
    // Al sumarse a un bloque existente toma su tipo: un bloque tiene un solo tipo.
    const tipoDestino = uneBloque ? tipoGuardado(ocupantes.find(esAerobicoGuardado)!) : null
    if (tipoDestino && tipoDestino !== tipoGuardado(actual)) onTipoBloqueChange(planEjId, tipoDestino)

    setOrderedEjs((prev) => prev
      .map((ej) => {
        if (ej.id === planEjId) return { ...ej, orden }
        if (ej.id === intercambiado?.id) return { ...ej, orden: actual.orden }
        return ej
      })
      .sort((a, b) => a.orden - b.orden)
    )
    onOrderChange(planEjId, orden)
    if (intercambiado) onOrderChange(intercambiado.id, actual.orden)
  }

  const refetch = () => queryClient.invalidateQueries({ queryKey: queryKeys.planificacionById(planId) })

  useEffect(() => {
    if (!isActive) setCollapsed(true)
  }, [isActive])

  useEffect(() => {
    const handler = (e: Event) => {
      const { dayId, ejercicio } = (e as CustomEvent).detail
      if (dayId !== dia.id) return
      const newPending: PendingEjercicio = {
        tempId: `tmp-${Date.now()}-${Math.random()}`,
        ejercicio,
        categoria: "",
        notas_profesor: "",
        series: 3,
        tipo_bloque: null,
        dosis: {},
        rpe: {},
        notas: {},
        orden: Math.min(9, dia.ejercicios.length + pending.length),
      }
      onPendingChange([...pending, newPending])
      setCollapsed(false)
    }
    window.addEventListener("add-exercise-to-day", handler)
    return () => window.removeEventListener("add-exercise-to-day", handler)
  }, [dia.id, pending, onPendingChange])

  const saveName = async () => {
    if (!nombre.trim() || nombre === dia.nombre) { setEditingName(false); return }
    setSavingName(true)
    try {
      await axios.put(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/dias/${dia.id}`, {
        nombre: nombre.trim(), orden: dia.orden,
      })
      await refetch()
    } catch (err) { console.error(err) }
    finally { setSavingName(false); setEditingName(false) }
  }

  const handleDeleteDia = () => setConfirmDeleteOpen(true)

  const confirmDeleteDia = () => {
    setConfirmDeleteOpen(false)

    // Optimistic: sacar el día del cache inmediatamente
    queryClient.setQueryData<Planificacion>(queryKeys.planificacionById(planId), (old) => {
      if (!old) return old
      return {
        ...old,
        hojas: old.hojas.map((h) => {
          if (!h.dias.some((d) => d.id === dia.id)) return h
          const diasFiltrados = h.dias.filter((d) => d.id !== dia.id)
          const diasReordenados = diasFiltrados.map((d, index) => ({
            ...d,
            numero_dia: index + 1,
            orden: index,
          }))
          return { ...h, dias: diasReordenados }
        }),
      }
    })
    onDeleted()

    // DELETE en background
    axios.delete(`${process.env.NEXT_PUBLIC_URL_BACKEND}/planificaciones/dias/${dia.id}`)
      .catch((err) => {
        console.error(err)
        // Revertir si falla
        queryClient.invalidateQueries({ queryKey: queryKeys.planificacionById(planId) })
      })
  }

  const handleDeleteSaved = (planEjId: number) => {
    setOrderedEjs((prev) => prev.filter((e) => e.id !== planEjId))
    onDeleteEj(planEjId)
  }

  const setPendingField = (tempId: string | string[], field: "categoria" | "dosis" | "rpe" | "notas_profesor" | "notas_semana" | "series" | "orden", semana: number | null, value: string) => {
    // Acepta varios ids: la dosificación de un bloque se escribe en todos sus ejercicios de una vez.
    const ids = new Set(Array.isArray(tempId) ? tempId : [tempId])
    if (field === "series") {
      const n = Math.max(1, Math.min(8, parseInt(value) || 3))
      onPendingChange(pending.map((p) => (ids.has(p.tempId) ? { ...p, series: n } : p)))
      return
    }
    if (field === "categoria") {
      onPendingChange(pending.map((p) => (ids.has(p.tempId) ? { ...p, categoria: value } : p)))
      return
    }
    if (field === "orden") {
      const orden = Math.max(0, Math.min(9, Number(value) - 1))
      onPendingChange(pending.map((p) => (ids.has(p.tempId) ? { ...p, orden } : p)))
      return
    }
    onPendingChange(pending.map((p) => {
      if (!ids.has(p.tempId)) return p
      if (field === "notas_profesor") return { ...p, notas_profesor: value }
      if (field === "dosis" && semana !== null) {
        const newDosis = { ...p.dosis }
        if (semana % 2 === 1) {
          for (let s = semana; s <= 5; s += 2) {
            newDosis[s] = value
            newDosis[s + 1] = ""
          }
        } else {
          newDosis[semana] = value
        }
        return { ...p, dosis: newDosis }
      }
      if (field === "rpe" && semana !== null) {
        const baseRpe = parseInt(value)
        const newRpe = { ...p.rpe }
        if (semana % 2 === 1 && !isNaN(baseRpe)) {
          let step = 0
          for (let s = semana; s <= 5; s += 2) {
            newRpe[s] = String(Math.min(baseRpe + step, 10))
            newRpe[s + 1] = ""
            step++
          }
        } else {
          newRpe[semana] = value
          if (semana % 2 === 1) newRpe[semana + 1] = ""
        }
        return { ...p, rpe: newRpe }
      }
      if (field === "notas_semana" && semana !== null) {
        const newNotas = { ...p.notas }
        newNotas[semana] = value
        return { ...p, notas: newNotas }
      }
      return p
    }))
  }

  const removePending = (tempId: string) => onPendingChange(pending.filter((p) => p.tempId !== tempId))

  const setPendingOrden = (tempId: string, orden: number) => {
    const actual = pending.find((p) => p.tempId === tempId)
    if (!actual || actual.orden === orden) return
    const pendingOcupante = pending.find((p) => p.tempId !== tempId && p.orden === orden)
    const savedOcupante = orderedEjs.find((ej) =>
      !esActivador(localData[ej.id]?.categoria ?? ej.categoria) && ej.orden === orden
    )
    const pendingEnBloque = pending.find((p) => p.tempId !== tempId && !esActivador(p.categoria) && p.orden === orden && p.tipo_bloque !== null)
    const savedEnBloque = orderedEjs.find((ej) => !esActivador(localData[ej.id]?.categoria ?? ej.categoria) && ej.orden === orden && esAerobicoGuardado(ej))
    const uneBloque = actual.tipo_bloque !== null && (!!pendingEnBloque || !!savedEnBloque)
    const pendingIntercambiado = uneBloque ? undefined : pendingOcupante
    const savedIntercambiado = uneBloque ? undefined : savedOcupante
    // Al sumarse a un bloque existente toma su tipo.
    const tipoDestino = uneBloque ? (pendingEnBloque?.tipo_bloque ?? (savedEnBloque ? tipoGuardado(savedEnBloque) : null)) : null

    onPendingChange(pending.map((p) => {
      if (p.tempId === tempId) return { ...p, orden, tipo_bloque: tipoDestino ?? p.tipo_bloque }
      if (p.tempId === pendingIntercambiado?.tempId) return { ...p, orden: actual.orden }
      return p
    }))
    if (savedIntercambiado) handleOrdenChange(savedIntercambiado.id, actual.orden)
  }

  const totalCount = dia.ejercicios.length + pending.length

  const displayEjs = [...orderedEjs].sort((a, b) => {
    const aActivador = esActivador(localData[a.id]?.categoria ?? a.categoria)
    const bActivador = esActivador(localData[b.id]?.categoria ?? b.categoria)
    if (aActivador !== bActivador) return aActivador ? -1 : 1
    return a.orden - b.orden
  })

  // Renumera 1, 2, 3...; los ejercicios de bloque que comparten orden reciben el mismo número.
  const normalizarOrden = () => {
    const numeroPorBloque = new Map<number, number>()
    let siguiente = 0
    const numerar = (orden: number, aerobico: boolean) => {
      if (!aerobico) return siguiente++
      if (!numeroPorBloque.has(orden)) numeroPorBloque.set(orden, siguiente++)
      return numeroPorBloque.get(orden)!
    }

    const regulares = displayEjs.filter((ej) => !esActivador(localData[ej.id]?.categoria ?? ej.categoria))
    const nuevoOrden = new Map(regulares.map((ej) => [ej.id, numerar(ej.orden, esAerobicoGuardado(ej))]))
    setOrderedEjs((prev) => prev.map((ej) => ({ ...ej, orden: nuevoOrden.get(ej.id) ?? ej.orden })))
    regulares.forEach((ej) => {
      const orden = nuevoOrden.get(ej.id)!
      if (ej.orden !== orden) onOrderChange(ej.id, orden)
    })

    const pendientesRegulares = pending.filter((p) => !esActivador(p.categoria))
    if (pendientesRegulares.length > 0) {
      const pendingOrden = new Map(pendientesRegulares.map((p) => [p.tempId, numerar(p.orden, p.tipo_bloque !== null)]))
      onPendingChange(pending.map((p) => ({ ...p, orden: pendingOrden.get(p.tempId) ?? p.orden })))
    }
  }

  const orderOptions: OrderOption[] = Array.from({ length: 10 }, (_, orden) => {
    const nombres = [
      ...orderedEjs.filter((ej) => !esActivador(localData[ej.id]?.categoria ?? ej.categoria) && ej.orden === orden).map((ej) => ej.ejercicios.nombre),
      ...pending.filter((p) => !esActivador(p.categoria) && p.orden === orden).map((p) => p.ejercicio.nombre),
    ]
    return { orden, label: nombres.length ? `${orden + 1} - ${nombres.join(", ")}` : `${orden + 1} - Sin asignar` }
  })

  // ── Filas de la tabla: guardadas + pendientes, ordenadas juntas por orden ────────
  // Los ejercicios de un bloque (mismo orden y mismo tipo) quedan contiguos y comparten
  // la celda de dosificación: se escribe una sola vez para todo el bloque.
  type Fila = { kind: "saved"; key: string; ej: PlanEjercicio } | { kind: "pending"; key: string; p: PendingEjercicio }
  const filaCategoria = (f: Fila) => (f.kind === "saved" ? (localData[f.ej.id]?.categoria ?? f.ej.categoria) : f.p.categoria)
  const filaOrden = (f: Fila) => (f.kind === "saved" ? f.ej.orden : f.p.orden)
  const filaTipo = (f: Fila): TipoBloque | null => (f.kind === "saved" ? tipoGuardado(f.ej) : f.p.tipo_bloque)

  const filas: Fila[] = [
    ...displayEjs.map((ej): Fila => ({ kind: "saved", key: `ej-${ej.id}`, ej })),
    ...pending.map((p): Fila => ({ kind: "pending", key: p.tempId, p })),
  ].sort((a, b) => {
    const aAct = esActivador(filaCategoria(a))
    const bAct = esActivador(filaCategoria(b))
    if (aAct !== bAct) return aAct ? -1 : 1
    return filaOrden(a) - filaOrden(b)
  })

  const bloqueDeFila: { lider: boolean; miembros: Fila[] }[] = []
  for (let i = 0; i < filas.length; ) {
    const f = filas[i]
    const tipo = filaTipo(f)
    let j = i + 1
    if (tipo && !esActivador(filaCategoria(f))) {
      while (
        j < filas.length &&
        !esActivador(filaCategoria(filas[j])) &&
        filaTipo(filas[j]) === tipo &&
        filaOrden(filas[j]) === filaOrden(f)
      ) j++
    }
    const miembros = filas.slice(i, j)
    miembros.forEach((_, k) => bloqueDeFila.push({ lider: k === 0, miembros }))
    i = j
  }

  // Dosis ya usadas en bloques de este día: se ofrecen como sugerencias al escribir.
  const dosisListId = `dosis-bloque-${dia.id}`
  const dosisSugeridas = (() => {
    const set = new Set<string>()
    filas.forEach((f) => {
      if (!filaTipo(f)) return
      if (f.kind === "saved") Object.values(localData[f.ej.id]?.semanas ?? {}).forEach((sem) => sem.dosis && set.add(sem.dosis))
      else Object.values(f.p.dosis).forEach((d) => d && set.add(d))
    })
    return [...set].slice(0, 30)
  })()

  // Escribe dosis/RPE en todos los ejercicios del bloque (guardados y pendientes).
  const cambiarSemanaBloque = (miembros: Fila[], semana: number, field: "dosis" | "rpe" | "notas", value: string) => {
    miembros.forEach((m) => { if (m.kind === "saved") onSemanaChange(m.ej.id, semana, field, value) })
    const ids = miembros.flatMap((m) => (m.kind === "pending" ? [m.p.tempId] : []))
    if (ids.length > 0) setPendingField(ids, field === "notas" ? "notas_semana" : field, semana, value)
  }

  // Elegir un tipo lo aplica a todo el bloque (mismo orden y ya en bloque): un bloque tiene un solo tipo.
  const cambiarTipo = (fila: Fila, tipo: TipoBloque | null) => {
    const orden = filaOrden(fila)
    const companeros = tipo === null ? [] : filas.filter((x) =>
      x !== fila && !esActivador(filaCategoria(x)) && filaOrden(x) === orden && filaTipo(x) !== null
    )
    const objetivo = [fila, ...companeros]
    objetivo.forEach((x) => { if (x.kind === "saved") onTipoBloqueChange(x.ej.id, tipo) })
    const ids = new Set(objetivo.flatMap((x) => (x.kind === "pending" ? [x.p.tempId] : [])))
    if (ids.size > 0) onPendingChange(pending.map((p) => (ids.has(p.tempId) ? { ...p, tipo_bloque: tipo } : p)))
  }

  return (
    <>
    <div className="rounded-xl border bg-card overflow-hidden">
      {/* Header */}
      <div
        className={`flex items-center gap-2 px-4 py-3 border-b cursor-pointer transition-colors ${
          isActive ? "bg-[var(--primary-color)]/8" : "bg-muted/50 hover:bg-muted/80"
        }`}
        onClick={() => { if (isActive) { setCollapsed((v) => !v) } else { onActivate(); setCollapsed(false) } }}
      >
        <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />

        {editingName ? (
          <div className="flex items-center gap-2 flex-1" onClick={(e) => e.stopPropagation()}>
            <Input autoFocus value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") saveName(); if (e.key === "Escape") setEditingName(false) }}
              className="h-7 text-sm font-medium max-w-xs" />
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={saveName} disabled={savingName}>
              {savingName ? <Loader2 className="h-3 w-3 animate-spin" /> : "✓"}
            </Button>
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => { setNombre(dia.nombre); setEditingName(false) }}>✕</Button>
          </div>
        ) : (
          <span className={`flex-1 text-sm font-semibold ${isActive ? "text-[var(--primary-color)]" : ""}`}>
            DÍA {dia.numero_dia} — {dia.nombre}
            {isActive && <span className="ml-2 text-[10px] font-normal opacity-60">activo</span>}
          </span>
        )}

        <div className="flex items-center gap-1 ml-auto" onClick={(e) => e.stopPropagation()}>
          <span className="text-xs text-muted-foreground">{totalCount} ejerc.</span>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0 text-muted-foreground"
            onClick={normalizarOrden}
            title="Normalizar orden (1, 2, 3...)"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0 text-muted-foreground"
            onClick={onMoveUp}
            disabled={!canMoveUp}
            title="Mover día arriba"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0 text-muted-foreground"
            onClick={onMoveDown}
            disabled={!canMoveDown}
            title="Mover día abajo"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground"
            onClick={() => { setNombre(dia.nombre); setEditingName(true) }}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground"
            onClick={onDuplicate} disabled={duplicating} title="Duplicar día">
            {duplicating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
          </Button>
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setCollapsed((v) => !v)}>
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </Button>
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive"
            onClick={handleDeleteDia}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${collapsed ? "[grid-template-rows:0fr]" : "[grid-template-rows:1fr]"}`}>
        <div className="overflow-hidden min-h-0">
          <div className="overflow-x-auto">
            {/* table-fixed + anchos porcentuales: las columnas reparten el ancho
                disponible en vez de quedar clavadas y dejar hueco a la derecha. */}
            <datalist id={dosisListId}>
              {dosisSugeridas.map((d) => <option key={d} value={d} />)}
            </datalist>
            <table className="w-full table-fixed text-xs min-w-[940px]">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="px-1 py-2 w-[68px]" />
                  <th className="px-3 py-2 text-left font-medium text-muted-foreground w-[25%]">Ejercicio</th>
                  <th className="px-1 py-2 text-center font-medium text-muted-foreground w-[60px]">Orden</th>
                  <th className="px-1 py-2 text-center font-medium text-muted-foreground w-[108px]" title="Tipo de bloque: los ejercicios con el mismo orden y tipo comparten una sola dosificación">Bloque</th>
                  <th className="px-2 py-2 text-center font-medium text-muted-foreground w-[68px]">Series</th>
                  {PARES_SEMANAS.map(([impar, par]) => (
                    <th key={impar} className="px-2 py-2 text-center font-medium text-muted-foreground">
                      Semanas {impar} y {par}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                    {totalCount === 0 && (
                      <tr>
                        <td colSpan={8}className="px-3 py-6 text-center text-muted-foreground">
                          {isActive ? "Hacé click en un ejercicio del panel para agregarlo." : "Seleccioná este día."}
                        </td>
                      </tr>
                    )}

                    {filas.map((f, idx) => {
                      const info = bloqueDeFila[idx]
                      const enBloque = info.miembros.length >= 2
                      const tipo = filaTipo(f)
                      const bloque = enBloque ? { lider: info.lider, span: info.miembros.length, miembros: info.miembros } : null
                      const nombreBloque = tipo ? `Bloque ${tipoBloqueLabel(tipo)}` : ""
                      if (f.kind === "saved") {
                        return (
                          <ExerciseRow
                            key={f.key}
                            ej={f.ej}
                            localData={localData}
                            onSemanaChange={onSemanaChange}
                            onCategoriaChange={onCategoriaChange}
                            onNotasProfesorChange={onNotasProfesorChange}
                            onSeriesChange={onSeriesChange}
                            tipo={tipo}
                            onTipoChange={(t) => cambiarTipo(f, t)}
                            onDelete={handleDeleteSaved}
                            onReplace={onReplaceEj}
                            onOrdenChange={handleOrdenChange}
                            orderOptions={orderOptions}
                            showOrder={!esActivador(filaCategoria(f))}
                            bloque={bloque}
                            nombreBloque={nombreBloque}
                            onSemanaBloque={(semana, field, value) => cambiarSemanaBloque(info.miembros, semana, field, value)}
                            dosisListId={dosisListId}
                          />
                        )
                      }
                      const p = f.p
                      return (
                      <tr key={f.key} className="border-l-2 border-l-[var(--primary-color)] bg-[var(--primary-color)]/[0.13] hover:bg-[var(--primary-color)]/[0.22] transition-colors animate-in fade-in slide-in-from-top-2 duration-200" style={CATEGORIA_ROW_STYLE[p.categoria]}>
                        {/* Sin reordenar hasta que se guarde: solo el tacho, alineado
                            con la columna de acciones de las filas guardadas. */}
                        <td className="px-1 py-1.5">
                          <div className="flex items-center w-full">
                            {/* Hueco del ancho de las flechas. */}
                            <div className="w-7 md:w-6 shrink-0" />
                            <div className="flex-1" />
                            <Button size="sm" variant="ghost" className="h-7 w-7 md:h-6 md:w-6 p-0 text-destructive hover:text-destructive"
                              onClick={() => removePending(p.tempId)}
                              title="Quitar ejercicio">
                              <Trash2 className="h-3.5 w-3.5 md:h-3 md:w-3" />
                            </Button>
                            <div className="flex-1" />
                          </div>
                        </td>
                        <td className="px-3 py-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {p.ejercicio.video_url && (
                              <a href={p.ejercicio.video_url} target="_blank" rel="noopener noreferrer"
                                className="text-red-500 hover:text-red-600 shrink-0">
                                <Youtube className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <span className={NOMBRE_EJ_CLASS}title={p.ejercicio.nombre}>{p.ejercicio.nombre}</span>
                            {enBloque && tipo && <BloqueBadge tipo={tipo} />}
                          </div>
                        </td>
                        <td className="px-1 py-1.5 text-center">
                          {esActivador(p.categoria) ? <span className="text-muted-foreground">—</span> : (
                            <OrderSelect orden={p.orden} onOrdenChange={(v) => setPendingOrden(p.tempId, v)} options={orderOptions} />
                          )}
                        </td>
                        <td className="px-1 py-1.5 text-center">
                          {esActivador(p.categoria) ? <span className="text-muted-foreground">—</span> : (
                            <TipoBloqueSelect tipo={p.tipo_bloque} onChange={(t) => cambiarTipo(f, t)} />
                          )}
                        </td>
                        <td className="px-1 py-1.5 text-center">
                          <SeriesSelect
                            series={p.series ?? 3}
                            categoria={p.categoria}
                            onSeriesChange={(v) => setPendingField(p.tempId, "series", null, String(v))}
                            onCategoriaChange={(v) => setPendingField(p.tempId, "categoria", null, v)}
                          />
                        </td>
                        {(!bloque || bloque.lider) && (
                          <DosisCells
                            getDosis={(s) => p.dosis[s] ?? ""}
                            getRpe={(s) => p.rpe[s] ?? ""}
                            onChange={(s, field, value) => (bloque
                              ? cambiarSemanaBloque(bloque.miembros, s, field, value)
                              : setPendingField(p.tempId, field === "notas" ? "notas_semana" : field, s, value))}
                            nombre={bloque ? nombreBloque : p.ejercicio.nombre}
                            rowSpan={bloque?.span}
                            listId={bloque ? dosisListId : undefined}
                          />
                        )}
                      </tr>
                      )
                    })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Botón Agregar — siempre visible */}
      <div className="px-4 py-2.5 border-t bg-muted/20">
        <Button
          size="sm"
          variant="ghost"
          className="gap-1.5 text-xs text-[var(--primary-color)] hover:bg-[var(--primary-color)]/10 hover:text-[var(--primary-color)]"
          onClick={(e) => {
            e.stopPropagation()
            onActivate()
            setCollapsed(false)
            onOpenLibrary()
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Agregar ejercicio
        </Button>
      </div>
    </div>

    <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Eliminar día</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          ¿Seguro que querés eliminar <span className="font-medium text-foreground">{dia.nombre}</span>? Se borrarán todos sus ejercicios.
        </p>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>Cancelar</Button>
          <Button variant="destructive" onClick={confirmDeleteDia}>Eliminar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  )
}

function ExerciseRow({
  ej, localData, onSemanaChange, onCategoriaChange, onNotasProfesorChange, onSeriesChange, tipo, onTipoChange, onDelete, onReplace,
  onOrdenChange, orderOptions, showOrder, bloque, nombreBloque, onSemanaBloque, dosisListId,
}: {
  ej: PlanEjercicio
  localData: Record<number, EjercicioLocal>
  onSemanaChange: (planEjId: number, semana: number, field: "dosis" | "rpe" | "notas", value: string) => void
  onCategoriaChange: (planEjId: number, categoria: string) => void
  onNotasProfesorChange: (planEjId: number, value: string) => void
  onSeriesChange: (planEjId: number, series: number) => void
  tipo: TipoBloque | null
  onTipoChange: (tipo: TipoBloque | null) => void
  onDelete: (planEjId: number) => void
  onReplace: (planEjId: number) => void
  onOrdenChange: (planEjId: number, orden: number) => void
  orderOptions: OrderOption[]
  showOrder: boolean
  /** Presente cuando el ejercicio está en un bloque de 2+: solo el líder muestra la dosificación. */
  bloque: { lider: boolean; span: number } | null
  nombreBloque: string
  onSemanaBloque: (semana: number, field: "dosis" | "rpe" | "notas", value: string) => void
  dosisListId: string
}) {
  const local = localData[ej.id]
  const categoria = local?.categoria ?? ej.categoria

  return (
    // El verde va por clase: el inline style de ACTIVADOR lo pisa y conserva su color.
    <tr className="bg-[var(--primary-color)]/[0.13] hover:bg-[var(--primary-color)]/[0.22] transition-colors" style={CATEGORIA_ROW_STYLE[categoria]}>
      <td className="px-1 py-1.5">
        <div className="flex items-center w-full">
          <div className="flex-1" />
          <div className="flex shrink-0">
            <Button size="sm" variant="ghost" className="h-7 w-7 md:h-6 md:w-6 p-0 text-muted-foreground hover:text-foreground"
              onClick={() => onReplace(ej.id)}
              title="Reemplazar ejercicio">
              <Pencil className="h-3.5 w-3.5 md:h-3 md:w-3" />
            </Button>
            <Button size="sm" variant="ghost" className="h-7 w-7 md:h-6 md:w-6 p-0 text-destructive hover:text-destructive"
              onClick={() => onDelete(ej.id)}
              title="Eliminar ejercicio">
              <Trash2 className="h-3.5 w-3.5 md:h-3 md:w-3" />
            </Button>
          </div>
          <div className="flex-1" />
        </div>
      </td>
      <td className="px-3 py-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {ej.ejercicios.video_url && (
            <a href={ej.ejercicios.video_url} target="_blank" rel="noopener noreferrer"
              className="text-red-500 hover:text-red-600 shrink-0">
              <Youtube className="h-3.5 w-3.5" />
            </a>
          )}
          <span className={NOMBRE_EJ_CLASS}title={ej.ejercicios.nombre}>{ej.ejercicios.nombre}</span>
          {bloque && tipo && <BloqueBadge tipo={tipo} />}
        </div>
      </td>
      <td className="px-1 py-1.5 text-center">
        {showOrder ? (
          <OrderSelect orden={ej.orden} onOrdenChange={(orden) => onOrdenChange(ej.id, orden)} options={orderOptions} />
        ) : <span className="text-muted-foreground">—</span>}
      </td>
      <td className="px-1 py-1.5 text-center">
        {showOrder ? (
          <TipoBloqueSelect tipo={tipo} onChange={onTipoChange} />
        ) : <span className="text-muted-foreground">—</span>}
      </td>
      <td className="px-1 py-1.5 text-center">
        <SeriesSelect
          series={local?.series ?? ej.series ?? 3}
          categoria={categoria}
          onSeriesChange={(v) => onSeriesChange(ej.id, v)}
          onCategoriaChange={(v) => onCategoriaChange(ej.id, v)}
        />
      </td>
      {(!bloque || bloque.lider) && (
        <DosisCells
          getDosis={(s) => local?.semanas?.[s]?.dosis ?? ""}
          getRpe={(s) => local?.semanas?.[s]?.rpe ?? ""}
          onChange={(s, field, value) => (bloque ? onSemanaBloque(s, field, value) : onSemanaChange(ej.id, s, field, value))}
          nombre={bloque ? nombreBloque : ej.ejercicios.nombre}
          rowSpan={bloque?.span}
          listId={bloque ? dosisListId : undefined}
        />
      )}
    </tr>
  )
}

// Las 3 celdas de semanas (1-2, 3-4, 5-6): dosis + RPE, se escriben en la impar.
// En un bloque, el líder ocupa todas las filas del bloque.
function DosisCells({
  getDosis, getRpe, onChange, nombre, rowSpan, listId,
}: {
  getDosis: (semana: number) => string
  getRpe: (semana: number) => string
  onChange: (semana: number, field: "dosis" | "rpe" | "notas", value: string) => void
  nombre: string
  rowSpan?: number
  listId?: string
}) {
  return (
    <>
      {PARES_SEMANAS.map(([impar, par]) => {
        // Planes viejos pueden tener la semana par con un valor propio: se avisa, y editar la celda los iguala.
        const dosisPar = getDosis(par)
        const rpePar = getRpe(par)
        const distinto = [
          dosisPar && dosisPar !== getDosis(impar) ? dosisPar : "",
          rpePar && rpePar !== getRpe(impar) ? `RPE ${rpePar}` : "",
        ].filter(Boolean).join(" · ")
        return (
          <td key={impar} rowSpan={rowSpan} className="px-1 py-1 align-middle">
            <div className="flex gap-1">
              <Input
                value={getDosis(impar)}
                onChange={(e) => onChange(impar, "dosis", e.target.value)}
                placeholder="Dosis"
                list={listId}
                className={DOSIS_INPUT_CLASS}
              />
              <RpeSelect
                value={getRpe(impar)}
                onChange={(v) => onChange(impar, "rpe", v)}
                exerciseName={nombre}
              />
            </div>
            {distinto && (
              <p className="mt-0.5 text-center text-[10px] text-orange-600 dark:text-orange-400">
                Sem. {par}: {distinto}
              </p>
            )}
          </td>
        )
      })}
    </>
  )
}

function SeriesSelect({
  series, categoria, onSeriesChange, onCategoriaChange,
}: {
  series: number
  categoria: string
  onSeriesChange: (v: number) => void
  onCategoriaChange: (v: string) => void
}) {
  const isActivador = categoria === "ACTIVADOR"
  const value = isActivador ? "ACTIVADOR" : String(series)

  return (
    <Select
      value={value}
      onValueChange={(v) => {
        if (v === "ACTIVADOR") {
          onCategoriaChange("ACTIVADOR")
        } else {
          if (isActivador) onCategoriaChange("")
          onSeriesChange(Number(v))
        }
      }}
    >
      <SelectTrigger className={`${SERIES_SELECT_CLASS} ${isActivador ? "font-bold" : ""}`}>
        <SelectValue>{isActivador ? "ACT" : series}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ACTIVADOR">ACTIVADOR</SelectItem>
        <SelectSeparator />
        {[1,2, 3, 4].map((n) => (
          <SelectItem key={n} value={String(n)}>{n}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// Ejercicio que comparte orden y tipo con otros: forman un bloque, el alumno lo tilda de una vez.
function BloqueBadge({ tipo }: { tipo: TipoBloque }) {
  return (
    <span className="shrink-0 rounded-sm bg-sky-500/15 px-1 text-[10px] font-semibold uppercase text-sky-600 dark:text-sky-400" title={`Bloque ${tipoBloqueLabel(tipo)}: una sola dosificación y el alumno lo marca de una vez`}>
      {tipoBloqueLabel(tipo)}
    </span>
  )
}

function TipoBloqueSelect({ tipo, onChange }: { tipo: TipoBloque | null; onChange: (tipo: TipoBloque | null) => void }) {
  return (
    <Select value={tipo ?? "none"} onValueChange={(v) => onChange(v === "none" ? null : (v as TipoBloque))}>
      <SelectTrigger className="h-7 w-[92px] text-xs px-2 mx-auto">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none"><span className="text-muted-foreground">—</span></SelectItem>
        {TIPOS_BLOQUE.map((t) => (
          <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function OrderSelect({ orden, onOrdenChange, options }: { orden: number; onOrdenChange: (orden: number) => void; options: OrderOption[] }) {
  const value = String(Math.max(1, Math.min(10, orden + 1)))

  return (
    <Select value={value} onValueChange={(v) => onOrdenChange(Number(v) - 1)}>
      <SelectTrigger className="h-7 w-12 text-xs px-1 mx-auto">
        {/* Solo el número; la lista desplegada sigue mostrando los nombres. */}
        <SelectValue>{value}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.orden} value={String(option.orden + 1)}>{option.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function RpeSelect({ value, onChange, exerciseName }: { value: string; onChange: (v: string) => void; exerciseName: string }) {
  return (
    <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? "" : v)}>
      <SelectTrigger className={RPE_SELECT_CLASS}>
        <SelectValue placeholder="-" />
      </SelectTrigger>
      <SelectContent>
        <div className="px-2 py-1.5 text-[10px] font-medium text-muted-foreground border-b mb-1 truncate max-w-[180px]">
          RPE — {exerciseName}
        </div>
        <SelectItem value="none"><span className="text-muted-foreground">—</span></SelectItem>
        {Array.from({ length: 5 }, (_, i) => i + 6).map((n) => (
          <SelectItem key={n} value={n.toString()}>{n}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

