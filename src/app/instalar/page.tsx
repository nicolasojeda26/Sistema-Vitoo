import type { Metadata } from 'next'
import { connection } from 'next/server'
import { db } from '@/lib/db'
import { hayUsuarios, migracionesPendientes } from '@/lib/instalacion'
import { FormActualizar, FormInstalar, FormRecuperar } from './form'

export const metadata: Metadata = { title: 'Instalar' }
// La primera instalación crea las tablas y carga ~3.800 productos.
export const maxDuration = 120

export default async function InstalarPage() {
  await connection()
  let instalado = false
  let pendientes: string[] = []
  let error: string | null = null
  try {
    instalado = await hayUsuarios(db())
    pendientes = await migracionesPendientes(db())
  } catch (e) {
    error = (e as Error).message
  }
  const sinClave = (process.env.CLAVE_INSTALACION ?? '').trim().length < 4
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="rounded-2xl bg-negro px-6 py-7 text-center text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/vito-logo.png" alt="Vito Store" className="mx-auto h-24 rounded-full bg-white p-1" />
          <p className="mt-3 text-sm text-white/75">{instalado ? 'Actualizar la base de datos' : 'Puesta en marcha del sistema'}</p>
        </div>
        {error && (
          <p className="rounded-xl bg-error-claro px-4 py-3 text-sm text-error">
            No se pudo conectar con la base: {error}. Revisá DATABASE_URL (o la integración de Supabase) en Vercel.
          </p>
        )}
        {sinClave && !instalado && (
          <p className="rounded-xl bg-alerta-claro px-4 py-3 text-sm">
            Falta la variable <code>CLAVE_INSTALACION</code> en Vercel (al menos 4 caracteres). Cargala y volvé a publicar.
          </p>
        )}
        {!error && (instalado ? <FormActualizar pendientes={pendientes} /> : <FormInstalar />)}
        {!error && instalado && <FormRecuperar />}
      </div>
    </main>
  )
}
