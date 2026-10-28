"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Trash2, Youtube, ChevronDown, ChevronUp, Loader2, GripVertical, Pencil, Plus, ArrowUp, ArrowDown, Copy, ListOrdered } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import axios from "axios"
import { useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/lib/query-keys"
import type { Planificacion } from "@/types/planificaciones"
import { CATEGORIA_ROW_STYLE } from "@/types/planificaciones"
import type { PlanDia, PlanEjercicio } from "@/types/planificaciones"
import type { EjercicioLocal, PendingEjercicio } from "./plan-builder"

const SEMANAS = [1, 2, 3, 4, 5, 6]

const DOSIS_INPUT_CLASS = "h-7 text-xs text-center px-1 placeholder:text-gray-300 min-w-[60px] flex-1"
const SERIES_SELECT_CLASS = "h-7 w-14 text-xs px-1 shrink-0 mx-auto"
const RPE_SELECT_CLASS = "h-7 w-10 text-xs px-1 shrink-0"
type OrderOption = { orden: number; label: string }
const esActivador = (categoria: string | null | undefined) => categoria === "ACTIVADOR"

// Nombres de más de 2 palabras colapsan a 2 renglones — solo en mobile (<md).
// La tabla es table-fixed con min-w-[1150px]: la columna mide ~195px fijos aunque el
// viewport sea chico, así que el nombre entra en una línea y line-clamp no cortaría nada.
// El max-w mobile fuerza el wrap; en md+ se libera y vuelve a una sola línea truncada.
const nombreEjClass = (nombre: string) =>
  nombre.trim().split(/\s+/).length > 2
    ? "font-medium min-w-0 flex-1 max-w-[110px] line-clamp-2 leading-tight break-words md:max-w-none md:line-clamp-none md:block md:truncate"
    : "font-medium block min-w-0 flex-1 truncate"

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
  onEsAerobicoChange: (planEjId: number, es_aerobico: boolean) => void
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
  onSemanaChange, onCategoriaChange, onNotasProfesorChange, onSeriesChange, onEsAerobicoChange, onPendingChange, onOrderChange, onDeleteEj, onReplaceEj, onOpenLibrary,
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

  const esAerobicoGuardado = (ej: PlanEjercicio) => localData[ej.id]?.es_aerobico ?? ej.es_aerobico ?? false

  // Elegir un orden ocupado intercambia los ejercicios, salvo aeróbico → aeróbico:
  // ahí comparten el orden y forman un bloque que el alumno tilda de una sola vez.
  const handleOrdenChange = (planEjId: number, orden: number) => {
    const actual = orderedEjs.find((ej) => ej.id === planEjId)
    if (!actual || actual.orden === orden) return
    const ocupantes = orderedEjs.filter((ej) =>
      ej.id !== planEjId && !esActivador(localData[ej.id]?.categoria ?? ej.categoria) && ej.orden === orden
    )
    const uneBloque = esAerobicoGuardado(actual) && ocupantes.some(esAerobicoGuardado)
    const intercambiado = uneBloque ? undefined : ocupantes[0]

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
        es_aerobico: false,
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

  const setPendingField = (tempId: string, field: "categoria" | "dosis" | "rpe" | "notas_profesor" | "notas_semana" | "series" | "orden", semana: number | null, value: string) => {
    if (field === "series") {
      const n = Math.max(1, Math.min(8, parseInt(value) || 3))
      onPendingChange(pending.map((p) => (p.tempId === tempId ? { ...p, series: n } : p)))
      return
    }
    if (field === "categoria") {
      onPendingChange(pending.map((p) => (p.tempId === tempId ? { ...p, categoria: value } : p)))
      return
    }
    if (field === "orden") {
      const orden = Math.max(0, Math.min(9, Number(value) - 1))
      onPendingChange(pending.map((p) => (p.tempId === tempId ? { ...p, orden } : p)))
      return
    }
    onPendingChange(pending.map((p) => {
      if (p.tempId !== tempId) return p
      if (field === "notas_profesor") return { ...p, notas_profesor: value }
      if (field === "dosis" && semana !== null) {
        const newDosis = { ...p.dosis }
        if (semana % 2 === 1) {
          for (let s = semana; s <= 5; s += 2) newDosis[s] = value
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
            step++
          }
        } else {
          newRpe[semana] = value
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

  const setPendingEsAerobico = (tempId: string, es_aerobico: boolean) => {
    onPendingChange(pending.map((p) => (p.tempId === tempId ? { ...p, es_aerobico } : p)))
  }

  const removePending = (tempId: string) => onPendingChange(pending.filter((p) => p.tempId !== tempId))

  const setPendingOrden = (tempId: string, orden: number) => {
    const actual = pending.find((p) => p.tempId === tempId)
    if (!actual || actual.orden === orden) return
    const pendingOcupante = pending.find((p) => p.tempId !== tempId && p.orden === orden)
    const savedOcupante = orderedEjs.find((ej) =>
      !esActivador(localData[ej.id]?.categoria ?? ej.categoria) && ej.orden === orden
    )
    const uneBloque = actual.es_aerobico && (
      pending.some((p) => p.tempId !== tempId && !esActivador(p.categoria) && p.orden === orden && p.es_aerobico) ||
      orderedEjs.some((ej) => !esActivador(localData[ej.id]?.categoria ?? ej.categoria) && ej.orden === orden && esAerobicoGuardado(ej))
    )
    const pendingIntercambiado = uneBloque ? undefined : pendingOcupante
    const savedIntercambiado = uneBloque ? undefined : savedOcupante

    onPendingChange(pending.map((p) => {
      if (p.tempId === tempId) return { ...p, orden }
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

  // Renumera 1, 2, 3...; los aeróbicos que comparten orden (bloque) reciben el mismo número.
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
      const pendingOrden = new Map(pendientesRegulares.map((p) => [p.tempId, numerar(p.orden, p.es_aerobico)]))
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

  // Órdenes con 2+ aeróbicos: en el portal el alumno los ve como un solo bloque.
  const ordenesEnBloque = (() => {
    const conteo = new Map<number, number>()
    const sumar = (orden: number) => conteo.set(orden, (conteo.get(orden) ?? 0) + 1)
    orderedEjs
      .filter((ej) => !esActivador(localData[ej.id]?.categoria ?? ej.categoria) && esAerobicoGuardado(ej))
      .forEach((ej) => sumar(ej.orden))
    pending.filter((p) => !esActivador(p.categoria) && p.es_aerobico).forEach((p) => sumar(p.orden))
    return new Set([...conteo].filter(([, n]) => n >= 2).map(([orden]) => orden))
  })()

  const allAerobico = totalCount > 0 &&
    orderedEjs.every((e) => localData[e.id]?.es_aerobico ?? e.es_aerobico ?? false) &&
    pending.every((p) => p.es_aerobico)

  const handleToggleAllAerobico = (value: boolean) => {
    orderedEjs.forEach((e) => onEsAerobicoChange(e.id, value))
    if (pending.length > 0) onPendingChange(pending.map((p) => ({ ...p, es_aerobico: value })))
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
            <table className="w-full table-fixed text-xs min-w-[1150px]">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="px-1 py-2 w-[72px]" />
                  <th className="px-3 py-2 text-left font-medium text-muted-foreground w-[17%]">Ejercicio</th>
                  <th className="px-1 py-2 text-center font-medium text-muted-foreground w-[58px]">Orden</th>
                  <th className="px-1 py-2 text-center font-medium text-muted-foreground w-[44px]" title="Marcar todos como aeróbico">
                    <div className="flex items-center justify-center gap-1">
                      <Checkbox
                        checked={allAerobico}
                        disabled={totalCount === 0}
                        onCheckedChange={(v) => handleToggleAllAerobico(v === true)}
                        className="rounded-[3px]"
                      />
                      <span>Aer.</span>
                    </div>
                  </th>
                  <th className="px-2 py-2 text-center font-medium text-muted-foreground w-[68px]">Series</th>
                  {SEMANAS.map((s) => (
                    <th key={s} className="px-2 py-2 text-center font-medium text-muted-foreground">
                      Sem. {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                    {totalCount === 0 && (
                      <tr>
                        <td colSpan={11} className="px-3 py-6 text-center text-muted-foreground">
                          {isActive ? "Hacé click en un ejercicio del panel para agregarlo." : "Seleccioná este día."}
                        </td>
                      </tr>
                    )}

                    {displayEjs.map((ej) => (
                      <ExerciseRow
                        key={ej.id}
                        ej={ej}
                        localData={localData}
                        onSemanaChange={onSemanaChange}
                        onCategoriaChange={onCategoriaChange}
                        onNotasProfesorChange={onNotasProfesorChange}
                        onSeriesChange={onSeriesChange}
                        onEsAerobicoChange={onEsAerobicoChange}
                        onDelete={handleDeleteSaved}
                        onReplace={onReplaceEj}
                        onOrdenChange={handleOrdenChange}
                        orderOptions={orderOptions}
                        showOrder={!esActivador(localData[ej.id]?.categoria ?? ej.categoria)}
                        enBloque={!esActivador(localData[ej.id]?.categoria ?? ej.categoria) && esAerobicoGuardado(ej) && ordenesEnBloque.has(ej.orden)}
                      />
                    ))}

                    {pending.map((p) => (
                      <React.Fragment key={p.tempId}>
                      <tr className="border-l-2 border-l-[var(--primary-color)] bg-[var(--primary-color)]/[0.13] hover:bg-[var(--primary-color)]/[0.22] transition-colors animate-in fade-in slide-in-from-top-2 duration-200" style={CATEGORIA_ROW_STYLE[p.categoria]}>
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
                            <span className={nombreEjClass(p.ejercicio.nombre)} title={p.ejercicio.nombre}>{p.ejercicio.nombre}</span>
                            {!esActivador(p.categoria) && p.es_aerobico && ordenesEnBloque.has(p.orden) && <BloqueBadge />}
                          </div>
                        </td>
                        <td className="px-1 py-1.5 text-center">
                          {esActivador(p.categoria) ? <span className="text-muted-foreground">—</span> : (
                            <OrderSelect orden={p.orden} onOrdenChange={(v) => setPendingOrden(p.tempId, v)} options={orderOptions} />
                          )}
                        </td>
                        <td className="px-1 py-1.5 text-center" title="Aeróbico">
                          <Checkbox
                            checked={p.es_aerobico}
                            onCheckedChange={(v) => setPendingEsAerobico(p.tempId, v === true)}
                            className="mx-auto rounded-[3px]"
                          />
                        </td>
                        <td className="px-1 py-1.5 text-center">
                          <SeriesSelect
                            series={p.series ?? 3}
                            categoria={p.categoria}
                            onSeriesChange={(v) => setPendingField(p.tempId, "series", null, String(v))}
                            onCategoriaChange={(v) => setPendingField(p.tempId, "categoria", null, v)}
                          />
                        </td>
                        {SEMANAS.map((s) => {
                          const pendingRpe = p.rpe[s] || (s % 2 === 0 ? (p.rpe[s - 1] ?? "") : "")
                          return (
                          <td key={s} className="px-1 py-1 align-middle">
                            <div className="flex gap-1">
                              <Input
                                value={p.dosis[s] ?? ""}
                                onChange={(e) => setPendingField(p.tempId, "dosis", s, e.target.value)}
                                placeholder="Dosis"
                                className={DOSIS_INPUT_CLASS}
                              />
                              <RpeSelect
                                value={pendingRpe}
                                onChange={(v) => setPendingField(p.tempId, "rpe", s, v)}
                                exerciseName={p.ejercicio.nombre}
                              />
                            </div>
                          </td>
                          )
                        })}
                      </tr>
                      </React.Fragment>
                    ))}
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
  ej, localData, onSemanaChange, onCategoriaChange, onNotasProfesorChange, onSeriesChange, onEsAerobicoChange, onDelete, onReplace,
  onOrdenChange, orderOptions, showOrder, enBloque,
}: {
  ej: PlanEjercicio
  localData: Record<number, EjercicioLocal>
  onSemanaChange: (planEjId: number, semana: number, field: "dosis" | "rpe" | "notas", value: string) => void
  onCategoriaChange: (planEjId: number, categoria: string) => void
  onNotasProfesorChange: (planEjId: number, value: string) => void
  onSeriesChange: (planEjId: number, series: number) => void
  onEsAerobicoChange: (planEjId: number, es_aerobico: boolean) => void
  onDelete: (planEjId: number) => void
  onReplace: (planEjId: number) => void
  onOrdenChange: (planEjId: number, orden: number) => void
  orderOptions: OrderOption[]
  showOrder: boolean
  enBloque: boolean
}) {
  const local = localData[ej.id]
  const categoria = local?.categoria ?? ej.categoria
  const esAerobico = local?.es_aerobico ?? ej.es_aerobico ?? false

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
          <span className={nombreEjClass(ej.ejercicios.nombre)} title={ej.ejercicios.nombre}>{ej.ejercicios.nombre}</span>
          {enBloque && <BloqueBadge />}
        </div>
      </td>
      <td className="px-1 py-1.5 text-center">
        {showOrder ? (
          <OrderSelect orden={ej.orden} onOrdenChange={(orden) => onOrdenChange(ej.id, orden)} options={orderOptions} />
        ) : <span className="text-muted-foreground">—</span>}
      </td>
      <td className="px-1 py-1.5 text-center" title="Aeróbico">
        <Checkbox
          checked={esAerobico}
          onCheckedChange={(v) => onEsAerobicoChange(ej.id, v === true)}
          className="mx-auto rounded-[3px]"
        />
      </td>
      <td className="px-1 py-1.5 text-center">
        <SeriesSelect
          series={local?.series ?? ej.series ?? 3}
          categoria={categoria}
          onSeriesChange={(v) => onSeriesChange(ej.id, v)}
          onCategoriaChange={(v) => onCategoriaChange(ej.id, v)}
        />
      </td>
      {SEMANAS.map((s) => {
        const sem = local?.semanas?.[s]
        const prevSem = s % 2 === 0 ? local?.semanas?.[s - 1] : undefined
        const rpeValue = sem?.rpe || (s % 2 === 0 ? (prevSem?.rpe ?? "") : "")
        return (
          <td key={s} className="px-1 py-1 align-middle">
            <div className="flex gap-1">
              <Input
                value={sem?.dosis ?? ""}
                onChange={(e) => onSemanaChange(ej.id, s, "dosis", e.target.value)}
                placeholder="Dosis"
                className={DOSIS_INPUT_CLASS}
              />
              <RpeSelect
                value={rpeValue}
                onChange={(v) => onSemanaChange(ej.id, s, "rpe", v)}
                exerciseName={ej.ejercicios.nombre}
              />
            </div>
          </td>
        )
      })}
    </tr>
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

// Aeróbico que comparte orden con otros aeróbicos: el alumno lo tilda junto con ellos.
function BloqueBadge() {
  return (
    <span className="shrink-0 rounded-sm bg-sky-500/15 px-1 text-[10px] font-semibold uppercase text-sky-600 dark:text-sky-400" title="Bloque aeróbico: el alumno lo marca de una vez">
      Bloque
    </span>
  )
}

function OrderSelect({ orden, onOrdenChange, options }: { orden: number; onOrdenChange: (orden: number) => void; options: OrderOption[] }) {
  const value = String(Math.max(1, Math.min(10, orden + 1)))

  return (
    <Select value={value} onValueChange={(v) => onOrdenChange(Number(v) - 1)}>
      <SelectTrigger className="h-7 w-12 text-xs px-1 mx-auto">
        <SelectValue />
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

