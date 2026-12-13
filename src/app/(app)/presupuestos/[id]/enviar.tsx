'use client'

import { useState } from 'react'

/** Manda el presupuesto por WhatsApp (el texto con la lista y el total). */
export function EnviarPresupuesto({ texto, telefono }: { texto: string; telefono: string | null }) {
  const [tel, setTel] = useState(telefono ?? '')
  const destino = (() => {
    const t = tel.replace(/\D/g, '')
    return t ? (t.startsWith('54') ? t : `549${t.replace(/^0/, '')}`) : ''
  })()
  return (
    <span className="flex items-center gap-1">
      <input
        value={tel}
        onChange={(e) => setTel(e.target.value)}
        inputMode="tel"
        placeholder="Celular"
        aria-label="Celular para mandar el presupuesto"
        className="h-10 w-32 rounded-lg border border-linea bg-papel px-3 text-sm"
      />
      <a
        href={`https://wa.me/${destino}?text=${encodeURIComponent(texto)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-10 items-center rounded-lg bg-[#1f9d55] px-3 text-sm font-semibold text-white hover:bg-[#188046]"
      >
        WhatsApp
      </a>
    </span>
  )
}
