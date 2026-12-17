import 'server-only'
import { readFile } from 'fs/promises'
import path from 'path'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib'
import { formatIssuedDate, signatureLines, verifyUrl } from '@/lib/certificate-details'

/**
 * `standard` is the copy learners download. `gold` is the print file the
 * foundation uses for the gold-stamped copy it mails out: the same wording and
 * layout, dressed in a gold frame with a larger seal.
 */
export type CertificateEdition = 'standard' | 'gold'

export type CertificatePdfData = {
  learnerName: string
  courseTitle: string
  instructorName: string
  issuedAt: Date
  code: string
  edition?: CertificateEdition
}

// A4 landscape, in points.
const W = 842
const H = 595
const CX = W / 2

const NAVY = rgb(0x25 / 255, 0x21 / 255, 0x58 / 255)
const GOLD = rgb(0xc9 / 255, 0xa2 / 255, 0x27 / 255)
const GOLD_LIGHT = rgb(0xdc / 255, 0xbb / 255, 0x55 / 255)
const GOLD_DARK = rgb(0x8a / 255, 0x6a / 255, 0x1f / 255)
const INK = rgb(0x3f / 255, 0x3f / 255, 0x46 / 255)
const MUTED = rgb(0x71 / 255, 0x71 / 255, 0x7a / 255)
const PARCHMENT = rgb(0xfc / 255, 0xf9 / 255, 0xf0 / 255)
const IVORY = rgb(0xfb / 255, 0xf5 / 255, 0xe4 / 255)

type Fonts = { roman: PDFFont; bold: PDFFont; italic: PDFFont; boldItalic: PDFFont }

/**
 * The standard PDF fonts only cover Windows-1252, so a name such as "Adéọlá"
 * would make pdf-lib throw. Characters the font lacks lose their accents, and
 * anything still missing becomes "?", rather than failing the whole download.
 */
function encodable(font: PDFFont, text: string) {
  const supported = new Set(font.getCharacterSet())
  return Array.from(text)
    .map((ch) => {
      if (supported.has(ch.codePointAt(0)!)) return ch
      const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')
      return Array.from(base).every((b) => supported.has(b.codePointAt(0)!)) ? base : '?'
    })
    .join('')
}

function spacedWidth(text: string, font: PDFFont, size: number, spacing: number) {
  return font.widthOfTextAtSize(text, size) + spacing * Math.max(text.length - 1, 0)
}

/** Draws text centred on `cx`, with optional letter spacing for small capitals. */
function centred(
  page: PDFPage,
  text: string,
  opts: { y: number; font: PDFFont; size: number; color: RGB; spacing?: number; cx?: number },
) {
  const { y, font, size, color, spacing = 0, cx = CX } = opts
  const safe = encodable(font, text)
  if (!spacing) {
    page.drawText(safe, { x: cx - font.widthOfTextAtSize(safe, size) / 2, y, size, font, color })
    return
  }
  let x = cx - spacedWidth(safe, font, size, spacing) / 2
  for (const ch of safe) {
    page.drawText(ch, { x, y, size, font, color })
    x += font.widthOfTextAtSize(ch, size) + spacing
  }
}

/** The largest size, between `max` and `min`, at which `text` fits `maxWidth`. */
function fitSize(text: string, font: PDFFont, max: number, min: number, maxWidth: number) {
  let size = max
  while (size > min && font.widthOfTextAtSize(text, size) > maxWidth) size -= 0.5
  return size
}

/** Splits a long title into two lines at the space closest to its middle. */
function splitInTwo(text: string): [string, string] {
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index!)
  if (spaces.length === 0) return [text, '']
  const mid = text.length / 2
  const at = spaces.reduce((best, i) => (Math.abs(i - mid) < Math.abs(best - mid) ? i : best))
  return [text.slice(0, at), text.slice(at + 1)]
}

function drawBorders(page: PDFPage) {
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: PARCHMENT })
  page.drawRectangle({ x: 20, y: 20, width: W - 40, height: H - 40, borderColor: NAVY, borderWidth: 4 })
  page.drawRectangle({ x: 30, y: 30, width: W - 60, height: H - 60, borderColor: GOLD, borderWidth: 1.5 })
  page.drawRectangle({ x: 35, y: 35, width: W - 70, height: H - 70, borderColor: NAVY, borderWidth: 0.6 })

  const diamond = 'M 0 -8 L 8 0 L 0 8 L -8 0 Z'
  for (const [x, y] of [
    [30, 30],
    [W - 30, 30],
    [30, H - 30],
    [W - 30, H - 30],
  ]) {
    page.drawSvgPath(diamond, { x, y, color: GOLD, borderColor: NAVY, borderWidth: 0.6 })
  }
}

/** A broad gold band studded with navy diamonds, with navy plates at the corners. */
function drawGoldBorders(page: PDFPage) {
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: IVORY })
  page.drawRectangle({ x: 14, y: 14, width: W - 28, height: H - 28, borderColor: GOLD_DARK, borderWidth: 0.8 })
  page.drawRectangle({ x: 22, y: 22, width: W - 44, height: H - 44, borderColor: GOLD, borderWidth: 10 })
  page.drawRectangle({ x: 30, y: 30, width: W - 60, height: H - 60, borderColor: GOLD_DARK, borderWidth: 0.8 })
  page.drawRectangle({ x: 36, y: 36, width: W - 72, height: H - 72, borderColor: NAVY, borderWidth: 1.2 })

  // Studs along the middle of the band, stopping short of the corner plates.
  const stud = 'M 0 -2.2 L 2.2 0 L 0 2.2 L -2.2 0 Z'
  const step = 14
  for (let x = 22 + 2 * step; x <= W - 22 - 2 * step; x += step) {
    page.drawSvgPath(stud, { x, y: 22, color: NAVY })
    page.drawSvgPath(stud, { x, y: H - 22, color: NAVY })
  }
  for (let y = 22 + 2 * step; y <= H - 22 - 2 * step; y += step) {
    page.drawSvgPath(stud, { x: 22, y, color: NAVY })
    page.drawSvgPath(stud, { x: W - 22, y, color: NAVY })
  }

  const star = Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 === 0 ? 8 : 3.2
    const a = (Math.PI * i) / 8
    return `${i === 0 ? 'M' : 'L'} ${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`
  }).join(' ')
  for (const [x, y] of [
    [22, 22],
    [W - 22, 22],
    [22, H - 22],
    [W - 22, H - 22],
  ]) {
    page.drawRectangle({ x: x - 11, y: y - 11, width: 22, height: 22, color: NAVY, borderColor: GOLD_DARK, borderWidth: 0.8 })
    page.drawSvgPath(`${star} Z`, { x, y, color: GOLD_LIGHT })
  }
}

function drawRule(page: PDFPage, y: number, halfWidth: number) {
  page.drawLine({ start: { x: CX - halfWidth, y }, end: { x: CX - 10, y }, thickness: 0.8, color: GOLD })
  page.drawLine({ start: { x: CX + 10, y }, end: { x: CX + halfWidth, y }, thickness: 0.8, color: GOLD })
  page.drawSvgPath('M 0 -4 L 4 0 L 0 4 L -4 0 Z', { x: CX, y, color: GOLD })
}

/** A gold foil rosette with ribbon tails, centred on (cx, cy) and drawn at `s` times its base size. */
function drawGoldSeal(page: PDFPage, fonts: Fonts, cx: number, cy: number, s = 1) {
  // Ribbon tails first, so the rosette sits on top of them.
  page.drawSvgPath('M -14 22 L -24 54 L -15 47 L -7 55 L -2 26 Z', { x: cx, y: cy, scale: s, color: NAVY })
  page.drawSvgPath('M 14 22 L 24 54 L 15 47 L 7 55 L 2 26 Z', { x: cx, y: cy, scale: s, color: NAVY })

  const points = 36
  const star = Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 === 0 ? 40 : 35
    const a = (Math.PI * i) / points
    return `${i === 0 ? 'M' : 'L'} ${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`
  }).join(' ')
  page.drawSvgPath(`${star} Z`, { x: cx, y: cy, scale: s, color: GOLD, borderColor: GOLD_DARK, borderWidth: 0.5 })

  page.drawCircle({ x: cx, y: cy, size: 31 * s, color: GOLD_LIGHT, borderColor: GOLD_DARK, borderWidth: 1 })
  page.drawCircle({ x: cx, y: cy, size: 26.5 * s, borderColor: GOLD_DARK, borderWidth: 0.5 })

  const label = { font: fonts.bold, color: GOLD_DARK, cx }
  centred(page, 'OFFICIAL', { ...label, y: cy + 8 * s, size: 6 * s, spacing: s })
  centred(page, 'USIASDHR', { ...label, y: cy - 3 * s, size: 9 * s, spacing: 0.6 * s })
  centred(page, 'SEAL', { ...label, y: cy - 13 * s, size: 6 * s, spacing: s })
}

function drawSignature(
  page: PDFPage,
  fonts: Fonts,
  cx: number,
  name: string,
  label: string,
) {
  const lineY = 120
  if (name) {
    const size = fitSize(encodable(fonts.italic, name), fonts.italic, 16, 10, 200)
    centred(page, name, { y: lineY + 8, font: fonts.italic, size, color: NAVY, cx })
  }
  page.drawLine({ start: { x: cx - 95, y: lineY }, end: { x: cx + 95, y: lineY }, thickness: 0.7, color: INK })
  centred(page, label.toUpperCase(), { y: lineY - 14, font: fonts.roman, size: 8.5, color: MUTED, spacing: 1.5, cx })
}

export async function renderCertificatePdf(data: CertificatePdfData) {
  const gold = data.edition === 'gold'
  const doc = await PDFDocument.create()
  doc.setTitle(`Certificate of Completion — ${data.courseTitle}${gold ? ' (gold edition)' : ''}`)
  doc.setSubject(`Awarded to ${data.learnerName}`)
  doc.setAuthor('USIASDHR Academy')
  doc.setCreator('USIASDHR Academy')

  const fonts: Fonts = {
    roman: await doc.embedFont(StandardFonts.TimesRoman),
    bold: await doc.embedFont(StandardFonts.TimesRomanBold),
    italic: await doc.embedFont(StandardFonts.TimesRomanItalic),
    boldItalic: await doc.embedFont(StandardFonts.TimesRomanBoldItalic),
  }

  const page = doc.addPage([W, H])
  if (gold) drawGoldBorders(page)
  else drawBorders(page)

  const sealPng = await readFile(path.join(process.cwd(), 'public', 'certificate-seal.png'))
  const seal = await doc.embedPng(sealPng)
  page.drawImage(seal, { x: CX - 36, y: H - 52 - 72, width: 72, height: 72 })

  centred(page, 'USIASDHR ACADEMY', { y: 455, font: fonts.bold, size: 10, color: NAVY, spacing: 2.5 })
  centred(page, 'CERTIFICATE', { y: 410, font: fonts.bold, size: 36, color: gold ? GOLD_DARK : NAVY, spacing: 6 })
  centred(page, 'OF COMPLETION', { y: 387, font: fonts.roman, size: 13, color: gold ? NAVY : GOLD_DARK, spacing: 5 })
  drawRule(page, 371, 130)

  centred(page, 'This is to certify that', { y: 344, font: fonts.italic, size: 14, color: INK })

  const name = encodable(fonts.boldItalic, data.learnerName)
  const nameSize = fitSize(name, fonts.boldItalic, 36, 18, 620)
  centred(page, name, { y: 300, font: fonts.boldItalic, size: nameSize, color: NAVY })
  const underline = Math.min(Math.max(fonts.boldItalic.widthOfTextAtSize(name, nameSize) + 60, 320), 660) / 2
  page.drawLine({ start: { x: CX - underline, y: 290 }, end: { x: CX + underline, y: 290 }, thickness: 0.8, color: GOLD })

  centred(page, 'has successfully completed the course', { y: 263, font: fonts.italic, size: 14, color: INK })

  const title = encodable(fonts.bold, data.courseTitle)
  let awardedY = 210
  if (fonts.bold.widthOfTextAtSize(title, 16) <= 640) {
    centred(page, title, { y: 234, font: fonts.bold, size: fitSize(title, fonts.bold, 24, 16, 640), color: NAVY })
  } else {
    const lines = splitInTwo(title)
    const size = Math.min(...lines.map((l) => fitSize(l, fonts.bold, 20, 11, 640)))
    centred(page, lines[0], { y: 240, font: fonts.bold, size, color: NAVY })
    centred(page, lines[1], { y: 240 - size - 4, font: fonts.bold, size, color: NAVY })
    awardedY = 240 - 2 * size - 18
  }

  const { lines: [left, right], dateOnLine } = signatureLines(data.instructorName, data.issuedAt)

  if (!dateOnLine) {
    centred(page, `Awarded on ${formatIssuedDate(data.issuedAt)}`, {
      y: awardedY,
      font: fonts.italic,
      size: 12,
      color: MUTED,
    })
  }

  drawSignature(page, fonts, 215, left.name, left.label)
  if (gold) drawGoldSeal(page, fonts, CX, 132, 1.25)
  else drawGoldSeal(page, fonts, CX, 128)
  drawSignature(page, fonts, W - 215, right.name, right.label)

  centred(page, `Certificate No. ${data.code}   ·   Verify at ${verifyUrl(data.code)}`, {
    y: 50,
    font: fonts.roman,
    size: 8.5,
    color: MUTED,
  })

  return doc.save()
}
