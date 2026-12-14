/**
 * Lectura del catálogo de la web de Vito Store (la planilla de Google que alimenta vitoostore).
 * Columnas, desde la fila 2: A ID · B Nombre · C Categoría · D Precio · E Imagen · F Tiene stock ·
 * G Talle(s) · H Color(es) · I Cantidad · J–M precios por cantidad · N Descripción.
 *
 * Cada fila es un producto de la web y pasa a ser un artículo de la caja; cada talle × color de la
 * fila, una variante con su propio código de barras (lo asigna el sistema al importar).
 *
 * El mismo ID puede repetirse en varias filas (una por talle, con su cantidad): se juntan en un
 * solo artículo. Así funciona la planilla «base» de Vito, con el stock contado por talle.
 */
import { ordenTalle, separarLista } from './articulos'

/** `cantidad`: unidades de esa variante, si la fila la nombra sola (un talle y un color) y trae número en la columna I. */
export type VarianteWeb = { talle: string | null; color: string | null; orden: number; cantidad: number | null }

export type FilaWeb = {
  /** Fila de la planilla (para los avisos). */
  fila: number
  /** ID de la columna A: une el producto de la web con el artículo de la caja. */
  webId: string
  nombre: string
  categoria: string | null
  precio: number
  hayStock: boolean
  variantes: VarianteWeb[]
}

export type LecturaWeb = { filas: FilaWeb[]; avisos: string[] }

const LETRAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL']
const ALIAS: Record<string, string> = { XXL: '2XL', XXXL: '3XL' }
const letra = (x: string) => ALIAS[x.toUpperCase()] ?? x.toUpperCase()

/** El mismo criterio que usa la web para leer los precios (incluye "25,5" = $25.500). */
export function leerPrecio(valor: unknown): number {
  if (valor === null || valor === undefined || valor === '') return 0
  let val: number
  if (typeof valor === 'number') val = valor
  else {
    let s = String(valor).trim().toLowerCase()
    s = s.replace(/(combo)?\s*\d+\s*x\s*|x\s*\d+\s*/g, '').replace(/[^0-9.,-]/g, '')
    const coma = s.includes(',')
    const punto = s.includes('.')
    if (coma && !punto) {
      const partes = s.split(',')
      s = partes.length === 2 && partes[1].length <= 2 ? s.replace(',', '.') : s.replace(/,/g, '')
    } else if (coma && punto) {
      s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
    } else if (punto) {
      const partes = s.split('.')
      if (partes.length === 2 && partes[1].length === 3) s = s.replace(/\./g, '')
    }
    val = Number(s) || 0
  }
  if (val > 0 && val <= 500) val *= 1000
  return Math.round(val * 100) / 100
}

/** "S al XL" → S, M, L, XL. "Talle único", "único", "u" → Único. El resto, separado por comas o barras. */
export function leerTalles(texto: string): string[] {
  const limpio = texto.replace(/talles?/gi, ' ').trim()
  if (!limpio) return []
  if (/^(u|ú|unico|único|tu|t\.u\.)$/i.test(limpio)) return ['Único']
  const rango = limpio.match(/^([a-z0-9]{1,4})\s*(?:al|a|hasta)\s*([a-z0-9]{1,4})$/i)
  if (rango) {
    const i = LETRAS.indexOf(letra(rango[1]))
    const j = LETRAS.indexOf(letra(rango[2]))
    if (i >= 0 && j > i) return LETRAS.slice(i, j + 1)
  }
  // «85/90/95» son tres talles; «M/L» es un talle que abarca dos.
  let s = limpio
  while (/(\d)\s*\/\s*(\d)/.test(s)) s = s.replace(/(\d)\s*\/\s*(\d)/, '$1,$2')
  return separarLista(s.replace(/\s+y\s+/gi, ',')).map((t) => (/^[a-z0-9]{1,4}(\/[a-z0-9]{1,4})*$/i.test(t) ? t.split('/').map(letra).join('/') : t))
}

export function leerColores(texto: string): string[] {
  return separarLista(texto.replace(/\s*\/\s*/g, ',').replace(/\s+y\s+/gi, ',')).map((c) => c.charAt(0).toUpperCase() + c.slice(1))
}

const SI = new Set(['true', 'v', 'si', 'sí', '1', 'verdadero'])

/** Convierte las filas crudas de la planilla (desde la fila 2) en artículos para la caja. */
export function leerCatalogoWeb(filas: string[][], primeraFila = 2): LecturaWeb {
  const out: FilaWeb[] = []
  const avisos: string[] = []
  const porId = new Map<string, FilaWeb>()
  filas.forEach((celdas, i) => {
    const fila = primeraFila + i
    const c = (k: number) => String(celdas?.[k] ?? '').trim()
    if (!celdas || celdas.every((x) => String(x ?? '').trim() === '')) return
    const nombre = c(1).replace(/\s+/g, ' ').slice(0, 150)
    if (!nombre) { avisos.push(`Fila ${fila}: sin nombre, se saltea.`); return }
    let webId = c(0)
    if (!webId) {
      webId = `fila-${fila}`
      avisos.push(`Fila ${fila} (${nombre}): no tiene ID en la columna A. Se usa el número de fila; si después movés las filas, se puede duplicar.`)
    }
    const talles = leerTalles(c(6))
    const colores = leerColores(c(7))
    const ts = talles.length ? talles : [null]
    const cs = colores.length ? colores : [null]
    const n = Number(c(8).replace(',', '.'))
    const cantidad = c(8) !== '' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : null
    const sola = ts.length === 1 && cs.length === 1
    const variantes: VarianteWeb[] = cs.flatMap((color) => ts.map((talle) => ({ color, talle, orden: ordenTalle(talle, talles), cantidad: sola ? cantidad : null })))
    if (variantes.length > 60) { avisos.push(`Fila ${fila} (${nombre}): da ${variantes.length} combinaciones de talle y color; revisá las columnas G y H.`); return }

    // Mismo ID en otra fila: es otro talle o color del mismo artículo.
    const previo = porId.get(webId.slice(0, 40))
    if (previo) {
      if (previo.nombre.toLowerCase() !== nombre.toLowerCase()) avisos.push(`Fila ${fila}: el ID ${webId} ya es «${previo.nombre}»; esta fila («${nombre}») se suma a ese artículo.`)
      for (const v of variantes) {
        const igual = previo.variantes.find((x) => (x.color ?? '').toLowerCase() === (v.color ?? '').toLowerCase() && (x.talle ?? '').toLowerCase() === (v.talle ?? '').toLowerCase())
        if (igual) {
          if (v.cantidad !== null) igual.cantidad = (igual.cantidad ?? 0) + v.cantidad
        } else previo.variantes.push(v)
      }
      if (previo.variantes.length > 60) avisos.push(`El ID ${webId} junta más de 60 variantes; revisá las filas.`)
      return
    }
    const nueva: FilaWeb = {
      fila,
      webId: webId.slice(0, 40),
      nombre,
      categoria: c(2).slice(0, 60) || null,
      precio: leerPrecio(celdas[3]),
      hayStock: SI.has(c(5).toLowerCase()),
      variantes,
    }
    porId.set(nueva.webId, nueva)
    out.push(nueva)
  })
  // Una variante «sin talle» junto a otras con talle (por ejemplo, una fila vacía de más) no sirve.
  for (const f of out) {
    if (f.variantes.length > 1) f.variantes = f.variantes.filter((v) => v.talle || v.color)
    const curva = f.variantes.map((v) => v.talle).filter((t): t is string => !!t)
    for (const v of f.variantes) v.orden = ordenTalle(v.talle, curva)
  }
  return { filas: out.filter((f) => f.variantes.length <= 60), avisos }
}
