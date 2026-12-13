-- Videos y fotos de la reparación (se ven en el enlace de seguimiento del cliente), desbloqueo del
-- equipo (patrón o PIN) y un estado para que el técnico avise que terminó: «lista» la marca la sucursal.

-- ── Videos y fotos ──────────────────────────────────────────────────────
-- El archivo vive en el almacenamiento de Supabase (bucket privado «reparaciones»); acá, la referencia.
create table reparacion_medios (
  id serial primary key,
  reparacion_id int not null references reparaciones(id) on delete cascade,
  ruta text not null unique check (length(ruta) <= 300),
  tipo text not null check (tipo in ('video', 'foto')),
  nombre text check (length(nombre) <= 200),
  bytes bigint check (bytes >= 0),
  descripcion text check (length(descripcion) <= 300),
  creado timestamptz not null default now(),
  subido_por int references usuarios(id) on delete set null
);
create index reparacion_medios_reparacion on reparacion_medios (reparacion_id, creado);

-- ── Desbloqueo del equipo ───────────────────────────────────────────────
-- Patrón y/o PIN, cifrados. Se borran solos al entregar o cancelar el equipo.
alter table reparaciones add column desbloqueo text check (length(desbloqueo) <= 2000);
create function reparaciones_borrar_desbloqueo() returns trigger language plpgsql as $$
begin
  if new.estado in ('entregado', 'cancelado') then new.desbloqueo := null; end if;
  return new;
end $$;
create trigger reparaciones_borrar_desbloqueo before update of estado on reparaciones
  for each row execute function reparaciones_borrar_desbloqueo();

-- ── Estado «reparado» del área técnica ──────────────────────────────────
-- El técnico avisa que terminó; la sucursal la marca lista (con importe y garantía) cuando le llega.
insert into reparacion_etapas (nombre, fase, orden)
select 'Reparado, vuelve a la sucursal', 'en_reparacion', coalesce((select max(orden) from reparacion_etapas where fase = 'en_reparacion'), 70) + 5
where not exists (select 1 from reparacion_etapas where lower(nombre) = 'reparado, vuelve a la sucursal');

alter table reparacion_medios enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on reparacion_medios from anon, authenticated;
    revoke all on reparacion_medios_id_seq from anon, authenticated;
  end if;
end $$;
