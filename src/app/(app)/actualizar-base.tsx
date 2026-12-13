'use client'

import { useActionState } from 'react'
import { aplicarActualizacion } from './actualizar-base-action'

/** Aviso en Inicio cuando una versión nueva del sistema trae cambios para la base de datos. */
export function ActualizarBase({ pendientes }: { pendientes: number }) {
  const [estado, accion, enviando] = useActionState(aplicarActualizacion, {} as { ok?: boolean; error?: string })
  if (estado.ok)
    return <div className="rounded-xl border border-ok/30 bg-ok-claro px-4 py-3 text-sm font-medium text-ok">Listo: el sistema quedó actualizado.</div>
  return (
    <form action={accion} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-acento/50 bg-acento/15 px-4 py-3">
      <p className="text-sm">
        <b>Hay una actualización del sistema lista</b> ({pendientes} cambio{pendientes === 1 ? '' : 's'} en la base de datos). Tarda unos segundos.
        {estado.error && <span className="mt-1 block text-error">{estado.error}</span>}
      </p>
      <button type="submit" disabled={enviando} className="h-10 rounded-lg bg-marca px-4 text-sm font-semibold text-white disabled:opacity-60">
        {enviando ? 'Actualizando…' : 'Actualizar ahora'}
      </button>
    </form>
  )
}
