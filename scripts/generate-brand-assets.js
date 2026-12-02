import fs from 'fs'
import sharp from 'sharp'

async function buildBrandAssets() {
  console.log('Generating RicordaMi pastel brand assets and icons...')

  const iconSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#dcebfb"/>
        <stop offset="50%" stop-color="#e5e4fb"/>
        <stop offset="100%" stop-color="#d8f5ea"/>
      </linearGradient>

      <linearGradient id="cal-header" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#7c98c6"/>
        <stop offset="55%" stop-color="#8b95d6"/>
        <stop offset="100%" stop-color="#74b4a3"/>
      </linearGradient>

      <linearGradient id="spiral-grad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="60%" stop-color="#e2e8f0"/>
        <stop offset="100%" stop-color="#94a3b8"/>
      </linearGradient>

      <filter id="cal-shadow" x="-15%" y="-12%" width="130%" height="130%" filterUnits="userSpaceOnUse">
        <feDropShadow dx="0" dy="12" stdDeviation="14" flood-color="#334155" flood-opacity="0.18"/>
      </filter>
    </defs>

    <!-- Pastel Squircle Base -->
    <rect width="512" height="512" rx="116" fill="url(#bg-grad)"/>
    <rect x="6" y="6" width="500" height="500" rx="110" fill="none" stroke="#ffffff" stroke-width="6" opacity="0.7"/>

    <!-- Stacked back sheet -->
    <rect x="76" y="88" width="360" height="356" rx="38" fill="#fef3c7" opacity="0.85" transform="rotate(-3 256 266)" filter="url(#cal-shadow)"/>

    <!-- Main Front Calendar Card -->
    <g filter="url(#cal-shadow)">
      <rect x="76" y="84" width="360" height="360" rx="38" fill="#ffffff"/>

      <!-- Calendar Top Bar -->
      <path d="M 76 122 C 76 101 93 84 114 84 L 398 84 C 419 84 436 101 436 122 L 436 170 L 76 170 Z" fill="url(#cal-header)"/>

      <!-- Top Bar Title -->
      <text x="256" y="139" font-family="system-ui, -apple-system, 'Plus Jakarta Sans', sans-serif" font-size="27" font-weight="800" fill="#ffffff" text-anchor="middle" letter-spacing="2.5">RICORDAMI</text>

      <!-- Calendar Spiral Rings -->
      <rect x="136" y="62" width="22" height="46" rx="11" fill="url(#spiral-grad)"/>
      <rect x="245" y="62" width="22" height="46" rx="11" fill="url(#spiral-grad)"/>
      <rect x="354" y="62" width="22" height="46" rx="11" fill="url(#spiral-grad)"/>

      <!-- Center Checklist & Post-it Emblem -->
      <!-- Row 1: Pastel Mint Check -->
      <g transform="translate(110, 200)">
        <rect x="0" y="0" width="180" height="44" rx="14" fill="#e6f7f0" stroke="#b7ebd5" stroke-width="2"/>
        <circle cx="24" cy="22" r="11" fill="#68b698"/>
        <path d="M 19 22 L 22.5 25.5 L 29.5 18.5" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <rect x="46" y="14" width="114" height="7" rx="3.5" fill="#475569" opacity="0.7"/>
        <rect x="46" y="26" width="76" height="6" rx="3" fill="#94a3b8" opacity="0.7"/>
      </g>

      <!-- Row 2: Pastel Lavender Event -->
      <g transform="translate(110, 258)">
        <rect x="0" y="0" width="180" height="44" rx="14" fill="#eef0ff" stroke="#c7d2fe" stroke-width="2"/>
        <circle cx="24" cy="22" r="11" fill="#818cf8"/>
        <circle cx="24" cy="22" r="4" fill="#ffffff"/>
        <rect x="46" y="14" width="102" height="7" rx="3.5" fill="#475569" opacity="0.7"/>
        <rect x="46" y="26" width="88" height="6" rx="3" fill="#94a3b8" opacity="0.7"/>
      </g>

      <!-- Pastel Sticky Note on Right -->
      <g transform="translate(306, 200) rotate(3)">
        <rect x="0" y="0" width="98" height="102" rx="14" fill="#fef3c7" stroke="#fcd34d" stroke-width="2"/>
        <circle cx="49" cy="14" r="5" fill="#f59e0b"/>
        <line x1="16" y1="36" x2="82" y2="36" stroke="#92400e" stroke-width="4" stroke-linecap="round" opacity="0.45"/>
        <line x1="16" y1="54" x2="76" y2="54" stroke="#92400e" stroke-width="4" stroke-linecap="round" opacity="0.45"/>
        <line x1="16" y1="72" x2="62" y2="72" stroke="#92400e" stroke-width="4" stroke-linecap="round" opacity="0.45"/>
      </g>

      <!-- Bottom Pastel Pill Banner -->
      <g transform="translate(104, 372)">
        <rect x="0" y="0" width="304" height="44" rx="22" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.5"/>
        <circle cx="26" cy="22" r="10" fill="#f4a2b8"/>
        <text x="158" y="28" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="800" fill="#334155" text-anchor="middle" letter-spacing="1">AGENDA • NOTE • TASK</text>
      </g>
    </g>
  </svg>
  `

  fs.writeFileSync('public/favicon.svg', iconSvg)
  console.log('Saved public/favicon.svg')

  await sharp(Buffer.from(iconSvg)).resize(512, 512).png({ quality: 100 }).toFile('public/icon-512.png')
  await sharp(Buffer.from(iconSvg)).resize(192, 192).png({ quality: 100 }).toFile('public/icon-192.png')
  await sharp(Buffer.from(iconSvg)).resize(180, 180).png({ quality: 100 }).toFile('public/apple-touch-icon.png')

  if (!fs.existsSync('src/assets')) {
    fs.mkdirSync('src/assets', { recursive: true })
  }
  await sharp(Buffer.from(iconSvg)).resize(192, 192).png({ quality: 100 }).toFile('src/assets/logo-icon.png')

  // Horizontal Brand Logo SVG
  const brandSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="600" height="140" viewBox="0 0 600 140">
    <defs>
      <linearGradient id="brand-cal-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#7c98c6"/>
        <stop offset="100%" stop-color="#74b4a3"/>
      </linearGradient>
      <filter id="logo-drop" x="-10%" y="-10%" width="120%" height="130%">
        <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#334155" flood-opacity="0.14"/>
      </filter>
    </defs>

    <g transform="translate(12, 10)" filter="url(#logo-drop)">
      <rect width="120" height="120" rx="28" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
      <path d="M 0 28 C 0 12.5 12.5 0 28 0 L 92 0 C 107.5 0 120 12.5 120 28 L 120 38 L 0 38 Z" fill="url(#brand-cal-grad)"/>
      <rect x="28" y="-4" width="8" height="16" rx="4" fill="#cbd5e1"/>
      <rect x="56" y="-4" width="8" height="16" rx="4" fill="#cbd5e1"/>
      <rect x="84" y="-4" width="8" height="16" rx="4" fill="#cbd5e1"/>
      <rect x="18" y="52" width="50" height="22" rx="7" fill="#e6f7f0" stroke="#b7ebd5"/>
      <rect x="18" y="82" width="50" height="22" rx="7" fill="#eef0ff" stroke="#c7d2fe"/>
      <rect x="74" y="54" width="30" height="48" rx="7" fill="#fef3c7" stroke="#fcd34d"/>
    </g>

    <g transform="translate(152, 52)">
      <text x="0" y="0" font-family="system-ui, -apple-system, 'Plus Jakarta Sans', sans-serif" font-size="38" font-weight="800" fill="#334155" letter-spacing="-0.5">Ricorda<tspan fill="#5f86b8">Mi</tspan></text>
      <text x="2" y="26" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="700" fill="#64748b" letter-spacing="1.8">AGENDA • NOTE • COSE DA FARE</text>
      <rect x="2" y="40" width="150" height="24" rx="12" fill="#eef6ff" stroke="#bfdbfe" stroke-width="1.2"/>
      <circle cx="15" cy="52" r="4.5" fill="#68b698"/>
      <text x="27" y="56" font-family="sans-serif" font-size="11" font-weight="700" fill="#334155">GOOGLE SYNC PWA</text>
    </g>
  </svg>
  `

  fs.writeFileSync('public/brand-logo.svg', brandSvg)
  await sharp(Buffer.from(brandSvg)).png({ quality: 100 }).toFile('public/brand-logo.png')

  console.log('RicordaMi pastel brand assets generated successfully!')
}

buildBrandAssets().catch((err) => {
  console.error(err)
  process.exit(1)
})
