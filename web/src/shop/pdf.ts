/** One page of the PDF: a JPEG and its size in pixels. */
export type PdfPage = { jpeg: Uint8Array; width: number; height: number }

const encoder = new TextEncoder()

/**
 * A PDF with one picture per page (the shop's pages, drawn on the phone), `pageWidth` points wide.
 * Small enough to write by hand: a catalog, the page list, and per page its size, drawing and JPEG.
 */
export function jpegsToPdf(pages: PdfPage[], pageWidth = 390): Uint8Array {
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let size = 0
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part
    chunks.push(bytes)
    size += bytes.length
  }
  const object = (n: number, ...body: (string | Uint8Array)[]) => {
    offsets[n] = size
    push(`${n} 0 obj\n`)
    body.forEach(push)
    push('\nendobj\n')
  }

  push('%PDF-1.4\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] >>`)
  pages.forEach((page, i) => {
    const [pageObj, drawing, image] = [3 + 3 * i, 4 + 3 * i, 5 + 3 * i]
    const w = pageWidth
    const h = Math.round((page.height * pageWidth) / page.width)
    const draw = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`
    object(pageObj, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${image} 0 R >> >> /Contents ${drawing} 0 R >>`)
    object(drawing, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
    object(
      image,
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
      page.jpeg,
      '\nendstream',
    )
  })
  const count = 3 + 3 * pages.length // objects 1..n plus the free entry 0
  const xref = size
  push(`xref\n0 ${count}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`)
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)

  const out = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    out.set(chunk, at)
    at += chunk.length
  }
  return out
}
