'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Aviso, Boton, BotonLink, Campo, Select, Tarjeta, TituloTarjeta } from '@/components/ui'
import { formatoEntero, formatoPesos } from '@/lib/formato'
import { leerCatalogoWeb, type LecturaWeb } from '@/lib/web-vito'
import type { ResumenWeb } from '@/lib/web-vito-db'
import { importarLoteWeb, leerDeLaWeb } from './actions'

export function ImportadorWeb({
  depositos,
  conPlanilla,
  traidos,
}: {
  depositos: { id: number; nombre: string }[]
  conPlanilla: boolean
  traidos: number
}) {
  const [lectura, setLectura] = useState<LecturaWeb | null>(null)
  const [origen, setOrigen] = useState('')
  const [leyendo, setLeyendo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [depositoId, setDepositoId] = useState(depositos[0]?.id ?? 0)
  const [avance, setAvance] = useState<number | null>(null)
  const [hecho, setHecho] = useState<ResumenWeb | null>(null)

  function mostrar(r: LecturaWeb, de: string) {
    if (!r.filas.length) return setError('No se encontraron productos en la planilla.')
    setOrigen(de)
    setLectura(r)
  }

  async function desdeGoogle() {
    setError(null)
    setHecho(null)
    setLectura(null)
    setLeyendo(true)
    const r = await leerDeLaWeb()
    setLeyendo(false)
    if ('error' in r) return setError(r.error)
    mostrar(r, 'la planilla de la web')
  }

  async function desdeArchivo(f: File | undefined) {
    setError(null)
    setHecho(null)
    setLectura(null)
    if (!f) return
    try {
      const XLSX = await import('xlsx')
      const libro = XLSX.read(await f.arrayBuffer(), { type: 'array' })
      const hoja = libro.Sheets[libro.SheetNames[0]]
      // Valores crudos: un ID largo no se convierte en «1,7E+12».
      const filas = XLSX.utils.sheet_to_json<unknown[]>(hoja, { header: 1, raw: true, defval: '' })
      mostrar(leerCatalogoWeb(filas.slice(1).map((r) => r.map((c) => String(c ?? '')))), f.name)
    } catch {
      setError('No se pudo leer el archivo. Descargá la planilla como Excel (.xlsx) o CSV.')
    }
  }

  async function importar() {
    if (!lectura) return
    setError(null)
    const total: ResumenWeb = { creados: 0, actualizados: 0, variantes: 0, conStock: 0, aContar: 0 }
    const LOTE = 100
    for (let i = 0; i < lectura.filas.length; i += LOTE) {
      setAvance(i / lectura.filas.length)
      const r = await importarLoteWeb({ filas: lectura.filas.slice(i, i + LOTE), depositoId })
      if ('error' in r) {
        setAvance(null)
        return setError(`${r.error} Se guardaron ${formatoEntero(i)} de ${formatoEntero(lectura.filas.length)}; si lo volvés a traer, sigue sin duplicar.`)
      }
      for (const k of Object.keys(total) as (keyof ResumenWeb)[]) total[k] += r[k]
    }
    setAvance(null)
    setHecho(total)
    setLectura(null)
  }

  const variantes = lectura?.filas.reduce((a, f) => a + f.variantes.length, 0) ?? 0
  const aContar = lectura?.filas.reduce((a, f) => a + f.variantes.filter((v) => v.cantidad === null).length, 0) ?? 0
  const sinPrecio = lectura?.filas.filter((f) => !f.precio).length ?? 0

  return (
    <div className="space-y-5">
      <Tarjeta className="space-y-4 p-5">
        {traidos > 0 && (
          <Aviso tipo="info">
            Ya hay {formatoEntero(traidos)} productos traídos de la web. Volver a traerla suma los nuevos y actualiza precios; no duplica nada.
          </Aviso>
        )}
        {conPlanilla ? (
          <Boton onClick={() => void desdeGoogle()} disabled={leyendo} className="h-12 w-full text-base sm:w-auto sm:px-8">
            {leyendo ? 'Leyendo la planilla…' : 'Leer la planilla de la web'}
          </Boton>
        ) : (
          <Aviso tipo="alerta">
            Para leer la planilla directo, cargá en Vercel las mismas variables que usa la web: <code>SHEET_ID</code>, <code>CLIENT_EMAIL</code> y{' '}
            <code>PRIVATE_KEY</code>. Mientras tanto, podés subir la planilla descargada.
          </Aviso>
        )}
        <Campo
          etiqueta={conPlanilla ? 'O subí la planilla descargada' : 'Planilla descargada'}
          ayuda="En Google Sheets: Archivo → Descargar → Microsoft Excel (.xlsx). Se lee en esta computadora; nada se guarda hasta que confirmás."
        >
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => void desdeArchivo(e.target.files?.[0])}
            className="block w-full text-sm file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-marca file:px-4 file:font-semibold file:text-white"
          />
        </Campo>
      </Tarjeta>

      {error && <Aviso tipo="error">{error}</Aviso>}

      {lectura && (
        <Tarjeta>
          <TituloTarjeta>Vista previa de {origen}</TituloTarjeta>
          <div className="space-y-4 p-5 text-sm">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Dato titulo="Productos" valor={formatoEntero(lectura.filas.length)} />
              <Dato titulo="Códigos de barras" valor={formatoEntero(variantes)} ayuda="Uno por talle y color" />
              <Dato titulo="Sin cantidad" valor={formatoEntero(aContar)} ayuda="Quedan en 0 para contar" />
              <Dato titulo="Sin precio" valor={formatoEntero(sinPrecio)} />
            </dl>
            <div className="overflow-x-auto rounded-xl border border-linea">
              <table className="w-full text-left text-xs">
                <thead className="bg-fondo text-apagado">
                  <tr>
                    <th className="px-3 py-2">ID web</th>
                    <th className="px-3 py-2">Producto</th>
                    <th className="px-3 py-2">Variantes</th>
                    <th className="px-3 py-2 text-right">Precio</th>
                    <th className="px-3 py-2 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linea">
                  {lectura.filas.slice(0, 15).map((f) => (
                    <tr key={f.webId}>
                      <td className="px-3 py-1.5 font-mono">{f.webId}</td>
                      <td className="px-3 py-1.5">
                        {f.nombre}
                        {f.categoria && <span className="block text-apagado">{f.categoria}</span>}
                      </td>
                      <td className="px-3 py-1.5 text-tinta-suave">
                        {f.variantes.length === 1 && !f.variantes[0].talle && !f.variantes[0].color
                          ? 'Sin talle ni color'
                          : f.variantes.map((v) => [v.color, v.talle].filter(Boolean).join(' ')).join(' · ')}
                      </td>
                      <td className="num px-3 py-1.5 text-right">{formatoPesos(f.precio)}</td>
                      <td className="num px-3 py-1.5 text-right">{f.variantes.some((v) => v.cantidad !== null) ? f.variantes.reduce((s, v) => s + (v.cantidad ?? 0), 0) : 'A contar'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {lectura.filas.length > 15 && <p className="text-xs text-apagado">Y {formatoEntero(lectura.filas.length - 15)} más.</p>}
            {lectura.avisos.length > 0 && (
              <details className="rounded-xl bg-fondo p-3">
                <summary className="cursor-pointer font-medium">Ver avisos ({lectura.avisos.length})</summary>
                <ul className="mt-2 space-y-1 text-xs text-tinta-suave">
                  {lectura.avisos.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </details>
            )}
            {depositos.length > 1 && (
              <Campo etiqueta="Depósito del stock">
                <Select value={depositoId} onChange={(e) => setDepositoId(Number(e.target.value))}>
                  {depositos.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </Select>
              </Campo>
            )}
            <Boton onClick={() => void importar()} disabled={avance !== null || !depositoId} className="h-12 w-full text-base">
              {avance !== null ? `Guardando… ${Math.round(avance * 100)} %` : `Traer ${formatoEntero(lectura.filas.length)} productos a la caja`}
            </Boton>
          </div>
        </Tarjeta>
      )}

      {hecho && (
        <Tarjeta className="space-y-3 p-5">
          <Aviso tipo="ok">
            Listo: {formatoEntero(hecho.creados)} productos nuevos y {formatoEntero(hecho.actualizados)} actualizados. Se crearon {formatoEntero(hecho.variantes)} códigos de
            barras ({formatoEntero(hecho.conStock)} con stock y {formatoEntero(hecho.aContar)} para contar).
          </Aviso>
          <p className="text-sm text-tinta-suave">
            Siguiente paso: imprimí las etiquetas y, con el lector, contá el stock de los que quedaron en 0 desde{' '}
            <Link href="/mercaderia/ajuste" className="font-semibold text-marca hover:underline">
              Ajustes de stock
            </Link>
            .
          </p>
          <div className="flex flex-wrap gap-2">
            <BotonLink href="/etiquetas?web=1">Imprimir las etiquetas</BotonLink>
            <BotonLink href="/productos" variante="secundario">
              Ver productos
            </BotonLink>
          </div>
        </Tarjeta>
      )}
    </div>
  )
}

function Dato({ titulo, valor, ayuda }: { titulo: string; valor: string; ayuda?: string }) {
  return (
    <div className="rounded-xl bg-fondo p-3">
      <dt className="text-xs text-tinta-suave">{titulo}</dt>
      <dd className="num text-xl font-bold">{valor}</dd>
      {ayuda && <dd className="text-[11px] text-apagado">{ayuda}</dd>}
    </div>
  )
}
