"use client"

import { useEffect, useRef, useState } from "react"

export function CronometroEnVivo({ inicio }: { inicio: number }) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  // Al llegar a los ejercicios se corre a la derecha para taparlos lo menos posible.
  const ref = useRef<HTMLDivElement>(null)
  const [alLado, setAlLado] = useState(false)
  useEffect(() => {
    const revisar = () => {
      const barra = ref.current
      const lista = barra?.parentElement?.querySelector("[data-lista-ejercicios]")
      setAlLado(!!barra && !!lista && lista.getBoundingClientRect().top < barra.getBoundingClientRect().bottom)
    }
    revisar()
    // En captura, porque en el portal scrollea un panel interno y no la ventana.
    document.addEventListener("scroll", revisar, { capture: true, passive: true })
    return () => document.removeEventListener("scroll", revisar, { capture: true })
  }, [])

  const total = Math.max(0, Math.floor((ahora - inicio) / 1000))
  const horas = Math.floor(total / 3600)
  const dos = (n: number) => String(n).padStart(2, "0")
  const reloj = `${horas ? `${horas}:` : ""}${dos(Math.floor((total % 3600) / 60))}:${dos(total % 60)}`

  return (
    // Cada contenedor ajusta --crono-top según su propio scroll y header.
    <div ref={ref} className="pointer-events-none sticky top-[calc(var(--crono-top,0px)+8px)] z-20 !my-6 flex">
      <div className="grow" />
      <span
        aria-label="Tiempo de entrenamiento"
        className="rounded-full border border-[var(--primary-color)]/30 bg-zinc-950/5 dark:bg-zinc-950/10 px-5 py-2"
      >
        <span className="font-mono text-2xl font-bold leading-none tracking-wider tabular-nums text-foreground dark:text-white [text-shadow:0_0_6px_hsl(var(--background))]">{reloj}</span>
      </span>
      <div className={`transition-[flex-grow] duration-300 ease-out motion-reduce:transition-none ${alLado ? "grow-0" : "grow"}`} />
    </div>
  )
}
