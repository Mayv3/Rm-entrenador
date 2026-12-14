// Regla de acceso al portal del alumno.
// Con el plan vencido pierde el acceso desde el día DIA_BLOQUEO de cada mes.
// Antes de ese día solo entra si venció hace GRACE_MONTHS o menos.
// Los pagos de servicios sueltos ("Servicio: ...") no cuentan como plan.

export const GRACE_MONTHS = 1;
export const DIA_BLOQUEO = 11;

// Normaliza una fecha de vencimiento ("YYYY-MM-DD" o ISO) a medianoche local.
function parseVencimiento(value) {
  if (!value) return null;
  const s = String(value);
  const m = s.match(/^\d{4}-\d{2}-\d{2}/);
  const d = m ? new Date(`${m[0]}T00:00:00`) : new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

// true si hay que bloquear el acceso.
// Sin pagos o sin fechas válidas => false (la regla no aplica).
export function isMembershipExpired(pagos, ahora = new Date()) {
  if (!Array.isArray(pagos) || pagos.length === 0) return false;

  const vencimientos = pagos
    .filter((p) => !String(p?.modalidad ?? "").startsWith("Servicio:"))
    .map((p) => parseVencimiento(p?.fecha_de_vencimiento))
    .filter(Boolean);

  if (vencimientos.length === 0) return false;

  // Vencimiento más lejano: el último plan que cubre al alumno.
  const ultimoVencimiento = new Date(Math.max(...vencimientos.map((d) => d.getTime())));

  const hoy = new Date(ahora);
  hoy.setHours(0, 0, 0, 0);

  // El día del vencimiento todavía está al día.
  if (hoy <= ultimoVencimiento) return false;
  if (hoy.getDate() >= DIA_BLOQUEO) return true;

  const limite = new Date(ultimoVencimiento);
  limite.setMonth(limite.getMonth() + GRACE_MONTHS);

  return hoy > limite;
}
