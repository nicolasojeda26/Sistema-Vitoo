'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { Aviso, Etiqueta } from '@/components/ui'
import { BotonCamara } from '@/components/escaner-camara'
import { formatoPesos } from '@/lib/formato'
import { parseNumero } from '@/lib/numeros'
import { aPesos, calcularVenta, descuentoEfectivo, FORMAS_PRECIO, precioSegunForma, type DescuentosPago, type FormaPrecio } from '@/lib/venta-calculo'
import { actualizarCatalogo, buscarLocal, descontarStockLocal, indexar, leerCatalogo, type DatosNegocio, type Indice } from '@/lib/offline'
import { buscarParaVender, preciosActuales, type ProductoVenta } from './actions'
import { Cobro } from './cobro'
import { BotonDescargar } from '@/components/boton-descargar'
import { ClienteCaja } from './cliente-caja'
import { ElegirCambio, type CambioCarrito } from './cambio'
import { clienteActual, type ClienteBuscado } from '../clientes/actions'

/** `importe`: lo que se escribe en la caja para los productos de precio libre (VARIOS, recargos). */
export type LineaCarrito = ProductoVenta & { cantidad: number; descuentoPct: number; importe?: number | null }
type Carrito = { lineas: LineaCarrito[]; descuentoGlobalPct: number; forma?: FormaPrecio; cliente?: ClienteBuscado | null; cambio?: CambioCarrito | null }

const VACIO: Carrito = { lineas: [], descuentoGlobalPct: 0, forma: 'lista', cliente: null, cambio: null }
const CACHE_SW = 'vito-v1'
const CADA_CUANTO = 5 * 60_000
const MAS_VENDIDOS = '★ Más vendidos'
const SIN_GRUPO = 'Otros'
const MAX_BOTONES = 120

function leer(clave: string): Carrito | null {
  try {
    const v = localStorage.getItem(clave)
    return v ? (JSON.parse(v) as Carrito) : null
  } catch {
    return null
  }
}
function guardar(clave: string, c: Carrito) {
  try {
    if (c.lineas.length || c.cliente || c.cambio) localStorage.setItem(clave, JSON.stringify(c))
    else localStorage.removeItem(clave)
  } catch {}
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Argentina/Buenos_Aires' })
const haceCuanto = (iso: string | null) => {
  if (!iso) return null
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  return min < 1 ? 'recién' : min < 60 ? `hace ${min} min` : `a las ${hora(iso)}`
}

export function PuntoDeVenta({
  usuarioId,
  cajaId,
  sucursalId,
  sucursal,
  abierta,
  descuentoMax,
  descuentos,
  negocio,
  inicial = null,
}: {
  usuarioId: number
  cajaId: number
  sucursalId: number
  sucursal: string
  abierta: string
  descuentoMax: number
  descuentos: DescuentosPago
  negocio: DatosNegocio
  /** Productos que llegan de un presupuesto («Cobrar en la caja»): se suman al carrito. */
  inicial?: { lineas: LineaCarrito[]; presupuestoId: number; aMano?: string[] } | null
}) {
  const clave = `carrito-${usuarioId}`
  const [carrito, setCarrito] = useState<Carrito>(VACIO)
  const [busqueda, setBusqueda] = useState('')
  const [sugerencias, setSugerencias] = useState<ProductoVenta[]>([])
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'alerta' | 'info'; texto: string } | null>(null)
  const [cobrando, setCobrando] = useState(false)
  const [eligiendoCambio, setEligiendoCambio] = useState(false)
  const [indice, setIndice] = useState<Indice | null>(null)
  const [actualizado, setActualizado] = useState<string | null>(null)
  const [enLinea, setEnLinea] = useState(true)
  /** Línea marcada en la lista: sobre ella actúan Cantidad, Descuento y Eliminar. */
  const [sel, setSel] = useState<number | null>(null)
  const [grupo, setGrupo] = useState<string>(MAS_VENDIDOS)
  const [eligiendoCliente, setEligiendoCliente] = useState(false)
  const [verProductos, setVerProductos] = useState(false)
  const cantidades = useRef(new Map<number, HTMLInputElement>())
  const descuentosRef = useRef(new Map<number, HTMLInputElement>())
  const escaner = useRef<HTMLInputElement>(null)
  const importes = useRef(new Map<number, HTMLInputElement>())
  const listo = useRef(false)
  const pedido = useRef(0)
  const demora = useRef<ReturnType<typeof setTimeout> | null>(null)

  /* eslint-disable react-hooks/set-state-in-effect -- el carrito y el catálogo viven en el navegador */
  useEffect(() => {
    const c = leer(clave)
    let base: Carrito = c?.lineas?.length || c?.cliente || c?.cambio ? { ...VACIO, ...c } : VACIO
    if (inicial) {
      const lineas = [...base.lineas]
      for (const l of inicial.lineas) {
        const i = lineas.findIndex((x) => x.id === l.id)
        if (i >= 0) lineas[i] = { ...lineas[i], cantidad: lineas[i].cantidad + l.cantidad }
        else lineas.push({ ...l, precio: Number(l.precio), stock: Number(l.stock) })
      }
      base = { ...base, lineas }
      const n = `P-${String(inicial.presupuestoId).padStart(6, '0')}`
      const manual = inicial.aMano ?? []
      const conVarios = inicial.lineas.some((l) => l.codigo.toLowerCase() === 'varios')
      setAviso(
        manual.length
          ? {
              tipo: 'alerta',
              texto: conVarios
                ? `Se cargó el presupuesto ${n}. Lo cargado a mano (${manual.join(', ')}) va en la línea «VARIOS» con su importe. Revisá y cobrá.`
                : `Se cargó el presupuesto ${n}, pero lo cargado a mano no está en el sistema (${manual.join(', ')}): sumalo con un producto de importe libre.`,
            }
          : { tipo: 'info', texto: `Se cargó el presupuesto ${n}. Revisá cantidades y cobrá.` },
      )
      window.history.replaceState(null, '', '/vender')
    }
    if (base !== VACIO) setCarrito(base)
    listo.current = true
  }, [clave, inicial])
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (listo.current) guardar(clave, carrito)
  }, [clave, carrito])

  // Catálogo en la computadora: primero lo guardado (abre al instante, aun sin internet), después lo nuevo.
  const traerCatalogo = useCallback(async () => {
    const nuevo = await actualizarCatalogo()
    if (nuevo) {
      setIndice(indexar(nuevo.productos))
      setActualizado(nuevo.actualizado)
    }
  }, [])
  useEffect(() => {
    let vivo = true
    leerCatalogo()
      .then((c) => {
        if (vivo && c.productos.length) {
          setIndice(indexar(c.productos))
          setActualizado(c.actualizado)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (navigator.onLine) void traerCatalogo()
      })
    // Copia de esta pantalla para abrirla sin internet.
    if (navigator.onLine && 'caches' in window) caches.open(CACHE_SW).then((c) => c.add('/vender')).catch(() => {})
    const online = () => {
      setEnLinea(true)
      void traerCatalogo()
    }
    const offline = () => setEnLinea(false)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado de la conexión es del navegador
    setEnLinea(navigator.onLine)
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    const reloj = setInterval(() => navigator.onLine && void traerCatalogo(), CADA_CUANTO)
    return () => {
      vivo = false
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
      clearInterval(reloj)
    }
  }, [traerCatalogo])

  const { lineas, descuentoGlobalPct } = carrito
  const cliente = carrito.cliente ?? null
  const cambio = carrito.cambio ?? null
  const forma: FormaPrecio = carrito.forma ?? 'lista'
  const unitario = useCallback((l: ProductoVenta & { importe?: number | null }) => (l.precio_libre ? (l.importe ?? 0) : precioSegunForma(l, forma, descuentos)), [forma, descuentos])
  const calc = calcularVenta(lineas.map((l) => ({ precio: unitario(l), cantidad: l.cantidad, descuentoPct: l.descuentoPct })), descuentoGlobalPct)
  const conDescuentoPago = descuentos.transferencia > 0 || descuentos.efectivo > 0
  const unidades = lineas.reduce((a, l) => a + l.cantidad, 0)
  const credito = cambio?.total ?? 0
  const aCobrar = Math.max(calc.total - credito, 0)
  const sinImporte = lineas.filter((l) => l.precio_libre && !(Number(l.importe) > 0))

  const enfocar = () => setTimeout(() => escaner.current?.focus(), 0)

  function agregar(p: ProductoVenta, cant = 1, foco = true) {
    setAviso(!p.servicio && p.stock <= 0 ? { tipo: 'alerta', texto: `Ojo: "${p.nombre}" figura sin stock. Se vende igual.` } : null)
    setSugerencias([])
    setBusqueda('')
    setSel(p.id)
    setVerProductos(false)
    setCarrito((c) => {
      const i = c.lineas.findIndex((l) => l.id === p.id)
      if (i >= 0) {
        const l = { ...c.lineas[i], cantidad: c.lineas[i].cantidad + cant }
        return { ...c, lineas: [...c.lineas.slice(0, i), l, ...c.lineas.slice(i + 1)] }
      }
      return { ...c, lineas: [...c.lineas, { ...p, cantidad: cant, descuentoPct: 0, importe: null }] }
    })
    // Precio libre: el cursor va al importe; si no, queda listo para el próximo escaneo.
    if (p.precio_libre) setTimeout(() => importes.current.get(p.id)?.focus(), 30)
    else if (foco) enfocar()
  }

  /** Lo que lee la cámara del celular: suma una unidad, como el lector. */
  async function desdeCamara(codigo: string): Promise<string | null> {
    let r: { exacto?: ProductoVenta }
    if (indice) r = buscarLocal(indice, codigo)
    else {
      try {
        r = await buscarParaVender(codigo)
      } catch {
        r = {}
      }
    }
    if (!r.exacto) {
      setAviso({ tipo: 'error', texto: `No hay ningún producto con «${codigo}».` })
      return null
    }
    agregar(r.exacto, 1, false)
    return r.exacto.nombre
  }

  async function buscar(entrada: string, enter: boolean) {
    if (demora.current) clearTimeout(demora.current)
    const n = ++pedido.current
    // «3*779…»: tres unidades de lo que se escanea.
    const m = /^\s*(\d{1,4})\s*\*\s*(.*)$/.exec(entrada)
    const cant = m ? Math.max(Number(m[1]), 1) : 1
    const texto = m ? m[2] : entrada
    if (!texto.trim()) return setSugerencias([])
    let r: { exacto?: ProductoVenta; sugerencias: ProductoVenta[]; error?: string }
    if (indice) r = buscarLocal(indice, texto)
    else {
      try {
        r = await buscarParaVender(texto)
      } catch {
        r = { sugerencias: [], error: 'Sin conexión y todavía no se bajó el catálogo a esta computadora. Conectate un momento para bajarlo.' }
      }
    }
    if (n !== pedido.current) return
    if (r.error) return setAviso({ tipo: 'error', texto: r.error })
    if (r.exacto) return enter ? agregar(r.exacto, cant) : setSugerencias([r.exacto])
    setSugerencias(r.sugerencias)
    if (enter && r.sugerencias.length === 0) setAviso({ tipo: 'error', texto: `No hay ningún producto con «${texto.trim()}».` })
    else if (enter && r.sugerencias.length === 1) agregar(r.sugerencias[0], cant)
  }

  const cambiar = (id: number, cambio: Partial<LineaCarrito>) =>
    setCarrito((c) => ({ ...c, lineas: c.lineas.map((l) => (l.id === id ? { ...l, ...cambio } : l)) }))
  const quitar = (id: number) => {
    const i = lineas.findIndex((x) => x.id === id)
    const resto = lineas.filter((x) => x.id !== id)
    setSel(resto.length ? resto[Math.min(Math.max(i, 0), resto.length - 1)].id : null)
    setCarrito((c) => ({ ...c, lineas: c.lineas.filter((x) => x.id !== id) }))
  }
  const linea = lineas.find((l) => l.id === sel) ?? lineas[lineas.length - 1] ?? null
  const mover = (paso: number) => {
    if (!lineas.length) return
    const i = linea ? lineas.findIndex((l) => l.id === linea.id) : -1
    setSel(lineas[Math.min(Math.max(i + paso, 0), lineas.length - 1)].id)
  }
  const editarCantidad = () => linea && cantidades.current.get(linea.id)?.focus()
  const editarDescuento = () => linea && descuentosRef.current.get(linea.id)?.focus()
  const cancelarVenta = () => {
    if (!lineas.length && !cliente && !cambio) return
    if (confirm('¿Cancelar esta venta y vaciar la lista?')) {
      setCarrito(VACIO)
      setSel(null)
      setAviso(null)
      enfocar()
    }
  }

  const abrirCobro = useCallback(async () => {
    if (!carrito.lineas.length) return
    if (sinImporte.length) {
      setAviso({ tipo: 'error', texto: `Escribí el importe de ${sinImporte.map((l) => l.nombre).join(', ')}.` })
      importes.current.get(sinImporte[0].id)?.focus()
      return
    }
    if (navigator.onLine) {
      try {
        // Antes de cobrar, traer los precios actuales por si alguien los cambió.
        const precios = await preciosActuales(carrito.lineas.filter((l) => !l.precio_libre).map((l) => l.id))
        const distinto = (l: LineaCarrito) => {
          const p = precios[l.id]
          return !l.precio_libre && !!p && (Number(p.precio) !== Number(l.precio) || precioSegunForma(p, forma, descuentos) !== unitario(l))
        }
        const cambiados = carrito.lineas.filter(distinto)
        if (cambiados.length) {
          setCarrito((c) => ({ ...c, lineas: c.lineas.map((l) => ({ ...l, ...(precios[l.id] ?? {}) })) }))
          setAviso({ tipo: 'info', texto: `Se actualizó el precio de ${cambiados.map((l) => l.nombre).join(', ')}. Revisá el total.` })
          return
        }
        if (carrito.cliente) {
          const c = await clienteActual(carrito.cliente.id)
          setCarrito((x) => ({ ...x, cliente: c }))
          if (!c) {
            setAviso({ tipo: 'info', texto: 'El cliente elegido ya no está activo.' })
            return
          }
        }
      } catch {
        // Se cortó internet justo: se cobra igual, sin conexión.
      }
    }
    setCobrando(true)
  }, [carrito.lineas, carrito.cliente, forma, descuentos, unitario, sinImporte])

  // Atajos de teclado.
  const atajos = useRef<(e: globalThis.KeyboardEvent) => void>(() => {})
  useEffect(() => {
    atajos.current = (e) => {
      if (cobrando || eligiendoCambio || eligiendoCliente) return
      const acciones: Record<string, () => void> = {
        F2: () => void abrirCobro(),
        F10: () => void abrirCobro(),
        F3: () => escaner.current?.focus(),
        F4: editarCantidad,
        F6: editarDescuento,
        F7: () => enLinea && setEligiendoCliente(true),
        F8: () => enLinea && setEligiendoCambio(true),
        F9: cancelarVenta,
      }
      const a = acciones[e.key]
      if (a) {
        e.preventDefault()
        a()
        return
      }
      const enCampo = e.target instanceof HTMLInputElement && e.target !== escaner.current
      if (e.key === 'Delete' && !enCampo && !busqueda && linea) {
        e.preventDefault()
        quitar(linea.id)
      }
    }
  })
  useEffect(() => {
    const tecla = (e: globalThis.KeyboardEvent) => atajos.current(e)
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  // Botones de productos: por categoría, más los más vendidos.
  const grupos = useMemo(() => {
    const m = new Map<string, ProductoVenta[]>()
    if (!indice) return m
    const top = indice.lista
      .map((x) => x.p)
      .filter((p) => (p.vendidos ?? 0) > 0)
      .sort((a, b) => (b.vendidos ?? 0) - (a.vendidos ?? 0))
      .slice(0, 60)
    if (top.length) m.set(MAS_VENDIDOS, top)
    const porCat = new Map<string, ProductoVenta[]>()
    for (const { p } of indice.lista) {
      const c = p.categoria?.trim() || SIN_GRUPO
      if (!porCat.has(c)) porCat.set(c, [])
      porCat.get(c)!.push(p)
    }
    for (const c of [...porCat.keys()].sort((a, b) => (a === SIN_GRUPO ? 1 : b === SIN_GRUPO ? -1 : a.localeCompare(b, 'es')))) m.set(c, porCat.get(c)!)
    return m
  }, [indice])
  const grupoActual = grupos.has(grupo) ? grupo : ([...grupos.keys()][0] ?? '')
  const botones = grupos.get(grupoActual) ?? []

  const excedido = (l: LineaCarrito) => descuentoEfectivo(l.descuentoPct, descuentoGlobalPct) > descuentoMax
  const hayExceso = lineas.some(excedido)
  const sinConexionConCuenta = !enLinea && (!!cliente || !!cambio)
  const estadoCatalogo = useMemo(() => {
    if (!indice) return enLinea ? 'Bajando el catálogo…' : 'Sin catálogo guardado'
    return `${indice.lista.length.toLocaleString('es-AR')} productos en esta computadora, actualizado ${haceCuanto(actualizado) ?? '—'}`
  }, [indice, actualizado, enLinea])

  const tecla = 'rounded bg-black/10 px-1 font-mono text-[10px] font-semibold opacity-70'
  const botonFuncion =
    'flex h-14 min-w-0 flex-col items-center justify-center rounded-lg border border-linea bg-papel px-2 text-xs leading-tight font-semibold text-tinta hover:border-marca hover:text-marca disabled:opacity-40 disabled:hover:border-linea disabled:hover:text-tinta sm:text-sm'

  return (
    // Pantalla completa: tapa el menú del sistema.
    <div className="fixed inset-0 z-[35] flex flex-col bg-fondo print:hidden">
      {/* Barra de arriba */}
      <header className="flex h-12 shrink-0 items-center gap-3 bg-negro px-3 text-white sm:px-4">
        {negocio.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={negocio.logo} alt="" className="h-8 w-8 rounded-md bg-white object-contain p-0.5" />
        ) : null}
        <span className="hidden truncate font-semibold sm:block">{negocio.nombre}</span>
        <span className="truncate text-xs text-white/70 sm:text-sm">
          Caja {sucursal} · abierta {hora(abierta)}
        </span>
        <span className="ml-auto hidden items-center gap-1.5 text-xs text-white/70 md:flex" title={estadoCatalogo}>
          <span className={`inline-block h-2 w-2 rounded-full ${enLinea ? 'bg-[#3ddc84]' : 'bg-acento'}`} aria-hidden />
          {enLinea ? 'Con conexión' : 'Sin conexión'} · {indice ? `${indice.lista.length.toLocaleString('es-AR')} productos` : 'sin catálogo'}
        </span>
        <nav className="ml-auto flex items-center gap-1 md:ml-2">
          <BotonDescargar className="hidden rounded-md bg-acento px-2.5 py-1.5 text-sm font-semibold text-negro hover:brightness-105 sm:block" />
          {enLinea && (
            <Link href="/caja" className="rounded-md px-2.5 py-1.5 text-sm font-medium text-white/85 hover:bg-white/10">
              Caja
            </Link>
          )}
          <Link href="/" className="rounded-md px-2.5 py-1.5 text-sm font-medium text-white/85 hover:bg-white/10">
            Menú
          </Link>
        </nav>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Izquierda: escáner, lista y total */}
        <section className={`min-w-0 flex-1 flex-col p-2 sm:p-3 ${verProductos ? 'hidden lg:flex' : 'flex'}`}>
          <div className="relative flex gap-2">
            <input
              ref={escaner}
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setAviso(null)
                const v = e.target.value
                if (demora.current) clearTimeout(demora.current)
                demora.current = setTimeout(() => void buscar(v, false), indice ? 60 : 200)
              }}
              onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void buscar(busqueda, true)
                } else if (e.key === 'Escape') {
                  setSugerencias([])
                  setBusqueda('')
                } else if (e.key === 'ArrowUp' && !sugerencias.length) {
                  e.preventDefault()
                  mover(-1)
                } else if (e.key === 'ArrowDown' && !sugerencias.length) {
                  e.preventDefault()
                  mover(1)
                } else if (!busqueda && linea && (e.key === '+' || e.key === '-')) {
                  e.preventDefault()
                  if (e.key === '+') cambiar(linea.id, { cantidad: linea.cantidad + 1 })
                  else if (linea.cantidad > 1) cambiar(linea.id, { cantidad: linea.cantidad - 1 })
                }
              }}
              autoFocus
              autoComplete="off"
              aria-label="Escanear producto"
              placeholder="Pasá el código por el lector o buscá por nombre (3*código = 3 unidades)"
              className="h-14 min-w-0 flex-1 rounded-lg border-2 border-marca/40 bg-papel px-4 font-mono text-xl placeholder:font-sans placeholder:text-sm placeholder:text-apagado focus:border-marca focus:outline-none focus:ring-4 focus:ring-marca/10"
            />
            <BotonCamara onCodigo={desdeCamara} />
            {sugerencias.length > 0 && busqueda && (
              <ul className="absolute top-full z-10 mt-1 max-h-[60vh] w-full overflow-y-auto rounded-lg border border-linea bg-papel shadow-lg">
                {sugerencias.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => agregar(p)} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-marca-clara">
                      <span className="min-w-0">
                        <span className="line-clamp-2 font-medium">{p.nombre}</span>
                        <span className="block text-xs text-apagado">
                          <span className="font-mono">{p.codigo}</span>{' '}
                          {p.servicio ? <span>· servicio</span> : p.stock > 0 ? <span>· {p.stock} en stock</span> : <span className="font-semibold text-error">· sin stock</span>}
                        </span>
                      </span>
                      <span className="num shrink-0 font-semibold">{p.precio_libre ? 'Importe libre' : formatoPesos(unitario(p))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {(cliente || cambio || !enLinea) && (
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              {cliente && (
                <span className="flex items-center gap-2 rounded-lg border border-marca/30 bg-marca-clara px-3 py-1.5">
                  <span className="font-semibold" data-testid="clienta">
                    Cliente: {cliente.nombre}
                  </span>
                  <button type="button" onClick={() => setCarrito((x) => ({ ...x, cliente: null }))} className="text-xs text-tinta-suave hover:text-error">
                    Quitar
                  </button>
                </span>
              )}
              {cambio && (
                <span className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok-claro px-3 py-1.5">
                  <span className="font-semibold text-ok">
                    Cambio de la venta N.º {cambio.ventaId}: −{formatoPesos(aPesos(cambio.total))}
                  </span>
                  <button type="button" onClick={() => setCarrito((x) => ({ ...x, cambio: null }))} className="text-xs text-tinta-suave hover:text-error">
                    Quitar
                  </button>
                </span>
              )}
              {!enLinea && (
                <span className="rounded-lg border border-dashed border-alerta/50 px-3 py-1.5 text-tinta-suave">
                  Sin internet: se vende a consumidor final y se sube sola cuando vuelva la conexión.
                </span>
              )}
            </div>
          )}

          {aviso && (
            <div className="mt-2">
              <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>
            </div>
          )}

          {/* Lista de la venta */}
          <div className="mt-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-linea bg-papel">
            <div className="hidden grid-cols-[2.5rem_1fr_9rem_7rem_4.5rem_7.5rem_2.5rem] items-center gap-2 border-b border-linea bg-negro/[0.04] px-2 py-2 text-xs font-semibold tracking-wide text-tinta-suave uppercase md:grid">
              <span className="text-center">#</span>
              <span>Producto</span>
              <span className="text-center">Cantidad</span>
              <span className="text-right">Precio</span>
              <span className="text-center">Desc.</span>
              <span className="text-right">Importe</span>
              <span />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {lineas.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
                  <p className="text-base font-medium">Pasá el primer producto por el lector</p>
                  <p className="mt-1 max-w-sm text-sm text-apagado">O tocá un producto de la derecha. Cada lectura suma una unidad. Para cobrar: F10.</p>
                </div>
              ) : (
                <ul className="divide-y divide-linea">
                  {lineas.map((l, i) => {
                    const activa = linea?.id === l.id
                    return (
                      <li
                        key={l.id}
                        onClick={() => setSel(l.id)}
                        aria-current={activa ? true : undefined}
                        className={`grid cursor-default grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1.5 px-2 py-2 md:grid-cols-[2.5rem_1fr_9rem_7rem_4.5rem_7.5rem_2.5rem] ${
                          activa ? 'bg-marca-clara outline-2 -outline-offset-2 outline-marca/50' : 'hover:bg-fondo'
                        }`}
                      >
                        <span className="num hidden text-center text-sm text-apagado md:block">{i + 1}</span>
                        <div className="min-w-0">
                          <p className="line-clamp-2 leading-snug font-medium" title={l.nombre}>
                            {l.nombre}
                          </p>
                          <p className="font-mono text-xs text-apagado">
                            {l.codigo}
                            {!l.servicio && l.stock - l.cantidad < 0 && (
                              <span className="ml-2 font-sans">
                                <Etiqueta tono="error">sin stock</Etiqueta>
                              </span>
                            )}
                          </p>
                        </div>
                        <p className="num text-right font-semibold md:order-last md:col-start-6 md:row-start-1">{formatoPesos(aPesos(calc.subtotales[i]))}</p>
                        <div className="flex items-center gap-1 md:justify-center">
                          <button
                            aria-label={`Restar uno de ${l.nombre}`}
                            onClick={() => (l.cantidad > 1 ? cambiar(l.id, { cantidad: l.cantidad - 1 }) : quitar(l.id))}
                            className="flex h-9 w-9 items-center justify-center rounded-md border border-linea bg-papel text-lg hover:bg-fondo"
                          >
                            −
                          </button>
                          <Cantidad
                            valor={l.cantidad}
                            nombre={l.nombre}
                            entrada={(el) => {
                              if (el) cantidades.current.set(l.id, el)
                              else cantidades.current.delete(l.id)
                            }}
                            alCambiar={(n) => cambiar(l.id, { cantidad: n })}
                            alListo={enfocar}
                          />
                          <button
                            aria-label={`Sumar uno de ${l.nombre}`}
                            onClick={() => cambiar(l.id, { cantidad: l.cantidad + 1 })}
                            className="flex h-9 w-9 items-center justify-center rounded-md border border-linea bg-papel text-lg hover:bg-fondo"
                          >
                            +
                          </button>
                        </div>
                        <div className="text-right">
                          {l.precio_libre ? (
                            <input
                              ref={(el) => {
                                if (el) importes.current.set(l.id, el)
                                else importes.current.delete(l.id)
                              }}
                              defaultValue={l.importe ? String(l.importe) : ''}
                              inputMode="decimal"
                              placeholder="Importe"
                              aria-label={`Importe de ${l.nombre}`}
                              onChange={(e) => {
                                const n = parseNumero(e.target.value)
                                cambiar(l.id, { importe: n !== null && n >= 0 ? Math.round(n * 100) / 100 : null })
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  enfocar()
                                }
                              }}
                              className={`num h-9 w-24 rounded-md border px-2 text-right text-sm ${Number(l.importe) > 0 ? 'border-linea' : 'border-alerta ring-2 ring-alerta/20'}`}
                            />
                          ) : (
                            <span className="num text-sm">
                              {forma !== 'lista' && unitario(l) < Number(l.precio) && (
                                <span className="mr-1 text-xs text-apagado line-through">{formatoPesos(Number(l.precio))}</span>
                              )}
                              {formatoPesos(unitario(l))}
                            </span>
                          )}
                        </div>
                        <label className="flex items-center justify-end gap-1 text-xs text-apagado md:justify-center">
                          <input
                            ref={(el) => {
                              if (el) descuentosRef.current.set(l.id, el)
                              else descuentosRef.current.delete(l.id)
                            }}
                            value={l.descuentoPct || ''}
                            inputMode="decimal"
                            placeholder="0"
                            aria-label={`Descuento de ${l.nombre}`}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => {
                              const n = Number(e.target.value.replace(',', '.'))
                              if (!Number.isNaN(n) && n >= 0 && n <= 100) cambiar(l.id, { descuentoPct: n })
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                enfocar()
                              }
                            }}
                            className={`num h-9 w-11 rounded-md border text-center text-sm text-tinta ${excedido(l) ? 'border-error ring-2 ring-error/15' : 'border-linea'}`}
                          />
                          %
                        </label>
                        <button
                          aria-label={`Quitar ${l.nombre}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            quitar(l.id)
                          }}
                          className="flex h-9 w-9 items-center justify-center justify-self-end rounded-md text-apagado hover:bg-error-claro hover:text-error"
                        >
                          ✕
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            {/* Totales */}
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-t-2 border-linea bg-negro/[0.03] px-4 py-3">
              <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-sm text-tinta-suave">
                <dt>Artículos</dt>
                <dd className="num text-right">
                  {lineas.length} · {unidades} u.
                </dd>
                <dt>Subtotal</dt>
                <dd className="num text-right">{formatoPesos(aPesos(calc.bruto))}</dd>
                <dt>
                  <label htmlFor="desc-general">Desc. general</label>
                </dt>
                <dd className="flex items-center justify-end gap-1">
                  <input
                    id="desc-general"
                    value={descuentoGlobalPct || ''}
                    inputMode="decimal"
                    placeholder="0"
                    onChange={(e) => {
                      const n = Number(e.target.value.replace(',', '.'))
                      if (!Number.isNaN(n) && n >= 0 && n <= 100) setCarrito((c) => ({ ...c, descuentoGlobalPct: n }))
                    }}
                    className="num h-7 w-12 rounded-md border border-linea bg-papel text-center text-tinta"
                  />
                  %
                </dd>
                {calc.descuento > 0 && (
                  <>
                    <dt className="text-ok">Descuentos</dt>
                    <dd className="num text-right text-ok">−{formatoPesos(aPesos(calc.descuento))}</dd>
                  </>
                )}
                {cambio && (
                  <>
                    <dt className="text-ok">Devuelve (cambio)</dt>
                    <dd className="num text-right text-ok">−{formatoPesos(aPesos(credito))}</dd>
                  </>
                )}
              </dl>
              <div className="text-right">
                <p className="text-xs font-semibold tracking-wide text-tinta-suave uppercase">
                  {cambio ? (calc.total >= credito ? 'Paga la diferencia' : 'Le sobra') : 'Total'}
                </p>
                <p className="num text-4xl leading-none font-bold tracking-tight text-marca sm:text-5xl" data-testid="total">
                  {formatoPesos(aPesos(cambio ? Math.abs(calc.total - credito) : calc.total))}
                </p>
              </div>
            </div>
          </div>
          {hayExceso && (
            <div className="mt-2">
              <Aviso tipo="error">Tu descuento máximo es {descuentoMax} %. Bajá el descuento marcado.</Aviso>
            </div>
          )}
          {sinConexionConCuenta && (
            <div className="mt-2">
              <Aviso tipo="alerta">Sin internet no se puede cobrar con cliente ni con cambio. Quitalos para seguir.</Aviso>
            </div>
          )}
        </section>

        {/* Derecha: botones de productos por grupo (vista visual) */}
        <section
          className={`min-w-0 flex-col border-l border-linea bg-papel p-2 sm:p-3 lg:flex lg:w-[42%] lg:max-w-[640px] ${verProductos ? 'flex flex-1' : 'hidden'}`}
          aria-label="Productos"
        >
          {conDescuentoPago && (
            <div className="mb-2 grid grid-cols-3 gap-1 rounded-lg bg-fondo p-1" role="radiogroup" aria-label="Precio según cómo paga">
              {(['lista', 'transferencia', 'efectivo'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={forma === f}
                  onClick={() => setCarrito((c) => ({ ...c, forma: f }))}
                  className={`rounded-md px-1 py-1.5 text-center text-xs leading-tight font-semibold ${forma === f ? 'bg-papel text-marca shadow-sm' : 'text-tinta-suave hover:text-tinta'}`}
                >
                  {FORMAS_PRECIO[f]} <span className="font-normal opacity-80">{f === 'lista' ? '' : `−${descuentos[f]} %`}</span>
                </button>
              ))}
            </div>
          )}
          {!indice ? (
            <p className="m-auto text-sm text-apagado">{estadoCatalogo}</p>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-2 md:flex-row">
              <div
                className="flex shrink-0 gap-1.5 overflow-x-auto pb-1 md:w-40 md:flex-col md:overflow-x-visible md:overflow-y-auto md:pb-0 xl:w-48"
                role="tablist"
                aria-label="Grupos de productos"
                aria-orientation="vertical"
              >
                {[...grupos.entries()].map(([g, ps]) => (
                  <button
                    key={g}
                    type="button"
                    role="tab"
                    aria-selected={g === grupoActual}
                    onClick={() => setGrupo(g)}
                    className={`flex shrink-0 items-center justify-between gap-2 rounded-md px-3 py-2.5 text-left text-sm leading-tight font-semibold ${
                      g === grupoActual ? 'bg-negro text-white' : 'bg-fondo text-tinta-suave hover:bg-marca-clara hover:text-marca'
                    }`}
                  >
                    <span className="whitespace-nowrap md:whitespace-normal">{g}</span>
                    <span className="num text-xs font-normal opacity-70">{ps.length}</span>
                  </button>
                ))}
              </div>
              <div className="grid min-h-0 flex-1 auto-rows-[5.5rem] grid-cols-2 content-start gap-1.5 overflow-y-auto sm:grid-cols-3">
                {botones.slice(0, MAX_BOTONES).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => agregar(p)}
                    title={p.nombre}
                    className="flex flex-col justify-between rounded-lg border border-linea bg-fondo p-2 text-left hover:border-marca hover:bg-marca-clara active:scale-[0.98]"
                  >
                    <span className="line-clamp-3 text-xs leading-tight font-medium">{p.nombre}</span>
                    <span className="flex items-end justify-between gap-1">
                      <span className="num text-sm font-bold text-marca">{p.precio_libre ? 'Libre' : formatoPesos(unitario(p))}</span>
                      {!p.servicio && <span className={`num text-[10px] ${p.stock > 0 ? 'text-apagado' : 'font-semibold text-error'}`}>{p.stock > 0 ? `${p.stock} u.` : 'sin stock'}</span>}
                    </span>
                  </button>
                ))}
                {botones.length > MAX_BOTONES && (
                  <p className="col-span-full py-3 text-center text-xs text-apagado">
                    Se muestran {MAX_BOTONES} de {botones.length}. Para el resto, buscalo por nombre o pasá el código.
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Botonera de funciones */}
      <footer className="grid shrink-0 grid-cols-4 gap-1.5 border-t border-linea bg-fondo p-2 sm:grid-cols-[repeat(7,minmax(0,1fr))_minmax(0,2fr)] sm:gap-2">
        <button type="button" className={`${botonFuncion} lg:hidden`} onClick={() => setVerProductos((v) => !v)}>
          {verProductos ? 'Ver venta' : 'Productos'}
        </button>
        <button type="button" className={botonFuncion} disabled={!linea} onClick={editarCantidad}>
          Cantidad <span className={tecla}>F4</span>
        </button>
        <button type="button" className={botonFuncion} disabled={!linea} onClick={editarDescuento}>
          Descuento <span className={tecla}>F6</span>
        </button>
        <button type="button" className={`${botonFuncion} hover:border-error! hover:text-error!`} disabled={!linea} onClick={() => linea && quitar(linea.id)}>
          Eliminar <span className={tecla}>Supr</span>
        </button>
        <button type="button" className={botonFuncion} disabled={!enLinea} onClick={() => setEligiendoCliente(true)}>
          Cliente <span className={tecla}>F7</span>
        </button>
        <button type="button" className={botonFuncion} disabled={!enLinea} onClick={() => setEligiendoCambio(true)}>
          Cambio <span className={tecla}>F8</span>
        </button>
        <button type="button" className={`${botonFuncion} hidden lg:flex`} onClick={() => escaner.current?.focus()}>
          Buscar <span className={tecla}>F3</span>
        </button>
        <button type="button" className={`${botonFuncion} hover:border-error! hover:text-error!`} disabled={!lineas.length && !cliente && !cambio} onClick={cancelarVenta}>
          Cancelar <span className={tecla}>F9</span>
        </button>
        <button
          type="button"
          onClick={() => void abrirCobro()}
          disabled={!lineas.length || hayExceso || sinConexionConCuenta}
          className="col-span-4 flex h-14 items-center justify-center gap-3 rounded-lg bg-ok text-lg font-bold text-white hover:brightness-110 disabled:opacity-40 sm:col-span-1"
        >
          COBRAR <span className="num font-semibold">{formatoPesos(aPesos(cambio ? aCobrar : calc.total))}</span>
          <span className="rounded bg-white/20 px-1.5 font-mono text-xs">F10</span>
        </button>
      </footer>

      {eligiendoCliente && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-tinta/50 p-4 pt-[10vh]" role="dialog" aria-modal="true" aria-label="Cliente de la venta">
          <div className="w-full max-w-md rounded-xl bg-papel p-4 shadow-xl">
            <p className="mb-3 font-semibold">Cliente de la venta</p>
            <ClienteCaja
              cliente={null}
              abiertoInicial
              setCliente={(c) => setCarrito((x) => ({ ...x, cliente: c }))}
              alTerminar={() => {
                setEligiendoCliente(false)
                enfocar()
              }}
            />
          </div>
        </div>
      )}

      {eligiendoCambio && (
        <ElegirCambio
          alCerrar={() => {
            setEligiendoCambio(false)
            enfocar()
          }}
          alUsar={(c, venta) => {
            setCarrito((x) => ({ ...x, cambio: c, cliente: x.cliente ?? venta.cliente }))
            setEligiendoCambio(false)
            setAviso({ tipo: 'info', texto: 'Ahora pasá el producto que se lleva.' })
            enfocar()
          }}
        />
      )}

      {cobrando && (
        <Cobro
          lineas={lineas}
          unitario={unitario}
          forma={forma}
          descuentoGlobalPct={descuentoGlobalPct}
          totalCentavos={calc.total}
          creditoCentavos={credito}
          cambio={cambio}
          cliente={cliente}
          sucursal={sucursal}
          caja={{ id: cajaId, sucursalId }}
          usuarioId={usuarioId}
          negocio={negocio}
          alCerrar={() => {
            setCobrando(false)
            enfocar()
          }}
          alCambiarForma={!conDescuentoPago ? undefined : (f) => {
            // Se cierra el cobro, se cambia el precio y se vuelve a abrir con el total nuevo.
            setCobrando(false)
            setCarrito((c) => ({ ...c, forma: f }))
            setTimeout(() => setCobrando(true), 0)
          }}
          alVender={(vendidas) => {
            // Se vacía apenas se registra, para que una recarga no la cobre dos veces.
            setCarrito(VACIO)
            setSel(null)
            setAviso(null)
            // Lo vendido sale del stock que muestra la caja (con o sin conexión).
            const items = vendidas.map((l) => ({ productoId: l.id, cantidad: l.cantidad }))
            void descontarStockLocal(items).catch(() => {})
            setIndice((ix) => {
              if (!ix) return ix
              const menos = new Map(items.map((x) => [x.productoId, x.cantidad]))
              return indexar(ix.lista.map(({ p }) => (menos.has(p.id) && !p.servicio ? { ...p, stock: p.stock - menos.get(p.id)! } : p)))
            })
          }}
        />
      )}
    </div>
  )
}

/** Cantidad editable: se puede borrar para escribir otra; si queda vacía o en 0, vuelve a la anterior. Enter vuelve al lector. */
function Cantidad({
  valor,
  nombre,
  alCambiar,
  entrada,
  alListo,
}: {
  valor: number
  nombre: string
  alCambiar: (n: number) => void
  entrada?: (el: HTMLInputElement | null) => void
  alListo?: () => void
}) {
  const [texto, setTexto] = useState(String(valor))
  const [anterior, setAnterior] = useState(valor)
  if (valor !== anterior) {
    setAnterior(valor)
    setTexto(String(valor))
  }
  return (
    <input
      ref={entrada}
      value={texto}
      inputMode="numeric"
      aria-label={`Cantidad de ${nombre}`}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/\D/g, '').slice(0, 4)
        setTexto(t)
        const n = Number.parseInt(t, 10)
        if (n > 0) alCambiar(n)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          alListo?.()
        }
      }}
      onBlur={() => setTexto(String(valor))}
      className="num h-9 w-12 rounded-md border border-linea bg-papel text-center text-sm"
    />
  )
}
