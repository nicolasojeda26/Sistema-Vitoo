'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { requerirPermiso } from '@/lib/dal'
import { aplicarMigraciones } from '@/lib/instalacion'

export async function aplicarActualizacion(_: { ok?: boolean; error?: string }): Promise<{ ok?: boolean; error?: string }> {
  await requerirPermiso('configuracion')
  try {
    await aplicarMigraciones(db())
  } catch (e) {
    console.error('actualizar base', e)
    return { error: 'No se pudo actualizar. Probá de nuevo en un rato o avisá a Litoral Dev.' }
  }
  revalidatePath('/', 'layout')
  return { ok: true }
}
