'use client'

import { useEffect, useState } from 'react'

type Tema = 'sistema' | 'claro' | 'oscuro'
const CLAVE = 'sistema-stock-tema'

function aplicarTema(tema: Tema) {
  const oscuro = tema === 'oscuro' || (tema === 'sistema' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = oscuro ? 'oscuro' : 'claro'
}

export function SelectorTema() {
  const [tema, setTema] = useState<Tema>('sistema')

  // El tema guardado se lee recién al montar: en el servidor no hay localStorage.
  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTema(guardado === 'claro' || guardado === 'oscuro' ? guardado : 'sistema')
    } catch {}
  }, [])

  useEffect(() => {
    aplicarTema(tema)
    if (tema !== 'sistema') return
    const medio = window.matchMedia('(prefers-color-scheme: dark)')
    const alCambiarSistema = () => aplicarTema('sistema')
    medio.addEventListener('change', alCambiarSistema)
    return () => medio.removeEventListener('change', alCambiarSistema)
  }, [tema])

  function cambiarTema(nuevo: Tema) {
    setTema(nuevo)
    try {
      localStorage.setItem(CLAVE, nuevo)
    } catch {}
    aplicarTema(nuevo)
  }

  const NOMBRES: Record<Tema, string> = { sistema: 'Según el sistema', claro: 'Claro', oscuro: 'Oscuro' }
  const siguiente: Record<Tema, Tema> = { sistema: 'claro', claro: 'oscuro', oscuro: 'sistema' }
  return (
    <button
      type="button"
      onClick={() => cambiarTema(siguiente[tema])}
      title={`Apariencia: ${NOMBRES[tema]} (tocá para cambiar)`}
      aria-label={`Apariencia: ${NOMBRES[tema]}. Cambiar`}
      className="nav-logout flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-tinta-suave hover:bg-fondo hover:text-tinta"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {tema === 'claro' ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : tema === 'oscuro' ? (
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 3v18" />
            <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" />
          </>
        )}
      </svg>
    </button>
  )
}
