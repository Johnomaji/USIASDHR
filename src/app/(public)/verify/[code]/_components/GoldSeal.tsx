// The gold foil rosette drawn on the PDF, as SVG for the certificate page.
const POINTS = 36
const star = Array.from({ length: POINTS * 2 }, (_, i) => {
  const r = i % 2 === 0 ? 40 : 35
  const a = (Math.PI * i) / POINTS
  return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`
}).join(' ')

export default function GoldSeal({ className }: { className?: string }) {
  return (
    <svg viewBox="-42 -42 84 100" className={className} aria-hidden="true">
      <path d="M -14 22 L -24 54 L -15 47 L -7 55 L -2 26 Z" fill="#252158" />
      <path d="M 14 22 L 24 54 L 15 47 L 7 55 L 2 26 Z" fill="#252158" />
      <polygon points={star} fill="#c9a227" stroke="#8a6a1f" strokeWidth="0.5" />
      <circle r="31" fill="#dcbb55" stroke="#8a6a1f" strokeWidth="1" />
      <circle r="26.5" fill="none" stroke="#8a6a1f" strokeWidth="0.5" />
      <g fill="#8a6a1f" fontFamily="'Times New Roman', Times, serif" fontWeight="700" textAnchor="middle">
        <text y="-8" fontSize="6" letterSpacing="1">OFFICIAL</text>
        <text y="3" fontSize="9" letterSpacing="0.6">USIASDHR</text>
        <text y="13" fontSize="6" letterSpacing="1">SEAL</text>
      </g>
    </svg>
  )
}
