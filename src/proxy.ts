import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE_SESION, leerSesion } from '@/lib/sesion'

// Chequeo rápido: sin sesión válida, al login. La verificación completa
// (usuario activo, rol) la hace cada página y cada acción con lib/dal.
export async function proxy(req: NextRequest) {
  const sesion = await leerSesion(req.cookies.get(COOKIE_SESION)?.value)
  const enLogin = req.nextUrl.pathname === '/login'
  // /instalar: la puesta en marcha (tiene su propia clave). /logo: para el login y los tickets.
  const publica = enLogin || ['/activar', '/logo', '/instalar'].includes(req.nextUrl.pathname)
  if (!sesion && !publica) return NextResponse.redirect(new URL('/login', req.url))
  if (sesion && enLogin) {
    // Sesión vencida del lado del servidor: se borra la cookie y se muestra el login.
    if (req.nextUrl.searchParams.has('salir')) {
      const r = NextResponse.next()
      r.cookies.delete(COOKIE_SESION)
      return r
    }
    return NextResponse.redirect(new URL('/', req.url))
  }
  // La ruta, para que las páginas sepan dónde está la persona (los técnicos solo ven el área técnica).
  // Se pisa siempre: no se puede mandar desde el navegador.
  const cabeceras = new Headers(req.headers)
  cabeceras.set('x-ruta', req.nextUrl.pathname)
  return NextResponse.next({ request: { headers: cabeceras } })
}

export const config = {
  // sw.js y la página sin conexión se sirven sin sesión (el service worker los necesita siempre).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw\\.js|sin-conexion\\.html|.*\\.(?:png|svg|jpg|ico)$).*)'],
}
