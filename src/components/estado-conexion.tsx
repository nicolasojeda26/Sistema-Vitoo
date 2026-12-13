'use client'

import { useCallback, useEffect, useState } from 'react'
import { sincronizarVenta } from '@/app/(app)/vender/actions'
import { listarPendientes, subirPendientes, type VentaPendiente } from '@/lib/offline'
// Escucha desde el arranque si el navegador ofrece instalar el sistema como programa.
import '@/lib/instalable'

/** Registra el service worker y le pasa los archivos que ya cargó la página (para poder abrir la caja sin internet). */
function registrarServiceWorker() {
  if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return
  navigator.serviceWorker
    .register('/sw.js', { scope: '/' })
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      const urls = performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((u) => u.startsWith(location.origin) && (u.includes('/_next/static/') || /\.(png|svg|woff2?)$/.test(u)))
      reg.active?.postMessage({ tipo: 'guardar', urls })
    })
    .catch(() => {})
}

/**
 * Aviso de conexión y subida automática de las ventas hechas sin internet.
 * Va en todas las pantallas: si se vendió sin conexión, apenas vuelve internet se suben solas.
 */
export function EstadoConexion() {
  const [enLinea, setEnLinea] = useState(true)
  const [pendientes, setPendientes] = useState<VentaPendiente[]>([])
  const [subiendo, setSubiendo] = useState(false)

  const refrescar = useCallback(() => {
    listarPendientes()
      .then(setPendientes)
      .catch(() => {})
  }, [])

  const subir = useCallback(async () => {
    if (!navigator.onLine) return
    setSubiendo(true)
    try {
      await subirPendientes((d) => sincronizarVenta(d))
    } finally {
      setSubiendo(false)
      refrescar()
    }
  }, [refrescar])

  useEffect(() => {
    registrarServiceWorker()
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- el estado de la conexión es del navegador */
    setEnLinea(navigator.onLine)
    refrescar()
    void subir()
    const online = () => {
      setEnLinea(true)
      void subir()
    }
    const offline = () => setEnLinea(false)
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    window.addEventListener('ventas-pendientes', refrescar)
    // Por si el navegador no avisa que volvió la conexión.
    const reloj = setInterval(() => void subir(), 60_000)
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
      window.removeEventListener('ventas-pendientes', refrescar)
      clearInterval(reloj)
    }
  }, [refrescar, subir])

  const conError = pendientes.filter((p) => p.error)
  if (enLinea && !pendientes.length) return null
  return (
    <div
      role="status"
      className={`mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-sm print:hidden ${
        enLinea ? 'bg-marca-clara text-marca-oscura' : 'bg-alerta-claro text-tinta'
      }`}
    >
      <span>
        {!enLinea ? (
          <>
            <strong>Sin internet.</strong> La caja sigue funcionando: las ventas quedan guardadas en esta computadora
            {pendientes.length ? ` (${pendientes.length} por subir)` : ''}.
          </>
        ) : (
          <>
            {subiendo ? 'Subiendo' : 'Hay'} {pendientes.length} venta{pendientes.length === 1 ? '' : 's'} hecha{pendientes.length === 1 ? '' : 's'} sin conexión
            {subiendo ? '…' : ' por subir.'}
            {conError.length > 0 && !subiendo && (
              <span className="mt-0.5 block text-xs text-error">
                {conError.length === 1 ? 'Una no se pudo subir' : `${conError.length} no se pudieron subir`}: {conError[0].error}
              </span>
            )}
          </>
        )}
      </span>
      {enLinea && pendientes.length > 0 && !subiendo && (
        <button type="button" onClick={() => void subir()} className="rounded-lg bg-papel px-3 py-1.5 text-xs font-semibold text-marca shadow-sm">
          Subir ahora
        </button>
      )}
    </div>
  )
}
