"use client"

import { useEffect, useState } from "react"
import axios from "axios"
import { useQueryClient } from "@tanstack/react-query"
import { Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { queryKeys } from "@/lib/query-keys"
import { BLOQUES_ONLINE, CONTENIDO_ONLINE_URL, TEXTOS_ONLINE_URL, useContenidoOnline, useTextosOnline, type ContenidoOnline } from "@/lib/contenido-online"

const VACIO = { titulo: "", detalle: "", url: "", angulo: "", repeticiones: "" }

/** Dashboard: carga de los tests y videos que ven los alumnos online. */
export function ContenidoOnlineEditor() {
  const { data = [], isError } = useContenidoOnline()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Alumnos online</CardTitle>
        <CardDescription>
          Lo que cargues acá lo ven en su portal los alumnos marcados como online en su ficha.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        {isError && <p role="alert" className="text-sm text-red-500 md:col-span-2">No se pudo leer el contenido cargado.</p>}
        <Textos />
        {BLOQUES_ONLINE.map((bloque) => (
          <Bloque key={bloque.tipo} tipo={bloque.tipo} titulo={bloque.titulo} vacio={bloque.vacio}
            items={data.filter((i) => i.tipo === bloque.tipo)} />
        ))}
      </CardContent>
    </Card>
  )
}

const CAMPOS_TEXTO = [
  { campo: "titulo", label: "Título de los tests", filas: 1 },
  { campo: "intro", label: "Introducción", filas: 3 },
  { campo: "cierre", label: "Cierre", filas: 3 },
] as const

function Textos() {
  const queryClient = useQueryClient()
  const { data, isError } = useTextosOnline()
  const [form, setForm] = useState({ titulo: "", intro: "", cierre: "" })
  const [saving, setSaving] = useState(false)
  const [aviso, setAviso] = useState("")

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setAviso("")
    try {
      await axios.put(TEXTOS_ONLINE_URL, form)
      await queryClient.invalidateQueries({ queryKey: queryKeys.textosOnline })
      setAviso("Guardado.")
    } catch {
      setAviso("No se pudo guardar.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-2 md:col-span-2">
      {CAMPOS_TEXTO.map(({ campo, label, filas }) => (
        <label key={campo} className="block space-y-1">
          <span className="text-xs text-muted-foreground">{label}</span>
          <Textarea rows={filas} maxLength={campo === "titulo" ? 200 : 2000} value={form[campo]}
            onChange={(e) => { setForm({ ...form, [campo]: e.target.value }); setAviso("") }} />
        </label>
      ))}
      <div className="flex items-center gap-3">
        {/* Sin los textos cargados no se guarda, para no pisarlos con vacíos. */}
        <Button type="submit" size="sm" disabled={saving || !data || isError} className="gap-1.5">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Guardar textos
        </Button>
        {aviso && <p role="status" className="text-xs text-muted-foreground">{aviso}</p>}
      </div>
    </form>
  )
}

function Bloque({ tipo, titulo, vacio, items }: {
  tipo: ContenidoOnline["tipo"]
  titulo: string
  vacio: string
  items: ContenidoOnline[]
}) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(VACIO)
  const [editandoId, setEditandoId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const esVideo = tipo === "video"

  async function ejecutar(accion: () => Promise<unknown>) {
    setSaving(true)
    setError("")
    try {
      await accion()
      await queryClient.invalidateQueries({ queryKey: queryKeys.contenidoOnline })
    } catch (err) {
      setError((axios.isAxiosError(err) && err.response?.data?.error) || "No se pudo guardar.")
    } finally {
      setSaving(false)
    }
  }

  const limpiar = () => {
    setForm(VACIO)
    setEditandoId(null)
    setError("")
  }

  const editar = (item: ContenidoOnline) => {
    setEditandoId(item.id)
    setForm({
      titulo: item.titulo, detalle: item.detalle ?? "", url: item.url ?? "",
      angulo: item.angulo ?? "", repeticiones: item.repeticiones ?? "",
    })
    setError("")
  }

  const guardar = (e: React.FormEvent) => {
    e.preventDefault()
    ejecutar(async () => {
      if (editandoId === null) await axios.post(CONTENIDO_ONLINE_URL, { tipo, ...form })
      else await axios.put(`${CONTENIDO_ONLINE_URL}/${editandoId}`, { tipo, ...form })
      limpiar()
    })
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">{titulo}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{vacio}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{item.titulo}</p>
                <p className="text-xs text-muted-foreground truncate">{item.url || item.detalle}</p>
              </div>
              <Button size="sm" variant="ghost" className="h-8 w-8 p-0" disabled={saving}
                aria-label={`Editar ${item.titulo}`} onClick={() => editar(item)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" disabled={saving}
                aria-label={`Quitar ${item.titulo}`}
                onClick={() => ejecutar(async () => {
                  await axios.delete(`${CONTENIDO_ONLINE_URL}/${item.id}`)
                  if (editandoId === item.id) limpiar()
                })}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={guardar} className="space-y-2">
        <Input required maxLength={200} placeholder={esVideo ? "Nombre del video" : "Nombre del test"}
          value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
        {!esVideo && (
          <div className="grid grid-cols-2 gap-2">
            <Input maxLength={100} aria-label="Ángulo de grabación" placeholder="Ángulo (ej: De perfil)"
              value={form.angulo} onChange={(e) => setForm({ ...form, angulo: e.target.value })} />
            <Input maxLength={100} aria-label="Repeticiones" placeholder="Repeticiones"
              value={form.repeticiones} onChange={(e) => setForm({ ...form, repeticiones: e.target.value })} />
          </div>
        )}
        <Textarea rows={2} maxLength={1000} placeholder={esVideo ? "Indicaciones (opcional)" : "Qué tiene que cuidar"}
          value={form.detalle} onChange={(e) => setForm({ ...form, detalle: e.target.value })} />
        <Input type="url" required={esVideo} placeholder={esVideo ? "Link del video" : "Link de ejemplo (opcional)"}
          value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
        {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editandoId === null ? <Plus className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {editandoId === null ? "Agregar" : "Guardar cambios"}
          </Button>
          {editandoId !== null && (
            <Button type="button" size="sm" variant="outline" onClick={limpiar} disabled={saving}>Cancelar</Button>
          )}
        </div>
      </form>
    </div>
  )
}
