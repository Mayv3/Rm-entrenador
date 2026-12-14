-- Contacto de emergencia en la ficha del alumno.
-- Correr ANTES de desplegar el backend: alta y edición de alumnos escriben estas columnas.

alter table public.alumnos
  add column if not exists contacto_emergencia_nombre text,
  add column if not exists contacto_emergencia_telefono text;
