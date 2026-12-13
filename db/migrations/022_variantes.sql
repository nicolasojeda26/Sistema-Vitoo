-- Listas sugeridas para artículos con variantes, pensadas para lencería y ropa interior.
-- Solo se reemplazan si nadie las cambió.
update ajustes set valor = 'Letras: XS, S, M, L, XL, XXL, XXXL
Corpiño: 85, 90, 95, 100, 105, 110
Números: 1, 2, 3, 4, 5, 6
Único: Único'
where clave = 'curvas_talles' and valor like 'Letras: XS, S, M, L, XL, XXL%';

update ajustes set valor = 'Negro, Blanco, Nude, Rojo, Bordó, Rosa, Fucsia, Lila, Celeste, Azul, Verde, Gris, Animal print, Surtido'
where clave = 'colores_frecuentes' and valor = 'Negro, Blanco, Gris, Azul, Celeste, Beige, Marrón, Rojo, Rosa, Verde';

-- «VARIOS»: para cobrar lo que no tiene código (y lo cargado a mano en un presupuesto). Servicio con importe en la caja.
insert into productos (codigo, nombre, precio, es_servicio, precio_libre)
select 'VARIOS', 'VARIOS (sin código)', 0, true, true
where not exists (select 1 from productos where lower(codigo) = 'varios')
  and not exists (select 1 from producto_codigos where lower(codigo) = 'varios');
