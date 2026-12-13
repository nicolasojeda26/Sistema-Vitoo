import { puede, puedeVender, requerirUsuario } from '@/lib/dal'
import type { Permiso } from '@/lib/permisos'
import { estiloMarca, leerAjustes, urlLogo } from '@/lib/ajustes'
import { salir } from '@/app/login/actions'
import { SelectorTema } from '@/components/selector-tema'
import { AyudaPantalla } from '@/components/ayuda-pantalla'
import { EstadoConexion } from '@/components/estado-conexion'
import { Navegacion, type ItemNav } from './navegacion'

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const u = await requerirUsuario(false)
  const ajustes = await leerAjustes()
  const { nombre_negocio } = ajustes
  const estilo = estiloMarca(ajustes.color_marca)
  const vende = puedeVender(u)
  const p = (x: Permiso) => puede(u, x)
  const ayuda: ItemNav[] = [
    { href: '/guia', texto: 'Guía del sistema', icono: 'guia' },
    { href: '/descargar', texto: 'Descargar en la PC', icono: 'descargar' },
    { href: '/solicitudes', texto: 'Ayuda y solicitudes', icono: 'ajustes' },
  ]
  const items: ItemNav[] = [
    { href: '/', texto: 'Inicio', icono: 'inicio', exacto: true },
    ...(vende
      ? ([
          { href: '/vender', texto: 'Vender', icono: 'vender' },
          { href: '/caja', texto: 'Caja', icono: 'caja' },
          { href: '/ventas', texto: 'Ventas', icono: 'ventas' },
          { href: '/presupuestos', texto: 'Presupuestos', icono: 'factura' },
        ] as ItemNav[])
      : []),
    ...(!vende && p('anular_ventas') ? [{ href: '/ventas', texto: 'Corregir ventas', icono: 'ventas' } as ItemNav] : []),
    { href: '/productos', texto: 'Productos', icono: 'productos' },
    ...(p('clientes') ? [{ href: '/clientes', texto: 'Clientes', icono: 'clientes' } as ItemNav] : []),
    ...(p('ingreso') ? [{ href: '/mercaderia/ingreso', texto: 'Ingreso de mercadería', icono: 'ingreso' } as ItemNav] : []),
    ...(p('transferencias') ? [{ href: '/mercaderia/transferencia', texto: 'Transferencias', icono: 'transferencia' } as ItemNav] : []),
    ...(p('ajustes_stock') ? [{ href: '/mercaderia/ajuste', texto: 'Ajustes de stock', icono: 'ajuste' } as ItemNav] : []),
    { href: '/mercaderia', texto: 'Movimientos', icono: 'movimientos', exacto: true },
    { href: '/etiquetas', texto: 'Etiquetas', icono: 'etiquetas' },
    ...(p('compras') ? [{ href: '/compras', texto: 'Compras', icono: 'compras' } as ItemNav, { href: '/proveedores', texto: 'Proveedores', icono: 'proveedores' } as ItemNav] : []),
    ...(p('gastos') ? [{ href: '/gastos', texto: 'Gastos', icono: 'gastos' } as ItemNav] : vende ? [{ href: '/gastos', texto: 'Gastos de la caja', icono: 'gastos' } as ItemNav] : []),
    ...(p('reportes') ? [{ href: '/reportes', texto: 'Reportes', icono: 'reportes' } as ItemNav] : []),
    ...(p('productos') ? [{ href: '/precios', texto: 'Actualizar precios', icono: 'precios' } as ItemNav, { href: '/categorias', texto: 'Categorías', icono: 'categorias' } as ItemNav] : []),
    ...(p('configuracion') ? [{ href: '/sucursales', texto: 'Sucursales y depósitos', icono: 'sucursales' } as ItemNav] : []),
    ...(p('personal') ? [{ href: '/usuarios', texto: 'Personal y permisos', icono: 'usuarios' } as ItemNav] : []),
    ...(p('configuracion')
      ? [
          { href: '/importar/web', texto: 'Traer productos de la web', icono: 'importar' } as ItemNav,
          { href: '/importar', texto: 'Importar planilla Excel', icono: 'importar', exacto: true } as ItemNav,
          { href: '/ajustes', texto: 'Ajustes del negocio', icono: 'ajustes' } as ItemNav,
        ]
      : []),
    ...ayuda,
  ]
  // Títulos de sección: se ponen en el primer ítem de cada grupo que la persona ve.
  const secciones: [string, string[]][] = [
    ['Mercadería', ['/mercaderia/ingreso', '/mercaderia/transferencia', '/mercaderia/ajuste', '/mercaderia']],
    ['Compras y gastos', ['/compras', '/gastos']],
    ['Administración', ['/reportes', '/precios']],
    ['Configuración', ['/sucursales', '/usuarios', '/importar/web', '/importar']],
    ['Ayuda', ['/guia', '/solicitudes']],
  ]
  for (const [titulo, hrefs] of secciones) {
    const primero = items.find((i) => hrefs.includes(i.href))
    if (primero) primero.seccion = titulo
  }

  const pie = (
    <div className="nav-divider border-t border-linea px-3 pt-2 pb-20 lg:pb-3">
      <div className="nav-user flex items-center gap-2 p-2 lg:rounded-xl">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-marca-clara text-sm font-bold text-marca" aria-hidden>
          {u.nombre.trim()[0]?.toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{u.nombre}</span>
          <span className="block truncate text-xs text-apagado">{u.rol === 'admin' ? u.rol_nombre : `${u.rol_nombre} · ${u.sucursal_nombre}`}</span>
        </span>
        <SelectorTema />
        <form action={salir}>
          <button className="nav-logout rounded-lg px-2 py-1.5 text-xs font-medium text-tinta-suave hover:bg-fondo hover:text-tinta">Salir</button>
        </form>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen lg:flex">
      {estilo && <style>{estilo}</style>}
      <Navegacion items={items} pie={pie} negocio={nombre_negocio} logo={urlLogo(ajustes)} />
      <main className="min-w-0 flex-1 px-4 pt-6 pb-24 sm:px-8 lg:px-10 lg:py-9 print:p-0">
        <div className="mx-auto max-w-7xl">
          {vende && <EstadoConexion />}
          <AyudaPantalla />
          {children}
        </div>
      </main>
    </div>
  )
}
