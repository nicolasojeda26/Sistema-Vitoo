import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { secreto } from './secretos'

/**
 * Cifrado de datos sensibles en la base (AES-256-GCM), con la clave del sistema (CLAVE_CIFRADO o la
 * que se genera y guarda la primera vez). `uso` separa las claves de cada tipo de dato.
 */
async function clave(uso: string): Promise<Buffer> {
  const s = process.env.CLAVE_CIFRADO || (await secreto('cifrado'))
  return scryptSync(s, `megacel:${uso}`, 32)
}

export async function cifrarDato(uso: string, texto: string): Promise<string> {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', await clave(uso), iv)
  const datos = Buffer.concat([c.update(texto, 'utf8'), c.final()])
  return ['d1', iv.toString('base64'), c.getAuthTag().toString('base64'), datos.toString('base64')].join('.')
}

export async function descifrarDato(uso: string, guardado: string): Promise<string> {
  const [v, iv, tag, datos] = guardado.split('.')
  if (v !== 'd1') throw new Error('Formato de dato cifrado desconocido.')
  const d = createDecipheriv('aes-256-gcm', await clave(uso), Buffer.from(iv, 'base64'))
  d.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([d.update(Buffer.from(datos, 'base64')), d.final()]).toString('utf8')
}
