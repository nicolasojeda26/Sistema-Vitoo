// Caja sin conexión: el catálogo y las ventas pendientes viven en el navegador (IndexedDB).
// Solo se usa del lado del cliente.
import { normalizar, palabras } from './busqueda'
import type { DatosVentaOffline, ProductoVenta } from '@/app/(app)/vender/actions'

const NOMBRE_DB = 'vito-caja'
const VERSION_DB = 1

export type ProductoLocal = ProductoVenta & { codigos: string[] }
export type CajaLocal = { id: number; sucursalId: number; sucursal: string; abierta: string } | null
export type Catalogo = { productos: ProductoLocal[]; actualizado: string | null; caja: CajaLocal }

/** Venta guardada sin conexión, con lo necesario para el ticket y para subirla después. */
export type VentaPendiente = DatosVentaOffline & {
  numero: string
  usuarioId: number
  lineas: { nombre: string; codigo: string; cantidad: number; unitario: number; subtotal: number }[]
  total: number
  vuelto: number
  error?: string
  intentos: number
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const pedido = indexedDB.open(NOMBRE_DB, VERSION_DB)
    pedido.onupgradeneeded = () => {
      const db = pedido.result
      if (!db.objectStoreNames.contains('productos')) db.createObjectStore('productos', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta')
      if (!db.objectStoreNames.contains('pendientes')) db.createObjectStore('pendientes', { keyPath: 'idLocal' })
    }
    pedido.onsuccess = () => ok(pedido.result)
    pedido.onerror = () => mal(pedido.error)
  })
}

function hecho(t: IDBTransaction): Promise<void> {
  return new Promise((ok, mal) => {
    t.oncomplete = () => ok()
    t.onerror = () => mal(t.error)
    t.onabort = () => mal(t.error)
  })
}

function todos<T>(store: IDBObjectStore): Promise<T[]> {
  return new Promise((ok, mal) => {
    const r = store.getAll()
    r.onsuccess = () => ok(r.result as T[])
    r.onerror = () => mal(r.error)
  })
}

function uno<T>(store: IDBObjectStore, clave: IDBValidKey): Promise<T | undefined> {
  return new Promise((ok, mal) => {
    const r = store.get(clave)
    r.onsuccess = () => ok(r.result as T | undefined)
    r.onerror = () => mal(r.error)
  })
}

// ── Catálogo ────────────────────────────────────────────────────────────

export async function leerCatalogo(): Promise<Catalogo> {
  const db = await abrir()
  const t = db.transaction(['productos', 'meta'], 'readonly')
  const [productos, actualizado, caja] = await Promise.all([
    todos<ProductoLocal>(t.objectStore('productos')),
    uno<string>(t.objectStore('meta'), 'actualizado'),
    uno<CajaLocal>(t.objectStore('meta'), 'caja'),
  ])
  db.close()
  return { productos, actualizado: actualizado ?? null, caja: caja ?? null }
}

/** Baja el catálogo del servidor y lo guarda. Devuelve null si no hay conexión o sesión. */
export async function actualizarCatalogo(): Promise<Catalogo | null> {
  let datos: { generado: string; caja: { id: number; sucursalId: number; sucursal: string; abierta: string } | null; productos: ProductoLocal[] }
  try {
    const r = await fetch('/api/catalogo', { cache: 'no-store', credentials: 'same-origin' })
    if (!r.ok) return null
    datos = await r.json()
  } catch {
    return null
  }
  const productos = datos.productos.map((p) => ({
    ...p,
    precio: Number(p.precio),
    precio_transferencia: p.precio_transferencia === null ? null : Number(p.precio_transferencia),
    precio_efectivo: p.precio_efectivo === null ? null : Number(p.precio_efectivo),
    stock: Number(p.stock),
    codigos: p.codigos ?? [],
  }))
  // Lo vendido sin conexión que todavía no subió ya salió del local: se descuenta del stock que llega.
  const pendientes = await listarPendientes()
  const vendido = new Map<number, number>()
  for (const v of pendientes) for (const it of v.items) vendido.set(it.productoId, (vendido.get(it.productoId) ?? 0) + it.cantidad)
  for (const p of productos) if (vendido.has(p.id) && !p.servicio) p.stock -= vendido.get(p.id)!
  const db = await abrir()
  const t = db.transaction(['productos', 'meta'], 'readwrite')
  const store = t.objectStore('productos')
  store.clear()
  for (const p of productos) store.put(p)
  t.objectStore('meta').put(datos.generado, 'actualizado')
  t.objectStore('meta').put(datos.caja, 'caja')
  await hecho(t)
  db.close()
  return { productos, actualizado: datos.generado, caja: datos.caja }
}

/** Descuenta del stock guardado lo que se acaba de vender (para que la caja muestre lo que queda). */
export async function descontarStockLocal(items: { productoId: number; cantidad: number }[]) {
  const db = await abrir()
  const lectura = db.transaction('productos', 'readonly').objectStore('productos')
  const actuales = await Promise.all(items.map((it) => uno<ProductoLocal>(lectura, it.productoId)))
  const t = db.transaction('productos', 'readwrite')
  const store = t.objectStore('productos')
  items.forEach((it, i) => {
    const p = actuales[i]
    if (p && !p.servicio) store.put({ ...p, stock: p.stock - it.cantidad })
  })
  await hecho(t)
  db.close()
}

/** Índice para buscar rápido: cada código (en minúsculas) lleva a su producto. */
export type Indice = { porCodigo: Map<string, ProductoLocal>; lista: { p: ProductoLocal; texto: string }[] }

export function indexar(productos: ProductoLocal[]): Indice {
  const porCodigo = new Map<string, ProductoLocal>()
  for (const p of productos) {
    porCodigo.set(p.codigo.toLowerCase(), p)
    for (const c of p.codigos) if (!porCodigo.has(c.toLowerCase())) porCodigo.set(c.toLowerCase(), p)
  }
  return { porCodigo, lista: productos.map((p) => ({ p, texto: normalizar(`${p.nombre} ${p.codigo} ${p.codigos.join(' ')}`) })) }
}

/** Igual que en el servidor: código exacto (cualquiera de los del producto) o todas las palabras en el nombre. */
export function buscarLocal(indice: Indice, texto: string): { exacto?: ProductoLocal; sugerencias: ProductoLocal[] } {
  const t = texto.trim()
  if (!t) return { sugerencias: [] }
  const exacto = indice.porCodigo.get(t.toLowerCase())
  if (exacto) return { exacto, sugerencias: [] }
  const ws = palabras(t)
  if (!ws.length) return { sugerencias: [] }
  const primera = ws[0]
  const encontrados = indice.lista.filter((x) => ws.every((w) => x.texto.includes(w)))
  // Números: primero los códigos que terminan en lo escrito (los últimos dígitos de la etiqueta).
  const fin = /^\d+$/.test(t) ? (x: { p: ProductoLocal }) => Number(x.p.codigo.endsWith(t) || x.p.codigo.slice(0, -1).endsWith(t)) : () => 0
  encontrados.sort((a, b) => fin(b) - fin(a) || Number(b.texto.startsWith(primera)) - Number(a.texto.startsWith(primera)) || a.p.nombre.localeCompare(b.p.nombre))
  return { sugerencias: encontrados.slice(0, 8).map((x) => x.p) }
}

// ── Ventas pendientes ───────────────────────────────────────────────────

const avisar = () => window.dispatchEvent(new Event('ventas-pendientes'))

export async function guardarPendiente(v: VentaPendiente) {
  const db = await abrir()
  const t = db.transaction('pendientes', 'readwrite')
  t.objectStore('pendientes').put(v)
  await hecho(t)
  db.close()
  avisar()
}

export async function listarPendientes(): Promise<VentaPendiente[]> {
  const db = await abrir()
  const lista = await todos<VentaPendiente>(db.transaction('pendientes', 'readonly').objectStore('pendientes'))
  db.close()
  return lista.sort((a, b) => a.creado.localeCompare(b.creado))
}

async function quitarPendiente(idLocal: string) {
  const db = await abrir()
  const t = db.transaction('pendientes', 'readwrite')
  t.objectStore('pendientes').delete(idLocal)
  await hecho(t)
  db.close()
}

let subiendo = false

/**
 * Sube las ventas pendientes de a una, en orden. Una que el servidor rechaza queda guardada con el
 * motivo (para revisarla) y no frena a las demás. Sin conexión no hace nada.
 */
export async function subirPendientes(
  enviar: (d: DatosVentaOffline) => Promise<{ ventaId?: number; error?: string }>,
): Promise<{ subidas: number; conError: number }> {
  if (subiendo || !navigator.onLine) return { subidas: 0, conError: 0 }
  subiendo = true
  let subidas = 0
  let conError = 0
  try {
    for (const v of await listarPendientes()) {
      const datos = {
        idLocal: v.idLocal,
        creado: v.creado,
        cajaId: v.cajaId,
        sucursalId: v.sucursalId,
        items: v.items,
        descuentoGlobalPct: v.descuentoGlobalPct,
        pagos: v.pagos,
        efectivoRecibido: v.efectivoRecibido,
        totalEsperado: v.totalEsperado,
        formaPrecio: v.formaPrecio,
      }
      let r: { ventaId?: number; error?: string }
      try {
        r = await enviar(datos)
      } catch {
        // Se cortó la conexión en el medio: se reintenta más tarde.
        break
      }
      if (r.ventaId) {
        await quitarPendiente(v.idLocal)
        subidas++
      } else {
        conError++
        await guardarPendiente({ ...v, error: r.error ?? 'No se pudo subir.', intentos: v.intentos + 1 })
      }
    }
  } finally {
    subiendo = false
    avisar()
  }
  return { subidas, conError }
}

/** Número para el ticket de una venta sin conexión (por computadora y por día). */
export function numeroLocal(): string {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date()).slice(2).replace(/-/g, '')
  const clave = `numero-sc-${hoy}`
  let n = 1
  try {
    n = Number(localStorage.getItem(clave) ?? '0') + 1
    localStorage.setItem(clave, String(n))
  } catch {}
  return `SC-${hoy}-${String(n).padStart(3, '0')}`
}

export function uuid(): string {
  const c: Crypto = globalThis.crypto
  if (typeof c.randomUUID === 'function') return c.randomUUID()
  // Sin HTTPS (ej. la IP de la PC en la red) randomUUID no existe.
  const b = c.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// ── Ticket sin conexión ─────────────────────────────────────────────────

export type DatosNegocio = { nombre: string; direccion: string; telefono: string; pie: string; ancho: '58' | '80'; logo: string | null }

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const pesos = (n: number) => n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2 })
const MEDIOS: Record<string, string> = { efectivo: 'Efectivo', transferencia: 'Transferencia', debito: 'Débito', credito: 'Crédito' }

/** Imprime el ticket de una venta sin conexión (no es factura: se factura cuando sube, si está activado). */
export function imprimirTicketLocal(v: VentaPendiente, n: DatosNegocio) {
  const w = window.open('', '_blank', 'width=420,height=640')
  if (!w) return
  const ancho = n.ancho === '58' ? '54mm' : '76mm'
  const fecha = new Date(v.creado).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires' })
  const filas = v.lineas
    .map((l) => `<tr><td colspan="2">${esc(l.nombre)}</td></tr><tr><td>${l.cantidad} × ${pesos(l.unitario)}</td><td class="d">${pesos(l.subtotal)}</td></tr>`)
    .join('')
  const pagos = v.pagos.map((p) => `<tr><td>${MEDIOS[p.medio] ?? p.medio}</td><td class="d">${pesos(p.monto)}</td></tr>`).join('')
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Ticket ${esc(v.numero)}</title><style>
    @page{margin:0;size:${ancho} auto}body{margin:0;padding:3mm;width:${ancho};font:12px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#000}
    h1{font-size:15px;margin:0;text-align:center}p{margin:2px 0;text-align:center}table{width:100%;border-collapse:collapse}
    td{vertical-align:top;padding:1px 0}.d{text-align:right;white-space:nowrap}hr{border:0;border-top:1px dashed #000;margin:6px 0}
    .t{font-size:16px;font-weight:700}img{display:block;margin:0 auto 4px;max-width:60%;max-height:70px}</style></head><body>
    ${n.logo ? `<img src="${esc(n.logo)}" alt="">` : ''}<h1>${esc(n.nombre)}</h1>
    ${n.direccion ? `<p>${esc(n.direccion)}</p>` : ''}${n.telefono ? `<p>WhatsApp ${esc(n.telefono)}</p>` : ''}
    <hr><p>Ticket ${esc(v.numero)} · ${esc(fecha)}</p><p>NO VÁLIDO COMO FACTURA</p><hr>
    <table>${filas}</table><hr><table><tr class="t"><td>TOTAL</td><td class="d">${pesos(v.total)}</td></tr>${pagos}
    ${v.vuelto > 0 ? `<tr><td>Vuelto</td><td class="d">${pesos(v.vuelto)}</td></tr>` : ''}</table>
    ${n.pie ? `<hr><p>${esc(n.pie)}</p>` : ''}
    <script>window.onload=function(){window.print();setTimeout(function(){window.close()},500)}</script></body></html>`)
  w.document.close()
}
