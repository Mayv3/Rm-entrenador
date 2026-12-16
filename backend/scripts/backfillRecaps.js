/**
 * backfillRecaps.js
 *
 * Calcula y guarda en alumno_recaps el RM Recap del año de todos los alumnos con
 * entrenamientos completados. Correr una vez después de crear la tabla
 * (backend/sql/alumno_recaps.sql) y, si hace falta, para regenerar todo.
 *
 * Uso: node backend/scripts/backfillRecaps.js [año]
 */

import { supabase } from "../lib/supabase.js";
import { anioActual, recalcularRecap } from "../lib/recapStore.js";

const anio = Number(process.argv[2]) || anioActual();

const ids = new Set();
for (let desde = 0; ; desde += 1000) {
  const { data, error } = await supabase
    .from("entrenamiento_sesiones")
    .select("alumno_id")
    .eq("estado", "completado")
    .gte("created_at", `${anio}-01-01T00:00:00-03:00`)
    .lt("created_at", `${anio + 1}-01-01T00:00:00-03:00`)
    .order("id")
    .range(desde, desde + 999);
  if (error) throw new Error(error.message);
  data.forEach((s) => ids.add(s.alumno_id));
  if (data.length < 1000) break;
}

let fallidos = 0;
for (const id of ids) {
  try {
    const r = await recalcularRecap(id, anio);
    console.log(`alumno ${id}: ${r.dias} días`);
  } catch (e) {
    fallidos++;
    console.error(`alumno ${id}: ${e.message}`);
  }
}
console.log(`Listo: ${ids.size - fallidos}/${ids.size} recaps de ${anio}.`);
process.exit(fallidos ? 1 : 0);
