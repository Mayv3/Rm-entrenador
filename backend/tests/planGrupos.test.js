import { test } from "node:test"
import assert from "node:assert/strict"
import { estaInactivoPorPago } from "../lib/planGrupos.js"

const pago = (fecha_de_vencimiento, modalidad = "Personalizado RM") => ({ fecha_de_vencimiento, modalidad })

test("pasa a inactivo recién después de un mes vencido", () => {
  assert.equal(estaInactivoPorPago([pago("2026-11-10")], "2026-12-10"), false)
  assert.equal(estaInactivoPorPago([pago("2026-11-10")], "2026-12-11"), true)
})

test("un pago nuevo lo devuelve a su lista", () => {
  assert.equal(estaInactivoPorPago([pago("2026-08-01"), pago("2027-01-15")], "2026-12-28"), false)
})

test("fin de mes: 31/01 + 1 mes es el 28/02", () => {
  assert.equal(estaInactivoPorPago([pago("2026-01-31")], "2026-02-28"), false)
  assert.equal(estaInactivoPorPago([pago("2026-01-31")], "2026-03-01"), true)
})

test("sin pagos de plan la regla no aplica; los servicios no cuentan", () => {
  assert.equal(estaInactivoPorPago([], "2026-12-28"), false)
  assert.equal(estaInactivoPorPago([pago(null)], "2026-12-28"), false)
  assert.equal(estaInactivoPorPago([pago("2026-01-01", "Servicio: Masaje")], "2026-12-28"), false)
  assert.equal(estaInactivoPorPago([pago("2026-01-01"), pago("2027-01-01", "Servicio: Masaje")], "2026-12-28"), true)
})
