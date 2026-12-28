// Piezas comunes: árbol de Cabina → HTML, capturas con Chrome y GIF con ffmpeg. Lo lanza build.sh.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
export const { S, CABINA, WEBEYES } = process.env
const font = (n, f, w) => `@font-face{font-family:${n};src:url(data:font/ttf;base64,${readFileSync(`${S}/fonts/${f}.ttf`).toString('base64')});font-weight:${w}}`
export const FONTS = font('JB', 'JetBrainsMono-Regular', 400) + font('JB', 'JetBrainsMono-Bold', 700)
  + font('B6', 'B612-Regular', 400) + font('B6', 'B612-Bold', 700)

// Tema oscuro y claro de Claude Code para los colores con nombre.
export const NAMED = { success: '#4eba65', warning: '#ffc107', error: '#ff6b80', claude: '#d97757', suggestion: '#b1b9f9', inactive: '#6b6b6b' }
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
// Cada glifo que no es ASCII ni latino va en su celda: así una fuente de reserva no descuadra las columnas.
export const cells = s => [...String(s)].map(c => c === '⟲' || c === '⎇' ? `<i class="s">${c}</i>` : `<i>${esc(c)}</i>`).join('')
const col = c => c && (NAMED[c] ?? c)
export const LH = 20
export const tree = (n, dir = 'row') => {
  if (n === null || n === undefined || n === false) return ''
  if (typeof n !== 'object') return cells(n)
  const p = n.props ?? {}, kids = d => (n.children ?? []).map(c => tree(c, d)).join('')
  if (n.type === 'Text') {
    const st = [col(p.color) && `color:${col(p.color)}`, p.backgroundColor && `background:${col(p.backgroundColor)}`, p.bold && 'font-weight:700', p.bold === false && 'font-weight:400', p.dimColor && 'color:#8f8f94'].filter(Boolean).join(';')
    return `<span class="t${p.wrap ? ' tr' : ''}" style="${st}">${kids()}</span>`
  }
  if (n.type === 'Client') return `<div style="width:${p.width}ch;height:${LH}px;flex-shrink:0">${kids()}</div>`
  if (n.type === 'Button') return `<span class="t">${p.plain ? kids() : `<b>[ ${esc(p.label ?? '')} ]</b>`}</span>`
  const d = p.flexDirection ?? 'row', g = p.gap ?? 0
  const st = [`flex-direction:${d}`, g && `gap:${g * LH}px ${g}ch`, p.width && `width:${p.width}ch;flex-shrink:0`, p.justifyContent && `justify-content:${p.justifyContent}`,
    p.paddingX && `padding:0 ${p.paddingX}ch`, p.minHeight && `min-height:${p.minHeight * LH}px`, p.backgroundColor && `background:${p.backgroundColor}`, p.flexShrink === 0 && 'flex-shrink:0'].filter(Boolean).join(';')
  return `<div class="b" style="${st}">${kids(d)}</div>`
}
export const CSS = `*{box-sizing:border-box;margin:0}body{background:transparent}
.term{font:15px/${LH}px JB,'DejaVu Sans Mono';color:#e8e8ea;font-variant-ligatures:none}
.term i.s{font-size:11px}.term i{display:inline-block;width:9px;font-style:normal;text-align:center;overflow:visible;font-family:JB,'DejaVu Sans Mono'}
.b{display:flex;min-width:0}.t{white-space:pre;min-width:0}.b>.tr{overflow:hidden;text-overflow:ellipsis;display:block;margin-right:-1px;padding-right:1px}`
let frames
export const get = tag => (frames ??= readFileSync(S + '/rec.txt', 'utf8').split('\n').filter(l => l.startsWith('@@')).map(l => JSON.parse(l.slice(2)))).filter(f => f.tag === tag)

export const browser = async (w, h, scale = 1) => {
  const dir = mkdtempSync(tmpdir() + '/cab-')
  const proc = spawn('google-chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
  process.on('exit', () => proc.kill()) // también si el generador falla
  while (!existsSync(dir + '/DevToolsActivePort')) await new Promise(r => setTimeout(r, 50))
  await new Promise(r => setTimeout(r, 100))
  const port = readFileSync(dir + '/DevToolsActivePort', 'utf8').split('\n')[0]
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r })
  let id = 0; const wait = new Map()
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)(d); wait.delete(d.id) } }
  const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, d => d.error ? no(new Error(method + ' ' + d.error.message)) : ok(d.result)); ws.send(JSON.stringify({ id, method, params })) })
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false })
  const evalJs = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value }
  return {
    evalJs,
    html: async h => evalJs(`document.open();document.write(${JSON.stringify(h)});document.close();document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))).then(()=>1)`),
    png: async file => writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
    close: () => { ws.close(); proc.once('exit', () => rmSync(dir, { recursive: true, force: true, maxRetries: 5 })); proc.kill() },
  }
}

// Fotogramas con duración → GIF con paleta única; sin tramado salvo que haya fotografías.
export const gif = (dir, list, out, { colors = 128, dither = 'none', poster = false } = {}) => {
  const end = list.at(-1); if (poster) list = [{ file: end.file, ms: 1000 }, ...list.slice(0, -1), { file: end.file, ms: 1400 }]
  const txt = list.map(f => `file '${f.file}'\nduration ${(f.ms / 1000).toFixed(3)}`).join('\n') + `\nfile '${list.at(-1).file}'\n`
  writeFileSync(dir + '/list.txt', txt)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', dir + '/list.txt', '-filter_complex',
    `split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=full[p];[b][p]paletteuse=dither=${dither}:diff_mode=rectangle`, '-fps_mode', 'vfr', out])
}
export const fresh = d => { rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); return d }
