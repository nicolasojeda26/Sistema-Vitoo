'use client'

import Link from 'next/link'
import { useInstalable } from '@/lib/instalable'

/** Botón «Descargar en esta PC»: instala el sistema como programa. No aparece si ya se usa instalado. */
export function BotonDescargar({ className, texto = 'Descargar en esta PC' }: { className?: string; texto?: string }) {
  const { instalada, puede, instalar } = useInstalable()
  if (instalada) return null
  if (puede)
    return (
      <button type="button" onClick={() => void instalar()} className={className}>
        {texto}
      </button>
    )
  return (
    <Link href="/descargar" className={className}>
      {texto}
    </Link>
  )
}
