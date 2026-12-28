"use client"

import type React from "react"
import { useState } from "react"
import Image from "next/image"
import axios from "axios"
import logoRodrigoEntrenador from "../../assets/LOGO-RODRIGO-VERDE.png"
import { CheckCircle2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

// Preguntas tomadas de la "Ficha de diagnóstico" que se usaba en Google Forms.
const ANTECEDENTES = [
  "Enfermedades Cardíacas",
  "Enfermedades Respiratorias",
  "Enfermedades Musculares",
  "Enfermedades Óseas",
  "Enfermedades Articulares",
  "Dolor de cabeza / Mareos frecuentes",
  "Dolor de pecho / Falta de aire entrenando",
  "Diabetes",
  "Luxaciones / Fracturas / Otras lesiones",
  "Intervenciones quirúrgicas",
  "Ciclo menstrual doloroso",
  "Otros",
]

const OBJETIVOS = [
  "Entrenamiento de fuerza-estética",
  "Entrenamiento de fuerza-rendimiento deportivo",
]

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"]
const TURNOS = ["Mañana", "Tarde", "Noche"]
const PRIORIDADES = ["1", "2", "3", "4", "5"]

const PASOS = ["Datos personales", "Contacto de emergencia", "Datos de salud", "Datos de entrenamiento"]

const EMPTY_FORM = {
  nombre: "",
  telefono: "",
  email: "",
  fecha_de_nacimiento: "",
  sexo: "",
  entrena: "",
  contacto_emergencia_nombre: "",
  contacto_emergencia_telefono: "",
  rutina: "",
  detalle_antecedentes: "",
  actividad: "",
  objetivo_especifico: "",
  meta: "",
  horario: "",
  prioridad: "",
  expectativas: "",
}

function Seccion({ numero, titulo, children }: { numero: number; titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-card p-5 shadow-lg">
      <h2 className="mb-5 flex items-center gap-3 border-b pb-4 text-base font-semibold">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary-color)] text-sm text-white">
          {numero}
        </span>
        {titulo}
      </h2>
      <div className="grid gap-6">{children}</div>
    </section>
  )
}

// Radio o checkbox con forma de botón.
function Opcion({ children, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="cursor-pointer">
      <input {...props} className="peer sr-only" />
      <span className="flex h-full min-h-10 items-center justify-center rounded-lg border px-3 py-2 text-center text-sm font-medium transition-colors peer-checked:border-[var(--primary-color)] peer-checked:bg-[var(--primary-color)] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
        {children}
      </span>
    </label>
  )
}

function Pregunta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{titulo}</legend>
      {children}
    </fieldset>
  )
}

export default function AltaPage() {
  const [paso, setPaso] = useState(1)
  const [avanzando, setAvanzando] = useState(true)
  const [form, setForm] = useState(EMPTY_FORM)
  const [antecedentes, setAntecedentes] = useState<Record<string, "SI" | "NO">>({})
  const [dias, setDias] = useState<string[]>([])
  const [turnos, setTurnos] = useState<string[]>([])
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState("")

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const alternar = (lista: string[], valor: string) =>
    lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor]

  const irAPaso = (n: number) => {
    setError("")
    setAvanzando(n > paso)
    setPaso(n)
    window.scrollTo({ top: 0 })
  }

  // Solo el paso visible está montado, así que el navegador valida únicamente sus campos.
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (paso === 1 && !form.sexo) {
      setError("Elegí tu sexo.")
      return
    }
    if (paso < PASOS.length) {
      irAPaso(paso + 1)
      return
    }
    if (dias.length === 0) {
      setError("Marcá qué días vas a entrenar.")
      return
    }

    const positivos = ANTECEDENTES.filter((a) => antecedentes[a] === "SI")
    const diasOrdenados = DIAS.filter((d) => dias.includes(d))
    const turnosOrdenados = TURNOS.filter((t) => turnos.includes(t))

    const respuestas = [
      { pregunta: "Contame brevemente cómo es un día tuyo", respuesta: form.rutina },
      { pregunta: "Antecedentes positivos", respuesta: positivos.join(", ") || "Ninguno" },
      { pregunta: "Detalle de los antecedentes", respuesta: form.detalle_antecedentes },
      { pregunta: "¿Estás entrenando o haciendo alguna actividad? ¿Cuál?", respuesta: form.actividad },
      { pregunta: "Objetivo específico (a largo plazo)", respuesta: form.objetivo_especifico },
      { pregunta: "¿Qué te gustaría lograr con el programa?", respuesta: form.meta },
      { pregunta: "¿Qué días vas a entrenar?", respuesta: diasOrdenados.join(", ") },
      { pregunta: "¿En qué turno vas a ir?", respuesta: turnosOrdenados.join(", ") },
      { pregunta: "Horario de entrenamiento", respuesta: form.horario },
      { pregunta: "Prioridad que le darás al entrenamiento (1 a 5)", respuesta: form.prioridad },
      { pregunta: "¿Qué expectativas tenés para con tu entrenador?", respuesta: form.expectativas },
    ]

    setSending(true)
    setError("")
    try {
      await axios.post(`${process.env.NEXT_PUBLIC_URL_BACKEND}/solicitudes-alta`, {
        nombre: form.nombre,
        telefono: form.telefono,
        email: form.email,
        fecha_de_nacimiento: form.fecha_de_nacimiento,
        sexo: form.sexo,
        online: form.entrena === "Online",
        contacto_emergencia_nombre: form.contacto_emergencia_nombre,
        contacto_emergencia_telefono: form.contacto_emergencia_telefono,
        // Resumen que queda en la ficha del alumno; el detalle completo va en `respuestas`.
        salud: positivos.length ? `${positivos.join(", ")}. ${form.detalle_antecedentes}` : "",
        objetivo: `${form.objetivo_especifico}. ${form.meta}`,
        respuestas,
      })
      setSent(true)
    } catch (err) {
      const message = axios.isAxiosError(err) ? err.response?.data?.message : null
      setError(message || "No se pudo enviar el formulario. Probá de nuevo.")
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[var(--primary-color)] px-4">
        <div className="w-full max-w-md flex flex-col items-center gap-3 rounded-2xl bg-card p-8 text-center shadow-lg">
          <CheckCircle2 className="h-12 w-12 text-[var(--primary-color)]" />
          <h1 className="text-xl font-semibold">¡Muchas gracias por tu tiempo!</h1>
          <p className="text-sm text-muted-foreground max-w-xs">En base a estos datos me pondré a trabajar en tu entrenamiento.</p>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-[var(--primary-color)] px-4 py-8">
      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-md grid gap-6">
        <header>
          {/* El logo es verde con fondo transparente: brightness-0 + invert lo deja blanco. */}
          <Image src={logoRodrigoEntrenador} alt="Rodrigo Montenegro Entrenador" width={220} priority className="mx-auto h-auto brightness-0 invert" />
        </header>

        <div>
          <p className="mb-2 text-center text-sm font-semibold text-white">Paso {paso} de {PASOS.length}</p>
          <div className="flex gap-2" aria-hidden="true">
            {PASOS.map((nombre, i) => (
              <span key={nombre} className={`h-1.5 flex-1 rounded-full transition-colors ${i < paso ? "bg-white" : "bg-white/35"}`} />
            ))}
          </div>
        </div>

        {/* El key vuelve a montar el bloque en cada paso y así se repite la animación. */}
        <div key={paso} className={`animate-in fade-in duration-300 motion-reduce:animate-none ${avanzando ? "slide-in-from-right-8" : "slide-in-from-left-8"}`}>
          {paso === 1 && (
            <Seccion numero={1} titulo={PASOS[0]}>
              <div className="grid gap-2">
                <Label htmlFor="nombre">Nombre completo</Label>
                <Input id="nombre" name="nombre" value={form.nombre} onChange={handleChange} autoComplete="name" maxLength={100} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="fecha_de_nacimiento">Nacimiento</Label>
                  <Input id="fecha_de_nacimiento" name="fecha_de_nacimiento" type="date" value={form.fecha_de_nacimiento} onChange={handleChange} max={new Date().toLocaleDateString("en-CA")} required />
                </div>
                <div className="grid gap-2">
                  <Label>Sexo</Label>
                  <Select value={form.sexo} onValueChange={(v) => setForm((p) => ({ ...p, sexo: v }))}>
                    <SelectTrigger className="w-full" aria-label="Sexo">
                      <SelectValue placeholder="Elegir" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Masculino">Masculino</SelectItem>
                      <SelectItem value="Femenino">Femenino</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Cuenta de Gmail</Label>
                <Input id="email" name="email" type="email" value={form.email} onChange={handleChange} autoComplete="email" placeholder="tucorreo@gmail.com" maxLength={120} pattern="[^@\s]+@[^@\s]+\.[^@\s]+" required />
                <p className="text-xs text-muted-foreground">Con este email vas a entrar a la app.</p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="telefono">Número de celular</Label>
                <Input id="telefono" name="telefono" type="tel" value={form.telefono} onChange={handleChange} autoComplete="tel" placeholder="+54 9 11..." maxLength={30} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="rutina">Contame brevemente cómo es un día tuyo</Label>
                <Textarea className="resize-none" id="rutina" name="rutina" value={form.rutina} onChange={handleChange} maxLength={1000} rows={3} />
              </div>
            </Seccion>
          )}

          {paso === 2 && (
            <Seccion numero={2} titulo={PASOS[1]}>
              <div className="grid gap-2">
                <Label htmlFor="contacto_emergencia_nombre">Nombre y vínculo</Label>
                <Input id="contacto_emergencia_nombre" name="contacto_emergencia_nombre" value={form.contacto_emergencia_nombre} onChange={handleChange} placeholder="Ej: Ana (mamá)" maxLength={100} required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="contacto_emergencia_telefono">Teléfono</Label>
                <Input id="contacto_emergencia_telefono" name="contacto_emergencia_telefono" type="tel" value={form.contacto_emergencia_telefono} onChange={handleChange} placeholder="+54 9 11..." maxLength={30} required />
              </div>
            </Seccion>
          )}

          {paso === 3 && (
            <Seccion numero={3} titulo={PASOS[2]}>
              <div>
                <p className="mb-1 text-sm font-medium">Antecedentes</p>
                <div className="divide-y">
                  {ANTECEDENTES.map((a) => (
                    <fieldset key={a} className="flex items-center justify-between gap-3 py-2">
                      <legend className="sr-only">{a}</legend>
                      <span className="text-sm" aria-hidden="true">{a}</span>
                      <div className="grid shrink-0 grid-cols-2 gap-1.5 w-28">
                        {(["SI", "NO"] as const).map((v) => (
                          <Opcion key={v} type="radio" name={a} value={v} required checked={antecedentes[a] === v} onChange={() => setAntecedentes((p) => ({ ...p, [a]: v }))}>
                            {v}
                          </Opcion>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="detalle_antecedentes">Detallar los antecedentes positivos</Label>
                <Textarea className="resize-none" id="detalle_antecedentes" name="detalle_antecedentes" value={form.detalle_antecedentes} onChange={handleChange} placeholder="Si no tenés ninguno, poné &quot;Ninguno&quot;." maxLength={1000} rows={3} required />
              </div>
            </Seccion>
          )}

          {paso === 4 && (
            <Seccion numero={4} titulo={PASOS[3]}>
              <Pregunta titulo="¿Vas a entrenar online o presencial?">
                <div className="grid grid-cols-2 gap-2">
                  {["Presencial", "Online"].map((m) => (
                    <Opcion key={m} type="radio" name="entrena" value={m} required checked={form.entrena === m} onChange={handleChange}>
                      {m}
                    </Opcion>
                  ))}
                </div>
              </Pregunta>
              <div className="grid gap-2">
                <Label htmlFor="actividad">¿Estás entrenando o haciendo algún tipo de actividad? ¿Cuál?</Label>
                <Input id="actividad" name="actividad" value={form.actividad} onChange={handleChange} maxLength={300} required />
              </div>
              <Pregunta titulo="Objetivo específico de tu entrenamiento (a largo plazo)">
                <div className="grid gap-2">
                  {OBJETIVOS.map((o) => (
                    <Opcion key={o} type="radio" name="objetivo_especifico" value={o} required checked={form.objetivo_especifico === o} onChange={handleChange}>
                      {o}
                    </Opcion>
                  ))}
                </div>
              </Pregunta>
              <div className="grid gap-2">
                <Label htmlFor="meta">¿Qué te gustaría lograr con el programa de entrenamiento?</Label>
                <Textarea className="resize-none" id="meta" name="meta" value={form.meta} onChange={handleChange} maxLength={500} rows={2} required />
              </div>
              <Pregunta titulo="¿Qué días vas a entrenar?">
                <div className="grid grid-cols-3 gap-2">
                  {DIAS.map((d) => (
                    <Opcion key={d} type="checkbox" checked={dias.includes(d)} onChange={() => setDias((p) => alternar(p, d))}>
                      {d}
                    </Opcion>
                  ))}
                </div>
              </Pregunta>
              <Pregunta titulo="¿En qué turno vas a ir?">
                <div className="grid grid-cols-3 gap-2">
                  {TURNOS.map((t) => (
                    <Opcion key={t} type="checkbox" checked={turnos.includes(t)} onChange={() => setTurnos((p) => alternar(p, t))}>
                      {t}
                    </Opcion>
                  ))}
                </div>
              </Pregunta>
              <div className="grid gap-2">
                <Label htmlFor="horario">Detallar horario de entrenamiento</Label>
                <Input id="horario" name="horario" value={form.horario} onChange={handleChange} maxLength={200} required />
              </div>
              <Pregunta titulo="Del 1 al 5, ¿cuál es la prioridad que le darás al entrenamiento?">
                <div className="grid grid-cols-5 gap-2">
                  {PRIORIDADES.map((n) => (
                    <Opcion key={n} type="radio" name="prioridad" value={n} required checked={form.prioridad === n} onChange={handleChange}>
                      {n}
                    </Opcion>
                  ))}
                </div>
              </Pregunta>
              <div className="grid gap-2">
                <Label htmlFor="expectativas">¿Qué expectativas tenés para con tu entrenador?</Label>
                <Textarea className="resize-none" id="expectativas" name="expectativas" value={form.expectativas} onChange={handleChange} maxLength={1000} rows={2} required />
              </div>
            </Seccion>
          )}
        </div>

        {error && <p role="alert" className="rounded-lg bg-card p-3 text-sm font-medium text-red-500 text-center">{error}</p>}

        <div className="flex gap-3">
          {paso > 1 && (
            <Button type="button" variant="outline" size="lg" className="h-12 flex-1 border-white bg-transparent text-base font-bold text-white hover:bg-white/15 hover:text-white" onClick={() => irAPaso(paso - 1)} disabled={sending}>
              Atrás
            </Button>
          )}
          <Button type="submit" size="lg" className="h-12 flex-[2] bg-white text-base font-bold text-green-700 shadow-lg hover:bg-white/90" disabled={sending}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : paso < PASOS.length ? "Siguiente" : "Enviar mis datos"}
          </Button>
        </div>
      </form>
    </main>
  )
}
