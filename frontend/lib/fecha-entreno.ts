// Día en que el alumno cargó la sesión por primera vez, p. ej. "lun, 08/12".
// No se usa `fecha_entrenamiento` porque el portal no la completa.
export function formatFechaEntreno(sesion: { iniciado_at?: string | null; created_at?: string | null }) {
  const iso = sesion.iniciado_at ?? sesion.created_at
  if (!iso) return null
  return new Date(iso).toLocaleDateString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  })
}
