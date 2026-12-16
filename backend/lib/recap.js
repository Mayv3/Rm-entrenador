// Recap anual de un alumno ("RM Recap"). Se calcula acá, en el backend, y el resultado se guarda
// en la tabla alumno_recaps (ver recapStore.js): el front solo lee esa tabla.

export const fechaAR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

const grupos = new Map([
  ["gluteos", "Glúteos"], ["gluteo", "Glúteos"], ["cuadriceps", "Cuádriceps"],
  ["isquios", "Isquios"], ["isquiotibiales", "Isquios"], ["gemelos", "Gemelos"],
  ["core", "Core"], ["abdominales", "Abdominales"], ["hombros", "Hombros"],
  ["triceps", "Tríceps"], ["biceps", "Bíceps"], ["espalda", "Espalda"],
  ["pecho", "Pecho"], ["pectorales", "Pecho"], ["aductores", "Aductores"],
]);
const normalizar = (s) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const seriesDe = (r) => (r.series?.length ? r.series : [r]);
const reales = (r) => seriesDe(r).filter((s) => s && !s._saltado && (Number(s.repeticiones) > 0 || s.hecho));

// Saltar día puede copiar las cargas anteriores sin dejar una marca. Mismo criterio que Ranking RM.
function firma(s) {
  return s.entrenamiento_registros
    .map((r) => JSON.stringify([
      r.planificacion_ejercicio_id ?? r.ejercicio_nombre_snapshot,
      seriesDe(r).map((x) => [x?.peso_kg, x?.repeticiones, x?.rpe, x?.hecho]),
    ]))
    .sort()
    .join("|");
}

// sesiones: [{ created_at, hoja_id, dia_id, semana, entrenamiento_registros: [...] }]
export function calcularRecap(sesiones, anio) {
  const meses = Array(12).fill(0);
  const diasSemana = Array(7).fill(0);
  const dias = new Set();
  const semanas = new Set();
  const musculos = new Map();
  const cargas = new Map();
  const esfuerzos = new Map();
  const frecuentes = new Map();
  const clave = (s, semana) => [s.hoja_id, s.dia_id, semana].join("/");
  const anteriores = new Map(sesiones.map((s) => [clave(s, s.semana), s]));
  for (const sesion of [...sesiones].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))) {
    const dia = fechaAR.format(new Date(sesion.created_at));
    if (!dia.startsWith(anio + "-")) continue;
    const registros = sesion.entrenamiento_registros;
    const anterior = anteriores.get(clave(sesion, sesion.semana - 1));
    if (anterior && registros.some((r) => reales(r).some((s) => Number(s.repeticiones) > 0)) && firma(anterior) === firma(sesion)) continue;
    for (const r of registros) {
      const ejercicio = r.planificacion_ejercicios?.ejercicios;
      const nombre = r.ejercicio_nombre_snapshot?.trim() || ejercicio?.nombre || "";
      const id = normalizar(nombre);
      const grupo = ejercicio && normalizar(ejercicio.nombre) === id
        ? grupos.get(normalizar(ejercicio.grupo_muscular ?? "")) : undefined;
      for (const s of reales(r)) {
        if (!dias.has(dia)) {
          dias.add(dia);
          meses[Number(dia.slice(5, 7)) - 1]++;
          diasSemana[(new Date(dia).getUTCDay() + 6) % 7]++;
          semanas.add(Math.floor((Date.parse(dia) / 86400000 + 3) / 7));
        }
        const reps = Number(s.repeticiones);
        if (!(reps > 0)) continue;
        if (grupo) musculos.set(grupo, (musculos.get(grupo) ?? 0) + 1);
        if (!id || id === "ejercicio") continue;
        const frecuente = frecuentes.get(id) ?? { nombre, series: 0 };
        frecuente.series++;
        frecuentes.set(id, frecuente);
        const rpe = Number(s.rpe);
        if (rpe >= 1 && rpe <= 10) {
          const e = esfuerzos.get(id) ?? { nombre, suma: 0, cantidad: 0 };
          e.suma += rpe;
          e.cantidad++;
          esfuerzos.set(id, e);
        }
        const kg = Number(s.peso_kg);
        if (!(kg > 0)) continue;
        const key = id + "/" + reps;
        const carga = cargas.get(key) ?? { nombre, reps, porDia: new Map() };
        carga.porDia.set(dia, Math.max(kg, carga.porDia.get(dia) ?? 0));
        cargas.set(key, carga);
      }
    }
  }
  let racha = 0, actual = 0;
  for (const semana of semanas) {
    actual = semanas.has(semana - 1) ? actual + 1 : 1;
    racha = Math.max(racha, actual);
  }
  let progreso = null;
  for (const { nombre, reps, porDia } of cargas.values()) {
    const valores = [...porDia.values()];
    const inicio = valores[0], record = Math.max(...valores);
    if (record - inicio > (progreso ? progreso.record - progreso.inicio : 0)) {
      progreso = { nombre, reps, inicio, record };
    }
  }
  const favorito = [...frecuentes.values()].sort((a, b) => b.series - a.series)[0];
  const top = [...musculos].sort((a, b) => b[1] - a[1])[0];
  const reto = [...esfuerzos.values()].sort((a, b) => b.suma / b.cantidad - a.suma / a.cantidad || b.cantidad - a.cantidad)[0];
  return {
    anio, meses, diasSemana, dias: dias.size, fechas: [...dias].sort(), racha, progreso,
    musculo: top ? { nombre: top[0], series: top[1] } : null,
    favorito: favorito ? { nombre: favorito.nombre, series: favorito.series } : null,
    reto: reto ? { nombre: reto.nombre, rpe: reto.suma / reto.cantidad, series: reto.cantidad } : null,
  };
}
