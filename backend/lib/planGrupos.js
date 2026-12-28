// Para las listas del entrenador: un alumno que lleva más de un mes sin pagar tiene su
// planificación en "Finalizadas o inactivas". Se calcula al leer, a partir de los pagos:
// el estado guardado del plan no se toca, así que al pagar vuelve solo a su lista.
// Es independiente del bloqueo del portal (membership.js).

// "YYYY-MM-DD" + 1 mes, recortando al último día si el mes destino es más corto.
function sumarUnMes(fecha) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const ultimoDia = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes, Math.min(dia, ultimoDia))).toISOString().slice(0, 10);
}

export const hoyArgentina = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

// Sin pagos de plan (o sin fecha de vencimiento válida) => false: la regla no aplica.
// Los pagos de servicios sueltos ("Servicio: ...") no cuentan como plan.
export function estaInactivoPorPago(pagos, hoy = hoyArgentina()) {
  const ultimo = (pagos ?? [])
    .filter((p) => !String(p?.modalidad ?? "").startsWith("Servicio:"))
    .map((p) => String(p?.fecha_de_vencimiento ?? "").match(/^\d{4}-\d{2}-\d{2}/)?.[0])
    .filter(Boolean)
    .sort()
    .at(-1);

  return ultimo ? hoy > sumarUnMes(ultimo) : false;
}
