-- La asistencia se fechaba con current_date, que en la base es UTC: un entreno cargado después de
-- las 21:00 de Argentina quedaba con la fecha del día siguiente y no aparecía en "Hoy".
-- Parchea la definición que esté instalada (guardar_sesion_portal.sql está atrasado respecto de la
-- base, no volver a correrlo encima). Idempotente.
do $$
begin
  execute replace(
    pg_get_functiondef('public.guardar_sesion_portal(jsonb)'::regprocedure),
    'current_date',
    '(now() at time zone ''America/Argentina/Cordoba'')::date'
  );
end $$;
