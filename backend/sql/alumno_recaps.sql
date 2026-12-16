-- RM Recap precalculado: una fila por alumno y año con el resumen ya procesado.
-- El backend la recalcula cuando cambian las sesiones del alumno (backend/lib/recapStore.js)
-- y el front solo la lee. Correr ANTES de desplegar, y después cargar los datos existentes con:
--   node backend/scripts/backfillRecaps.js
--
-- Idempotente.

create table if not exists public.alumno_recaps (
  alumno_id bigint not null references public.alumnos(id) on delete cascade,
  anio smallint not null,
  datos jsonb not null,
  calculado_at timestamptz not null default now(),
  primary key (alumno_id, anio)
);
