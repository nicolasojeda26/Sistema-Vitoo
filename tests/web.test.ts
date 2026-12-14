// Productos traídos de la planilla de la web de Vito Store.
import postgres from 'postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { migrar } from '../scripts/migrate'
import { leerCatalogoWeb, leerPrecio, leerTalles } from '../src/lib/web-vito'
import { importarWeb } from '../src/lib/web-vito-db'
import { esEan13 } from '../src/lib/codigos'

//        A     B                         C            D          E   F     G            H               I    J..N
const fila = (id: string, nombre: string, cat: string, precio: string, stock: string, talle: string, color: string, cant: string) =>
  [id, nombre, cat, precio, 'https://x/foto.jpg', stock, talle, color, cant, '', '', '', '', '']

describe('lectura de la planilla de la web', () => {
  it('junta las filas del mismo ID (una por talle, con su cantidad)', () => {
    const r = leerCatalogoWeb([
      fila('7', 'Corpiño push up', 'Corpiños-Tops', '12990', 'SI', '85', '', '3'),
      fila('7', 'Corpiño push up', 'Corpiños-Tops', '12990', 'SI', '90', '', ''),
      fila('7', 'Corpiño push up', 'Corpiños-Tops', '12990', 'SI', '95', '', '2'),
    ])
    expect(r.filas).toHaveLength(1)
    expect(r.filas[0].variantes.map((v) => [v.talle, v.cantidad])).toEqual([['85', 3], ['90', null], ['95', 2]])
    expect(r.avisos).toEqual([])
  })
  it('lee los precios como la web', () => {
    expect(leerPrecio('18500')).toBe(18500)
    expect(leerPrecio('$ 25.000')).toBe(25000)
    expect(leerPrecio('25,5')).toBe(25500)
    expect(leerPrecio('12.990,50')).toBe(12990.5)
    expect(leerPrecio('')).toBe(0)
  })
  it('entiende los talles como los escribe ella', () => {
    expect(leerTalles('S al XL')).toEqual(['S', 'M', 'L', 'XL'])
    expect(leerTalles('s, m, l')).toEqual(['S', 'M', 'L'])
    expect(leerTalles('85 / 90 / 95')).toEqual(['85', '90', '95'])
    expect(leerTalles('Talle único')).toEqual(['Único'])
    expect(leerTalles('')).toEqual([])
    expect(leerTalles('M al 2XL')).toEqual(['M', 'L', 'XL', '2XL'])
    expect(leerTalles('M/L y xl/xxl')).toEqual(['M/L', 'XL/2XL'])
    expect(leerTalles('36-42')).toEqual(['36-42'])
  })
  it('arma una variante por talle y color, y avisa lo raro', () => {
    const r = leerCatalogoWeb([
      fila('1', 'Conjunto Passion', 'Conjuntos', '18500', 'SI', 'S, M', 'Negro, Rojo', ''),
      fila('2', 'Medias red', 'Medias', '3500', 'SI', '', '', '7'),
      ['', '', '', '', ''],
      fila('', 'Sin ID', 'Varios', '1000', 'NO', '', '', ''),
      fila('2', 'Repetido', 'Varios', '1000', 'SI', '', '', ''),
    ])
    expect(r.filas.map((f) => [f.webId, f.variantes.length, f.variantes[0].cantidad])).toEqual([
      ['1', 4, null],
      ['2', 1, 7],
      ['fila-5', 1, null],
    ])
    expect(r.filas[0].variantes[0]).toEqual({ color: 'Negro', talle: 'S', orden: 1, cantidad: null })
    expect(r.avisos.length).toBe(2)
    // El ID repetido se suma al artículo «Medias red» (sin talle: no agrega variantes nuevas).
    expect(r.filas[1].variantes).toHaveLength(1)
  })
})

const url = process.env.TEST_DATABASE_URL

describe.skipIf(!url)('traer la web a la caja', () => {
  const sql = postgres(url!, { prepare: false, max: 3, onnotice: () => {}, types: { numeric: { to: 1700, from: [1700], serialize: String, parse: Number } } })
  let dep: number, usuarioId: number

  beforeAll(async () => {
    await sql.unsafe('drop schema public cascade; create schema public;')
    await migrar(url!, () => {})
  })
  afterAll(() => sql.end())
  beforeEach(async () => {
    await sql`truncate movimientos_stock, stock, producto_codigos, productos, articulos, categorias, usuarios, depositos, sucursales restart identity cascade`
    const [{ id: suc }] = await sql`insert into sucursales (nombre) values ('Vito Store') returning id`
    ;[{ id: dep }] = await sql`insert into depositos (nombre, sucursal_id, es_principal) values ('Local', ${suc}, true) returning id`
    ;[{ id: usuarioId }] = await sql`insert into usuarios (usuario, nombre, password_hash, rol) values ('admin', 'Admin', 'x', 'admin') returning id`
  })

  const stockDe = async (nombre: string) =>
    (await sql`select coalesce(s.cantidad, 0)::int as c from productos p left join stock s on s.producto_id = p.id where p.nombre = ${nombre}`)[0]?.c

  it('crea artículos con un código de barras por variante y carga el stock de los simples', async () => {
    const { filas } = leerCatalogoWeb([
      fila('1', 'Conjunto Passion', 'Conjuntos', '18500', 'SI', 'S, M', 'Negro', '5'),
      fila('2', 'Medias red', 'Medias', '3500', 'SI', '', '', '7'),
    ])
    const r = await importarWeb(sql, { filas, depositoId: dep, usuarioId })
    expect(r).toEqual({ creados: 2, actualizados: 0, variantes: 3, conStock: 1, aContar: 2 })

    const ps = await sql`select codigo, nombre, precio, talle, color from productos where articulo_id is not null order by id`
    expect(ps.map((p) => p.nombre)).toEqual(['Conjunto Passion Negro S', 'Conjunto Passion Negro M', 'Medias red'])
    expect(ps.every((p) => esEan13(p.codigo))).toBe(true)
    expect(new Set(ps.map((p) => p.codigo)).size).toBe(3)
    expect(ps[0].precio).toBe(18500)
    expect(await stockDe('Medias red')).toBe(7)
    expect(await stockDe('Conjunto Passion Negro S')).toBe(0)
    const [cat] = await sql`select c.nombre from productos p join categorias c on c.id = p.categoria_id where p.nombre = 'Medias red'`
    expect(cat.nombre).toBe('Medias')
  })

  it('al volver a traerla actualiza sin duplicar ni pisar el stock de la caja', async () => {
    await importarWeb(sql, { filas: leerCatalogoWeb([fila('2', 'Medias red', 'Medias', '3500', 'SI', '', '', '7')]).filas, depositoId: dep, usuarioId })
    const [{ codigo }] = await sql`select codigo from productos where nombre = 'Medias red'`
    // En la caja se vendieron 2.
    await sql`update stock set cantidad = 5`

    const otra = leerCatalogoWeb([
      fila('2', 'Medias de red', 'Medias', '4000', 'SI', '', '', '9'),
      fila('3', 'Body encaje', 'Bodys', '22000', 'SI', 'M', 'Negro', '1'),
    ]).filas
    const r = await importarWeb(sql, { filas: otra, depositoId: dep, usuarioId })
    expect(r).toMatchObject({ creados: 1, actualizados: 1, variantes: 1 })
    const [m] = await sql`select codigo, nombre, precio from productos where codigo = ${codigo}`
    expect(m).toMatchObject({ nombre: 'Medias de red', precio: 4000 })
    expect(await stockDe('Medias de red')).toBe(5)
    expect((await sql`select count(*)::int as n from articulos`)[0].n).toBe(2)
  })

  it('carga el stock contado por talle (planilla base, una fila por talle)', async () => {
    const { filas } = leerCatalogoWeb([
      fila('7', 'Corpiño push up', 'Corpiños-Tops', '12990', 'SI', '85', '', '3'),
      fila('7', 'Corpiño push up', 'Corpiños-Tops', '12990', 'SI', '90', '', ''),
      fila('7', 'Corpiño push up', 'Corpiños-Tops', '12990', 'SI', '95', '', '2'),
    ])
    const r = await importarWeb(sql, { filas, depositoId: dep, usuarioId })
    expect(r).toEqual({ creados: 1, actualizados: 0, variantes: 3, conStock: 2, aContar: 1 })
    expect(await stockDe('Corpiño push up 85')).toBe(3)
    expect(await stockDe('Corpiño push up 90')).toBe(0)
    expect(await stockDe('Corpiño push up 95')).toBe(2)
  })

  it('suma los talles nuevos que se agregan en la web', async () => {
    await importarWeb(sql, { filas: leerCatalogoWeb([fila('9', 'Top deportivo', 'Tops', '9000', 'SI', 'S, M', '', '')]).filas, depositoId: dep, usuarioId })
    const r = await importarWeb(sql, { filas: leerCatalogoWeb([fila('9', 'Top deportivo', 'Tops', '9000', 'SI', 'S, M, L', '', '')]).filas, depositoId: dep, usuarioId })
    expect(r).toMatchObject({ creados: 0, actualizados: 1, variantes: 1 })
    const ts = await sql`select talle from productos where articulo_id is not null order by orden_talle`
    expect(ts.map((t) => t.talle)).toEqual(['S', 'M', 'L'])
  })
})
