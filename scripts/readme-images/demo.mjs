// GIF de Cabina: node demo.mjs <en|es>. Lo lanza build.sh.
import { browser, get, tree, cells, CSS, FONTS, S, gif, fresh } from './lib.mjs'
const lang = process.argv[2], es = lang === 'es'
const T = es ? {
  prompt: 'Pon un límite de intentos a /login y cúbrelo con tests',
  plan: 'Primero reviso el login con dos agentes en paralelo.', found: 'No hay límite en ninguna ruta. Creo uno por IP y cuenta.',
  a1: 'Mapear el login', a2: 'Buscar límites ya hechos', add: 'líneas', fail: '✗ 1 falló · el contador se reinicia a los 60 s', pass: '✓ 42 tests en verde',
  fix: 'La ventana se comparaba en segundos. La paso a ms.', done: ['Listo. /login admite 5 intentos por minuto, por IP y cuenta;', 'el sexto devuelve 429 con Retry-After. 42 tests en verde.'],
  work: 'Trabajando…', hint: '? atajos', head: { usage: 'CONSUMO', cost: 'COSTE', agents: 'AGENTES', files: 'ARCHIVOS', log: 'REGISTRO' },
  cap: { idle: 'Un panel junto al chat que se actualiza solo', agents: 'Cada subagente, con sus tokens y su tiempo, en vivo', files: 'Los archivos que toca Claude y las líneas que escribe',
    usage: '◆ marca un ritmo constante; ▲ avisa antes de quedarte sin límite', log: 'Los fallos quedan en el registro', done: '♪ Una campanilla cuando Claude lo ha terminado todo' },
} : {
  prompt: 'Add rate limiting to /login and cover it with tests',
  plan: "I'll map the auth flow first, with two agents in parallel.", found: 'No route is limited yet. Adding one per IP and account.',
  a1: 'Map the auth flow', a2: 'Find rate-limit code', add: 'lines', fail: '✗ 1 failed · counter resets after 60s', pass: '✓ 42 tests passed',
  fix: 'The window was compared in seconds. Switching to ms.', done: ['Done. /login allows 5 attempts a minute per IP and account;', 'the sixth gets a 429 with Retry-After. 42 tests pass.'],
  work: 'Working…', hint: '? for shortcuts', head: { usage: 'USAGE', cost: 'COST', agents: 'AGENTS', files: 'FILES', log: 'LOG' },
  cap: { idle: 'A pane beside the chat that keeps itself up to date', agents: 'Every subagent with its tokens and time, live', files: 'The files Claude touches and the lines it writes',
    usage: '◆ marks an even pace; ▲ warns before you run out', log: 'Failures land in the log', done: '♪ A chime once Claude has finished everything' },
}
const c = (color, s, b) => `<span style="color:${color}${b ? ';font-weight:700' : ''}">${cells(s)}</span>`
const G = '#4eba65', D = '#8f8f94', W = '#e8e8ea', R = '#ff6b80', O = '#d97757'
const say = s => `<p>${c(W, '● ' + s)}</p>`
const tool = (name, arg, res, color = G, rc = D) => `<p>${c(color, '● ')}${c(W, name, 1)}${c(W, `(${arg})`)}</p>${res ? `<p>${c(D, '  ⎿  ')}${c(rc, res)}</p>` : ''}`
const diff = (rows) => rows.map(([k, n, s]) => `<p style="background:${k === '+' ? '#1d3a26' : k === '-' ? '#43232a' : 'none'};margin-left:45px">${c(D, String(n).padStart(3) + ' ')}${c(W, k + ' ' + s)}</p>`).join('')
const gap = '<p>&nbsp;</p>'
// Lo que se ve en la conversación al llegar a cada fotograma, en orden.
const ORDER = ['idle', 'ask', 'agents', 'read', 'edit1', 'edit1b', 'edit2', 'edit2b', 'edit3', 'edit3b', 'test1', 'fail', 'fix', 'fixb', 'test2', 'pass', 'done']
const chat = (id, i) => {
  const at = k => ORDER.indexOf(id) >= ORDER.indexOf(k), o = []
  if (!at('ask')) return ''
  o.push(`<p style="background:#2f2f35">${c(D, '❯ ')}${c(W, T.prompt)}</p>`, gap)
  if (at('agents')) {
    const d1 = at('read') || i >= 9, d2 = at('read') || i >= 6
    o.push(say(T.plan), gap, tool('Explore', T.a1, d1 ? 'Done (3 tool uses · 61k tokens · 20s)' : 'Running…', d1 ? G : O), tool('Explore', T.a2, d2 ? 'Done (2 tool uses · 36k tokens · 14s)' : 'Running…', d2 ? G : O), gap)
  }
  if (at('read')) o.push(tool('Read', 'src/auth/session.ts', '118 ' + T.add), gap)
  if (at('edit1')) o.push(say(T.found), gap, tool('Write', 'src/auth/limiter.ts', at('edit1b') ? `+64 ${T.add}` : '', at('edit1b') ? G : O))
  if (at('edit1b')) o.push(diff([['+', 12, 'export const limiter = createLimiter({'], ['+', 13, '  windowMs: 60_000, max: 5,'], ['+', 14, '  key: r => `${r.ip}:${r.body.email}`,'], ['+', 15, '})']]), gap)
  if (at('edit2')) o.push(tool('Edit', 'src/routes/login.ts', at('edit2b') ? '+9 −2' : '', at('edit2b') ? G : O))
  if (at('edit2b')) o.push(diff([['-', 21, "router.post('/login', login)"], ['+', 21, "router.post('/login', limiter, login)"]]), gap)
  if (at('edit3')) o.push(tool('Write', 'tests/limiter.test.ts', at('edit3b') ? `+58 ${T.add}` : '', at('edit3b') ? G : O), gap)
  if (at('test1')) o.push(tool('Bash', 'npm test', at('fail') ? T.fail : 'Running…', at('fail') ? R : O, at('fail') ? R : D), gap)
  if (at('fix')) o.push(say(T.fix), gap, tool('Edit', 'src/auth/limiter.ts', at('fixb') ? '+3 −1' : '', at('fixb') ? G : O), gap)
  if (at('test2')) o.push(tool('Bash', 'npm test', at('pass') ? T.pass : 'Running…', at('pass') ? G : O, at('pass') ? G : D), gap)
  if (at('done')) o.push(say(T.done[0]), `<p>${c(W, '  ' + T.done[1])}</p>`, gap)
  return o.join('')
}
const CAP = { idle: 'idle', ask: 'idle', agents: 'agents', read: 'files', edit1: 'files', edit1b: 'files', edit2: 'files', edit2b: 'files', edit3: 'files', edit3b: 'files', test1: 'usage', fail: 'log', fix: 'log', fixb: 'log', test2: 'usage', pass: 'usage', done: 'done' }
const W_ = 1132, H = 962
export const shell = (left, right, title, cap = '') => `<div class="win"><div class="bar"><u style="background:#ff5f57"></u><u style="background:#febc2e"></u><u style="background:#28c840"></u><s>${title}</s></div>
<div class="body term"><div class="left">${left}</div><div class="right">${right}</div></div></div><div class="cap">${cap}</div>`
export const SHELL = `body{width:${W_}px;height:${H}px;background:#101014;padding:14px 16px 0;position:relative}
.win{background:#1b1b1f;border-radius:12px;overflow:hidden;border:1px solid #34343c}.bar{height:34px;background:#26262b;display:flex;align-items:center;gap:8px;padding:0 14px;position:relative}
.bar u{width:12px;height:12px;border-radius:50%}.bar s{position:absolute;inset:0;text-align:center;line-height:34px;text-decoration:none;color:#8f8f94;font:13px/34px B6}
.body{display:flex;height:848px}.left{flex:1;padding:14px 14px 12px;display:flex;flex-direction:column;min-width:0}.left p{white-space:pre;height:20px}
.log{flex:1;overflow:hidden;display:flex;flex-direction:column}.log>*{flex-shrink:0}
.ask{border-top:1px solid #4a4a52;border-bottom:1px solid #4a4a52;padding:5px 0;margin-top:8px}.right{width:479px;flex-shrink:0;padding:14px;border-left:1px solid #34343c}
.cap{height:62px;display:flex;align-items:center;justify-content:center;font:700 21px B6;color:#f1efe9}.cap em{color:#d97757;font-style:normal;margin-right:10px}
.hi{position:absolute;border:2px solid #d97757;border-radius:8px;pointer-events:none}`
const page = (id, i, f, typed) => {
  const busy = !['idle', 'done'].includes(id), body = chat(id, i), secs = busy ? Math.max(1, Math.round((f.n ?? 0))) : 0
  const spin = '✻✽✶✳'[i % 4]
  const ask = `<div class="ask"><p>${c(D, '❯ ')}${typed === undefined ? '' : c(W, typed)}<span style="background:#e8e8ea">${cells(' ')}</span></p></div>`
  const left = `<div class="log">${body}${busy ? `<p>${c(O, `${spin} ${T.work}`)}</p>` : ''}</div>${ask}<p style="margin-top:4px">${c(D, '  ' + T.hint)}</p>`
  const cap = T.cap[CAP[id]]
  return shell(left, tree(f.tree), 'claude · ~/dev/shop-api', cap.replace(/^([◆♪])/, '<em>$1</em>'))
}
const b = await browser(W_, H)
await b.html(`<style>${FONTS}${CSS}${SHELL}</style><div id="x"></div>`)
const dir = fresh(`${S}/fr-${lang}`), list = []
const snap = async (html, ms, hi) => {
  await b.evalJs(`(()=>{x.innerHTML=${JSON.stringify(html)};const lg=x.querySelector(".log");lg.scrollTop=1e6;const hi=${JSON.stringify(hi ?? null)};if(!hi)return;
    const t=[...document.querySelectorAll('.right .t')].find(e=>e.textContent.startsWith(hi+' ─')||e.textContent===hi);if(!t)return;
    const r=t.closest('.b').getBoundingClientRect(),d=document.createElement('div');d.className='hi';d.style.cssText='left:'+(r.x-8)+'px;top:'+(r.y-5)+'px;width:'+(r.width+16)+'px;height:'+(r.height+10)+'px';x.append(d)})()`)
  const file = `${dir}/${String(list.length).padStart(3, '0')}.png`; await b.png(file); list.push({ file, ms })
}
const fs = get(`demo-${lang}`), seen = {}
const HI = { agents: T.head.agents, files: T.head.files, usage: T.head.usage, log: T.head.log }
for (const f of fs) {
  const i = seen[f.id] = (seen[f.id] ?? -1) + 1
  if (f.id === 'idle') {
    await snap(page('idle', 0, f), 800)
    for (let k = 6; k < T.prompt.length; k += 7) await snap(page('idle', 0, f, T.prompt.slice(0, k)), 80)
    await snap(page('idle', 0, f, T.prompt), 400)
  } else await snap(page(f.id, i, f), f.ms, HI[CAP[f.id]])
}
b.close()
gif(dir, list, `${S}/out/demo-${lang}.gif`, { colors: 96, poster: true })
console.log(lang, list.length, 'frames', list.reduce((a, f) => a + f.ms, 0) / 1000, 's')
