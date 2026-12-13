// Lo propio de la caja: servicios sin stock, importe libre y ventas sin conexión.
import postgres from 'postgres'
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { migrar } from '../scripts/migrate'
import { abrirCaja, anularVenta, cerrarCaja, registrarVenta, resumenCaja } from '../src/lib/ventas'

const url = process.env.TEST_DATABASE_URL

describe.skipIf(!url)('caja (servicios, importe libre, sin conexión)', () => {
  const sql = postgres(url!, { prepare: false, max: 3, onnotice: () => {}, types: { numeric: { to: 1700, from: [1700], serialize: String, parse: Number } } })
  let suc: number, dep: number, vend: { id: number; rol: 'vendedora' }, cuaderno: number, fotocopia: number, sube: number

  beforeAll(async () => {
    await sql.unsafe('drop schema public cascade; create schema public;')
    await migrar(url!, () => {})
    // De fábrica (migración 016) hay descuentos por forma de pago: acá se prueba con precio de lista.
    await sql`update ajustes set valor = '0' where clave in ('descuento_transferencia', 'descuento_efectivo')`
  })
  afterAll(() => sql.end())
  beforeEach(async () => {
    await sql`truncate venta_pagos, venta_items, ventas, movimientos_caja, cajas, movimientos_stock, stock, producto_codigos, productos, usuarios, depositos, sucursales restart identity cascade`
    ;[{ id: suc }] = await sql`insert into sucursales (nombre) values ('Vito Store') returning id`
    ;[{ id: dep }] = await sql`insert into depositos (nombre, sucursal_id, es_principal) values ('Local', ${suc}, true) returning id`
    const [v] = await sql`insert into usuarios (usuario, nombre, password_hash, rol, sucursal_id, descuento_max) values ('caja', 'Caja', 'x', 'vendedora', ${suc}, 10) returning id`
    vend = { id: v.id, rol: 'vendedora' }
    ;[{ id: cuaderno }] = await sql`insert into productos (codigo, nombre, precio) values ('7792216002154', 'Cuaderno', 7500) returning id`
    ;[{ id: fotocopia }] = await sql`insert into productos (codigo, nombre, precio, es_servicio) values ('1', 'Fotocopia', 200, true) returning id`
    ;[{ id: sube }] = await sql`insert into productos (codigo, nombre, precio, es_servicio, precio_libre) values ('2503171204553', 'Carga SUBE', 0, true, true) returning id`
    await sql`insert into stock (producto_id, deposito_id, cantidad) values (${cuaderno}, ${dep}, 10)`
  })

  const stock = async (p: number) => (await sql`select cantidad from stock where producto_id = ${p} and deposito_id = ${dep}`)[0]?.cantidad ?? null

  it('los servicios no mueven stock, ni al vender ni al anular', async () => {
    await abrirCaja(sql, { usuarioId: vend.id, sucursalId: suc, montoInicial: 0 })
    const r = await registrarVenta(sql, {
      usuario: vend,
      items: [
        { productoId: cuaderno, cantidad: 1, descuentoPct: 0 },
        { productoId: fotocopia, cantidad: 20, descuentoPct: 0 },
      ],
      descuentoGlobalPct: 0,
      pagos: [{ medio: 'efectivo', monto: 11500 }],
      totalEsperado: 11500,
    })
    expect(await stock(cuaderno)).toBe(9)
    expect(await stock(fotocopia)).toBeNull()
    await anularVenta(sql, { ventaId: r.ventaId, usuarioId: vend.id, motivo: 'prueba' })
    expect(await stock(cuaderno)).toBe(10)
    expect(await stock(fotocopia)).toBeNull()
  })

  it('el importe libre se escribe en la caja y es obligatorio', async () => {
    await abrirCaja(sql, { usuarioId: vend.id, sucursalId: suc, montoInicial: 0 })
    await expect(
      registrarVenta(sql, { usuario: vend, items: [{ productoId: sube, cantidad: 1, descuentoPct: 0 }], descuentoGlobalPct: 0, pagos: [{ medio: 'efectivo', monto: 1 }], totalEsperado: 0 }),
    ).rejects.toThrow('Escribí el importe')
    const r = await registrarVenta(sql, {
      usuario: vend,
      items: [{ productoId: sube, cantidad: 1, descuentoPct: 0, precioUnitario: 5000 }],
      descuentoGlobalPct: 0,
      pagos: [{ medio: 'efectivo', monto: 5000 }],
      totalEsperado: 5000,
    })
    expect(r.total).toBe(5000)
    // En un producto con precio fijo, el importe escrito no cuenta (solo vale sin conexión).
    await expect(
      registrarVenta(sql, {
        usuario: vend,
        items: [{ productoId: cuaderno, cantidad: 1, descuentoPct: 0, precioUnitario: 1 }],
        descuentoGlobalPct: 0,
        pagos: [{ medio: 'efectivo', monto: 1 }],
        totalEsperado: 1,
      }),
    ).rejects.toThrow('Cambió el precio')
  })

  it('una venta sin conexión entra una sola vez, con su fecha y los precios que se cobraron', async () => {
    const cajaId = await abrirCaja(sql, { usuarioId: vend.id, sucursalId: suc, montoInicial: 1000 })
    // Mientras estaba sin conexión, alguien subió el precio: se respeta lo cobrado.
    await sql`update productos set precio = 9000 where id = ${cuaderno}`
    const idLocal = randomUUID()
    const creado = new Date(Date.now() - 3600_000)
    const venta = {
      usuario: vend,
      items: [{ productoId: cuaderno, cantidad: 2, descuentoPct: 0, precioUnitario: 7500 }],
      descuentoGlobalPct: 0,
      pagos: [{ medio: 'efectivo' as const, monto: 15000 }],
      efectivoRecibido: 20000,
      totalEsperado: 15000,
      offline: { idLocal, creado, cajaId, sucursalId: suc },
    }
    const a = await registrarVenta(sql, venta)
    const b = await registrarVenta(sql, venta)
    expect(b).toMatchObject({ ventaId: a.ventaId, repetida: true })
    const [v] = await sql`select total, vuelto, offline, creado, caja_id from ventas where id = ${a.ventaId}`
    expect(v).toMatchObject({ total: 15000, vuelto: 5000, offline: true, caja_id: cajaId })
    expect(new Date(v.creado).getTime()).toBe(creado.getTime())
    expect(await stock(cuaderno)).toBe(8)
    expect((await resumenCaja(sql, cajaId)).efectivoEsperado).toBe(16000)
  })

  it('si la caja de ese momento ya se cerró, entra en la abierta; si no hay, abre una', async () => {
    const vieja = await abrirCaja(sql, { usuarioId: vend.id, sucursalId: suc, montoInicial: 0 })
    await cerrarCaja(sql, { cajaId: vieja, usuarioId: vend.id, efectivoContado: 0 })
    const datos = (idLocal: string) => ({
      usuario: vend,
      items: [{ productoId: cuaderno, cantidad: 1, descuentoPct: 0, precioUnitario: 7500 }],
      descuentoGlobalPct: 0,
      pagos: [{ medio: 'efectivo' as const, monto: 7500 }],
      totalEsperado: 7500,
      offline: { idLocal, creado: new Date(), cajaId: vieja, sucursalId: suc },
    })
    const r1 = await registrarVenta(sql, datos(randomUUID()))
    const [{ caja_id: nueva }] = await sql`select caja_id from ventas where id = ${r1.ventaId}`
    expect(nueva).not.toBe(vieja)
    const r2 = await registrarVenta(sql, datos(randomUUID()))
    const [{ caja_id: otra }] = await sql`select caja_id from ventas where id = ${r2.ventaId}`
    expect(otra).toBe(nueva)
  })
})
