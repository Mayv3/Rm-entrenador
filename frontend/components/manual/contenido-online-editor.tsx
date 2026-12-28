"use client"

import { useState } from "react"
import axios from "axios"
import { useQueryClient } from "@tanstack/react-query"
import { Loader2, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { queryKeys } from "@/lib/query-keys"
import { BLOQUES_ONLINE, CONTENIDO_ONLINE_URL, useContenidoOnline, type ContenidoOnline } from "@/lib/contenido-online"

const VACIO = { titulo: "", detalle: "", url: "" }

/** Dashboard: carga de los tests y videos que ven los alumnos online. */
export function ContenidoOnlineEditor() {
  const { data = [], isError } = useContenidoOnline()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Alumnos online</CardTitle>
        <CardDescription>
          Lo que cargues acá lo ven en su portal los alumnos cuyo plan tiene &quot;Online&quot; en el nombre.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        {isError && <p role="alert" className="text-sm text-red-500 md:col-span-2">No se pudo leer el contenido cargado.</p>}
        {BLOQUES_ONLINE.map((bloque) => (
          <Bloque key={bloque.tipo} tipo={bloque.tipo} titulo={bloque.titulo} vacio={bloque.vacio}
            items={data.filter((i) => i.tipo === bloque.tipo)} />
        ))}
      </CardContent>
    </Card>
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

  const agregar = (e: React.FormEvent) => {
    e.preventDefault()
    ejecutar(async () => {
      await axios.post(CONTENIDO_ONLINE_URL, { tipo, ...form })
      setForm(VACIO)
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
              <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" disabled={saving}
                aria-label={`Quitar ${item.titulo}`}
                onClick={() => ejecutar(() => axios.delete(`${CONTENIDO_ONLINE_URL}/${item.id}`))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={agregar} className="space-y-2">
        <Input required maxLength={200} placeholder={esVideo ? "Nombre del video" : "Nombre del test"}
          value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
        <Textarea rows={2} maxLength={1000} placeholder="Indicaciones (opcional)"
          value={form.detalle} onChange={(e) => setForm({ ...form, detalle: e.target.value })} />
        <Input type="url" required={esVideo} placeholder={esVideo ? "Link del video" : "Link de ejemplo (opcional)"}
          value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
        {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
        <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Agregar
        </Button>
      </form>
    </div>
  )
}
