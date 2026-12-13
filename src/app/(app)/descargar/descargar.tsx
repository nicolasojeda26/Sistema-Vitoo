'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Aviso } from '@/components/ui'
import { useInstalable } from '@/lib/instalable'

export function Descargar() {
  const { instalada, puede, instalar } = useInstalable()
  const [listo, setListo] = useState(false)

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Descargar el sistema en la PC</h1>
        <p className="mt-1 text-sm text-tinta-suave">
          Queda como un programa más: con su ícono en el escritorio, en su propia ventana y abriendo directo en la caja.
        </p>
      </div>

      {instalada ? (
        <Aviso tipo="ok">Ya lo estás usando como programa en esta computadora.</Aviso>
      ) : listo ? (
        <Aviso tipo="ok">¡Listo! Ya tenés el ícono de Vito Store en el escritorio y en el menú Inicio.</Aviso>
      ) : puede ? (
        <button
          type="button"
          onClick={async () => setListo(await instalar())}
          className="flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-marca text-lg font-semibold text-white hover:brightness-110"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Descargar en esta PC
        </button>
      ) : (
        <div className="space-y-2 rounded-xl border border-linea bg-papel p-5 text-sm">
          <p className="font-semibold">Para descargarlo:</p>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>
              Abrí <b>sistema-vito.vercel.app</b> con <b>Google Chrome</b> o <b>Microsoft Edge</b> (en la PC del local ya vienen instalados).
            </li>
            <li>
              Arriba a la derecha, en la barra de la dirección, tocá el ícono de <b>instalar</b> (una pantallita con una flecha). Si no aparece: menú{' '}
              <b>⋮</b> → <b>Transmitir, guardar y compartir</b> → <b>Instalar página como aplicación</b> (en Edge: <b>…</b> → <b>Aplicaciones</b> →{' '}
              <b>Instalar este sitio como aplicación</b>).
            </li>
            <li>
              Confirmá con <b>Instalar</b>. Aparece el ícono de Vito Store en el escritorio.
            </li>
          </ol>
        </div>
      )}

      <div className="rounded-xl border border-linea bg-papel p-5 text-sm">
        <p className="font-semibold">Con y sin internet</p>
        <ul className="mt-2 space-y-2 text-tinta-suave">
          <li>
            <b className="text-tinta">Con internet</b> funciona todo el sistema: caja, productos, stock, presupuestos, reportes. Es el mismo que en el navegador,
            con los mismos datos.
          </li>
          <li>
            <b className="text-tinta">Sin internet</b> sigue andando la <b className="text-tinta">caja</b>: se pasan los códigos, se cobra y se imprime el ticket.
            Las ventas quedan guardadas en la PC y se suben solas cuando vuelve la conexión. Los precios y el stock son los de la última vez que hubo internet.
          </li>
          <li>
            Sin internet no se puede: cobrar a una cliente con cuenta, hacer cambios, facturar con ARCA ni entrar a las otras pantallas.
          </li>
        </ul>
      </div>

      <Aviso tipo="info">
        Importante: la primera vez, abrí la caja <b>con internet</b> (así se guarda el catálogo en la PC) y dejá la sesión iniciada en esa computadora.
      </Aviso>

      <Link href="/vender" className="inline-block text-sm font-semibold text-marca hover:underline">
        Ir a la caja →
      </Link>
    </div>
  )
}
