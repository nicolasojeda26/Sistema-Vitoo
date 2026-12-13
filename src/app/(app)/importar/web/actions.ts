'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requerirPermiso } from '@/lib/dal'
import { leerPlanillaWeb } from '@/lib/hoja-google'
import { leerCatalogoWeb, type LecturaWeb } from '@/lib/web-vito'
import { importarWeb, type ResumenWeb } from '@/lib/web-vito-db'

/** Lee la planilla de la web directo de Google (no guarda nada). */
export async function leerDeLaWeb(): Promise<LecturaWeb | { error: string }> {
  await requerirPermiso('configuracion')
  try {
    return leerCatalogoWeb(await leerPlanillaWeb())
  } catch (e) {
    console.error(e)
    return { error: (e as Error).message || 'No se pudo leer la planilla de la web.' }
  }
}

const Variante = z.object({ talle: z.string().max(30).nullable(), color: z.string().max(30).nullable(), orden: z.number().int() })
const Fila = z.object({
  fila: z.number().int(),
  webId: z.string().trim().min(1).max(40),
  nombre: z.string().trim().min(1).max(150),
  categoria: z.string().trim().max(60).nullable(),
  precio: z.number().nonnegative().max(1e10),
  cantidad: z.number().int().min(0).max(1e6).nullable(),
  hayStock: z.boolean(),
  variantes: z.array(Variante).min(1).max(60),
})
const Lote = z.object({ filas: z.array(Fila).max(200), depositoId: z.number().int() })

export async function importarLoteWeb(datos: z.input<typeof Lote>): Promise<ResumenWeb | { error: string }> {
  const u = await requerirPermiso('configuracion')
  const r = Lote.safeParse(datos)
  if (!r.success) return { error: 'Los datos del lote no son válidos.' }
  const [dep] = await db()`select 1 from depositos where id = ${r.data.depositoId} and activo`
  if (!dep) return { error: 'El depósito elegido no existe o está inactivo.' }
  try {
    const res = await importarWeb(db(), { ...r.data, usuarioId: u.id })
    revalidatePath('/productos')
    revalidatePath('/categorias')
    return res
  } catch (e) {
    console.error(e)
    return { error: 'No se pudo guardar este lote. Probá de nuevo.' }
  }
}
