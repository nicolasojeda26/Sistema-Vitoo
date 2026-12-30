import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { requerirUsuario } from '@/lib/dal'
import { Encabezado } from '@/components/ui'
import { Etiquetas, type LineaEtiqueta } from './etiquetas'

export const metadata: Metadata = { title: 'Etiquetas' }

export default async function EtiquetasPage(props: PageProps<'/etiquetas'>) {
  const u = await requerirUsuario()
  const sp = await props.searchParams
  const operacion = Number(sp.operacion) || null
  const producto = Number(sp.producto) || null
  const articulo = Number(sp.articulo) || null
  const deLaWeb = sp.web === '1'
  const categoria = Number(sp.categoria) || null
  const sql = db()

  // Lista inicial: lo que entró en un ingreso (una etiqueta por unidad) o un producto suelto.
  let iniciales: LineaEtiqueta[] = []
  if (operacion) {
    iniciales = await sql<LineaEtiqueta[]>`
      select p.id, p.codigo, p.nombre, p.precio, abs(m.cantidad)::int as cantidad
      from operaciones_stock o
      join movimientos_stock m on m.operacion_id = o.id and m.deposito_id = o.deposito_destino_id
      join productos p on p.id = m.producto_id
      left join depositos dd on dd.id = o.deposito_destino_id
      left join depositos od on od.id = o.deposito_origen_id
      where o.id = ${operacion}
        ${u.rol === 'admin' ? sql`` : sql`and (dd.sucursal_id = ${u.sucursal_id} or od.sucursal_id = ${u.sucursal_id})`}
      order by p.nombre`
  } else if (deLaWeb) {
    // Todo lo traído de la web: una etiqueta por unidad en stock (mínimo una), para pegar en cada prenda.
    iniciales = await sql<LineaEtiqueta[]>`
      select p.id, p.codigo, p.nombre, p.precio, a.nombre as articulo,
        nullif(concat_ws(' · ', case when p.talle is not null then 'Talle ' || p.talle end, p.color), '') as variante,
        greatest(1, coalesce((select sum(s.cantidad) from stock s join depositos d on d.id = s.deposito_id
          where s.producto_id = p.id ${u.rol === 'admin' ? sql`` : sql`and d.sucursal_id = ${u.sucursal_id}`}), 0))::int as cantidad
      from productos p join articulos a on a.id = p.articulo_id
      where a.web_id is not null and p.activo ${categoria ? sql`and a.categoria_id = ${categoria}` : sql``}
      order by lower(a.nombre), lower(coalesce(p.color, '')), p.orden_talle`
  } else if (articulo) {
    // Todas las variantes de un artículo: tantas etiquetas como unidades haya en la sucursal (mínimo una).
    iniciales = await sql<LineaEtiqueta[]>`
      select p.id, p.codigo, p.nombre, p.precio, a.nombre as articulo,
        nullif(concat_ws(' · ', case when p.talle is not null then 'Talle ' || p.talle end, p.color), '') as variante,
        greatest(1, coalesce((select sum(s.cantidad) from stock s join depositos d on d.id = s.deposito_id
          where s.producto_id = p.id ${u.rol === 'admin' ? sql`` : sql`and d.sucursal_id = ${u.sucursal_id}`}), 0))::int as cantidad
      from productos p join articulos a on a.id = p.articulo_id where p.articulo_id = ${articulo} and p.activo
      order by lower(coalesce(p.color, '')), p.orden_talle`
  } else if (producto) {
    iniciales = await sql<LineaEtiqueta[]>`select id, codigo, nombre, precio, 1 as cantidad from productos where id = ${producto}`
  }

  // Categorías de los productos traídos de la web, para cargar sus etiquetas de una vez.
  const categoriasWeb = await sql<{ id: number; nombre: string; n: number }[]>`
    select c.id, c.nombre, count(p.id)::int as n
    from articulos a join categorias c on c.id = a.categoria_id join productos p on p.articulo_id = a.id and p.activo
    where a.web_id is not null group by c.id, c.nombre order by c.nombre`

  return (
    <>
      <div className="print:hidden">
        <Encabezado
          titulo="Etiquetas"
          detalle="Imprimí etiquetas con el nombre del producto arriba y el código de barras abajo (el precio es opcional). Cargá los productos de la web por categoría o escaneá uno por uno."
        />
      </div>
      <Etiquetas key={`${operacion}-${producto}-${articulo}-${deLaWeb}-${categoria}`} iniciales={iniciales} categoriasWeb={categoriasWeb} webCargada={deLaWeb ? (categoria ?? 0) : null} />
    </>
  )
}
