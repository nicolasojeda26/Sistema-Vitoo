import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { requerirPermiso } from '@/lib/dal'
import { hayPlanillaWeb } from '@/lib/hoja-google'
import { Encabezado } from '@/components/ui'
import { ImportadorWeb } from './importador'

export const metadata: Metadata = { title: 'Traer productos de la web' }

export default async function ImportarWebPage() {
  await requerirPermiso('configuracion')
  const depositos = await db()<{ id: number; nombre: string }[]>`
    select d.id, coalesce(s.nombre || ' · ', 'Central · ') || d.nombre as nombre
    from depositos d left join sucursales s on s.id = d.sucursal_id
    where d.activo and not d.es_transito and (s.id is null or s.activa)
    order by d.es_principal desc, s.nombre nulls last, d.nombre`
  const [{ n: traidos }] = await db()<{ n: number }[]>`select count(*)::int as n from articulos where web_id is not null`
  return (
    <>
      <Encabezado
        titulo="Traer productos de la web"
        detalle="Pasa a la caja los productos de la planilla de la tienda online. Cada talle y color queda como una variante con su propio código de barras, listo para imprimir la etiqueta. Si un producto ya estaba, se actualizan el nombre, la categoría y el precio; el stock de la caja no se toca."
      />
      <ImportadorWeb depositos={depositos} conPlanilla={hayPlanillaWeb()} traidos={traidos} />
    </>
  )
}
