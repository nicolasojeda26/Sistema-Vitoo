'use client'

import { useEffect, useState } from 'react'

/** Evento que da Chrome/Edge cuando el sistema se puede instalar como programa. */
type PedidoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let pedido: PedidoInstalar | null = null
let instalada = false
const avisos = new Set<() => void>()
const avisar = () => avisos.forEach((f) => f())

if (typeof window !== 'undefined') {
  instalada = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    pedido = e as PedidoInstalar
    avisar()
  })
  window.addEventListener('appinstalled', () => {
    pedido = null
    instalada = true
    avisar()
  })
}

/** ¿Se puede descargar el sistema como programa en esta computadora? ¿Ya se está usando instalado? */
export function useInstalable() {
  const [, refrescar] = useState(0)
  useEffect(() => {
    const f = () => refrescar((n) => n + 1)
    avisos.add(f)
    f()
    return () => {
      avisos.delete(f)
    }
  }, [])
  return {
    /** Abierto como programa (ventana propia), no en una pestaña del navegador. */
    instalada,
    /** El navegador ofrece instalarlo con un clic. */
    puede: !!pedido,
    async instalar() {
      if (!pedido) return false
      await pedido.prompt()
      const { outcome } = await pedido.userChoice
      pedido = null
      avisar()
      return outcome === 'accepted'
    },
  }
}
