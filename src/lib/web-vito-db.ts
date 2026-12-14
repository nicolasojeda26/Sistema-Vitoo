import type { Sql } from 'postgres'
import { crearVariantes, sincronizarVariantes } from './articulos'
import type { FilaWeb } from './web-vito'

export type ResumenWeb = {
  /** Artículos nuevos (productos de la web que la caja no tenía). */
  creados: number
  /** Artículos que ya estaban: se actualizó nombre, categoría y precio. */
  actualizados: number
  /** Variantes nuevas, cada una con su código de barras. */
  variantes: number
  /** Variantes nuevas que quedaron con stock (las que traen su cantidad en la columna I). */
  conStock: number
  /** Variantes nuevas que quedaron en 0: hay que contarlas. */
  aContar: number
}

/**
 * Guarda en la caja los productos de la web. Un producto ya traído se reconoce por el ID de la web
 * y se actualiza: nombre, categoría y precio de todas sus variantes; los talles o colores nuevos se suman.
 * El stock solo se carga en las variantes nuevas que traen su cantidad (nunca se pisa el que ya lleva la caja).
 */
export async function importarWeb(sql: Sql, opts: { filas: FilaWeb[]; depositoId: number; usuarioId: number }): Promise<ResumenWeb> {
  const total: ResumenWeb = { creados: 0, actualizados: 0, variantes: 0, conStock: 0, aContar: 0 }
  const LOTE = 100
  for (let i = 0; i < opts.filas.length; i += LOTE) {
    const filas = opts.filas.slice(i, i + LOTE)
    await sql.begin(async (tx) => {
      await tx`select set_config('app.usuario_id', ${String(opts.usuarioId)}, true), set_config('app.origen', 'Productos traídos de la web', true)`
      for (const f of filas) {
        let categoriaId: number | null = null
        if (f.categoria) {
          await tx`insert into categorias (nombre) values (${f.categoria}) on conflict (lower(nombre)) do nothing`
          ;[{ id: categoriaId }] = await tx<{ id: number }[]>`select id from categorias where lower(nombre) = lower(${f.categoria})`
        }
        let [a] = await tx<{ id: number; nombre: string; categoria_id: number | null }[]>`
          select id, nombre, categoria_id from articulos where web_id = ${f.webId}`
        if (a) {
          ;[a] = await tx<{ id: number; nombre: string; categoria_id: number | null }[]>`
            update articulos set nombre = ${f.nombre}, categoria_id = coalesce(${categoriaId}, categoria_id), activo = true, actualizado = now()
            where id = ${a.id} returning id, nombre, categoria_id`
          await sincronizarVariantes(tx, a.id)
          total.actualizados++
        } else {
          ;[a] = await tx<{ id: number; nombre: string; categoria_id: number | null }[]>`
            insert into articulos (nombre, categoria_id, web_id) values (${f.nombre}, ${categoriaId}, ${f.webId})
            returning id, nombre, categoria_id`
          total.creados++
        }
        const ids = await crearVariantes(tx, a, f.variantes, { costo: 0, precio: f.precio, stock_minimo: 0 })
        total.variantes += ids.length
        if (f.precio > 0) await tx`update productos set precio = ${f.precio}, actualizado = now() where articulo_id = ${a.id} and precio <> ${f.precio}`

        // Stock inicial: solo en las variantes recién creadas que traen su cantidad (nunca se pisa el que lleva la caja).
        const nuevas = new Set(ids)
        for (const v of f.variantes) {
          const [p] = await tx<{ id: number }[]>`
            select id from productos where articulo_id = ${a.id}
              and lower(coalesce(color, '')) = lower(${v.color ?? ''}) and lower(coalesce(talle, '')) = lower(${v.talle ?? ''})`
          if (!p || !nuevas.has(p.id)) continue
          const cantidad = v.cantidad ?? 0
          if (cantidad > 0) {
            await tx`insert into stock (producto_id, deposito_id, cantidad) values (${p.id}, ${opts.depositoId}, ${cantidad})
                     on conflict (producto_id, deposito_id) do update set cantidad = excluded.cantidad`
            await tx`insert into movimientos_stock (producto_id, deposito_id, cantidad, tipo, motivo, usuario_id)
                     values (${p.id}, ${opts.depositoId}, ${cantidad}, 'carga_inicial', 'Traído de la web', ${opts.usuarioId})`
            total.conStock++
          } else total.aContar++
        }
      }
    })
  }
  return total
}
