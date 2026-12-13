import 'server-only'
import type { Sql } from 'postgres'
import { MIGRACIONES } from './generado/migraciones'
import { LOGO_NEGOCIO } from './generado/semilla'
import { hashPassword } from './password'

/** Migraciones que faltan aplicar (la base vacía las necesita todas). */
export async function migracionesPendientes(sql: Sql): Promise<string[]> {
  const [{ existe }] = await sql<{ existe: boolean }[]>`select to_regclass('public._migraciones') is not null as existe`
  if (!existe) return MIGRACIONES.map((m) => m.nombre)
  const hechas = new Set((await sql<{ nombre: string }[]>`select nombre from _migraciones`).map((r) => r.nombre))
  return MIGRACIONES.filter((m) => !hechas.has(m.nombre)).map((m) => m.nombre)
}

/** Aplica en orden las migraciones que faltan, cada una en su transacción. */
export async function aplicarMigraciones(sql: Sql): Promise<string[]> {
  await sql`create table if not exists _migraciones (nombre text primary key, aplicada timestamptz not null default now())`
  const pendientes = new Set(await migracionesPendientes(sql))
  const aplicadas: string[] = []
  for (const m of MIGRACIONES) {
    if (!pendientes.has(m.nombre)) continue
    await sql.begin(async (tx) => {
      await tx.unsafe(m.sql)
      await tx`insert into _migraciones (nombre) values (${m.nombre})`
    })
    aplicadas.push(m.nombre)
  }
  return aplicadas
}

export async function hayUsuarios(sql: Sql): Promise<boolean> {
  const [{ existe }] = await sql<{ existe: boolean }[]>`select to_regclass('public.usuarios') is not null as existe`
  if (!existe) return false
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from usuarios`
  return n > 0
}

/**
 * Puesta en marcha de Vito Store en una base vacía:
 * crea las tablas, el local con su depósito, la administradora y carga el logo.
 * El catálogo se trae después desde la web (Importar desde la web).
 */
export async function instalar(
  sql: Sql,
  d: { usuario: string; nombre: string; password: string },
): Promise<{ migraciones: number }> {
  const migraciones = await aplicarMigraciones(sql)
  if (await hayUsuarios(sql)) throw new Error('El sistema ya está instalado.')

  await sql.begin(async (tx) => {
    let [suc] = await tx<{ id: number }[]>`select id from sucursales order by id limit 1`
    if (!suc) [suc] = await tx<{ id: number }[]>`insert into sucursales (nombre, direccion) values ('Vito Store', 'Av. Cangallo 136, Corrientes Capital') returning id`
    let [dep] = await tx<{ id: number }[]>`select id from depositos where sucursal_id = ${suc.id} and es_principal`
    if (!dep) [dep] = await tx<{ id: number }[]>`insert into depositos (nombre, sucursal_id, es_principal) values ('Local', ${suc.id}, true) returning id`
    const hash = await hashPassword(d.password)
    await tx`
      insert into usuarios (usuario, nombre, password_hash, rol) values (${d.usuario}, ${d.nombre}, ${hash}, 'admin')`
    await tx`
      insert into ajustes (clave, valor) values ('logo', ${LOGO_NEGOCIO}), ('logo_version', ${String(Date.now())})
      on conflict (clave) do update set valor = excluded.valor`
  })

  return { migraciones: migraciones.length }
}
