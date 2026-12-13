/**
 * Lectura del catálogo de la web de Vito Store (la planilla de Google que alimenta vitoostore).
 * Columnas, desde la fila 2: A ID · B Nombre · C Categoría · D Precio · E Imagen · F Tiene stock ·
 * G Talle(s) · H Color(es) · I Cantidad · J–M precios por cantidad · N Descripción.
 *
 * Cada fila es un producto de la web y pasa a ser un artículo de la caja; cada talle × color de la
 * fila, una variante con su propio código de barras (lo asigna el sistema al importar).
 */
import { ordenTalle, separarLista } from './articulos'

export type VarianteWeb = { talle: string | null; color: string | null; orden: number }

export type FilaWeb = {
  /** Fila de la planilla (para los avisos). */
  fila: number
  /** ID de la columna A: une el producto de la web con el artículo de la caja. */
  webId: string
  nombre: string
  categoria: string | null
  precio: number
  /** Unidades de la columna I, si tiene un número. */
  cantidad: number | null
  hayStock: boolean
  variantes: VarianteWeb[]
}

export type LecturaWeb = { filas: FilaWeb[]; avisos: string[] }

const LETRAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']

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
  const rango = limpio.match(/^([a-z]{1,4})\s*(?:al|a|-|hasta)\s*([a-z]{1,4})$/i)
  if (rango) {
    const i = LETRAS.indexOf(rango[1].toUpperCase())
    const j = LETRAS.indexOf(rango[2].toUpperCase())
    if (i >= 0 && j > i) return LETRAS.slice(i, j + 1)
  }
  return separarLista(limpio.replace(/\s*\/\s*/g, ',').replace(/\s+y\s+/gi, ',')).map((t) => (/^[a-z]{1,4}$/i.test(t) ? t.toUpperCase() : t))
}

export function leerColores(texto: string): string[] {
  return separarLista(texto.replace(/\s*\/\s*/g, ',').replace(/\s+y\s+/gi, ',')).map((c) => c.charAt(0).toUpperCase() + c.slice(1))
}

const SI = new Set(['true', 'v', 'si', 'sí', '1', 'verdadero'])

/** Convierte las filas crudas de la planilla (desde la fila 2) en artículos para la caja. */
export function leerCatalogoWeb(filas: string[][], primeraFila = 2): LecturaWeb {
  const out: FilaWeb[] = []
  const avisos: string[] = []
  const vistos = new Set<string>()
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
    if (vistos.has(webId)) { avisos.push(`Fila ${fila} (${nombre}): el ID ${webId} está repetido, se saltea.`); return }
    vistos.add(webId)

    const talles = leerTalles(c(6))
    const colores = leerColores(c(7))
    const ts = talles.length ? talles : [null]
    const cs = colores.length ? colores : [null]
    const variantes = cs.flatMap((color) => ts.map((talle) => ({ color, talle, orden: ordenTalle(talle, talles) })))
    if (variantes.length > 60) { avisos.push(`Fila ${fila} (${nombre}): da ${variantes.length} combinaciones de talle y color; revisá las columnas G y H.`); return }

    const n = Number(c(8).replace(',', '.'))
    out.push({
      fila,
      webId: webId.slice(0, 40),
      nombre,
      categoria: c(2).slice(0, 60) || null,
      precio: leerPrecio(celdas[3]),
      cantidad: c(8) !== '' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : null,
      hayStock: SI.has(c(5).toLowerCase()),
      variantes,
    })
  })
  return { filas: out, avisos }
}
