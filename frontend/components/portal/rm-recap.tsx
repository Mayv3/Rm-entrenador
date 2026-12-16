"use client"

import * as Dialog from "@radix-ui/react-dialog"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, Heart, Pause, Play, RotateCcw, Share2, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { DIAS_SEMANA, diasTop, type Recap } from "@/lib/rm-recap"
import { crearImagenRecap } from "@/lib/rm-recap-imagen"
import logo from "@/assets/LOGO-RM.png"
import "@fontsource/anton/latin.css"
import css from "./rm-recap.module.css"

const meses = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ")
const numero = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 })
const plural = (n: number, uno: string, varios: string) => n + " " + (n === 1 ? uno : varios)

function Discos() {
  return <svg viewBox="0 0 320 240" aria-hidden="true" className={css.discos}>
    <g transform="rotate(-23 160 120)" stroke="var(--ink)" strokeWidth="4">
      {["var(--plate)", "var(--paper)", "var(--primary-color)"].map((color, i) =>
        <g key={color} transform={`translate(160 ${158 - i*39})`}>
          <g className={css.placa} style={{ animationDelay: i*100 + "ms" }}>
            <path fill={color} d="M-110 0v24a110 49 0 0 0 220 0V0Z"/>
            <path fill="var(--ink)" d="M-110 0v24q2 29 59 43V42Z"/>
            <ellipse rx="110" ry="49" fill={color}/>
            <ellipse rx="91" ry="38" fill="none" strokeWidth="2"/>
            <ellipse rx="31" ry="14" fill="var(--ink)"/>
            <ellipse cy="6" rx="23" ry="7" fill="var(--paper)" stroke="none"/>
            <text x="0" y="39" textAnchor="middle" stroke="none" fill="var(--ink)" fontFamily="Anton" fontSize="21">RM</text>
            <path d="M50 45v20m10-22v20m10-23v20" strokeWidth="3"/>
          </g>
        </g>)}
    </g>
    <path d="M48 23Q52 56 78 58Q52 61 48 93Q45 61 19 58Q45 55 48 23M259 148Q263 174 285 177Q263 180 259 206Q255 180 233 177Q255 174 259 148" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3"/>
  </svg>
}

function Calendario({ fechas, anio }: { fechas: string[], anio: number }) {
  const on = new Set(fechas)
  return <div className={css.calendario} role="img" aria-label={`Calendario ${anio}: ${plural(fechas.length, "día entrenado", "días entrenados")}`}>
    {meses.map((mes, m) => {
      const mm = String(m + 1).padStart(2, "0")
      const primero = (new Date(Date.UTC(anio, m, 1)).getUTCDay() + 6) % 7
      const cantidad = new Date(Date.UTC(anio, m + 1, 0)).getUTCDate()
      return <div key={mes} data-on={fechas.some(f => f.startsWith(anio + "-" + mm))} style={{ animationDelay: m * 45 + "ms" }}>
        <span>{mes.slice(0, 3)}</span>
        <div>{Array.from({ length: cantidad }, (_, i) =>
          <i key={i} data-on={on.has(`${anio}-${mm}-${String(i + 1).padStart(2, "0")}`)} style={i === 0 ? { gridColumnStart: primero + 1 } : undefined}/>)}</div>
      </div>
    })}
  </div>
}

function MesGrande({ fechas, anio, mes, dias }: { fechas: string[], anio: number, mes: number, dias: number }) {
  const on = new Set(fechas)
  const mm = String(mes + 1).padStart(2, "0")
  const primero = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7
  const cantidad = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate()
  let orden = 0
  return <div className={css.mes} role="img" aria-label={`${meses[mes]} ${anio}: ${plural(dias, "día entrenado", "días entrenados")}`}>
    {"LMMJVSD".split("").map((letra, i) => <span key={i} aria-hidden="true">{letra}</span>)}
    {Array.from({ length: cantidad }, (_, i) => {
      const hecho = on.has(`${anio}-${mm}-${String(i + 1).padStart(2, "0")}`)
      return <b key={i} data-on={hecho} style={{ gridColumnStart: i === 0 ? primero + 1 : undefined, "--i": hecho ? orden++ : 0 } as React.CSSProperties}>{i + 1}</b>
    })}
  </div>
}

function Barra({ n }: { n: number }) {
  const lado = [
    { x: 90, w: 22, h: 112, color: "var(--primary-color)" },
    { x: 70, w: 17, h: 90, color: "var(--paper)" },
    { x: 53, w: 14, h: 68, color: "var(--plate)" },
  ]
  return <div className={css.serie} role="img" aria-label={plural(n, "serie", "series")}>
    <svg viewBox="0 0 340 120" aria-hidden="true">
      <g stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round">
        <rect x="4" y="53" width="332" height="14" rx="7" fill="var(--plate)"/>
        {[-1, 1].map(lado_ => lado.map((p, i) =>
          <rect key={lado_ + "/" + i} className={css.carga} x={lado_ < 0 ? p.x : 340 - p.x - p.w} y={60 - p.h / 2} width={p.w} height={p.h} rx="5" fill={p.color}
            style={{ "--dx": lado_ * 80, animationDelay: i * 110 + "ms" } as React.CSSProperties}/>))}
        {[-1, 1].map(lado_ => <rect key={lado_} className={css.carga} x={lado_ < 0 ? 115 : 213} y="48" width="12" height="24" rx="4" fill="var(--ink)"
          style={{ "--dx": lado_ * 80, animationDelay: "330ms" } as React.CSSProperties}/>)}
      </g>
    </svg>
    <b>{n}</b>
    <span>{n === 1 ? "serie" : "series"}</span>
  </div>
}

// Logo de RM Entrenador pintado con el color del tema (el PNG es transparente, se usa como máscara).
const Logo = () => <div className={css.logo} role="img" aria-label="RM Entrenador" style={{ "--logo": `url(${logo.src})` } as React.CSSProperties}/>

const nivelRpe = (rpe: number) => rpe >= 9.5 ? "Al límite" : rpe >= 8.5 ? "Muy duro" : rpe >= 7 ? "Duro" : rpe >= 5 ? "Moderado" : "Suave"

// Velocímetro: 10 tramos (uno por punto de RPE) que pasan del color del tema al rojo, con una aguja.
function Velocimetro({ rpe }: { rpe: number }) {
  const [cx, cy, r] = [150, 150, 120]
  const arco = (grados: number, span: number) => {
    const punto = (g: number) => `${(cx + r * Math.cos(g * Math.PI / 180)).toFixed(2)} ${(cy + r * Math.sin(g * Math.PI / 180)).toFixed(2)}`
    return `M${punto(grados)}A${r} ${r} 0 0 1 ${punto(grados + span)}`
  }
  return <div className={css.medidor} role="img" aria-label={`RPE promedio ${numero(rpe)} de 10. ${nivelRpe(rpe)}.`}>
    <svg viewBox="0 0 300 172" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => {
        const inicio = 181.5 + i * 18
        const lleno = Math.max(0, Math.min(1, rpe - i))
        const color = `color-mix(in srgb, var(--accent-fill) ${100 - i * 100 / 9}%, #ff4a2b)`
        return <g key={i} fill="none" strokeWidth="26">
          <path d={arco(inicio, 15)} stroke="currentColor" opacity=".13"/>
          {lleno > 0 && <path className={css.tramo} d={arco(inicio, 15 * lleno)} stroke={color} style={{ animationDelay: 250 + i * 70 + "ms" }}/>}
        </g>
      })}
      <g className={css.aguja} style={{ rotate: rpe / 10 * 180 - 90 + "deg" }}>
        <path d="M145.5 150 150 40 154.5 150Z" fill="currentColor"/>
      </g>
      <circle cx="150" cy="150" r="13" fill="currentColor"/>
      <circle cx="150" cy="150" r="5" fill="var(--ink)"/>
    </svg>
    <strong>{numero(rpe)}<small>/10</small></strong>
    <span>{nivelRpe(rpe)}</span>
  </div>
}

function historias(d: Recap, nombre: string) {
  const activos = d.meses.filter(Boolean).length
  const mejor = Math.max(...d.meses)
  const mejores = meses.filter((_, i) => d.meses[i] === mejor)
  const protagonista = diasTop(d.diasSemana)
  const primero = d.fechas[0]
  const primerMes = Number(primero.slice(5, 7)) - 1
  const { musculo, progreso, reto, favorito } = d
  const slides = [
    { titulo: "Primer entrenamiento del año con RM", dato: Number(primero.slice(8)) + " de " + meses[primerMes],
      texto: "Así arrancaste tu " + d.anio + ", " + nombre + ".",
      arte: <MesGrande fechas={[primero]} anio={d.anio} mes={primerMes} dias={1}/> },
    { titulo: "Meses entrenando con RM", dato: plural(activos, "mes", "meses"),
      texto: "Entrenaste en " + activos + " de 12 meses de " + d.anio + ".",
      arte: <div className={css.activos} role="img" aria-label={meses.filter((_, i) => d.meses[i]).join(", ")}>
        {meses.map((mes, i) => <span key={mes} data-on={d.meses[i] > 0} style={{ animationDelay: i * 45 + "ms" }}>{mes.slice(0, 3)}</span>)}</div> },
    { titulo: mejores.length === 1 ? "Tu mejor mes" : "Tus mejores meses", dato: mejores.length > 3 ? plural(mejores.length, "mes", "meses") : new Intl.ListFormat("es").format(mejores),
      texto: mejores.length === 1 ? "¡A full! Entrenaste " + plural(mejor, "día", "días") + "." : "En cada uno entrenaste " + plural(mejor,"día","días") + ".",
      arte: mejores.length === 1 ? <MesGrande fechas={d.fechas} anio={d.anio} mes={d.meses.indexOf(mejor)} dias={mejor}/> : <div className={css.grafico} role="img" aria-label={meses.map((m, i) => m + " " + d.meses[i]).join(", ")}>{d.meses.map((n,i) => <span key={i} data-top={n === mejor}>
        <b>{n || ""}</b><i style={{ height: (n/mejor*73) + "%", animationDelay: i*40+"ms" }}/>{meses[i][0]}</span>)}</div> },
    { titulo: "Día protagonista", dato: protagonista.texto,
      texto: "Fue el día que más entrenaste: " + plural(protagonista.dias, "vez", "veces") + " en el año.",
      arte: <div className={css.grafico} role="img" aria-label={DIAS_SEMANA.map((n, i) => n + " " + d.diasSemana[i]).join(", ")}>{d.diasSemana.map((n, i) => <span key={i} data-top={n === protagonista.dias}>
        <b>{n || ""}</b><i style={{ height: (n / protagonista.dias * 73) + "%", animationDelay: i * 40 + "ms" }}/>{"LMMJVSD"[i]}</span>)}</div> },
    { titulo: "Entrenamientos realizados", dato: String(d.dias),
      texto: d.dias === 1 ? "Día en el que completaste tu entrenamiento." : "Días en los que completaste tu entrenamiento.",
      arte: <Calendario fechas={d.fechas} anio={d.anio}/> },
  ]
  if (favorito) slides.push({ titulo: "Tu ejercicio favorito", dato: favorito.nombre,
    texto: "Es el que más series sumó.",
    arte: <Barra n={favorito.series}/> })
  if (progreso) slides.push({ titulo: "Tu mayor progreso", dato: progreso.nombre,
    texto: `De ${numero(progreso.inicio)} a ${numero(progreso.record)} kg en ${plural(progreso.reps,"repetición","repeticiones")}. Tu mayor salto de carga.`,
    arte: <div className={css.ganancia} role="img" aria-label={`De ${numero(progreso.inicio)} a ${numero(progreso.record)} kg`}>
      <strong>+{numero(progreso.record - progreso.inicio)} kg</strong>
      <div>{[["Primer registro", progreso.inicio, false], ["Récord", progreso.record, true]].map(([k, v, top]) =>
        <span key={String(k)} data-top={top as boolean} style={{ "--h": Math.max(14, Math.min(1, Number(v) / progreso.record) * 68) + "%" } as React.CSSProperties}>
          <b>{numero(Number(v))} kg</b><i/>{k}</span>)}</div>
    </div> })
  if (reto) slides.push({ titulo: "Tu ejercicio más intenso", dato: reto.nombre,
    texto: "Tu mayor RPE promedio, en " + plural(reto.series,"serie registrada","series registradas") + ".",
    arte: <Velocimetro rpe={reto.rpe}/> })
  if (musculo) slides.push({ titulo: "Tu grupo muscular protagonista", dato: musculo.nombre,
    texto: "Es el grupo que más series sumó.",
    arte: <Barra n={musculo.series}/> })
  slides.push({ titulo: "Gracias por ser parte del team RM", dato: "",
    texto: "", arte: <div className={css.cierre}><Logo/><Heart className={css.corazon} size={44} fill="currentColor" aria-hidden="true"/></div> })
  return slides
}

export function RMRecap({ id, nombre, preview, theme }: { id: number, nombre: string, preview: boolean, theme: React.CSSProperties }) {
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [holding, setHolding] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [dir, setDir] = useState(1)
  const [compartiendo, setCompartiendo] = useState(false)
  const [aviso, setAviso] = useState("")
  const story = useRef<HTMLDivElement>(null)
  const start = useRef<{ id: number, x: number, y: number, time: number } | null>(null)
  useEffect(() => {
    if (!open) return
    const sync = () => setHidden(document.hidden)
    sync()
    document.addEventListener("visibilitychange", sync)
    return () => document.removeEventListener("visibilitychange", sync)
  }, [open])
  const query = useQuery<Recap>({
    queryKey: ["rm-recap", id, preview], enabled: open, retry: false, staleTime: 0, gcTime: 0,
    queryFn: async () => {
      const res = await fetch("/api/portal/recap?alumno=" + id)
      if (!res.ok) throw new Error(String(res.status))
      return res.json()
    },
  })
  const slides = query.data?.dias ? historias(query.data, nombre.trim().split(/\s+/)[0]) : []
  const pos = Math.min(index, slides.length - 1)
  const slide = slides[pos]
  const last = pos === slides.length - 1
  const move = (delta: number) => {
    setDir(delta < 0 ? -1 : 1)
    setIndex(Math.max(0, Math.min(slides.length - 1, pos + delta)))
  }
  const playing = open && !paused && !holding && !hidden && !query.isError
  const compartir = async () => {
    const data = query.data
    if (!data || !story.current || compartiendo) return
    setCompartiendo(true)
    setAviso("")
    try {
      const blob = await crearImagenRecap(data, nombre.trim().split(/\s+/)[0], story.current)
      const file = new File([blob], "rm-recap-" + data.anio + ".png", { type: "image/png" })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Mi RM Recap " + data.anio })
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setAviso("No pudimos crear la imagen. Probá de nuevo.")
    } finally {
      setCompartiendo(false)
    }
  }
  const release = () => {
    start.current = null
    setHolding(false)
  }
  return <Dialog.Root open={open} onOpenChange={v => { setOpen(v); setIndex(0); setPaused(false); setAviso(""); release() }}>
    <Dialog.Trigger className={css.banner}>
      <span><strong>RM Recap</strong><small>Ver mi año <ArrowRight size={17}/></small></span><Discos/>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className={css.overlay}/>
      <Dialog.Content ref={story} aria-describedby={undefined} className={css.story} style={theme}
        onKeyDown={e => { if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1) }}
        onPointerDown={e => {
          if (!slide || query.isError || !e.isPrimary || e.button !== 0 || (e.target as Element).closest("button")) return
          start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp }
          setHolding(true)
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onLostPointerCapture={e => { if (start.current?.id === e.pointerId) release() }}
        onPointerCancel={release}
        onPointerUp={e => {
          const origin = start.current
          if (!origin || origin.id !== e.pointerId) return
          release()
          const dx = e.clientX - origin.x
          const dy = e.clientY - origin.y
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
            move(dx < 0 ? 1 : -1)
          } else if (Math.hypot(dx, dy) < 12 && e.timeStamp - origin.time < 350) {
            const { left, width } = e.currentTarget.getBoundingClientRect()
            move(origin.x < left + width / 2 ? -1 : 1)
          }
        }}>
        <div className={css.progress} aria-label={slide ? `Historia ${pos+1} de ${slides.length}` : undefined} role="group">
          {slides.map((_,i) => <i key={i} data-active={i < pos || last}>
            {i === pos && !last && <b className={css.timer}
              style={{ animationPlayState: playing ? "running" : "paused" }}
              onAnimationEnd={() => move(1)} />}
          </i>)}
        </div>
        <header><Dialog.Title>RM Recap {query.data?.anio}</Dialog.Title>
          {slide && !last && !query.isError && <button type="button" aria-label={paused ? "Reanudar" : "Pausar"}
            onClick={() => setPaused(v => !v)}>{paused ? <Play size={18}/> : <Pause size={18}/>}</button>}
          <Dialog.Close aria-label="Cerrar"><X/></Dialog.Close></header>
        {query.isError ? <div role="alert">{preview && ["401","403"].includes(query.error.message) ? "Volvé a iniciar sesión como entrenador para ver este recap." : "No pudimos cargar tu recap."}
          <button onClick={() => query.refetch()}>Reintentar</button></div>
          : !query.data ? <div role="status"><Discos/><p>Preparando tu año…</p></div>
          : !slide ? <p>Tu recap empieza con tu primer entrenamiento del año. Completá un día en la app y guardá tus series para verlo acá.</p>
          : <>
            <section key={pos} aria-live="polite" style={{ "--dir": dir } as React.CSSProperties}>
              <h2>{slide.titulo}</h2>
              {slide.dato && <strong data-long={slide.dato.length > 12}>{slide.dato}</strong>}
              {slide.arte}
              {slide.texto && <p>{slide.texto}</p>}
            </section>
            {last && <footer>
              <button onClick={() => { setPaused(false); setDir(-1); setIndex(0); setAviso("") }}>Volver a ver <RotateCcw size={18}/></button>
              <button onClick={compartir} disabled={compartiendo}>{compartiendo ? "Creando imagen…" : <>Compartir <Share2 size={18}/></>}</button>
              {aviso && <p role="alert">{aviso}</p>}
            </footer>}
          </>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
