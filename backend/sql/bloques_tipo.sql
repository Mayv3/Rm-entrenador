-- Bloques de entrenamiento tipados (Aeróbico, Core, Complex, WOD, AMRAP, Tabata).
-- Los ejercicios que comparten `orden` y tienen tipo_bloque forman un bloque.
-- `es_aerobico` se conserva y pasa a significar "va en un bloque" (true si tipo_bloque no es null):
-- el registro del alumno (tilde único) sigue funcionando igual para todos los tipos.
-- Correr en Supabase de producción (dijpwbstginrebktrpgy) ANTES de desplegar el backend.

ALTER TABLE planificacion_ejercicios
  ADD COLUMN IF NOT EXISTS tipo_bloque text;

ALTER TABLE planificacion_ejercicios
  DROP CONSTRAINT IF EXISTS planificacion_ejercicios_tipo_bloque_check;
ALTER TABLE planificacion_ejercicios
  ADD CONSTRAINT planificacion_ejercicios_tipo_bloque_check
  CHECK (tipo_bloque IS NULL OR tipo_bloque IN ('aerobico', 'core', 'complex', 'wod', 'amrap', 'tabata'));

-- Los aeróbicos existentes quedan como bloque Aeróbico.
UPDATE planificacion_ejercicios
   SET tipo_bloque = 'aerobico'
 WHERE es_aerobico = true
   AND tipo_bloque IS NULL;
