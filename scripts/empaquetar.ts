// Mete dentro del código lo que la instalación necesita en el servidor (Vercel no lee db/ en tiempo de ejecución):
// las migraciones y el logo. Corre solo antes de `next build` y `next dev`.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const raiz = process.cwd()
const dir = join(raiz, 'db', 'migrations')
const migraciones = readdirSync(dir)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((nombre) => ({ nombre, sql: readFileSync(join(dir, nombre), 'utf8') }))
mkdirSync(join(raiz, 'src', 'lib', 'generado'), { recursive: true })
writeFileSync(
  join(raiz, 'src', 'lib', 'generado', 'migraciones.ts'),
  `// Archivo generado por scripts/empaquetar.ts: no editar a mano.\nexport const MIGRACIONES: { nombre: string; sql: string }[] = ${JSON.stringify(migraciones, null, 0)}\n`,
)
const logo = readFileSync(join(raiz, 'public', 'vito-logo.png')).toString('base64')
writeFileSync(
  join(raiz, 'src', 'lib', 'generado', 'semilla.ts'),
  `// Archivo generado por scripts/empaquetar.ts: no editar a mano.\nexport const LOGO_NEGOCIO = 'data:image/png;base64,${logo}'\n`,
)
console.log(`Empaquetadas ${migraciones.length} migraciones y el logo.`)
