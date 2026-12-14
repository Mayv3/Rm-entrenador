"use client"

import { useEffect, useState } from "react"
import { Timer } from "lucide-react"

export function CronometroEnVivo({ inicio }: { inicio: number }) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const total = Math.max(0, Math.floor((ahora - inicio) / 1000))
  const horas = Math.floor(total / 3600)
  const dos = (n: number) => String(n).padStart(2, "0")
  const reloj = `${horas ? `${horas}:` : ""}${dos(Math.floor((total % 3600) / 60))}:${dos(total % 60)}`

  return (
    <span
      aria-label="Tiempo de entrenamiento"
      className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold tabular-nums border border-[var(--primary-color)]/30 bg-[var(--primary-color)]/15 text-[var(--primary-color)] flex-shrink-0"
    >
      <Timer className="h-4 w-4" />
      {reloj}
    </span>
  )
}
