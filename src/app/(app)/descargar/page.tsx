import type { Metadata } from 'next'
import { Descargar } from './descargar'

export const metadata: Metadata = { title: 'Descargar en la PC' }

export default function Page() {
  return <Descargar />
}
