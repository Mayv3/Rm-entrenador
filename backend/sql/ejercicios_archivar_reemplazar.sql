-- Ejercicios: archivar (soft delete) y reemplazar-y-eliminar.
--
-- Un ejercicio en uso no se puede borrar sin perder datos:
--   planificacion_ejercicios.ejercicio_id  -> ON DELETE CASCADE (lo sacaría de los planes con sus dosis)
--   entrenamiento_registros.ejercicio_id   -> ON DELETE RESTRICT (historial de los alumnos)
--   planificacion_plantillas.data (jsonb)  -> referencia sin FK (rompería al aplicar la plantilla)
-- Por eso: si está en uso se archiva (se oculta de la librería) o se reemplaza por otro.

alter table public.ejercicios
  add column if not exists archivado boolean not null default false;

-- Cuántas veces se usa un ejercicio.
create or replace function public.ejercicio_uso(p_id bigint)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'planificaciones', (
      select count(distinct h.planificacion_id)
      from planificacion_ejercicios pe
      join planificacion_dias d on d.id = pe.planificacion_dia_id
      join planificacion_hojas h on h.id = d.hoja_id
      where pe.ejercicio_id = p_id
    ),
    'asignaciones', (select count(*) from planificacion_ejercicios where ejercicio_id = p_id),
    'registros', (select count(*) from entrenamiento_registros where ejercicio_id = p_id),
    'plantillas', (
      select count(*) from planificacion_plantillas
      where jsonb_path_exists(
        data, '$.hojas[*].dias[*].ejercicios[*] ? (@.ejercicio_id == $id)', jsonb_build_object('id', p_id))
    )
  );
$$;

-- Reemplaza todas las referencias de p_origen por p_destino y borra p_origen. Atómico.
create or replace function public.reemplazar_ejercicio(p_origen bigint, p_destino bigint)
returns void
language plpgsql
as $$
begin
  if p_origen = p_destino then
    raise exception 'El ejercicio de reemplazo debe ser distinto';
  end if;
  if not exists (select 1 from ejercicios where id = p_origen) then
    raise exception 'Ejercicio % no existe', p_origen;
  end if;
  if not exists (select 1 from ejercicios where id = p_destino) then
    raise exception 'Ejercicio de reemplazo % no existe', p_destino;
  end if;

  update planificacion_ejercicios set ejercicio_id = p_destino where ejercicio_id = p_origen;
  update entrenamiento_registros  set ejercicio_id = p_destino where ejercicio_id = p_origen;

  update planificacion_plantillas p
  set data = jsonb_set(p.data, '{hojas}', coalesce((
    select jsonb_agg(
      case when jsonb_typeof(h->'dias') = 'array' then
        jsonb_set(h, '{dias}', coalesce((
          select jsonb_agg(
            case when jsonb_typeof(d->'ejercicios') = 'array' then
              jsonb_set(d, '{ejercicios}', coalesce((
                select jsonb_agg(
                  case when (e->>'ejercicio_id')::bigint = p_origen
                    then jsonb_set(e, '{ejercicio_id}', to_jsonb(p_destino))
                    else e end
                  order by eo)
                from jsonb_array_elements(d->'ejercicios') with ordinality as x(e, eo)
              ), '[]'::jsonb))
            else d end
            order by dio)
          from jsonb_array_elements(h->'dias') with ordinality as y(d, dio)
        ), '[]'::jsonb))
      else h end
      order by ho)
    from jsonb_array_elements(p.data->'hojas') with ordinality as z(h, ho)
  ), '[]'::jsonb))
  where jsonb_path_exists(
    p.data, '$.hojas[*].dias[*].ejercicios[*] ? (@.ejercicio_id == $id)', jsonb_build_object('id', p_origen));

  delete from ejercicios where id = p_origen;
end;
$$;
