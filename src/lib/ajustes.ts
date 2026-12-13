import 'server-only'
import { db } from './db'

export type Ajustes = {
  nombre_negocio: string
  pie_ticket: string
  ancho_ticket: '58' | '80'
  /** Una curva por línea: "Letras: XS, S, M, L". */
  curvas_talles: string
  colores_frecuentes: string
  categorias_gasto: string
  /** Logo subido (data URL). Se sirve en /logo; las pantallas usan `logo_version` para refrescarlo. */
  logo: string
  logo_version: string
  /** Color de marca (#rrggbb). Vacío = el violeta de Vito. */
  color_marca: string
  /** % que se descuenta del precio de lista al pagar con transferencia o en efectivo. */
  descuento_transferencia: string
  descuento_efectivo: string
  /** Datos del local para tickets y presupuestos. */
  direccion_negocio: string
  telefono_negocio: string
  instagram_negocio: string
  facebook_negocio: string
  /** Días de validez de los presupuestos. */
  validez_presupuesto: string
  /** Texto al pie de los presupuestos. */
  pie_presupuesto: string
  /** Texto al pie del comprobante de recepción de reparaciones. */
  condiciones_reparacion: string
  /** Garantía de las reparaciones, en días (se puede cambiar en cada una). */
  garantia_dias: string
  /** Cláusulas de los comprobantes del área técnica (una por renglón). */
  clausulas_ingreso: string
  clausulas_garantia: string
  clausulas_entrega: string
}

const PREDETERMINADOS: Ajustes = {
  nombre_negocio: 'Vito Store',
  pie_ticket: '',
  ancho_ticket: '80',
  curvas_talles: '',
  colores_frecuentes: 'Azul, Negro, Rojo, Verde, Rosa, Celeste, Amarillo, Blanco',
  categorias_gasto: 'Alquiler, Sueldos, Servicios (luz/agua/internet), Impuestos, Limpieza, Bolsas y packaging, Publicidad, Comisiones de tarjeta, Mantenimiento, Mercadería para fotos, Otros',
  logo: '',
  logo_version: '',
  color_marca: '#5c24b3',
  descuento_transferencia: '0',
  descuento_efectivo: '0',
  direccion_negocio: '',
  telefono_negocio: '',
  instagram_negocio: '',
  facebook_negocio: '',
  validez_presupuesto: '7',
  pie_presupuesto: '',
  condiciones_reparacion: '',
  garantia_dias: '30',
  clausulas_ingreso: '',
  clausulas_garantia: '',
  clausulas_entrega: '',
}

export async function leerAjustes(): Promise<Ajustes> {
  const filas = await db()<{ clave: string; valor: string }[]>`select clave, valor from ajustes`
  const a = { ...PREDETERMINADOS } as Record<string, string>
  for (const f of filas) a[f.clave] = f.valor
  return a as Ajustes
}

/** Logo para mostrar (URL con versión para que se refresque al cambiarlo), o null. */
export const urlLogo = (a: Pick<Ajustes, 'logo' | 'logo_version'>) => (a.logo ? `/logo?v=${a.logo_version || '1'}` : null)

/** Variables CSS del color de marca elegido en Ajustes. */
export function estiloMarca(color: string): string | null {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return null
  return `:root{--color-marca:${color};--color-marca-oscura:color-mix(in oklab,${color} 78%,black);--color-marca-clara:color-mix(in oklab,${color} 9%,white)}`
}

/** Descuentos por forma de pago, como números entre 0 y 100. */
export function descuentosPago(a: Pick<Ajustes, 'descuento_transferencia' | 'descuento_efectivo'>) {
  const n = (v: string) => Math.min(100, Math.max(0, Number(String(v).replace(',', '.')) || 0))
  return { transferencia: n(a.descuento_transferencia), efectivo: n(a.descuento_efectivo) }
}

/** Lo que se imprime en tickets y presupuestos (también sin conexión). */
export function datosNegocio(a: Ajustes) {
  return {
    nombre: a.nombre_negocio,
    direccion: a.direccion_negocio,
    telefono: a.telefono_negocio,
    pie: a.pie_ticket,
    ancho: (a.ancho_ticket === '58' ? '58' : '80') as '58' | '80',
    // El logo va como data URL para que el ticket sin conexión lo pueda mostrar.
    logo: a.logo || null,
  }
}
