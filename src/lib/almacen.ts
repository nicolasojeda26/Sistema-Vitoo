import { StorageClient } from '@supabase/storage-js'

/**
 * Archivos de las reparaciones (videos y fotos) en el almacenamiento de Supabase, en un bucket privado.
 * El navegador sube directo a Supabase con una URL firmada (Vercel no acepta archivos tan grandes) y
 * el cliente los ve con enlaces firmados que vencen. Hace falta SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY
 * (la integración de Supabase en Vercel las carga sola).
 */
export const BUCKET = 'reparaciones'
/** Límite por archivo del plan gratuito de Supabase. */
export const MAX_BYTES = 50 * 1024 * 1024

function config() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  return url && clave ? { url: url.replace(/\/$/, ''), clave } : null
}

export const almacenConfigurado = () => config() !== null

let clienteCache: StorageClient | null = null
function cliente(): StorageClient {
  const c = config()
  if (!c) throw new Error('Falta configurar el almacenamiento de archivos (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY).')
  clienteCache ??= new StorageClient(`${c.url}/storage/v1`, { apikey: c.clave, Authorization: `Bearer ${c.clave}` })
  return clienteCache
}

let bucketListo: Promise<void> | null = null
/** Crea el bucket la primera vez (privado, con límite de tamaño y solo videos e imágenes). */
function asegurarBucket(): Promise<void> {
  bucketListo ??= (async () => {
    const c = cliente()
    const { error } = await c.getBucket(BUCKET)
    if (!error) return
    const { error: e2 } = await c.createBucket(BUCKET, { public: false, fileSizeLimit: MAX_BYTES, allowedMimeTypes: ['video/*', 'image/*'] })
    if (e2 && !/already exists/i.test(e2.message)) throw new Error(`No se pudo preparar el almacenamiento: ${e2.message}`)
  })().catch((e) => {
    bucketListo = null
    throw e
  })
  return bucketListo
}

/** URL para que el navegador suba un archivo a `ruta` (vale 2 horas). */
export async function urlDeSubida(ruta: string): Promise<string> {
  await asegurarBucket()
  const { data, error } = await cliente().from(BUCKET).createSignedUploadUrl(ruta)
  if (error || !data) throw new Error(`No se pudo preparar la subida: ${error?.message ?? 'sin respuesta'}`)
  return data.signedUrl
}

export async function existeArchivo(ruta: string): Promise<boolean> {
  const { data } = await cliente().from(BUCKET).exists(ruta)
  return !!data
}

/** Enlaces para ver los archivos, que vencen en `segundos`. */
export async function enlacesFirmados(rutas: string[], segundos = 3600): Promise<Map<string, string>> {
  if (!rutas.length) return new Map()
  const { data, error } = await cliente().from(BUCKET).createSignedUrls(rutas, segundos)
  if (error || !data) return new Map()
  return new Map(data.filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl!]))
}

export async function borrarArchivos(rutas: string[]): Promise<void> {
  if (!rutas.length || !almacenConfigurado()) return
  const { error } = await cliente().from(BUCKET).remove(rutas)
  if (error) throw new Error(`No se pudo borrar el archivo: ${error.message}`)
}
