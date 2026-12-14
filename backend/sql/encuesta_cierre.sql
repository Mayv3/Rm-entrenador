-- Encuesta de cierre del bloque: cuándo la envió el alumno (null = pendiente).
-- Correr ANTES de desplegar: sin esta columna el último día queda bloqueado sin poder destrabarse.

alter table public.planificacion_hojas
  add column if not exists encuesta_enviada_at timestamptz;
