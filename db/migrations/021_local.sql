-- Vito Store: varios códigos por producto, importe libre y la caja sin conexión.

-- Un producto puede tener varios códigos de barras (el de fábrica y el de la etiqueta del local). El principal queda en productos.codigo; el resto, acá.
create table producto_codigos (
  codigo text not null check (length(trim(codigo)) > 0),
  producto_id int not null references productos(id) on delete cascade
);
create unique index producto_codigos_codigo on producto_codigos (lower(codigo));
create index producto_codigos_producto on producto_codigos (producto_id);

-- Un mismo código no puede apuntar a dos productos (ni como principal ni como alternativo).
create function codigo_unico_global() returns trigger language plpgsql as $$
begin
  if tg_table_name = 'producto_codigos' then
    if exists (select 1 from productos where lower(codigo) = lower(new.codigo) and id <> new.producto_id) then
      raise exception 'El código % ya es de otro producto', new.codigo using errcode = '23505';
    end if;
  else
    if exists (select 1 from producto_codigos where lower(codigo) = lower(new.codigo) and producto_id <> new.id) then
      raise exception 'El código % ya es de otro producto', new.codigo using errcode = '23505';
    end if;
  end if;
  return new;
end $$;
create trigger producto_codigos_unico before insert or update on producto_codigos
  for each row execute function codigo_unico_global();
create trigger productos_codigo_unico before insert or update of codigo on productos
  for each row execute function codigo_unico_global();

-- Servicios (arreglos, envíos): se venden pero no llevan stock.
-- Precio libre (envíos, recargos, lo que no tiene código): el importe se escribe en la caja al venderlo.
alter table productos
  add column es_servicio boolean not null default false,
  add column precio_libre boolean not null default false;

-- Ventas hechas sin conexión: llegan después con un id generado en la caja (no se duplican)
-- y la fecha real en que se hicieron.
alter table ventas
  add column id_local uuid,
  add column offline boolean not null default false;
create unique index ventas_id_local on ventas (id_local) where id_local is not null;

-- Tipo de presupuesto (por ahora todos «comun»; las columnas de lista escolar quedan sin uso).
alter table presupuestos
  add column tipo text not null default 'comun' check (tipo in ('comun', 'escolar')),
  add column alumno text check (length(alumno) <= 80),
  add column escuela text check (length(escuela) <= 80),
  add column grado text check (length(grado) <= 40);
-- Un presupuesto puede llevar cosas que el local no tiene cargadas: se cotizan igual, a mano.
alter table presupuesto_items alter column codigo drop not null;

alter table producto_codigos enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on producto_codigos from anon, authenticated;
  end if;
end $$;

-- Datos del negocio de entrada (se cambian en Ajustes del negocio).
insert into ajustes (clave, valor) values
  ('nombre_negocio', 'Vito Store'),
  ('direccion_negocio', 'Av. Cangallo 136, Corrientes Capital'),
  ('telefono_negocio', '3794-088240'),
  ('instagram_negocio', '@vitoo.store'),
  ('facebook_negocio', ''),
  ('color_marca', '#5c24b3'),
  ('pie_ticket', '¡Gracias por tu compra! Cambios dentro de los 15 días con este ticket y la prenda con su etiqueta.'),
  ('validez_presupuesto', '7'),
  -- Sin descuentos por forma de pago de entrada (se activan en Ajustes si los usan).
  ('descuento_transferencia', '0'),
  ('descuento_efectivo', '0'),
  ('pie_presupuesto', 'Precios sujetos a cambio sin previo aviso. Consultá por WhatsApp al 3794-088240.')
on conflict (clave) do update set valor = excluded.valor
  where ajustes.clave <> 'nombre_negocio' or ajustes.valor in ('Mi negocio', '');

-- Roles para un solo local: sin área técnica ni envíos entre sucursales.
update roles set permisos = '{vender,clientes,ingreso}', descripcion = 'Atiende la caja: vende, cobra y hace presupuestos.' where sistema and base = 'vendedora';
delete from roles r where r.nombre = 'Área técnica' and not exists (select 1 from usuarios u where u.rol_id = r.id);
delete from roles r where r.sistema and r.base = 'deposito' and not exists (select 1 from usuarios u where u.rol_id = r.id);
-- Un rol de supervisión para quien maneja el local sin ser dueña: stock, precios y reportes del día.
insert into roles (nombre, descripcion, base, permisos)
select 'Encargada', 'Maneja el local: caja, stock, precios, compras y anular ventas.', 'admin',
  '{vender,clientes,credito,anular_ventas,descuento_libre,productos,ingreso,ajustes_stock,compras,gastos,reportes}'
where not exists (select 1 from roles where nombre = 'Encargada');
-- La sucursal única se llama como el local (las de prueba no se tocan).
update sucursales set direccion = 'Av. Cangallo 136, Corrientes Capital' where nombre = 'Vito Store' and direccion is null;
