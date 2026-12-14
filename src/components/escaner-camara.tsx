'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Lector de códigos de barras con la cámara del celular.
 * Usa el lector del navegador (Chrome en Android) y, donde no existe (iPhone), la librería ZXing.
 * Queda abierto: cada código leído llama a `onCodigo`, que devuelve el nombre del producto
 * (o null si no existe) para mostrarlo en pantalla. El mismo código no se vuelve a leer
 * hasta que se aparta de la cámara un momento, así una prenda suma una sola unidad.
 */
type Lectura = { codigo: string; nombre: string | null }

const FORMATOS = ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'itf', 'qr_code']
const ESPERA_MISMO = 1800 // ms antes de aceptar otra vez el mismo código
const ESPERA_OTRO = 500

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
type DetectorCtor = { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> }

export function BotonCamara({
  onCodigo,
  titulo = 'Escanear con la cámara',
  continuo = true,
}: {
  onCodigo: (codigo: string) => Promise<string | null>
  titulo?: string
  /** false: se cierra después del primer código leído. */
  continuo?: boolean
}) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={titulo}
        title={titulo}
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-marca text-white shadow-sm hover:bg-marca-oscura focus:outline-none focus:ring-4 focus:ring-marca/20"
      >
        <IconoCamara />
      </button>
      {abierto && <VisorCamara onCodigo={onCodigo} continuo={continuo} titulo={titulo} onCerrar={() => setAbierto(false)} />}
    </>
  )
}

function VisorCamara({
  onCodigo,
  continuo,
  titulo,
  onCerrar,
}: {
  onCodigo: (codigo: string) => Promise<string | null>
  continuo: boolean
  titulo: string
  onCerrar: () => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [estado, setEstado] = useState<'iniciando' | 'listo' | 'error'>('iniciando')
  const [error, setError] = useState('')
  const [lecturas, setLecturas] = useState<Lectura[]>([])
  const [linterna, setLinterna] = useState<boolean | null>(null) // null: la cámara no tiene
  const pista = useRef<MediaStreamTrack | null>(null)
  const ultimo = useRef<{ codigo: string; cuando: number }>({ codigo: '', cuando: 0 })
  const ocupado = useRef(false)
  const onCodigoRef = useRef(onCodigo)
  const cerrarRef = useRef(onCerrar)
  useEffect(() => {
    onCodigoRef.current = onCodigo
    cerrarRef.current = onCerrar
  })

  useEffect(() => {
    let vivo = true
    let flujo: MediaStream | null = null
    let parar: (() => void) | null = null

    async function leido(codigo: string) {
      const ahora = Date.now()
      const u = ultimo.current
      if (ocupado.current) return
      if (codigo === u.codigo && ahora - u.cuando < ESPERA_MISMO) {
        u.cuando = ahora // sigue frente a la cámara: no cuenta de nuevo
        return
      }
      if (codigo !== u.codigo && ahora - u.cuando < ESPERA_OTRO) return
      ultimo.current = { codigo, cuando: ahora }
      ocupado.current = true
      try {
        const nombre = await onCodigoRef.current(codigo)
        if (!vivo) return
        aviso(nombre !== null)
        setLecturas((ls) => [{ codigo, nombre }, ...ls].slice(0, 30))
        if (!continuo && nombre !== null) cerrarRef.current()
      } finally {
        ocupado.current = false
        ultimo.current.cuando = Date.now()
      }
    }

    async function iniciar() {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Este navegador no deja usar la cámara. Probá con Chrome o Safari actualizados.')
      flujo = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      if (!vivo) return flujo.getTracks().forEach((t) => t.stop())
      const v = video.current!
      v.srcObject = flujo
      v.setAttribute('playsinline', 'true')
      await v.play()
      pista.current = flujo.getVideoTracks()[0] ?? null
      const cap = pista.current?.getCapabilities?.() as { torch?: boolean } | undefined
      if (cap?.torch) setLinterna(false)

      const Nativo = (globalThis as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
      let formatos: string[] = []
      if (Nativo) {
        try {
          formatos = (await Nativo.getSupportedFormats?.())?.filter((f) => FORMATOS.includes(f)) ?? FORMATOS
        } catch {
          formatos = []
        }
      }
      if (Nativo && formatos.length) {
        const detector = new Nativo({ formats: formatos })
        let corriendo = true
        parar = () => {
          corriendo = false
        }
        const ciclo = async () => {
          if (!corriendo || !vivo) return
          if (v.readyState >= 2) {
            try {
              const r = await detector.detect(v)
              if (r[0]?.rawValue) await leido(r[0].rawValue.trim())
            } catch {
              /* cuadro sin código */
            }
          }
          setTimeout(ciclo, 120)
        }
        void ciclo()
      } else {
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        const lector = new BrowserMultiFormatReader(undefined, { delayBetweenScanAttempts: 120 })
        const controles = await lector.decodeFromVideoElement(v, (res) => {
          if (res) void leido(res.getText().trim())
        })
        parar = () => controles.stop()
      }
      if (vivo) setEstado('listo')
    }

    iniciar().catch((e: unknown) => {
      if (!vivo) return
      const n = (e as { name?: string })?.name
      setError(
        n === 'NotAllowedError'
          ? 'No hay permiso para usar la cámara. Tocá el candado de la barra de direcciones y permití la cámara para este sitio.'
          : n === 'NotFoundError'
            ? 'No se encontró una cámara en este dispositivo.'
            : (e as Error)?.message || 'No se pudo abrir la cámara.',
      )
      setEstado('error')
    })

    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrarRef.current()
    window.addEventListener('keydown', tecla)
    return () => {
      vivo = false
      window.removeEventListener('keydown', tecla)
      parar?.()
      flujo?.getTracks().forEach((t) => t.stop())
    }
  }, [continuo])

  async function cambiarLinterna() {
    if (!pista.current || linterna === null) return
    try {
      await pista.current.applyConstraints({ advanced: [{ torch: !linterna } as MediaTrackConstraintSet] })
      setLinterna(!linterna)
    } catch {
      setLinterna(null)
    }
  }

  const ultima = lecturas[0]
  const sumadas = lecturas.filter((l) => l.nombre !== null).length

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="font-semibold">{titulo}</p>
        <div className="flex items-center gap-2">
          {linterna !== null && (
            <button type="button" onClick={() => void cambiarLinterna()} className="rounded-lg bg-white/15 px-3 py-2 text-sm font-medium hover:bg-white/25">
              {linterna ? 'Apagar luz' : 'Luz'}
            </button>
          )}
          <button type="button" onClick={onCerrar} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black">
            Listo
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video ref={video} muted playsInline className="h-full w-full object-cover" />
        {estado !== 'error' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-40 w-[78%] max-w-md rounded-2xl border-4 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
              <div className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-red-500/90" />
            </div>
          </div>
        )}
        {estado === 'iniciando' && <p className="absolute inset-x-0 top-6 text-center text-sm text-white/80">Abriendo la cámara…</p>}
        {estado === 'error' && (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <p className="max-w-sm rounded-xl bg-white/10 p-4 text-center">{error}</p>
          </div>
        )}
      </div>

      <div className="space-y-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        {ultima ? (
          <div className={`rounded-xl px-4 py-3 ${ultima.nombre !== null ? 'bg-green-600' : 'bg-red-600'}`} aria-live="polite">
            <p className="text-sm font-semibold">{ultima.nombre !== null ? `✓ ${ultima.nombre}` : 'No existe ningún producto con este código'}</p>
            <p className="font-mono text-xs opacity-80">{ultima.codigo}</p>
          </div>
        ) : (
          <p className="rounded-xl bg-white/10 px-4 py-3 text-center text-sm">Apuntá al código de barras de la etiqueta.</p>
        )}
        {continuo && (
          <p className="text-center text-xs text-white/70">
            {sumadas === 0 ? 'Cada lectura suma una unidad. Para sumar otra igual, apartá la prenda y volvé a apuntar.' : `${sumadas} lectura${sumadas === 1 ? '' : 's'} sumada${sumadas === 1 ? '' : 's'}.`}
          </p>
        )}
      </div>
    </div>
  )
}

let audio: AudioContext | null = null
function aviso(ok: boolean) {
  try {
    navigator.vibrate?.(ok ? 60 : [80, 60, 80])
    audio ??= new AudioContext()
    const o = audio.createOscillator()
    const g = audio.createGain()
    o.frequency.value = ok ? 1500 : 300
    g.gain.value = 0.08
    o.connect(g).connect(audio.destination)
    o.start()
    o.stop(audio.currentTime + (ok ? 0.08 : 0.25))
  } catch {
    /* sin sonido */
  }
}

function IconoCamara() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
      <path d="M7 8v8M10 8v8M13 8v8M16 8v8" />
    </svg>
  )
}
