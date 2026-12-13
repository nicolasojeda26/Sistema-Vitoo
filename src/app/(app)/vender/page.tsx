import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { puede, requerirVendedor } from '@/lib/dal'
import { cajaAbierta } from '@/lib/ventas'
import { datosNegocio, descuentosPago, leerAjustes } from '@/lib/ajustes'
import { Encabezado, Tarjeta, TituloTarjeta } from '@/components/ui'
import { AperturaCaja } from './apertura'
import { PuntoDeVenta } from './punto-de-venta'
import type { ProductoVenta } from './actions'

export const metadata: Metadata = { title: 'Vender' }

export default async function VenderPage(props: PageProps<'/vender'>) {
  const u = await requerirVendedor()
  const caja = await cajaAbierta(db(), u.id)

  if (!caja) {
    const sucursales =
      u.rol === 'admin' ? await db()<{ id: number; nombre: string }[]>`select id, nombre from sucursales where activa order by nombre` : []
    return (
      <>
        <Encabezado titulo="Vender" detalle="Para empezar a vender, abrí tu caja con el efectivo que hay para dar cambio." />
        <Tarjeta className="max-w-md">
          <TituloTarjeta>Abrir caja</TituloTarjeta>
          <AperturaCaja sucursales={sucursales} sucursalPropia={u.sucursal_nombre} />
        </Tarjeta>
      </>
    )
  }

  const ajustes = await leerAjustes()
  // «Cobrar en la caja» desde un presupuesto: sus productos pasan al carrito.
  const idPres = Number((await props.searchParams).presupuesto)
  type LineaPres = ProductoVenta & { cantidad: number; descuentoPct: number; importe: number | null }
  const desdePresupuesto: LineaPres[] =
    Number.isInteger(idPres) && idPres > 0
      ? await db()<LineaPres[]>`
          select p.id, p.codigo, p.nombre, p.precio, p.precio_transferencia, p.precio_efectivo, p.es_servicio as servicio, p.precio_libre,
            coalesce((select s.cantidad from stock s join depositos d on d.id = s.deposito_id
                      where s.producto_id = p.id and d.sucursal_id = ${caja.sucursal_id} and d.es_principal), 0) as stock,
            sum(i.cantidad)::int as cantidad, max(i.descuento_pct)::float as "descuentoPct",
            case when p.precio_libre then max(i.precio)::float end as importe
          from presupuesto_items i join presupuestos pr on pr.id = i.presupuesto_id
          join productos p on p.id = i.producto_id and p.activo
          where i.presupuesto_id = ${idPres} and pr.estado <> 'cancelado'
            ${u.rol === 'admin' ? db()`` : db()`and pr.sucursal_id = ${u.sucursal_id}`}
          group by p.id`
      : []
  // Lo cargado a mano en el presupuesto (no está en el sistema) pasa como una línea de «VARIOS» con su importe.
  const aMano =
    desdePresupuesto.length || (Number.isInteger(idPres) && idPres > 0)
      ? await db()<{ nombre: string; subtotal: number }[]>`
          select i.nombre, (i.cantidad * i.precio * (1 - i.descuento_pct / 100))::float as subtotal
          from presupuesto_items i join presupuestos pr on pr.id = i.presupuesto_id
          where i.presupuesto_id = ${idPres} and pr.estado <> 'cancelado' and i.producto_id is null
            ${u.rol === 'admin' ? db()`` : db()`and pr.sucursal_id = ${u.sucursal_id}`}
          order by i.id`
      : []
  if (aMano.length) {
    const [varios] = await db()<ProductoVenta[]>`
      select id, codigo, nombre, precio, precio_transferencia, precio_efectivo, es_servicio as servicio, precio_libre, 0 as stock
      from productos where lower(codigo) = 'varios' and activo and precio_libre limit 1`
    const importe = Math.round(aMano.reduce((t, x) => t + x.subtotal, 0) * 100) / 100
    if (varios) desdePresupuesto.push({ ...varios, cantidad: 1, descuentoPct: 0, importe })
  }
  return (
    <PuntoDeVenta
      usuarioId={u.id}
      cajaId={caja.id}
      sucursalId={caja.sucursal_id}
      sucursal={caja.sucursal}
      abierta={caja.abierta.toISOString()}
      descuentoMax={puede(u, 'descuento_libre') ? 100 : u.descuento_max}
      descuentos={descuentosPago(ajustes)}
      negocio={datosNegocio(ajustes)}
      inicial={desdePresupuesto.length || aMano.length ? { lineas: desdePresupuesto, presupuestoId: idPres, aMano: aMano.map((x) => x.nombre) } : null}
    />
  )
}
