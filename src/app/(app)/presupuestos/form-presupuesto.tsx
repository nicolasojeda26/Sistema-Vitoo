'use client'

import { useEffect, useMemo, useRef, useState, useTransition, type KeyboardEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Aviso, Boton, Campo, Input, Select, Tarjeta, tablaCls as t } from '@/components/ui'
import { formatoPesos } from '@/lib/formato'
import { parseNumero } from '@/lib/numeros'
import { calcularVenta } from '@/lib/venta-calculo'
import { buscarProductosPresupuesto, crearPresupuesto, type ProductoPresupuesto } from './actions'

/** `clave`: id del producto, o negativo para lo que se agrega a mano (no está en el sistema). */
type Linea = { clave: number; productoId: number | null; codigo: string | null; nombre: string; precio: number; libre: boolean; cantidad: number; descuentoPct: number }

function fechaInicial(dias: number) {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
  const fecha = new Date(`${hoy}T00:00:00Z`)
  fecha.setUTCDate(fecha.getUTCDate() + dias)
  return fecha.toISOString().slice(0, 10)
}

export function FormPresupuesto({
  sucursales,
  sucursalPropia,
  clientes,
  diasValidez = 7,
}: {
  sucursales: { id: number; nombre: string }[]
  sucursalPropia: number | null
  clientes: { id: number; nombre: string }[]
  diasValidez?: number
}) {
  const router = useRouter()
  const [sucursalId, setSucursalId] = useState(String(sucursalPropia ?? sucursales[0]?.id ?? ''))
  const [clienteId, setClienteId] = useState('')
  const [validoHasta, setValidoHasta] = useState(() => fechaInicial(diasValidez))
  const [descuentoGlobalPct, setDescuentoGlobalPct] = useState(0)
  const [nota, setNota] = useState('')
  const [q, setQ] = useState('')
  const [resultados, setResultados] = useState<(ProductoPresupuesto & { precio_libre?: boolean })[]>([])
  const [buscando, setBuscando] = useState(false)
  const [lineas, setLineas] = useState<Linea[]>([])
  const [manual, setManual] = useState({ nombre: '', precio: '' })
  const [error, setError] = useState<string | null>(null)
  const [guardando, iniciar] = useTransition()
  const pedido = useRef(0)
  const siguienteManual = useRef(-1)
  const buscador = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const n = ++pedido.current
    const texto = q.trim()
    if (!texto) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResultados([])
      setBuscando(false)
      return
    }
    setBuscando(true)
    const demora = setTimeout(async () => {
      const r = await buscarProductosPresupuesto(texto)
      if (n === pedido.current) {
        setResultados(r)
        setBuscando(false)
      }
    }, 180)
    return () => clearTimeout(demora)
  }, [q])

  const calculo = useMemo(
    () => calcularVenta(lineas.map((l) => ({ precio: l.precio, cantidad: l.cantidad, descuentoPct: l.descuentoPct })), descuentoGlobalPct),
    [lineas, descuentoGlobalPct],
  )

  function agregar(p: ProductoPresupuesto & { precio_libre?: boolean }) {
    setLineas((actuales) => {
      const existente = actuales.find((l) => l.clave === p.id)
      if (existente) return actuales.map((l) => (l.clave === p.id ? { ...l, cantidad: l.cantidad + 1 } : l))
      return [{ clave: p.id, productoId: p.id, codigo: p.codigo, nombre: p.nombre, precio: Number(p.precio), libre: !!p.precio_libre, cantidad: 1, descuentoPct: 0 }, ...actuales]
    })
    setQ('')
    setResultados([])
    setError(null)
    buscador.current?.focus()
  }

  function agregarManual() {
    const precio = parseNumero(manual.precio)
    if (!manual.nombre.trim()) return setError('Escribí qué es (como figura en la lista).')
    if (precio === null || precio < 0) return setError('Escribí el precio de lo que agregás a mano.')
    setLineas((xs) => [{ clave: siguienteManual.current--, productoId: null, codigo: null, nombre: manual.nombre.trim(), precio, libre: true, cantidad: 1, descuentoPct: 0 }, ...xs])
    setManual({ nombre: '', precio: '' })
    setError(null)
  }

  function teclaBuscar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (!buscando && resultados.length === 1) return agregar(resultados[0])
    // El lector manda Enter enseguida: no esperar a la búsqueda de fondo, buscar ya este código.
    const texto = q.trim()
    if (!texto) return
    const n = ++pedido.current
    void buscarProductosPresupuesto(texto).then((r) => {
      if (n !== pedido.current) return
      if (r.length === 1) agregar(r[0])
      else {
        setResultados(r)
        setBuscando(false)
      }
    })
  }

  const cambiar = (clave: number, c: Partial<Linea>) => setLineas((xs) => xs.map((x) => (x.clave === clave ? { ...x, ...c } : x)))

  function guardar() {
    setError(null)
    if (!sucursalId) return setError('Elegí la sucursal.')
    if (!lineas.length) return setError('Agregá por lo menos un producto.')
    iniciar(async () => {
      const r = await crearPresupuesto({
        sucursalId: Number(sucursalId),
        clienteId: Number(clienteId) || null,
        validoHasta: validoHasta || null,
        descuentoGlobalPct,
        nota: nota.trim() || null,
        tipo: 'comun',
        items: lineas.map((l) =>
          l.productoId
            ? { productoId: l.productoId, cantidad: l.cantidad, descuentoPct: l.descuentoPct, precio: l.libre ? l.precio : null }
            : { productoId: null, nombre: l.nombre, precio: l.precio, cantidad: l.cantidad, descuentoPct: l.descuentoPct },
        ),
      })
      if (r.error || !r.id) return setError(r.error ?? 'No se pudo guardar el presupuesto.')
      router.push(`/presupuestos/${r.id}`)
    })
  }

  return (
    <div className="space-y-5">
      <Tarjeta className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {sucursalPropia === null && sucursales.length > 1 && (
            <Campo etiqueta="Sucursal">
              <Select value={sucursalId} onChange={(e) => setSucursalId(e.target.value)}>
                {sucursales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </Select>
            </Campo>
          )}
          <Campo etiqueta="Cliente" ayuda="Opcional.">
            <Select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">Sin cliente</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo etiqueta="Válido hasta" ayuda="Dejalo vacío si no querés indicar vencimiento.">
            <Input type="date" value={validoHasta} onChange={(e) => setValidoHasta(e.target.value)} />
          </Campo>
        </div>
      </Tarjeta>

      <Tarjeta className="space-y-4 p-5">
        <Campo etiqueta="Agregar productos" ayuda="Escaneá o buscá por nombre. Enter agrega el único resultado.">
          <Input ref={buscador} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={teclaBuscar} placeholder="Código o nombre del producto" autoComplete="off" />
        </Campo>
        {q.trim() && (
          <ul className="max-h-64 overflow-y-auto rounded-xl border border-linea bg-papel">
            {resultados.length ? (
              resultados.map((p) => (
                <li key={p.id} className="border-b border-linea last:border-0">
                  <button type="button" onClick={() => agregar(p)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-marca-clara">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.nombre}</span>
                      <span className="font-mono text-xs text-apagado">{p.codigo}</span>
                    </span>
                    <span className="num shrink-0 font-semibold">{p.precio_libre ? 'A definir' : formatoPesos(Number(p.precio))}</span>
                  </button>
                </li>
              ))
            ) : (
              <li className="px-4 py-3 text-sm text-tinta-suave">{buscando ? 'Buscando productos…' : 'No está cargado: agregalo a mano abajo.'}</li>
            )}
          </ul>
        )}
        <div className="grid gap-2 rounded-xl bg-fondo p-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
          <Campo etiqueta="Agregar a mano (no está en el sistema)">
            <Input value={manual.nombre} onChange={(e) => setManual((m) => ({ ...m, nombre: e.target.value }))} maxLength={200} placeholder="Ej.: Diccionario inglés Oxford" />
          </Campo>
          <Campo etiqueta="Precio">
            <Input
              value={manual.precio}
              onChange={(e) => setManual((m) => ({ ...m, precio: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), agregarManual())}
              inputMode="decimal"
              placeholder="0"
              className="text-right"
            />
          </Campo>
          <Boton type="button" variante="secundario" onClick={agregarManual}>
            Agregar
          </Boton>
        </div>
      </Tarjeta>

      <Tarjeta className="overflow-hidden">
        {lineas.length ? (
          <div className="overflow-x-auto">
            <table className={t.tabla}>
              <thead>
                <tr>
                  <th className={t.th}>Producto</th>
                  <th className={`${t.th} text-right`}>Cantidad</th>
                  <th className={`${t.th} text-right`}>Precio</th>
                  <th className={`${t.th} text-right`}>Desc. %</th>
                  <th className={`${t.th} text-right`}>Subtotal</th>
                  <th className={t.th} />
                </tr>
              </thead>
              <tbody>
                {lineas.map((l, i) => (
                  <tr key={l.clave}>
                    <td className={t.td}>
                      <span className="block font-medium">{l.nombre}</span>
                      <span className="font-mono text-xs text-apagado">{l.codigo ?? 'a mano'}</span>
                    </td>
                    <td className={`${t.td} text-right`}>
                      <Input
                        aria-label={`Cantidad de ${l.nombre}`}
                        type="number"
                        min="1"
                        step="1"
                        value={l.cantidad}
                        onChange={(e) => cambiar(l.clave, { cantidad: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-20 text-right"
                      />
                    </td>
                    <td className={`${t.td} num text-right whitespace-nowrap`}>
                      {l.libre ? (
                        <Input
                          aria-label={`Precio de ${l.nombre}`}
                          inputMode="decimal"
                          defaultValue={l.precio ? String(l.precio) : ''}
                          onChange={(e) => cambiar(l.clave, { precio: Math.max(0, parseNumero(e.target.value) ?? 0) })}
                          className="w-28 text-right"
                        />
                      ) : (
                        formatoPesos(l.precio)
                      )}
                    </td>
                    <td className={`${t.td} text-right`}>
                      <Input
                        aria-label={`Descuento de ${l.nombre}`}
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={l.descuentoPct}
                        onChange={(e) => cambiar(l.clave, { descuentoPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                        className="w-20 text-right"
                      />
                    </td>
                    <td className={`${t.td} num text-right font-medium whitespace-nowrap`}>{formatoPesos(calculo.subtotales[i] / 100)}</td>
                    <td className={t.td}>
                      <button
                        type="button"
                        aria-label={`Quitar ${l.nombre}`}
                        onClick={() => setLineas((xs) => xs.filter((x) => x.clave !== l.clave))}
                        className="rounded-lg px-2 py-1 text-apagado hover:bg-error-claro hover:text-error"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-tinta-suave">
            Escaneá o buscá los productos para armar el presupuesto. No modifica el stock.
          </p>
        )}
        {lineas.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-linea p-5 sm:ml-auto sm:max-w-sm">
            <label className="flex items-center justify-between gap-3 text-sm text-tinta-suave">
              Descuento general (%)
              <Input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={descuentoGlobalPct}
                onChange={(e) => setDescuentoGlobalPct(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                className="w-24 text-right"
              />
            </label>
            <p className="flex items-center justify-between text-sm text-tinta-suave">
              {lineas.reduce((a, l) => a + l.cantidad, 0)} artículos <span className="num">{formatoPesos(calculo.bruto / 100)}</span>
            </p>
            {calculo.descuento > 0 && (
              <p className="flex items-center justify-between text-sm text-tinta-suave">
                Descuentos <span className="num">−{formatoPesos(calculo.descuento / 100)}</span>
              </p>
            )}
            <p className="flex items-center justify-between border-t border-linea pt-3 font-semibold">
              Total <span className="num text-xl text-marca">{formatoPesos(calculo.total / 100)}</span>
            </p>
          </div>
        )}
      </Tarjeta>

      <Tarjeta className="space-y-4 p-5">
        <Campo etiqueta="Nota para el cliente" ayuda="Opcional. Aparece en la copia impresa del presupuesto.">
          <textarea
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full rounded-lg border border-linea bg-papel px-3 py-2 text-sm text-tinta focus:border-marca focus:ring-2 focus:ring-marca/15 focus:outline-none"
          />
        </Campo>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="flex flex-wrap justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={() => router.push('/presupuestos')}>
            Cancelar
          </Boton>
          <Boton type="button" onClick={guardar} disabled={guardando || !lineas.length}>
            {guardando ? 'Guardando…' : 'Guardar presupuesto'}
          </Boton>
        </div>
      </Tarjeta>
    </div>
  )
}
