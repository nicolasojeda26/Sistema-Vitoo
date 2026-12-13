import 'server-only'
import { importPKCS8, SignJWT } from 'jose'

/** ¿Están cargadas las credenciales de la planilla de la web (las mismas que usa vitoostore)? */
export function hayPlanillaWeb(env: Record<string, string | undefined> = process.env): boolean {
  return !!(env.SHEET_ID && env.CLIENT_EMAIL && env.PRIVATE_KEY)
}

/**
 * Lee la primera hoja de la planilla de la web (A2:N) con la cuenta de servicio de Google,
 * solo lectura. Sin la librería de Google: firma el pedido de acceso con jose.
 */
export async function leerPlanillaWeb(): Promise<string[][]> {
  const { SHEET_ID, CLIENT_EMAIL, PRIVATE_KEY } = process.env
  if (!SHEET_ID || !CLIENT_EMAIL || !PRIVATE_KEY) throw new Error('Faltan SHEET_ID, CLIENT_EMAIL o PRIVATE_KEY.')
  const clave = await importPKCS8(PRIVATE_KEY.replace(/\\n/g, '\n').replace(/^"|"$/g, ''), 'RS256')
  const ahora = Math.floor(Date.now() / 1000)
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/spreadsheets.readonly' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(CLIENT_EMAIL)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(ahora)
    .setExpirationTime(ahora + 600)
    .sign(clave)
  const tok = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
    cache: 'no-store',
  })
  if (!tok.ok) throw new Error(`Google no aceptó la cuenta de servicio (${tok.status}). Revisá CLIENT_EMAIL y PRIVATE_KEY.`)
  const { access_token } = (await tok.json()) as { access_token: string }
  const r = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(SHEET_ID)}/values/A2:N?valueRenderOption=UNFORMATTED_VALUE`,
    { headers: { authorization: `Bearer ${access_token}` }, cache: 'no-store' },
  )
  if (r.status === 403) throw new Error('La planilla no está compartida con la cuenta de servicio (CLIENT_EMAIL).')
  if (!r.ok) throw new Error(`No se pudo leer la planilla (${r.status}). Revisá SHEET_ID.`)
  const datos = (await r.json()) as { values?: unknown[][] }
  return (datos.values ?? []).map((fila) => fila.map((c) => String(c ?? '')))
}
