import fs from 'fs'
import path from 'path'
import sharp from 'sharp'

const svgPath = path.resolve('public', 'favicon.svg')
const svgStr = fs.readFileSync(svgPath, 'utf8')
const svgBuffer = Buffer.from(svgStr, 'utf8')

// Full-bleed maskable variant (square background with no rounded corner transparency)
const maskableSvgStr = svgStr.replace('rx="112"', 'rx="0"')
const maskableBuffer = Buffer.from(maskableSvgStr, 'utf8')

async function generate() {
  await sharp(svgBuffer)
    .resize(192, 192)
    .png()
    .toFile(path.resolve('public', 'icon-192.png'))

  await sharp(svgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.resolve('public', 'icon-512.png'))

  await sharp(maskableBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.resolve('public', 'icon-maskable-512.png'))

  await sharp(maskableBuffer)
    .resize(180, 180)
    .png()
    .toFile(path.resolve('public', 'apple-touch-icon.png'))

  await sharp(svgBuffer)
    .resize(256, 256)
    .png()
    .toFile(path.resolve('src', 'assets', 'logo-icon.png'))

  console.log('Icons generated successfully (including maskable safe-zone)!')
}

generate().catch(console.error)
