// Guarda el RM Recap de cada alumno ya procesado en la tabla alumno_recaps.
import { supabase } from "./supabase.js";
import { calcularRecap, fechaAR } from "./recap.js";

export const anioActual = () => Number(fechaAR.format(new Date()).slice(0, 4));

async function traerSesiones(alumnoId, anio) {
  const sesiones = [];
  for (let desde = 0; ; desde += 100) {
    const { data, error } = await supabase
      .from("entrenamiento_sesiones")
      .select(`created_at, hoja_id, dia_id, semana,
        entrenamiento_registros(planificacion_ejercicio_id, ejercicio_nombre_snapshot,
          peso_kg, repeticiones, rpe, series, planificacion_ejercicios(ejercicios(nombre, grupo_muscular)))`)
      .eq("alumno_id", alumnoId)
      .eq("estado", "completado")
      .gte("created_at", `${anio}-01-01T00:00:00-03:00`)
      .lt("created_at", `${anio + 1}-01-01T00:00:00-03:00`)
      .order("id")
      .range(desde, desde + 99);
    if (error) throw new Error(error.message);
    sesiones.push(...data);
    if (data.length < 100) return sesiones;
  }
}

export async function recalcularRecap(alumnoId, anio = anioActual()) {
  const datos = calcularRecap(await traerSesiones(alumnoId, anio), anio);
  const { error } = await supabase
    .from("alumno_recaps")
    .upsert({ alumno_id: alumnoId, anio, datos, calculado_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  return datos;
}

// Lo llaman los endpoints que cambian sesiones. No espera ni falla: el guardado del alumno ya
// está hecho y, si esto falla, el recap queda con el último valor hasta el próximo cambio.
// Si ya hay un cálculo en curso para ese alumno, pide uno más al terminar (los datos cambiaron).
const enCurso = new Map();
export function programarRecap(alumnoId) {
  const id = Number(alumnoId);
  if (!Number.isFinite(id)) return;
  if (enCurso.has(id)) return void (enCurso.get(id).repetir = true);
  const estado = { repetir: false };
  enCurso.set(id, estado);
  (async () => {
    do {
      estado.repetir = false;
      try {
        await recalcularRecap(id);
      } catch (e) {
        console.error(`Error calculando el recap del alumno ${id}:`, e.message);
      }
    } while (estado.repetir);
    enCurso.delete(id);
  })();
}
