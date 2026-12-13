/** Marca del negocio: logo subido en Ajustes (sobre fondo blanco) o el nombre en texto. */
export function Logotipo({ nombre, logo, className = '' }: { nombre: string; logo?: string | null; className?: string }) {
  if (logo)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt={nombre} className={`h-11 w-auto max-w-[180px] rounded-lg bg-white object-contain p-0.5 ${className}`} />
  // Si el nombre termina en "+", la última palabra va en el color de acento.
  const m = !nombre.endsWith('+') ? null : nombre.match(/^(.+?)([A-ZÁÉÍÓÚÑ][^A-ZÁÉÍÓÚÑ]*\+?)$/)
  return (
    <span className={`font-light tracking-tight text-white ${className}`}>
      {m ? (
        <>
          {m[1]}
          <span className="text-acento">{m[2]}</span>
        </>
      ) : (
        nombre
      )}
    </span>
  )
}
