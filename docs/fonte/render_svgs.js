// Renderiza SVGs em PNG (2x) usando o Edge via protocolo de depuração. Uso: node render_svgs.js <pasta_svg> <pasta_png>
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')
const [pastaSvg, pastaPng] = process.argv.slice(2)
fs.mkdirSync(pastaPng, { recursive: true })
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const porta = 9500 + Math.floor(Math.random() * 300)
const perfil = path.resolve(pastaPng, 'edge-' + porta)
const dorme = (ms) => new Promise((r) => setTimeout(r, ms))
;(async () => {
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${porta}`, `--user-data-dir=${perfil}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' })
  try {
    let alvo
    for (let i = 0; i < 40 && !alvo; i++) { await dorme(300); try { alvo = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((t) => t.type === 'page') } catch {} }
    const ws = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
    let id = 0; const pend = new Map()
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id) } }
    const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
    await cdp('Page.enable')
    for (const f of fs.readdirSync(pastaSvg).filter((x) => x.endsWith('.svg')).sort()) {
      const svg = fs.readFileSync(path.join(pastaSvg, f), 'utf8')
      const m = svg.match(/width="(\d+)" height="(\d+)"/); const W = +m[1], H = +m[2]
      await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false })
      await cdp('Page.navigate', { url: 'file:///' + path.resolve(pastaSvg, f).replace(/\\/g, '/') })
      await dorme(700)
      const shot = await cdp('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 } })
      fs.writeFileSync(path.join(pastaPng, f.replace('.svg', '.png')), Buffer.from(shot.result.data, 'base64'))
      console.log('png', f, W + 'x' + H)
    }
    ws.close()
  } catch (e) { console.log('falhou:', e.message) } finally { proc.kill() }
  process.exit(0)
})()
