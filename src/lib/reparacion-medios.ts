import { randomUUID } from 'node:crypto'
import type { Sql, TransactionSql } from 'postgres'
import { borrarArchivos, enlacesFirmados, existeArchivo, MAX_BYTES, urlDeSubida } from './almacen'
import { puedeEn } from './permisos'

/**
 * Videos y fotos de una reparación (por ejemplo, la filmación de la falla para presupuestar).
 * Se ven en el enlace de seguimiento del cliente y se pueden borrar cuando se quiera.
 */
type Tx = Sql | TransactionSql
type Quien = { id: number; rol: 'admin' | 'vendedora' | 'deposito'; sucursal_id: number | null; permisos?: readonly string[] }

export const MAX_MEDIOS = 10
export class ErrorMedio extends Error {}

export type Medio = { id: number; tipo: 'video' | 'foto'; nombre: string | null; descripcion: string | null; bytes: number | null; creado: Date; subio: string | null; url: string | null }

const EXTENSION: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'video/3gpp': '3gp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
}

const tipoDe = (mime: string): 'video' | 'foto' | null => (mime.startsWith('video/') ? 'video' : mime.startsWith('image/') ? 'foto' : null)

async function reparacionPropia(sql: Tx, u: Quien, id: number) {
  if (!puedeEn(u, 'reparaciones') && !puedeEn(u, 'reparaciones_estado')) throw new ErrorMedio('No tenés permiso para cargar videos.')
  const [r] = await sql<{ id: number; sucursal_id: number; estado: string }[]>`select id, sucursal_id, estado from reparaciones where id = ${id}`
  if (!r || (u.rol !== 'admin' && r.sucursal_id !== u.sucursal_id)) throw new ErrorMedio('No encontramos esa reparación.')
  return r
}

/** Paso 1: valida y devuelve la URL firmada para que el navegador suba el archivo directo al almacenamiento. */
export async function pedirSubida(sql: Tx, d: { usuario: Quien; reparacionId: number; mime: string; bytes: number }): Promise<{ url: string; ruta: string }> {
  const r = await reparacionPropia(sql, d.usuario, d.reparacionId)
  if (r.estado === 'cancelado') throw new ErrorMedio('La reparación está cancelada.')
  const tipo = tipoDe(d.mime)
  if (!tipo) throw new ErrorMedio('Solo se pueden subir videos o fotos.')
  if (!(d.bytes > 0)) throw new ErrorMedio('El archivo está vacío.')
  if (d.bytes > MAX_BYTES)
    throw new ErrorMedio(`El archivo pesa ${(d.bytes / 1024 / 1024).toFixed(0)} MB y el máximo es ${MAX_BYTES / 1024 / 1024} MB. Grabá un video más corto o en menor calidad (720p).`)
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from reparacion_medios where reparacion_id = ${r.id}`
  if (n >= MAX_MEDIOS) throw new ErrorMedio(`Ya tiene ${MAX_MEDIOS} archivos: borrá alguno para subir otro.`)
  const ext = EXTENSION[d.mime] ?? (tipo === 'video' ? 'mp4' : 'jpg')
  const ruta = `r${r.id}/${randomUUID()}.${ext}`
  return { url: await urlDeSubida(ruta), ruta }
}

/** Paso 2: el navegador terminó de subir; se comprueba que el archivo esté y se registra. */
export async function confirmarSubida(
  sql: Tx,
  d: { usuario: Quien; reparacionId: number; ruta: string; mime: string; bytes: number; nombre?: string | null; descripcion?: string | null },
): Promise<number> {
  const r = await reparacionPropia(sql, d.usuario, d.reparacionId)
  const tipo = tipoDe(d.mime)
  if (!tipo || !new RegExp(`^r${r.id}/[0-9a-f-]{36}\\.[a-z0-9]{2,5}$`).test(d.ruta)) throw new ErrorMedio('El archivo no es válido.')
  if (!(await existeArchivo(d.ruta))) throw new ErrorMedio('El archivo no terminó de subirse. Probá de nuevo.')
  const [m] = await sql<{ id: number }[]>`
    insert into reparacion_medios (reparacion_id, ruta, tipo, nombre, bytes, descripcion, subido_por)
    values (${r.id}, ${d.ruta}, ${tipo}, ${String(d.nombre ?? '').slice(0, 200) || null}, ${Math.round(d.bytes)},
      ${String(d.descripcion ?? '').trim().slice(0, 300) || null}, ${d.usuario.id})
    on conflict (ruta) do update set descripcion = excluded.descripcion
    returning id`
  await sql`insert into reparacion_eventos (reparacion_id, estado, nota, usuario_id)
    values (${r.id}, 'nota', ${tipo === 'video' ? 'Subió un video para el cliente.' : 'Subió una foto para el cliente.'}, ${d.usuario.id})`
  return m.id
}

export async function eliminarMedio(sql: Tx, d: { usuario: Quien; id: number }): Promise<number> {
  const [m] = await sql<{ id: number; reparacion_id: number; ruta: string; tipo: string }[]>`select id, reparacion_id, ruta, tipo from reparacion_medios where id = ${d.id}`
  if (!m) throw new ErrorMedio('Ese archivo ya no está.')
  await reparacionPropia(sql, d.usuario, m.reparacion_id)
  await borrarArchivos([m.ruta])
  await sql`delete from reparacion_medios where id = ${m.id}`
  await sql`insert into reparacion_eventos (reparacion_id, estado, nota, usuario_id)
    values (${m.reparacion_id}, 'nota', ${m.tipo === 'video' ? 'Borró un video.' : 'Borró una foto.'}, ${d.usuario.id})`
  return m.reparacion_id
}

/** Videos y fotos, con enlaces para verlos que vencen en una hora (si el almacenamiento está configurado). */
export async function mediosDe(sql: Tx, reparacionId: number, conEnlaces: boolean): Promise<Medio[]> {
  const filas = await sql<(Omit<Medio, 'url'> & { ruta: string })[]>`
    select m.id, m.tipo, m.nombre, m.descripcion, m.bytes::float as bytes, m.creado, u.nombre as subio, m.ruta
    from reparacion_medios m left join usuarios u on u.id = m.subido_por
    where m.reparacion_id = ${reparacionId} order by m.creado`
  const enlaces = conEnlaces && filas.length ? await enlacesFirmados(filas.map((f) => f.ruta)).catch(() => new Map<string, string>()) : new Map<string, string>()
  return filas.map(({ ruta, ...f }) => ({ ...f, url: enlaces.get(ruta) ?? null }))
}
