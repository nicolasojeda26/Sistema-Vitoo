'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { Aviso, Boton, Campo, Input } from '@/components/ui'
import { actualizarBase, instalarSistema, recuperarAcceso, type EstadoInstalar, type EstadoRecuperar } from './actions'

export function FormInstalar() {
  const [estado, accion, enviando] = useActionState<EstadoInstalar, FormData>(instalarSistema, {})
  return (
    <form action={accion} className="space-y-4 rounded-2xl border border-linea bg-papel p-6 shadow-sm">
      {estado.error && <Aviso tipo="error">{estado.error}</Aviso>}
      <Campo etiqueta="Clave de instalación" ayuda="La que se cargó en Vercel como CLAVE_INSTALACION.">
        <Input name="clave" type="password" required autoComplete="off" />
      </Campo>
      <Campo etiqueta="Tu usuario" ayuda="Para entrar al sistema. En minúsculas, sin espacios.">
        <Input name="usuario" required autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue="admin" />
      </Campo>
      <Campo etiqueta="Tu nombre">
        <Input name="nombre" required maxLength={60} />
      </Campo>
      <Campo etiqueta="Contraseña" ayuda="Al menos 6 caracteres.">
        <Input name="password" type="password" required minLength={6} autoComplete="new-password" />
      </Campo>
      <Boton type="submit" className="h-11 w-full" disabled={enviando}>
        {enviando ? 'Instalando…' : 'Instalar'}
      </Boton>
    </form>
  )
}

export function FormActualizar({ pendientes }: { pendientes: string[] }) {
  const [estado, accion, enviando] = useActionState<EstadoInstalar, FormData>(actualizarBase, {})
  return (
    <form action={accion} className="space-y-4 rounded-2xl border border-linea bg-papel p-6 shadow-sm">
      {estado.error && <Aviso tipo="error">{estado.error}</Aviso>}
      {estado.ok && <Aviso tipo="ok">{estado.ok}</Aviso>}
      <p className="text-sm text-tinta-suave">
        {pendientes.length
          ? `Hay ${pendientes.length} actualización${pendientes.length === 1 ? '' : 'es'} de la base para aplicar: ${pendientes.join(', ')}.`
          : 'El sistema está instalado y la base está al día.'}
      </p>
      {pendientes.length > 0 && (
        <>
          <Campo etiqueta="Clave de instalación" ayuda="No hace falta si entraste como administración.">
            <Input name="clave" type="password" autoComplete="off" />
          </Campo>
          <Boton type="submit" className="h-11 w-full" disabled={enviando}>
            {enviando ? 'Aplicando…' : 'Aplicar actualizaciones'}
          </Boton>
        </>
      )}
      <p className="text-center text-sm">
        <Link href="/login" className="font-semibold text-marca hover:underline">
          Ir a entrar
        </Link>
      </p>
    </form>
  )
}

export function FormRecuperar() {
  const [estado, accion, enviando] = useActionState<EstadoRecuperar, FormData>(recuperarAcceso, {})
  if (estado.codigo)
    return (
      <div className="space-y-3 rounded-2xl border border-linea bg-papel p-6 text-center shadow-sm">
        <p className="text-sm">Usuario: <b>{estado.usuario}</b></p>
        <p className="text-sm text-tinta-suave">Código de acceso (vale 7 días):</p>
        <p className="font-mono text-3xl font-bold tracking-widest">{estado.codigo}</p>
        <Link
          href="/activar"
          className="block rounded-xl bg-marca px-4 py-3 font-semibold text-white"
        >
          Crear mi contraseña nueva
        </Link>
      </div>
    )
  return (
    <form action={accion} className="space-y-4 rounded-2xl border border-linea bg-papel p-6 shadow-sm">
      <p className="font-semibold">¿Te olvidaste la contraseña?</p>
      {estado.error && <Aviso tipo="error">{estado.error}</Aviso>}
      <Campo etiqueta="Clave de instalación" ayuda="La que se cargó en Vercel como CLAVE_INSTALACION.">
        <Input name="clave" type="password" required autoComplete="off" />
      </Campo>
      <Campo etiqueta="Usuario" ayuda="Si lo dejás vacío, se usa el primero que se creó al instalar.">
        <Input name="usuario" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      </Campo>
      <Boton type="submit" className="h-11 w-full" disabled={enviando}>
        {enviando ? 'Generando…' : 'Generar código de acceso'}
      </Boton>
    </form>
  )
}
