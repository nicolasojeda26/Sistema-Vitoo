import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { puedeVender, requerirVendedor } from '@/lib/dal'
import { leerAjustes, urlLogo } from '@/lib/ajustes'
import { formatoDia, formatoDiaAR, formatoPesos, hoyAR } from '@/lib/formato'
import { calcularVenta } from '@/lib/venta-calculo'
import { Aviso, BotonLink, Etiqueta, Tarjeta, tablaCls as t } from '@/components/ui'
import { BotonImprimir } from '@/components/boton-imprimir'
import { EstadoPresupuesto } from '../estado'
import { EnviarPresupuesto } from './enviar'

export const metadata: Metadata = { title: 'Presupuesto' }

const ESTADOS = {
  abierto: { texto: 'Abierto', tono: 'marca' },
  aceptado: { texto: 'Aceptado', tono: 'ok' },
  rechazado: { texto: 'Rechazado', tono: 'alerta' },
  cancelado: { texto: 'Cancelado', tono: 'apagado' },
} as const

export default async function PresupuestoDetallePage(props: PageProps<'/presupuestos/[id]'>) {
  const u = await requerirVendedor()
  const id = Number((await props.params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const sql = db()
  const [p] = await sql<
    {
      id: number
      sucursal_id: number
      sucursal: string
      creado: Date
      valido_hasta: Date | null
      estado: keyof typeof ESTADOS
      descuento_global: number
      total: number
      nota: string | null
      cliente: string | null
      telefono: string | null
      usuario: string
      tipo: 'comun' | 'escolar'
      alumno: string | null
      escuela: string | null
      grado: string | null
    }[]
  >`
    select p.*, s.nombre as sucursal, c.nombre as cliente, c.telefono, u.nombre as usuario
    from presupuestos p join sucursales s on s.id = p.sucursal_id
    left join clientes c on c.id = p.cliente_id join usuarios u on u.id = p.usuario_id
    where p.id = ${id}`
  if (!p || (u.rol !== 'admin' && p.sucursal_id !== u.sucursal_id)) notFound()
  const [items, ajustes] = await Promise.all([
    sql<{ id: number; producto_id: number | null; codigo: string | null; nombre: string; cantidad: number; precio: number; descuento_pct: number }[]>`
      select id, producto_id, codigo, nombre, cantidad, precio, descuento_pct from presupuesto_items where presupuesto_id = ${id} order by id`,
    leerAjustes(),
  ])
  const calculo = calcularVenta(
    items.map((i) => ({ precio: Number(i.precio), cantidad: i.cantidad, descuentoPct: Number(i.descuento_pct) })),
    Number(p.descuento_global),
  )
  const estado = ESTADOS[p.estado]
  const vencido = p.estado === 'abierto' && p.valido_hasta && new Date(p.valido_hasta).toISOString().slice(0, 10) < hoyAR()
  const numero = `P-${String(p.id).padStart(6, '0')}`
  const logo = urlLogo(ajustes)
  const escolar = p.tipo === 'escolar'
  const unidades = items.reduce((a, i) => a + i.cantidad, 0)
  const contacto = [
    ajustes.direccion_negocio,
    ajustes.telefono_negocio && `WhatsApp ${ajustes.telefono_negocio}`,
    ajustes.instagram_negocio && `Instagram ${ajustes.instagram_negocio}`,
    ajustes.facebook_negocio && `Facebook ${ajustes.facebook_negocio}`,
  ].filter(Boolean) as string[]
  // Texto para mandar por WhatsApp: la lista con precios y el total.
  const texto = [
    `*${ajustes.nombre_negocio}* · Presupuesto ${numero}`,
    escolar ? [p.alumno && `Alumno/a: ${p.alumno}`, p.escuela, p.grado].filter(Boolean).join(' · ') : '',
    '',
    ...items.map((i, n) => `• ${i.cantidad} × ${i.nombre} — ${formatoPesos(calculo.subtotales[n] / 100)}`),
    '',
    calculo.descuento > 0 ? `Descuentos: −${formatoPesos(calculo.descuento / 100)}` : '',
    `*Total: ${formatoPesos(calculo.total / 100)}*`,
    p.valido_hasta ? `Válido hasta el ${formatoDia(p.valido_hasta)}.` : '',
    ajustes.direccion_negocio ? `Te esperamos en ${ajustes.direccion_negocio}.` : '',
  ]
    .filter((x, i, xs) => x !== '' || (xs[i - 1] !== '' && i > 0))
    .join('\n')

  return (
    <>
      <div className="print:hidden">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <BotonLink href="/presupuestos" variante="secundario">
            ← Presupuestos
          </BotonLink>
          <div className="flex flex-wrap items-center gap-2">
            <EnviarPresupuesto texto={texto} telefono={p.telefono} />
            <BotonImprimir texto="Imprimir / guardar PDF" />
            {puedeVender(u) && p.estado !== 'cancelado' && items.length > 0 && (
              <BotonLink href={`/vender?presupuesto=${p.id}`} variante="secundario">
                Cobrar en la caja
              </BotonLink>
            )}
            <Etiqueta tono={vencido ? 'alerta' : estado.tono}>{vencido ? 'Vencido' : estado.texto}</Etiqueta>
          </div>
        </div>
      </div>
      {p.estado === 'cancelado' && (
        <div className="mb-4 print:hidden">
          <Aviso tipo="alerta">Este presupuesto fue cancelado.</Aviso>
        </div>
      )}
      <Tarjeta className="mx-auto max-w-4xl overflow-hidden print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        <header className="flex flex-wrap items-center justify-between gap-5 border-b-4 border-marca p-6 sm:p-8 print:p-6">
          <div className="flex min-w-0 items-center gap-4">
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element -- el logo se sirve desde la base
              <img src={logo} alt={ajustes.nombre_negocio} className="h-24 w-auto shrink-0 object-contain sm:h-28" />
            )}
            <div className="min-w-0">
              {!logo && <p className="text-2xl font-bold text-marca">{ajustes.nombre_negocio}</p>}
              <ul className="space-y-0.5 text-sm text-tinta-suave">
                {contacto.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-bold tracking-[.14em] text-marca">{escolar ? 'PRESUPUESTO · LISTA ESCOLAR' : 'PRESUPUESTO'}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{numero}</p>
            <p className="text-sm text-tinta-suave">Emitido el {formatoDiaAR(p.creado)}</p>
            {p.valido_hasta && <p className="text-sm text-tinta-suave">Válido hasta el {formatoDia(p.valido_hasta)}</p>}
          </div>
        </header>
        {(escolar || p.cliente) && (
          <dl className="grid gap-3 border-b border-linea bg-marca-clara/50 px-6 py-4 text-sm sm:grid-cols-4 sm:px-8 print:bg-transparent">
            {escolar && (
              <>
                <Dato titulo="Alumno/a" valor={p.alumno} />
                <Dato titulo="Escuela" valor={p.escuela} />
                <Dato titulo="Grado / año" valor={p.grado} />
              </>
            )}
            <Dato titulo={escolar ? 'Responsable' : 'Cliente'} valor={p.cliente} />
          </dl>
        )}
        {vencido && <p className="px-6 pt-4 text-sm font-medium text-alerta sm:px-8 print:hidden">La vigencia de este presupuesto venció: revisá los precios antes de confirmarlo.</p>}
        <div className="overflow-x-auto">
          <table className={t.tabla}>
            <thead>
              <tr>
                <th className={t.th}>Artículo</th>
                <th className={`${t.th} text-right`}>Cant.</th>
                <th className={`${t.th} text-right`}>Precio</th>
                {items.some((i) => Number(i.descuento_pct)) && <th className={`${t.th} text-right`}>Desc.</th>}
                <th className={`${t.th} text-right`}>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i, n) => (
                <tr key={i.id} className="break-inside-avoid">
                  <td className={t.td}>
                    <span className="block font-medium">{i.nombre}</span>
                    {i.codigo && <span className="font-mono text-xs text-apagado print:hidden">{i.codigo}</span>}
                  </td>
                  <td className={`${t.td} num text-right`}>{i.cantidad}</td>
                  <td className={`${t.td} num text-right whitespace-nowrap`}>{formatoPesos(Number(i.precio))}</td>
                  {items.some((x) => Number(x.descuento_pct)) && <td className={`${t.td} num text-right`}>{Number(i.descuento_pct) ? `${Number(i.descuento_pct)}%` : '—'}</td>}
                  <td className={`${t.td} num text-right whitespace-nowrap`}>{formatoPesos(calculo.subtotales[n] / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="ml-auto max-w-sm space-y-2 p-6 sm:p-8">
          <p className="flex justify-between text-sm text-tinta-suave">
            <span>
              {unidades} artículo{unidades === 1 ? '' : 's'}
            </span>
            <span className="num">{formatoPesos(calculo.bruto / 100)}</span>
          </p>
          {calculo.descuento > 0 && (
            <p className="flex justify-between text-sm text-tinta-suave">
              <span>Descuentos incluidos</span>
              <span className="num">−{formatoPesos(calculo.descuento / 100)}</span>
            </p>
          )}
          <p className="flex justify-between border-t-2 border-marca pt-3 text-xl font-bold">
            <span>Total</span>
            <span className="num text-marca">{formatoPesos(calculo.total / 100)}</span>
          </p>
        </div>
        {p.nota && (
          <div className="border-t border-linea px-6 py-4 text-sm sm:px-8">
            <p className="font-semibold">Observaciones</p>
            <p className="mt-1 whitespace-pre-wrap text-tinta-suave">{p.nota}</p>
          </div>
        )}
        {ajustes.pie_presupuesto && <p className="border-t border-linea px-6 py-4 text-center text-xs text-tinta-suave sm:px-8">{ajustes.pie_presupuesto}</p>}
      </Tarjeta>
      <div className="mx-auto mt-5 max-w-4xl print:hidden">
        <EstadoPresupuesto id={p.id} estado={p.estado} />
      </div>
    </>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: string | null }) {
  return (
    <div>
      <dt className="text-xs text-tinta-suave">{titulo}</dt>
      <dd className="font-semibold">{valor || '—'}</dd>
    </div>
  )
}
