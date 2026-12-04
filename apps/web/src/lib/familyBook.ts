import type { Member, Relationship } from './types'
import { parseYMD } from './familyDates'
import { loadImage, drawRibbon, renderPoster } from './poster'
import type { jsPDF as JsPDF } from 'jspdf'

// "Libro familiar": un PDF tamaño carta, hecho en el navegador, con portada,
// índice, el árbol (póster pergamino) y una página por persona con su foto,
// datos, biografía y recuerdos. jsPDF se carga solo al generar el libro.

export interface BookStory {
  memberId: string
  title: string
  text?: string | null
  imageUrl?: string | null
  createdAt?: string | null
}

export interface BookOptions {
  members: Member[]
  relationships: Relationship[]
  familyName: string
  stories: BookStory[]
  includeDeceased: boolean
  includeStories: boolean
  onProgress?: (msg: string) => void
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const ORD = ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima']

// Carta vertical en puntos (72 por pulgada).
const PW = 612, PH = 792, M = 64
const CW = PW - 2 * M
const BOTTOM = PH - 70

type RGB = [number, number, number]
const INK: RGB = [52, 37, 14]
const SOFT: RGB = [104, 84, 52]
const GOLD: RGB = [150, 112, 22]
const GOLD_LIGHT: RGB = [196, 162, 84]

// Las fuentes estándar del PDF (Times) cubren el español (á, é, ñ, ¿, ¡, ü);
// se quitan emojis u otros símbolos que saldrían como basura.
const WIN_EXTRA = new Set('–—‘’“”•…€‚„†‡‰‹›ŒœŠšŽžŸ™'.split(''))
export function pdfText(s: string | null | undefined): string {
  return Array.from((s || '').replace(/\r/g, '').replace(/\t/g, ' '))
    .filter(ch => ch === '\n' || (ch >= ' ' && ch.charCodeAt(0) <= 0xFF) || WIN_EXTRA.has(ch))
    .join('')
    .replace(/[ ]{2,}/g, ' ')
    .trim()
}

export const fullName = (m: Member) => `${m.firstName ?? ''} ${m.lastName ?? ''}`.replace(/\s+/g, ' ').trim() || 'Sin nombre'

export function generationTitle(i: number) {
  return i < ORD.length ? `${ORD[i]} generación` : `Generación ${i + 1}`
}

function longDate(s?: string | null) {
  const p = parseYMD(s)
  if (!p) return ''
  return `${p.d} de ${MONTHS[p.m - 1]} de ${p.y}`
}

// Quita las marcas internas de eventos ([EVDATE:…]) y separa "Título (1985)".
export function cleanStoryText(s?: string | null) {
  return (s || '').replace(/\[EV[A-Z]+:[^\]]*\]/g, '').trim()
}
function splitTitle(t: string): { title: string, year: string } {
  const mt = /^(.*?)\s*\((\d{4})\)\s*$/.exec(t)
  return mt ? { title: mt[1], year: mt[2] } : { title: t, year: '' }
}

// Orden del libro: de la generación mayor a la menor y, dentro, por edad.
export function bookPeople(members: Member[], includeDeceased: boolean) {
  const list = members.filter(m => includeDeceased || !m.dateOfDeath)
  const by = (m: Member) => parseYMD(m.dateOfBirth)
  return list.sort((a, b) => (a.generation ?? 0) - (b.generation ?? 0)
    || ((by(a)?.y ?? 9999) * 10000 + (by(a)?.m ?? 0) * 100 + (by(a)?.d ?? 0)) - ((by(b)?.y ?? 9999) * 10000 + (by(b)?.m ?? 0) * 100 + (by(b)?.d ?? 0))
    || fullName(a).localeCompare(fullName(b), 'es'))
}

// ── Imágenes ─────────────────────────────────────────────────────────────

let serifCache: string | null = null
async function displaySerif() {
  if (serifCache) return serifCache
  if (typeof document !== 'undefined' && document.fonts?.ready) await document.fonts.ready.catch(() => {})
  const probe = document.createElement('span')
  probe.style.fontFamily = "var(--font-display, 'Cormorant Garamond', Georgia, serif)"
  document.body.appendChild(probe)
  const serif = getComputedStyle(probe).fontFamily || "'Cormorant Garamond', Georgia, serif"
  probe.remove()
  await document.fonts?.load?.(`600 48px ${serif}`).catch(() => {})
  await document.fonts?.load?.(`italic 500 48px ${serif}`).catch(() => {})
  serifCache = serif
  return serif
}

// Foto recortada (cover) a la proporción pedida, como JPEG liviano.
async function photoJpeg(src: string | null | undefined, aspect: number | null, maxPx = 900) {
  const img = await loadImage(src)
  if (!img || !img.width || !img.height) return null
  const ratio = aspect ?? img.width / img.height
  let w = Math.min(maxPx, img.width), h = w / ratio
  if (h > maxPx) { h = maxPx; w = h * ratio }
  const c = document.createElement('canvas')
  c.width = Math.round(w); c.height = Math.round(h)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height)
  const r = Math.max(c.width / img.width, c.height / img.height)
  const dw = img.width * r, dh = img.height * r
  ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh)
  return { data: c.toDataURL('image/jpeg', 0.86), ratio }
}

function parchment(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const bg = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.5, Math.max(W, H) * 0.75)
  bg.addColorStop(0, '#FDF9EF'); bg.addColorStop(0.7, '#F7EEDA'); bg.addColorStop(1, '#EEDFBE')
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)
}

function pageBackground() {
  const c = document.createElement('canvas')
  c.width = 612; c.height = 792
  parchment(c.getContext('2d')!, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.9)
}

function ribbonPng() {
  const c = document.createElement('canvas')
  c.width = 60; c.height = 80
  drawRibbon(c.getContext('2d')!, 28, 6, 66)
  return c.toDataURL('image/png')
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, maxW: number, font: (px: number) => string, px: number) {
  let size = px
  ctx.font = font(size)
  while (ctx.measureText(text).width > maxW && size > px * 0.5) { size *= 0.94; ctx.font = font(size) }
  return size
}

// Portada en canvas (para usar la tipografía elegante de la app). También es
// la vista previa de la ventana.
export async function renderBookCover(familyName: string, scale = 1, year = new Date().getFullYear()) {
  const W = Math.round(2550 * scale), H = Math.round(3300 * scale)
  const serif = await displaySerif()
  const [tree, logo] = await Promise.all([loadImage('/assets/arbol-base.png'), loadImage('/assets/logo.png')])
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')!
  parchment(ctx, W, H)
  const gold = '#8B6508', ink = '#3B2A10'

  // Marco dorado doble con esquinas
  const m1 = W * 0.045, m2 = W * 0.058

  // Árbol tenue en la parte baja, dentro del marco y desvanecido hacia arriba
  if (tree) {
    const iw = Math.round(W - 2 * m2), ih = Math.round(H - 2 * m2)
    const off = document.createElement('canvas')
    off.width = iw; off.height = ih
    const o = off.getContext('2d')!
    o.filter = 'sepia(1) saturate(0.5) brightness(1.15)'
    const tw = iw * 1.25, th = tw * (tree.height / tree.width)
    o.drawImage(tree, (iw - tw) / 2, ih - th, tw, th)
    o.filter = 'none'
    o.globalCompositeOperation = 'destination-in'
    const fade = o.createLinearGradient(0, ih - th, 0, ih)
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.35, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,1)')
    o.fillStyle = fade; o.fillRect(0, 0, iw, ih)
    ctx.save()
    ctx.globalAlpha = 0.22
    ctx.drawImage(off, m2, m2)
    ctx.restore()
  }
  ctx.strokeStyle = gold
  ctx.lineWidth = Math.max(2, W * 0.0022); ctx.strokeRect(m1, m1, W - 2 * m1, H - 2 * m1)
  ctx.lineWidth = Math.max(1, W * 0.0008); ctx.strokeRect(m2, m2, W - 2 * m2, H - 2 * m2)
  ctx.fillStyle = gold
  for (const [x, y] of [[m1, m1], [W - m1, m1], [m1, H - m1], [W - m1, H - m1]]) {
    const d = W * 0.011
    ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); ctx.fill()
  }

  ctx.textAlign = 'center'
  if (logo) {
    const lh = H * 0.13, lw = logo.width * (lh / logo.height)
    ctx.drawImage(logo, W / 2 - lw / 2, H * 0.14, lw, lh)
  }
  const spaced = (px: number) => { if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px` }
  ctx.fillStyle = gold
  ctx.font = `700 ${H * 0.0125}px 'Helvetica Neue', Arial, sans-serif`
  spaced(H * 0.006)
  ctx.fillText('LIBRO FAMILIAR', W / 2, H * 0.335)
  spaced(0)

  const title = pdfText(familyName) || 'Nuestra familia'
  const ts = fitFont(ctx, title, W * 0.78, px => `600 ${px}px ${serif}`, H * 0.07)
  ctx.fillStyle = gold
  ctx.fillText(title, W / 2, H * 0.335 + ts * 1.15)
  const ly = H * 0.335 + ts * 1.15 + H * 0.035
  ctx.strokeStyle = gold; ctx.lineWidth = Math.max(1.5, H * 0.0009)
  ctx.beginPath(); ctx.moveTo(W / 2 - W * 0.18, ly); ctx.lineTo(W / 2 - W * 0.02, ly)
  ctx.moveTo(W / 2 + W * 0.02, ly); ctx.lineTo(W / 2 + W * 0.18, ly); ctx.stroke()
  const d = H * 0.005
  ctx.beginPath(); ctx.moveTo(W / 2, ly - d); ctx.lineTo(W / 2 + d, ly); ctx.lineTo(W / 2, ly + d); ctx.lineTo(W / 2 - d, ly); ctx.closePath(); ctx.fill()

  ctx.fillStyle = ink
  ctx.font = `italic 500 ${H * 0.034}px ${serif}`
  ctx.fillText('Nuestra historia', W / 2, ly + H * 0.055)

  ctx.fillStyle = gold
  ctx.font = `600 ${H * 0.03}px ${serif}`
  ctx.fillText(String(year), W / 2, H * 0.875)
  ctx.fillStyle = ink
  ctx.globalAlpha = 0.7
  ctx.font = `500 ${H * 0.0105}px 'Helvetica Neue', Arial, sans-serif`
  spaced(H * 0.003)
  ctx.fillText('APPLEFAMILYTREE.COM', W / 2, H * 0.9)
  spaced(0)
  ctx.globalAlpha = 1
  return c
}

// ── PDF ──────────────────────────────────────────────────────────────────

// minH: el bloque (una foto) puede encogerse hasta ese alto para aprovechar
// el espacio que queda en la hoja; draw recibe el alto disponible.
interface Block { h: number, draw: (y: number, avail: number) => number | void, keepNext?: boolean, minH?: number }

export async function buildFamilyBook(opts: BookOptions): Promise<Blob> {
  const { members, relationships, familyName, includeDeceased, includeStories } = opts
  const say = opts.onProgress ?? (() => {})
  const { jsPDF } = await import('jspdf')
  const doc: JsPDF = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait', compress: true })
  doc.setProperties({ title: `${pdfText(familyName)} · Libro familiar`, creator: 'AppleFamily Tree' })

  const people = bookPeople(members, includeDeceased)
  const byId = new Map(members.map(m => [m.id, m]))
  const gens = [...new Set(people.map(p => p.generation ?? 0))].sort((a, b) => a - b)

  // Parientes por nombre (igual criterio que el árbol: parents/spouses y relaciones).
  const parentsOf = new Map<string, Set<string>>()
  const spousesOf = new Map<string, Set<string>>()
  const addTo = (map: Map<string, Set<string>>, k: string, v: string) => { if (k !== v && byId.has(k) && byId.has(v)) { if (!map.has(k)) map.set(k, new Set()); map.get(k)!.add(v) } }
  for (const m of members) {
    for (const p of m.parents ?? []) addTo(parentsOf, m.id, p)
    for (const s of m.spouses ?? []) { addTo(spousesOf, m.id, s); addTo(spousesOf, s, m.id) }
  }
  for (const r of relationships) {
    if (r.isActive === false) continue
    if (r.relationship === 'spouse') { addTo(spousesOf, r.member1Id, r.member2Id); addTo(spousesOf, r.member2Id, r.member1Id) }
    if (r.relationship === 'parent') addTo(parentsOf, r.member2Id, r.member1Id)
    if (r.relationship === 'child') addTo(parentsOf, r.member1Id, r.member2Id)
  }
  for (const [k, set] of parentsOf) for (const p of [...set]) if (spousesOf.get(k)?.has(p)) set.delete(p)
  const childrenOf = new Map<string, Set<string>>()
  for (const [k, set] of parentsOf) for (const p of set) addTo(childrenOf, p, k)
  const names = (ids?: Set<string>) => ids ? bookPeople([...ids].map(id => byId.get(id)!).filter(Boolean), true).map(fullName).join(', ') : ''

  const storiesOf = new Map<string, BookStory[]>()
  if (includeStories) {
    for (const s of opts.stories) {
      if (!byId.has(s.memberId) || (s.text || '').includes('[EVDATE:')) continue
      if (!storiesOf.has(s.memberId)) storiesOf.set(s.memberId, [])
      storiesOf.get(s.memberId)!.push(s)
    }
    for (const list of storiesOf.values()) list.sort((a, b) => {
      const ya = splitTitle(a.title || '').year, yb = splitTitle(b.title || '').year
      return (ya || '9999').localeCompare(yb || '9999') || (a.createdAt || '').localeCompare(b.createdAt || '')
    })
  }

  // ── Imágenes ──
  say('Preparando la portada…')
  const cover = (await renderBookCover(familyName, 0.6)).toDataURL('image/jpeg', 0.9)
  say('Dibujando el árbol…')
  const poster = (await renderPoster({ members, relationships, familyName, style: 'pergamino', size: 'carta', scale: 0.7 })).toDataURL('image/jpeg', 0.88)
  const bg = pageBackground()
  const ribbon = ribbonPng()
  const PHOTO_W = 138, PHOTO_H = 172
  const photos = new Map<string, { data: string, ratio: number } | null>()
  const storyImgs = new Map<BookStory, { data: string, ratio: number } | null>()
  let done = 0
  const total = people.length + [...storiesOf.values()].reduce((a, l) => a + l.filter(s => s.imageUrl).length, 0)
  const tick = () => say(`Preparando fotos… ${++done} de ${total}`)
  const queue: Array<() => Promise<void>> = []
  for (const p of people) queue.push(async () => { photos.set(p.id, await photoJpeg(p.avatarUrl, PHOTO_W / PHOTO_H, 700)); tick() })
  for (const p of people) for (const s of storiesOf.get(p.id) ?? []) if (s.imageUrl) queue.push(async () => { storyImgs.set(s, await photoJpeg(s.imageUrl, null, 1100)); tick() })
  // De 4 en 4 para no saturar la conexión del celular.
  for (let i = 0; i < queue.length; i += 4) await Promise.all(queue.slice(i, i + 4).map(f => f()))

  say('Armando las páginas…')

  // ── Utilidades de dibujo ──
  const color = (c: RGB) => doc.setTextColor(c[0], c[1], c[2])
  const font = (style: 'normal' | 'bold' | 'italic' | 'bolditalic', size: number, family = 'times') => { doc.setFont(family, style); doc.setFontSize(size) }
  const frame = (w: number, h: number) => {
    doc.setDrawColor(GOLD_LIGHT[0], GOLD_LIGHT[1], GOLD_LIGHT[2])
    doc.setLineWidth(1.1); doc.rect(26, 26, w - 52, h - 52)
    doc.setLineWidth(0.4); doc.rect(31, 31, w - 62, h - 62)
  }
  const portraitPage = () => {
    doc.addPage('letter', 'portrait')
    doc.addImage(bg, 'JPEG', 0, 0, PW, PH, 'fondo', 'FAST')
    frame(PW, PH)
  }
  const ornament = (cx: number, y: number, half = 70) => {
    doc.setDrawColor(GOLD[0], GOLD[1], GOLD[2]); doc.setLineWidth(0.6)
    doc.line(cx - half, y, cx - 7, y); doc.line(cx + 7, y, cx + half, y)
    doc.setFillColor(GOLD[0], GOLD[1], GOLD[2])
    doc.lines([[3.2, 3.2], [-3.2, 3.2], [-3.2, -3.2]], cx, y - 3.2, [1, 1], 'F', true)
  }
  const label = (t: string, x: number, y: number, align: 'left' | 'center' = 'left') => {
    font('bold', 7.2, 'helvetica'); color(GOLD)
    doc.text(t.toUpperCase(), x, y, { align, charSpace: 1.1 })
  }

  // 1) Portada (página 1)
  doc.addImage(cover, 'JPEG', 0, 0, PW, PH, 'portada', 'FAST')

  // 2) Índice: se reservan sus páginas y se llena al final.
  const indexEntries: Array<{ text: string, page: number, kind: 'head' | 'item' | 'top' }> = []
  const ROW = 19
  const rowsFirst = Math.floor((BOTTOM - 210) / ROW), rowsNext = Math.floor((BOTTOM - 110) / ROW)
  const rowCount = 1 + gens.length + people.length
  const indexPages = rowCount <= rowsFirst ? 1 : 1 + Math.ceil((rowCount - rowsFirst) / rowsNext)
  for (let i = 0; i < indexPages; i++) portraitPage()

  // 3) El árbol (página horizontal, el póster pergamino a toda la hoja)
  doc.addPage('letter', 'landscape')
  doc.addImage(poster, 'JPEG', 0, 0, PH, PW, 'arbol', 'FAST')
  indexEntries.push({ text: 'El árbol de la familia', page: doc.getNumberOfPages(), kind: 'top' })
  const noNumber = new Set([1, doc.getNumberOfPages()])

  // 4) Personas
  let y = BOTTOM, onPage = 0, currentName = ''
  const newPage = (cont: boolean) => {
    portraitPage()
    y = M + 6; onPage = 0
    if (cont && currentName) {
      font('italic', 10); color(SOFT)
      doc.text(`${pdfText(currentName)} (continuación)`, PW / 2, M - 6, { align: 'center' })
      y = M + 14
    }
  }
  const place = (blocks: Block[]) => {
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]
      const need = b.h + (b.keepNext && blocks[i + 1] ? blocks[i + 1].h : 0)
      if (y + need > BOTTOM && !(b.minH && y + b.minH <= BOTTOM)) newPage(true)
      const used = b.draw(y, BOTTOM - y)
      y += typeof used === 'number' ? used : b.h
    }
  }

  const paragraph = (text: string, size: number, lead: number, x = M, width = CW): Block[] => {
    font('normal', size)
    const blocks: Block[] = []
    const paras = pdfText(text).split(/\n+/).map(s => s.trim()).filter(Boolean)
    paras.forEach((para, pi) => {
      font('normal', size)
      const lines = doc.splitTextToSize(para, width) as string[]
      lines.forEach((ln, li) => {
        const last = li === lines.length - 1
        blocks.push({
          h: lead + (last && pi < paras.length - 1 ? lead * 0.45 : 0),
          draw: yy => {
            font('normal', size); color(INK)
            const words = ln.trim().split(/\s+/)
            if (last || words.length < 2) { doc.text(ln.trim(), x, yy + size); return }
            // Justificado a mano: espacio parejo entre palabras.
            const ws = words.map(w => doc.getTextWidth(w))
            const gapW = (width - ws.reduce((a, b) => a + b, 0)) / (words.length - 1)
            if (gapW > doc.getTextWidth(' ') * 3) { doc.text(ln.trim(), x, yy + size); return }
            let cx = x
            words.forEach((w, i) => { doc.text(w, cx, yy + size); cx += ws[i] + gapW })
          },
        })
      })
    })
    return blocks
  }
  const heading = (t: string): Block => ({
    h: 34, keepNext: true,
    draw: yy => {
      font('italic', 15); color(GOLD)
      doc.text(t, PW / 2, yy + 20, { align: 'center' })
      const tw = doc.getTextWidth(t)
      doc.setDrawColor(GOLD_LIGHT[0], GOLD_LIGHT[1], GOLD_LIGHT[2]); doc.setLineWidth(0.5)
      doc.line(M + 30, yy + 15, PW / 2 - tw / 2 - 12, yy + 15)
      doc.line(PW / 2 + tw / 2 + 12, yy + 15, PW - M - 30, yy + 15)
    },
  })

  for (const gi of gens) {
    const genPeople = people.filter(p => (p.generation ?? 0) === gi)
    indexEntries.push({ text: generationTitle(gens.indexOf(gi)), page: 0, kind: 'head' })
    const headIdx = indexEntries.length - 1
    for (const p of genPeople) {
      currentName = fullName(p)
      say(`Escribiendo la página de ${currentName}…`)
      // Encabezado: foto + datos
      const tx = M + PHOTO_W + 26, tw = PW - M - tx
      const facts: Array<[string, string]> = []
      const born = longDate(p.dateOfBirth), died = longDate(p.dateOfDeath)
      if (p.birthPlace) facts.push(['Lugar de nacimiento', p.birthPlace])
      if (p.occupation) facts.push(['Ocupación', p.occupation])
      const pa = names(parentsOf.get(p.id)), sp = names(spousesOf.get(p.id)), ch = names(childrenOf.get(p.id))
      if (pa) facts.push([parentsOf.get(p.id)!.size === 1 ? 'Padre o madre' : 'Padres', pa])
      if (sp) facts.push([spousesOf.get(p.id)!.size === 1 ? 'Pareja' : 'Parejas', sp])
      if (ch) facts.push([childrenOf.get(p.id)!.size === 1 ? (byId.get([...childrenOf.get(p.id)!][0])?.gender === 'female' ? 'Hija' : 'Hijo') : 'Hijos', ch])

      font('bold', 23)
      const nameLines = doc.splitTextToSize(pdfText(fullName(p)), tw) as string[]
      let textH = 14 + nameLines.length * 25
      if (p.nickname) textH += 18
      const dateLine = died ? `${born || '¿?'}  –  ${died}` : born ? `Nació el ${born}` : ''
      font('normal', 11.5)
      const dateLines = dateLine ? doc.splitTextToSize(dateLine, tw - (died ? 18 : 0)) as string[] : []
      textH += dateLines.length * 15 + (died ? 15 : 0) + 8
      const factLines = facts.map(([k, v]) => { font('normal', 11); return [k, doc.splitTextToSize(pdfText(v), tw) as string[]] as const })
      for (const [, ls] of factLines) textH += 11 + ls.length * 14 + 6
      const headerH = Math.max(PHOTO_H + 12, textH) + 10
      const genLabel = generationTitle(gens.indexOf(gi))

      const blocks: Block[] = [{
        h: headerH,
        draw: top => {
          // Foto con marco dorado
          const ph = photos.get(p.id)
          const px = M, py = top + 6
          doc.setDrawColor(GOLD[0], GOLD[1], GOLD[2]); doc.setLineWidth(0.8)
          doc.rect(px - 5, py - 5, PHOTO_W + 10, PHOTO_H + 10)
          if (ph) doc.addImage(ph.data, 'JPEG', px, py, PHOTO_W, PHOTO_H, undefined, 'FAST')
          else {
            doc.setFillColor(239, 226, 196); doc.rect(px, py, PHOTO_W, PHOTO_H, 'F')
            font('bold', 42); color(GOLD)
            doc.text(`${p.firstName?.[0] ?? ''}${p.lastName?.[0] ?? ''}`.toUpperCase(), px + PHOTO_W / 2, py + PHOTO_H / 2 + 14, { align: 'center' })
          }
          // Texto
          let ty = top + 8
          label(genLabel, tx, ty)
          ty += 6
          font('bold', 23); color(INK)
          for (const ln of nameLines) { ty += 25; doc.text(ln, tx, ty) }
          if (p.nickname) { ty += 18; font('italic', 13); color(GOLD); doc.text(`“${pdfText(p.nickname)}”`, tx, ty) }
          if (dateLines.length) {
            font('normal', 11.5); color(SOFT)
            const dx = died ? tx + 16 : tx
            dateLines.forEach((ln, i) => { doc.text(ln, dx, ty + 19 + i * 15) })
            if (died) doc.addImage(ribbon, 'PNG', tx - 1, ty + 7, 11, 14.7, 'mono', 'FAST')
            ty += 4 + dateLines.length * 15
            if (died) { ty += 15; label('En memoria', tx, ty) }
          }
          ty += 8
          for (const [k, ls] of factLines) {
            ty += 11; label(k, tx, ty)
            font('normal', 11); color(INK)
            ls.forEach(ln => { ty += 14; doc.text(ln, tx, ty) })
            ty += 6
          }
        },
      }]

      if (p.biography?.trim()) {
        blocks.push(heading('Su historia'))
        blocks.push(...paragraph(p.biography, 11.5, 16))
      }
      const st = storiesOf.get(p.id) ?? []
      if (st.length) {
        blocks.push({ h: 8, draw: () => {} })
        blocks.push(heading(st.length === 1 ? 'Un recuerdo' : 'Recuerdos'))
        st.forEach((s, si) => {
          const { title, year } = splitTitle(pdfText(s.title) || 'Recuerdo')
          font('bolditalic', 13)
          const tl = doc.splitTextToSize(title, CW - 60) as string[]
          blocks.push({
            h: 8 + tl.length * 16 + 4, keepNext: true,
            draw: yy => {
              font('bolditalic', 13); color(INK)
              tl.forEach((ln, i) => doc.text(ln, M, yy + 18 + i * 16))
              if (year) { font('italic', 11.5); color(GOLD); doc.text(year, PW - M, yy + 18, { align: 'right' }) }
            },
          })
          const txt = cleanStoryText(s.text)
          if (txt) blocks.push(...paragraph(txt, 11, 15))
          const im = storyImgs.get(s)
          if (im) {
            let w = Math.min(CW * 0.72, 330), h = w / im.ratio
            if (h > 250) { h = 250; w = h * im.ratio }
            const fullW = w, fullH = h
            blocks.push({
              h: h + 22, minH: 160,
              draw: (yy, avail) => {
                let w = fullW, h = fullH
                if (h + 22 > avail) { h = avail - 22; w = h * im.ratio }
                const x = (PW - w) / 2
                doc.setDrawColor(GOLD_LIGHT[0], GOLD_LIGHT[1], GOLD_LIGHT[2]); doc.setLineWidth(0.6)
                doc.rect(x - 4, yy + 8, w + 8, h + 8)
                doc.addImage(im.data, 'JPEG', x, yy + 12, w, h, undefined, 'FAST')
                return h + 22
              },
            })
          }
          if (si < st.length - 1) blocks.push({ h: 14, draw: yy => { doc.setFillColor(GOLD_LIGHT[0], GOLD_LIGHT[1], GOLD_LIGHT[2]); doc.circle(PW / 2, yy + 8, 1.4, 'F') } })
        })
      }

      // ¿Cabe en la media página que queda? (máximo dos personas por hoja)
      const totalH = blocks.reduce((a, b) => a + b.h, 0)
      const gap = 46
      if (onPage === 0 || onPage >= 2 || y + gap + totalH > BOTTOM) newPage(false)
      else { ornament(PW / 2, y + gap / 2, 90); y += gap }
      const page = doc.getNumberOfPages()
      if (!indexEntries[headIdx].page) indexEntries[headIdx].page = page
      indexEntries.push({ text: fullName(p), page, kind: 'item' })
      place(blocks)
      onPage++
      // Si la persona se extendió a otra hoja, que la siguiente empiece en hoja nueva.
      if (doc.getNumberOfPages() !== page) onPage = 2
    }
  }

  // 5) Llenar el índice
  let ip = 2, iy = 0
  const startIndexPage = (first: boolean) => {
    doc.setPage(ip)
    if (first) {
      label('Libro familiar', PW / 2, M + 18, 'center')
      font('bold', 30); color(GOLD)
      doc.text('Índice', PW / 2, M + 58, { align: 'center' })
      ornament(PW / 2, M + 78, 80)
      font('italic', 12); color(SOFT)
      doc.text(`${pdfText(familyName)} · ${people.length} ${people.length === 1 ? 'persona' : 'personas'}`, PW / 2, M + 102, { align: 'center' })
      iy = M + 150
    } else iy = M + 30
  }
  startIndexPage(true)
  let rowsLeft = rowsFirst
  for (const e of indexEntries) {
    if (rowsLeft <= 0) { ip++; startIndexPage(false); rowsLeft = rowsNext }
    const indent = e.kind === 'item' ? 22 : 0
    if (e.kind === 'head') {
      iy += 6
      label(e.text, M + indent, iy)
      iy += ROW - 6
    } else {
      font(e.kind === 'top' ? 'bolditalic' : 'normal', 12.5); color(INK)
      const t = pdfText(e.text)
      doc.text(t, M + indent, iy)
      const tw = doc.getTextWidth(t)
      font('normal', 12); color(GOLD)
      const num = String(e.page)
      doc.text(num, PW - M, iy, { align: 'right' })
      const nw = doc.getTextWidth(num)
      doc.setDrawColor(GOLD_LIGHT[0], GOLD_LIGHT[1], GOLD_LIGHT[2]); doc.setLineWidth(0.9)
      doc.setLineDashPattern([0.1, 3.2], 0)
      ;(doc as unknown as { setLineCap: (c: string) => void }).setLineCap('round')
      doc.line(M + indent + tw + 6, iy - 1, PW - M - nw - 6, iy - 1)
      doc.setLineDashPattern([], 0)
      ;(doc as unknown as { setLineCap: (c: string) => void }).setLineCap('butt')
      iy += ROW + (e.kind === 'top' ? 6 : 0)
    }
    rowsLeft--
  }

  // 6) Números de página
  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) {
    if (noNumber.has(i)) continue
    doc.setPage(i)
    font('italic', 10.5); color(GOLD)
    doc.text(String(i), PW / 2, PH - 40, { align: 'center' })
    doc.setDrawColor(GOLD_LIGHT[0], GOLD_LIGHT[1], GOLD_LIGHT[2]); doc.setLineWidth(0.5)
    doc.line(PW / 2 - 34, PH - 43.5, PW / 2 - 12, PH - 43.5)
    doc.line(PW / 2 + 12, PH - 43.5, PW / 2 + 34, PH - 43.5)
    font('normal', 8, 'helvetica'); color(SOFT)
    doc.text(pdfText(familyName).toUpperCase(), M, PH - 40, { charSpace: 0.8 })
  }

  say('¡Listo!')
  return doc.output('blob')
}

export function bookFileName(familyName: string) {
  const base = familyName.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `Libro-${base || 'Familia'}.pdf`
}
