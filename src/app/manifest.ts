import type { MetadataRoute } from 'next'

/** Permite "instalar" el sistema en la computadora o tablet de la caja, como una app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Vito Store · Caja y stock',
    short_name: 'Vito Store',
    description: 'Caja, stock y presupuestos de Vito Store',
    start_url: '/vender',
    scope: '/',
    display: 'standalone',
    background_color: '#f6f3fc',
    theme_color: '#3d136b',
    lang: 'es-AR',
    icons: [
      { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
