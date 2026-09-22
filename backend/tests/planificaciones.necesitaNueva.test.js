// Test de regresión para el bug: alumnos que terminaban su bloque (semana 5 completa)
// no aparecían en "Necesitan nueva planificación" cuando el sistema acumulaba mucho
// historial de entrenamiento.
//
// Causa: marcarNecesitaNueva() traía TODAS las sesiones "completado" de TODOS los planes
// (sin filtrar por semana ni por hoja activa). Supabase/PostgREST corta las respuestas en
// 1000 filas por defecto cuando no se pagina, así que pasado ese límite algunas filas
// quedaban afuera del cálculo. Fix: filtrar la consulta a solo semana 4/5 y solo la hoja
// activa de cada plan (backend/controllers/planificacionesController.js).
//
// No hay runner de test configurado en el repo (ver AGENTS.md), así que este archivo usa
// el test runner nativo de Node (node:test) — no agrega dependencias nuevas.
// Correr con: npm test  (o: node --test tests/)

import { test } from "node:test"
import assert from "node:assert/strict"
import { marcarNecesitaNueva } from "../controllers/planificacionesController.js"

// Stub mínimo de un query builder estilo supabase-js: encadena .select()/.in()/.eq() y es
// "thenable" (se puede hacer await directamente), igual que el cliente real.
// Simula fielmente el límite de filas de PostgREST: por más rows que matcheen los filtros,
// nunca devuelve más de `maxRows` (el default real de Supabase es 1000 sin paginar).
function makeFakeSupabase(tables, { maxRows = 1000 } = {}) {
  return {
    from(table) {
      const rows = tables[table] ?? []
      const filters = []
      const builder = {
        select() {
          return builder
        },
        in(field, values) {
          filters.push((row) => values.includes(row[field]))
          return builder
        },
        eq(field, value) {
          filters.push((row) => row[field] === value)
          return builder
        },
        then(resolve) {
          const filtered = rows.filter((row) => filters.every((f) => f(row)))
          resolve({ data: filtered.slice(0, maxRows), error: null })
        },
      }
      return builder
    },
  }
}

// Arma N "días" completados en las 6 semanas para una hoja (bloque enteramente terminado).
function sesionesCompletadas({ planificacionId, hojaId, diaIds }) {
  const rows = []
  for (const diaId of diaIds) {
    for (let semana = 1; semana <= 6; semana++) {
      rows.push({ planificacion_id: planificacionId, hoja_id: hojaId, dia_id: diaId, semana, estado: "completado" })
    }
  }
  return rows
}

test("marcarNecesitaNueva detecta el bloque terminado aunque el sistema tenga miles de sesiones completadas históricas (no se trunca por el cap de filas)", async () => {
  // 60 planes "ruido" con su bloque también terminado, para simular una base con mucho
  // historial acumulado (como la real: >1000 sesiones completadas en total) — igual que en
  // producción, donde getPlanificaciones() procesa TODOS los planes juntos en una sola
  // llamada a marcarNecesitaNueva, no uno por uno.
  const NUM_RUIDO = 60
  let sesiones = []
  let planificacionDias = []
  const planes = []

  for (let i = 0; i < NUM_RUIDO; i++) {
    const planId = 1000 + i
    const hojaId = 2000 + i
    const diaIds = [hojaId * 10 + 1, hojaId * 10 + 2, hojaId * 10 + 3, hojaId * 10 + 4]
    planificacionDias.push(...diaIds.map((id) => ({ id, hoja_id: hojaId })))
    sesiones.push(...sesionesCompletadas({ planificacionId: planId, hojaId, diaIds }))
    planes.push({
      id: planId,
      alumno_id: 9000 + i,
      hoja_activa_id: hojaId,
      planificacion_hojas: [{ id: hojaId, numero: 1, deleted_at: null }],
    })
  }

  // El plan bajo prueba (equivalente a Maricel/Meli): su hoja activa terminó semana 5 y 6
  // enteras. Se agrega AL FINAL de la lista de planes/sesiones, a propósito: si la consulta
  // no filtrara por semana y hoja (el bug original), estas serían justamente las filas que
  // un cap de 1000 por planificacion_id-sin-más-filtro dejaría afuera.
  const planId = 78
  const hojaId = 162
  const diaIds = [536, 537, 538, 539, 540]
  planificacionDias.push(...diaIds.map((id) => ({ id, hoja_id: hojaId })))
  sesiones.push(...sesionesCompletadas({ planificacionId: planId, hojaId, diaIds }))
  planes.push({
    id: planId,
    alumno_id: 116,
    hoja_activa_id: hojaId,
    planificacion_hojas: [{ id: hojaId, numero: 2, deleted_at: null }],
  })

  // Confirma que el fixture reproduce el escenario real: más de 1000 sesiones completadas
  // en total, como en producción (1232 al momento de encontrar el bug).
  assert.ok(sesiones.length > 1000, `el fixture debe superar el cap de 1000 filas (tiene ${sesiones.length})`)

  const fakeDb = makeFakeSupabase(
    { planificacion_dias: planificacionDias, entrenamiento_sesiones: sesiones },
    { maxRows: 1000 }
  )

  await marcarNecesitaNueva(planes, fakeDb)
  const planBajoPrueba = planes.find((p) => p.id === planId)

  assert.equal(planBajoPrueba.necesita_nueva, true, "debería marcar necesita_nueva=true: terminó la semana 5 completa")
  assert.equal(planBajoPrueba.casi_completo, false, "necesita_nueva ya cubre este caso, casi_completo no debe pisarlo")
})

test("marcarNecesitaNueva NO marca necesita_nueva cuando la hoja activa recién empieza (caso real post-fix de Maricel/Meli)", async () => {
  const planId = 78
  const hojaId = 162
  const diaIds = [536, 537, 538, 539, 540]

  const fakeDb = makeFakeSupabase({
    planificacion_dias: diaIds.map((id) => ({ id, hoja_id: hojaId })),
    // Solo se completó el día 1 de la semana 1 (hoja recién creada).
    entrenamiento_sesiones: [
      { planificacion_id: planId, hoja_id: hojaId, dia_id: diaIds[0], semana: 1, estado: "completado" },
    ],
  })

  const planes = [
    {
      id: planId,
      alumno_id: 116,
      hoja_activa_id: hojaId,
      planificacion_hojas: [{ id: hojaId, numero: 2, deleted_at: null }],
    },
  ]

  await marcarNecesitaNueva(planes, fakeDb)

  assert.equal(planes[0].necesita_nueva, false)
  assert.equal(planes[0].casi_completo, false)
})

test("marcarNecesitaNueva marca casi_completo (verde) cuando la semana 4 está completa pero la 5 no", async () => {
  const planId = 78
  const hojaId = 162
  const diaIds = [536, 537, 538]

  const sesiones = []
  for (const diaId of diaIds) {
    for (let semana = 1; semana <= 4; semana++) {
      sesiones.push({ planificacion_id: planId, hoja_id: hojaId, dia_id: diaId, semana, estado: "completado" })
    }
  }

  const fakeDb = makeFakeSupabase({
    planificacion_dias: diaIds.map((id) => ({ id, hoja_id: hojaId })),
    entrenamiento_sesiones: sesiones,
  })

  const planes = [
    {
      id: planId,
      alumno_id: 116,
      hoja_activa_id: hojaId,
      planificacion_hojas: [{ id: hojaId, numero: 2, deleted_at: null }],
    },
  ]

  await marcarNecesitaNueva(planes, fakeDb)

  assert.equal(planes[0].necesita_nueva, false)
  assert.equal(planes[0].casi_completo, true)
})
