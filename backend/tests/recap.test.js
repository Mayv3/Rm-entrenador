// node --test tests/recap.test.js
import { test } from "node:test"
import assert from "node:assert/strict"
import { calcularRecap } from "../lib/recap.js"

function sesion(fecha, semana, series, grupo = "GLÚTEOS", nombre = "Hip thrust") {
  return {
    created_at: fecha, hoja_id: 1, dia_id: 1, semana,
    entrenamiento_registros: [{
      planificacion_ejercicio_id: 7, ejercicio_nombre_snapshot: nombre, series,
      planificacion_ejercicios: { ejercicios: { nombre, grupo_muscular: grupo } },
    }],
  }
}
const carga = (peso_kg, repeticiones, rpe) => ({ peso_kg, repeticiones, rpe })

test("Usa el día argentino, agrupa sesiones y descarta saltos y copias", () => {
  const series = [carga(20, 10, 6)]
  const r = calcularRecap([
    sesion("2026-01-01T02:59:59Z", 1, [{ hecho: true }]),
    sesion("2026-02-01T02:00:00Z", 2, series),
    { ...sesion("2026-01-31T18:00:00Z", 2, [{ hecho: true }]), dia_id: 2 },
    sesion("2026-02-07T18:00:00Z", 3, series),
    sesion("2026-02-14T18:00:00Z", 4, [{ ...carga(80, 10, 10), _saltado: true }]),
  ], 2026)
  assert.equal(r.dias, 1)
  assert.equal(r.meses[0], 1)
  assert.deepEqual(r.fechas, ["2026-01-31"])
  assert.equal(r.progreso, null)
  assert.equal(r.reto.rpe, 6)
})

test("Compara máximos diarios a iguales repeticiones y calcula esfuerzo por serie", () => {
  const r = calcularRecap([
    sesion("2026-03-16", 3, [carga(50, 8, 8), carga(100, 2, 9)]),
    sesion("2026-03-02", 1, [carga(10, 8, 6), carga(30, 8, 7)]),
    sesion("2026-03-09", 2, [carga(0, 10, 9), carga(0, 8, 10)], "TRACCIÓN", "Dominadas"),
    sesion("2026-04-15", 5, [carga(40, 8, 11)]),
  ], 2026)
  assert.equal(r.racha, 3)
  assert.deepEqual(r.diasSemana, [0, 1, 0, 0, 0, 0, 3])
  assert.deepEqual(r.favorito, { nombre: "Hip thrust", series: 5 })
  assert.deepEqual(r.progreso, { nombre: "Hip thrust", inicio: 30, record: 50, reps: 8 })
  assert.deepEqual(r.reto, { nombre: "Dominadas", rpe: 9.5, series: 2 })
  assert.deepEqual(r.musculo, { nombre: "Glúteos", series: 5 })
})

test("No inventa métricas para actividad sin cargas ni esfuerzo", () => {
  const r = calcularRecap([sesion("2026-06-16", 1, [{ hecho: true }], "CARDIO")], 2026)
  assert.equal(r.dias, 1)
  assert.equal(r.progreso, null)
  assert.equal(r.reto, null)
  assert.equal(r.musculo, null)
  assert.equal(calcularRecap([], 2026).dias, 0)
})
