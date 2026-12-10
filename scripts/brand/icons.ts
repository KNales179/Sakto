// Writes the Split S as static SVGs (favicon, app icon, maskable icon) and renders the PNG icons with headless Chrome.
// Run: node scripts/brand/icons.ts
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { BOT_ARC, pose, REST_ROT, REST_TILT, TOP_ARC } from '../../src/brand/coin.ts'

const OUT = resolve('public/icons')
const P = pose(REST_TILT)
const f = (n: number) => n.toFixed(3)

function mark(): string {
  // fill-box transforms flattened to plain SVG transforms (every part is centred on 0,0).
  return `<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0038a8"/><stop offset="1" stop-color="#2f63e0"/></linearGradient>
<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe76a"/><stop offset=".55" stop-color="#fcd116"/><stop offset="1" stop-color="#e3ad0e"/></linearGradient></defs>
<path d="${TOP_ARC}" fill="none" stroke="url(#a)" stroke-width="15"/>
<g transform="translate(50 50) rotate(${REST_ROT})">
<g transform="translate(${f(P.E[0])} ${f(P.E[1])}) scale(${f(P.sx)} ${f(P.sy)})"><circle r="23" fill="#a87a00"/></g>
<g transform="translate(${f(P.M[0])} ${f(P.M[1])}) scale(${f(P.band[0])} ${f(P.band[1])})"><rect x="-.5" y="-.5" width="1" height="1" fill="#a87a00"/></g>
<g transform="translate(${f(P.F[0])} ${f(P.F[1])}) scale(${f(P.sx)} ${f(P.sy)})"><circle r="23" fill="url(#c)"/>
<ellipse rx="18.4" ry="16.88" fill="none" stroke="#d6a200" stroke-width="1.4"/>
<path d="M-16 -8.18 A18.4 16.88 0 0 1 2 -16.62" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>
<g transform="scale(${f(P.stx)} ${f(P.sty)})"><text x="0" y="0.8" text-anchor="middle" dominant-baseline="central" font-family="DM Sans, Arial, sans-serif" font-weight="700" font-size="13" fill="#7a5600">₱</text></g></g></g>
<path d="${BOT_ARC}" fill="none" stroke="url(#a)" stroke-width="15"/>`
}

const svg = (pad: number, bg: string | null) => {
  const v = 100 + pad * 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${v} ${v}">${bg ? `<rect x="${-pad}" y="${-pad}" width="${v}" height="${v}" fill="${bg}"/>` : ''}${mark()}</svg>`
}

mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'favicon.svg'), svg(4, null))
writeFileSync(join(OUT, 'icon.svg'), svg(14, '#f6f5f2'))
writeFileSync(join(OUT, 'maskable.svg'), svg(30, '#f6f5f2'))

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
if (!chrome) throw new Error('Chrome is needed to render the PNG icons')
for (const [name, src, size] of [['icon-192.png', 'icon.svg', 192], ['icon-512.png', 'icon.svg', 512], ['maskable-512.png', 'maskable.svg', 512], ['apple-touch-icon.png', 'icon.svg', 180]] as const) {
  const html = join(OUT, `_${name}.html`)
  writeFileSync(html, `<html><body style="margin:0"><img src="${src}" style="width:${size}px;height:${size}px;display:block"></body></html>`)
  execFileSync(chrome, ['--headless=new', '--disable-gpu', `--screenshot=${join(OUT, name)}`, `--window-size=${size},${size}`, '--hide-scrollbars', '--default-background-color=00000000', `file:///${html.replace(/\\/g, '/')}`], { stdio: 'ignore' })
  execFileSync(process.platform === 'win32' ? 'cmd' : 'rm', process.platform === 'win32' ? ['/c', 'del', html] : [html])
}
console.log('icons written to', OUT)
