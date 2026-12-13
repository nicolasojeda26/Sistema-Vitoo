-- Unión con la web de Vito Store: cada artículo traído de la planilla guarda el ID de su fila (columna A).
-- Así, al volver a traer la web, se actualiza el mismo artículo en lugar de duplicarlo.
alter table articulos add column web_id text;
create unique index articulos_web_id on articulos (web_id) where web_id is not null;
