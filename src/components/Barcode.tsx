import { toIsbn13 } from '../utils'

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

/** Los 95 módulos de un EAN-13 (el código de barras de la contraportada de un libro). */
function modules(code: string) {
  const d = [...code].map(Number)
  const parity = PARITY[d[0]]
  let bits = '101'
  for (let i = 1; i <= 6; i++) bits += (parity[i - 1] === 'L' ? L : G)[d[i]]
  bits += '01010'
  for (let i = 7; i <= 12; i++) bits += R[d[i]]
  return bits + '101'
}

/** Código de barras real del ISBN, dibujado en SVG. Sin ISBN válido no se dibuja nada. */
export function Barcode({ isbn }: { isbn?: string }) {
  const code = toIsbn13(isbn)
  if (!code) return null
  const bits = modules(code)
  const bars: { x: number; w: number }[] = []
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] !== '1') continue
    const last = bars[bars.length - 1]
    if (last && last.x + last.w === i) last.w++
    else bars.push({ x: i, w: 1 })
  }
  // Sin guiones: dónde van depende del rango de cada editorial y no se puede deducir.
  const pretty = `ISBN ${code}`
  return (
    <figure className="barcode" aria-label={pretty}>
      <figcaption>{pretty}</figcaption>
      <svg viewBox="0 0 95 40" preserveAspectRatio="none" aria-hidden="true">
        {bars.map((b) => (
          <rect key={b.x} x={b.x} y={0} width={b.w} height={40} />
        ))}
      </svg>
    </figure>
  )
}
