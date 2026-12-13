import { db } from '@/lib/db'
import { usuarioActual } from '@/lib/dal'
import { tienePermiso } from '@/lib/permisos'

// Catálogo completo para la caja: se guarda en la computadora para vender aun sin internet.
// Unos 4.000 productos pesan ~500 KB (comprimido, bastante menos).
export async function GET() {
  const u = await usuarioActual()
  if (!u || !tienePermiso(u, 'vender')) return Response.json({ error: 'Sin sesión' }, { status: 401 })
  const [caja] = await db()<{ id: number; sucursal_id: number; sucursal: string; abierta: Date }[]>`
    select c.id, c.sucursal_id, s.nombre as sucursal, c.abierta
    from cajas c join sucursales s on s.id = c.sucursal_id
    where c.usuario_id = ${u.id} and c.cerrada is null`
  const sucursalId = caja?.sucursal_id ?? u.sucursal_id
  const productos = await db()<Record<string, unknown>[]>`
    select p.id, p.codigo, p.nombre, p.precio, p.precio_transferencia, p.precio_efectivo,
      p.es_servicio as servicio, p.precio_libre, c.nombre as categoria,
      coalesce(vv.n, 0)::int as vendidos,
      coalesce((select s.cantidad from stock s join depositos d on d.id = s.deposito_id
                where s.producto_id = p.id and d.sucursal_id = ${sucursalId} and d.es_principal), 0) as stock,
      coalesce((select array_agg(pc.codigo order by pc.codigo) from producto_codigos pc where pc.producto_id = p.id), '{}') as codigos
    from productos p left join categorias c on c.id = p.categoria_id
    left join (select i.producto_id, sum(i.cantidad) as n from venta_items i join ventas v on v.id = i.venta_id
               where v.estado = 'completada' and v.creado > now() - interval '60 days' group by i.producto_id) vv on vv.producto_id = p.id
    where p.activo
    order by p.nombre`
  return Response.json(
    { generado: new Date().toISOString(), caja: caja ? { id: caja.id, sucursalId: caja.sucursal_id, sucursal: caja.sucursal, abierta: caja.abierta } : null, productos },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
