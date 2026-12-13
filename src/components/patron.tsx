'use client'

import { useRef, useState } from 'react'

/**
 * Patrón de desbloqueo de Android: 3 × 3 puntos numerados del 1 al 9 (de izquierda a derecha y de
 * arriba abajo). Se guarda como «1-5-9-6».
 */
const LADO = 240
const PASO = LADO / 3
const centro = (n: number) => ({ x: ((n - 1) % 3) * PASO + PASO / 2, y: Math.floor((n - 1) / 3) * PASO + PASO / 2 })
const PUNTOS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

export const leerPatron = (s: string | null | undefined) => (s ? s.split('-').map(Number).filter((n) => n >= 1 && n <= 9) : [])

function Dibujo({ puntos, dedo, chico = false }: { puntos: number[]; dedo?: { x: number; y: number } | null; chico?: boolean }) {
  const linea = puntos.map((n) => centro(n))
  const ultimo = linea.at(-1)
  return (
    <>
      {linea.length > 1 && (
        <polyline points={linea.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="currentColor" strokeWidth={chico ? 10 : 8} strokeLinecap="round" strokeLinejoin="round" className="text-marca" opacity={0.75} />
      )}
      {dedo && ultimo && <line x1={ultimo.x} y1={ultimo.y} x2={dedo.x} y2={dedo.y} stroke="currentColor" strokeWidth={6} strokeLinecap="round" className="text-marca" opacity={0.4} />}
      {PUNTOS.map((n) => {
        const c = centro(n)
        const orden = puntos.indexOf(n)
        const marcado = orden >= 0
        return (
          <g key={n}>
            <circle cx={c.x} cy={c.y} r={marcado ? 20 : 12} className={marcado ? 'fill-marca' : 'fill-linea'} />
            {marcado && (
              <text x={c.x} y={c.y + 6} textAnchor="middle" className="fill-white font-sans text-[17px] font-bold">
                {orden + 1}
              </text>
            )}
            {orden === 0 && <circle cx={c.x} cy={c.y} r={27} fill="none" strokeWidth={3} className="stroke-marca" />}
          </g>
        )
      })}
    </>
  )
}

/** Para dibujar el patrón con el dedo o el mouse (también se puede tocar punto por punto). */
export function PatronDibujar({ name, inicial = '' }: { name: string; inicial?: string }) {
  const [puntos, setPuntos] = useState<number[]>(leerPatron(inicial))
  const [dedo, setDedo] = useState<{ x: number; y: number } | null>(null)
  const dibujando = useRef(false)
  const svg = useRef<SVGSVGElement>(null)

  const posicion = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * LADO, y: ((e.clientY - r.top) / r.height) * LADO }
  }
  const tocar = (p: { x: number; y: number }, lista: number[]) => {
    const n = PUNTOS.find((k) => {
      const c = centro(k)
      return Math.hypot(c.x - p.x, c.y - p.y) < PASO * 0.33
    })
    return n && !lista.includes(n) ? [...lista, n] : lista
  }

  return (
    // Texto debajo y con alto fijo: si el dibujo se moviera al cambiar el texto, el trazo se desfasaría.
    <div className="flex w-48 flex-col items-start gap-2">
      <input type="hidden" name={name} value={puntos.length > 1 ? puntos.join('-') : ''} />
      <svg
        ref={svg}
        viewBox={`0 0 ${LADO} ${LADO}`}
        role="img"
        aria-label={puntos.length ? `Patrón: ${puntos.join(', ')}` : 'Dibujá el patrón'}
        className="h-48 w-48 shrink-0 cursor-crosshair touch-none rounded-xl border border-linea bg-fondo select-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          dibujando.current = true
          // Empezar de nuevo si ya había uno completo y se toca fuera de la continuación.
          setPuntos((l) => tocar(posicion(e), l))
        }}
        onPointerMove={(e) => {
          if (!dibujando.current) return
          const p = posicion(e)
          setDedo(p)
          setPuntos((l) => tocar(p, l))
        }}
        onPointerUp={() => {
          dibujando.current = false
          setDedo(null)
        }}
        onPointerCancel={() => {
          dibujando.current = false
          setDedo(null)
        }}
      >
        <Dibujo puntos={puntos} dedo={dedo} />
      </svg>
      <div className="min-h-[3.75rem] space-y-1 text-xs leading-snug">
        <p className="text-tinta-suave">
          {puntos.length === 0 ? 'Dibujalo empezando por el primer punto, o tocá los puntos en orden.' : puntos.length === 1 ? 'Seguí hasta otro punto.' : `Patrón: ${puntos.join(' → ')}`}
        </p>
        {puntos.length > 0 && (
          <button type="button" onClick={() => setPuntos([])} className="font-medium text-marca hover:underline">
            Borrar y dibujar de nuevo
          </button>
        )}
      </div>
    </div>
  )
}

/** Para ver el patrón guardado: el punto con aro es el primero y los números marcan el orden. */
export function PatronVer({ patron }: { patron: string }) {
  const puntos = leerPatron(patron)
  return (
    <svg viewBox={`0 0 ${LADO} ${LADO}`} role="img" aria-label={`Patrón: ${puntos.join(', ')}`} className="h-36 w-36 rounded-xl border border-linea bg-fondo">
      <Dibujo puntos={puntos} chico />
    </svg>
  )
}
