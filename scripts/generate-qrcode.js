import fs from 'fs'
import QRCode from 'qrcode'
import sharp from 'sharp'

const PWA_URL = 'https://ambruno1968.github.io/RicordaMi/'

async function generateQRCodes() {
  console.log(`Generating high-scan QR codes for: ${PWA_URL}`)

  // 1. Classic High-Res QR Code PNG (1024x1024) with generous quiet zone (margin: 3)
  const qrBuffer = await QRCode.toBuffer(PWA_URL, {
    errorCorrectionLevel: 'H',
    type: 'png',
    width: 1024,
    margin: 3,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  })
  fs.writeFileSync('public/qrcode.png', qrBuffer)
  console.log('Saved public/qrcode.png')

  // 2. Vector SVG format
  const qrSvg = await QRCode.toString(PWA_URL, {
    errorCorrectionLevel: 'H',
    type: 'svg',
    margin: 3,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  })
  fs.writeFileSync('public/qrcode.svg', qrSvg)
  console.log('Saved public/qrcode.svg')

  // 3. Branded QR Code with compact central icon (16.5% width -> instant scan on any camera)
  const logoSize = 148
  const badgeSize = 172

  const centerBadgeSvg = `
  <svg width="${badgeSize}" height="${badgeSize}" viewBox="0 0 ${badgeSize} ${badgeSize}">
    <rect x="0" y="0" width="${badgeSize}" height="${badgeSize}" rx="34" fill="#ffffff" stroke="#8fa8d6" stroke-width="5"/>
  </svg>
  `
  const centerBadgeBuffer = Buffer.from(centerBadgeSvg)

  const iconBuffer = await sharp('public/icon-192.png')
    .resize(logoSize, logoSize, { fit: 'contain' })
    .toBuffer()

  const combinedBadge = await sharp(centerBadgeBuffer)
    .composite([
      {
        input: iconBuffer,
        gravity: 'centre',
      },
    ])
    .png()
    .toBuffer()

  const brandedQrBuffer = await sharp(qrBuffer)
    .composite([
      {
        input: combinedBadge,
        gravity: 'centre',
      },
    ])
    .png()
    .toBuffer()

  fs.writeFileSync('public/qrcode-brand.png', brandedQrBuffer)
  console.log('Saved public/qrcode-brand.png')

  // 4. Pastel Printable Flyer / Card PNG (1200x1600)
  const cardWidth = 1200
  const cardHeight = 1600

  const cardSvg = `
  <svg width="${cardWidth}" height="${cardHeight}" viewBox="0 0 ${cardWidth} ${cardHeight}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="headerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#dbeafe"/>
        <stop offset="50%" stop-color="#e0e7ff"/>
        <stop offset="100%" stop-color="#d1fae5"/>
      </linearGradient>
      <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="16" stdDeviation="24" flood-color="#334155" flood-opacity="0.12"/>
      </filter>
    </defs>

    <rect width="${cardWidth}" height="${cardHeight}" fill="#faf8f5"/>
    <rect width="${cardWidth}" height="340" fill="url(#headerGrad)"/>
    <line x1="0" y1="340" x2="${cardWidth}" y2="340" stroke="#cbd5e1" stroke-width="2"/>

    <text x="600" y="150" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="70" font-weight="800" fill="#1e293b" text-anchor="middle" letter-spacing="-1">RicordaMi</text>
    <text x="600" y="218" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="30" font-weight="600" fill="#334155" text-anchor="middle">Agenda, Note, Cose da Fare &amp; Allegati</text>
    <text x="600" y="268" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="23" font-weight="500" fill="#475569" text-anchor="middle">Progressive Web App (PWA) • Collegabile al tuo Account Google</text>

    <rect x="160" y="420" width="880" height="960" rx="40" fill="#ffffff" stroke="#e2e8f0" stroke-width="2" filter="url(#shadow)"/>

    <text x="600" y="492" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="36" font-weight="700" fill="#1e293b" text-anchor="middle">Inquadra con lo smartphone</text>
    <text x="600" y="534" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="24" font-weight="400" fill="#64748b" text-anchor="middle">Apri la fotocamera per accedere e installare RicordaMi</text>

    <rect x="210" y="1250" width="780" height="72" rx="18" fill="#f0f9ff" stroke="#bae6fd" stroke-width="2"/>
    <text x="600" y="1295" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="25" font-weight="700" fill="#1e3a8a" text-anchor="middle">${PWA_URL}</text>

    <text x="600" y="1450" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="24" font-weight="600" fill="#334155" text-anchor="middle">Installabile su Android, iPhone, iPad e Computer</text>
    <text x="600" y="1488" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="20" font-weight="400" fill="#64748b" text-anchor="middle">Funziona anche offline • Sincronizzabile con il tuo Google Calendar &amp; Drive</text>
  </svg>
  `

  const qrForFlyer = await sharp(brandedQrBuffer).resize(660, 660).toBuffer()

  const flyerBuffer = await sharp(Buffer.from(cardSvg))
    .composite([
      {
        input: qrForFlyer,
        left: 270,
        top: 565,
      },
    ])
    .png({ quality: 100 })
    .toBuffer()

  fs.writeFileSync('public/qrcode-flyer.png', flyerBuffer)
  console.log('Saved public/qrcode-flyer.png')
}

generateQRCodes().catch(console.error)
