'use server'

import { timingSafeEqual } from 'node:crypto'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { usuarioActual } from '@/lib/dal'
import { aplicarMigraciones, hayUsuarios, instalar } from '@/lib/instalacion'
import { PASSWORD_MIN } from '@/lib/password'
import { generarCodigoAcceso } from '@/lib/acceso'

export type EstadoInstalar = { error?: string; ok?: string }

function claveCorrecta(dada: string): boolean {
  const esperada = (process.env.CLAVE_INSTALACION ?? '').trim()
  if (esperada.length < 4) return false
  const a = Buffer.from(dada.trim())
  const b = Buffer.from(esperada)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Primera vez: tablas, local, administradora, y logo. */
export async function instalarSistema(_: EstadoInstalar, f: FormData): Promise<EstadoInstalar> {
  if (!claveCorrecta(String(f.get('clave') ?? ''))) return { error: 'La clave de instalación no es correcta.' }
  const usuario = String(f.get('usuario') ?? '').trim().toLowerCase()
  const nombre = String(f.get('nombre') ?? '').trim()
  const password = String(f.get('password') ?? '')
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) return { error: 'El usuario va en minúsculas, sin espacios (3 a 30 letras o números).' }
  if (!nombre) return { error: 'Poné tu nombre.' }
  if (password.length < PASSWORD_MIN) return { error: `La contraseña tiene que tener al menos ${PASSWORD_MIN} caracteres.` }
  try {
    if (await hayUsuarios(db())) return { error: 'El sistema ya está instalado. Entrá con tu usuario.' }
    await instalar(db(), { usuario, nombre, password })
  } catch (e) {
    console.error(e)
    return { error: `No se pudo instalar: ${(e as Error).message}` }
  }
  redirect('/login')
}

/** Actualizaciones de la base (migraciones nuevas): la administración, o con la clave. */
export async function actualizarBase(_: EstadoInstalar, f: FormData): Promise<EstadoInstalar> {
  let permitido = claveCorrecta(String(f.get('clave') ?? ''))
  if (!permitido) {
    try {
      const u = await usuarioActual()
      permitido = !!u && u.permisos.includes('configuracion')
    } catch {}
  }
  if (!permitido) return { error: 'Entrá como administración o poné la clave de instalación.' }
  try {
    const hechas = await aplicarMigraciones(db())
    return { ok: hechas.length ? `Listo: se aplicaron ${hechas.join(', ')}.` : 'La base ya estaba al día.' }
  } catch (e) {
    console.error(e)
    return { error: `No se pudo actualizar: ${(e as Error).message}` }
  }
}

export type EstadoRecuperar = { error?: string; usuario?: string; codigo?: string }

/** Recuperar el acceso de la administración con la clave de instalación: da un código para /activar. */
export async function recuperarAcceso(_: EstadoRecuperar, f: FormData): Promise<EstadoRecuperar> {
  if (!claveCorrecta(String(f.get('clave') ?? ''))) return { error: 'La clave de instalación no es correcta.' }
  const pedido = String(f.get('usuario') ?? '').trim().toLowerCase()
  const sql = db()
  const [u] = pedido
    ? await sql<{ id: number; usuario: string }[]>`select id, usuario from usuarios where usuario = ${pedido} and activo`
    : await sql<{ id: number; usuario: string }[]>`select id, usuario from usuarios where activo order by id limit 1`
  if (!u) return { error: pedido ? `No existe el usuario "${pedido}". Dejalo vacío para usar el primero que se creó.` : 'No hay usuarios.' }
  const codigo = await generarCodigoAcceso(sql, u.id, true)
  await sql`delete from intentos_login where usuario = ${u.usuario}`
  return { usuario: u.usuario, codigo }
}
