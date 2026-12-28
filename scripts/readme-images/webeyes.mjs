// Portada, esquema y GIF de webeyes: node webeyes.mjs <en|es>. Lo lanza build.sh.
import { browser, cells, CSS, FONTS, S, WEBEYES, gif, fresh } from './lib.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const lang = process.argv[2], es = lang === 'es'
const C = S + '/wecache/' + readdirSync(S + '/wecache')[0] + '/'
const uri = (f, t = 'jpeg') => `data:image/${t};base64,` + readFileSync(f).toString('base64')
const icon = uri(WEBEYES + '/.claude-plugin/icon.png', 'png')
const fr = t => uri(`${C}frame_${t.toFixed(2).padStart(9, '0')}_768.jpg`)
const mmss = t => `00:${String(Math.floor(t)).padStart(2, '0')}`
const A = [2.6, 7.8, 13, 18.2, 23.4, 28.6, 33.8, 39, 44.2, 49.4], Z = [33.81, 35.44, 37.06, 38.69, 40.31, 41.94, 43.56, 45.19]
const LINES = [['00:11', 'What brings you to the land of the gatekeepers?'], ['00:14', "I'm searching for someone, known for as long as I can remember."]]
const T = es ? {
  h: 'Claude Code ya<br>puede ver vídeos', p: 'YouTube, TikTok, Instagram y más de 1000 webs:<br>lo que se dice, con su minuto, y lo que se ve.', credit: 'Fotogramas: Sintel, © Blender Foundation, CC BY 3.0',
  head: 'Lo que recibe Claude', tr: 'Transcripción', fr: 'Fotogramas', q: 'Mira más de cerca el plano del dragón', again: 'del 33 al 46 s · en caché', run: 'Viendo el vídeo…',
  a: ['Tráiler de 52 s de Sintel, la película abierta de Blender.', '', '  00:07  Una chica embozada cruza una ventisca.', '  00:11  Un anciano, en su cabaña: «¿Qué te trae a la', '         tierra de los guardianes?»', '  00:14  Ella, en primer plano: «Busco a alguien».', '  00:18  Un callejón, un incendio, un dragón y el desierto.', '  00:44  Título y, a los 00:49, créditos.'],
  b: ['A los 00:33 el dragón pasa justo encima y una mano con', 'guante se alza hacia él. A los 00:35 el plano se funde con', 'el desierto: una figura sola entre dunas. El título', 'aparece a los 00:40.'],
  cap: ['Pega un enlace', 'Lo que se dice, con su minuto', 'Fotogramas de todo el vídeo', 'Claude responde citando el momento exacto', 'Pide un tramo y se acerca, sin volver a descargar'],
  flow: [['Un enlace', 'YouTube, TikTok,\nInstagram, X, Twitch…'], ['yt-dlp', 'Descarga hasta 720p,\nen caché 7 días'], ['Subtítulos o Whisper', 'Los de la plataforma; si no\nhay, se transcribe en tu equipo'], ['ffmpeg', 'De 1 a 40 fotogramas,\nde todo el vídeo o de un tramo'], ['Claude', 'Lee la transcripción, ve los\nfotogramas y te responde']], local: 'En tu equipo',
} : {
  h: 'Let Claude Code<br>watch videos', p: 'YouTube, TikTok, Instagram and 1000+ sites:<br>what is said, with timestamps, and what is shown.', credit: 'Frames: Sintel, © Blender Foundation, CC BY 3.0',
  head: 'What Claude receives', tr: 'Transcript', fr: 'Frames', q: 'Look closer at the dragon shot', again: '33 to 46 s · cached', run: 'Watching…',
  a: ["A 52-second trailer for Sintel, Blender's open movie.", '', '  00:07  A hooded girl crosses a snowstorm.', '  00:11  An old man, in his hut: “What brings you to the', '         land of the gatekeepers?”', "  00:14  She answers in close-up: “I'm searching for", '         someone.”', '  00:18  An alley, a fire, a dragon, then the desert.', '  00:44  Title, with credits at 00:49.'],
  b: ['At 00:33 the dragon passes right overhead and a gloved', 'hand reaches up to it. At 00:35 the shot dissolves into', 'the desert: a lone figure among the dunes. The title', 'fades in at 00:40.'],
  cap: ['Paste a link', 'What is said, with timestamps', 'Frames from across the whole video', 'Claude answers and cites the exact moment', 'Ask about a section and it zooms in, no second download'],
  flow: [['A link', 'YouTube, TikTok,\nInstagram, X, Twitch…'], ['yt-dlp', 'Downloads up to 720p,\ncached for 7 days'], ['Subtitles or Whisper', "The platform's own; if none,\ntranscribed on your machine"], ['ffmpeg', '1 to 40 frames, from the\nwhole video or a section'], ['Claude', 'Reads the transcript, sees\nthe frames and answers']], local: 'On your machine',
}
const BASE = `<style>${FONTS}${CSS}body{font-family:B6;color:#f1efe9;background:#22212e}p{white-space:pre;height:20px}
.f{position:relative;border-radius:6px;overflow:hidden;background:#000}.f img{display:block;width:100%}.f b{position:absolute;left:6px;bottom:5px;font:12px/18px JB;background:#000c;color:#fff;padding:0 6px;border-radius:4px}</style>`
const frame = t => `<div class="f"><img src="${fr(t)}"><b>${mmss(t)}</b></div>`

// Portada
const hero = async () => {
  const b = await browser(1280, 640, 2)
  const f = t => `<div class="f" style="width:290px"><img src="${fr(t)}"><b style="font-size:14px;line-height:22px">${mmss(t)}</b></div>`
  const q = ([t, s]) => `<div style="width:290px;background:#1b1b26;border:1px solid #45435c;border-radius:6px;padding:14px 16px;font:15px/22px JB;color:#e8e8ea"><span style="color:#e58a68">[${t}]</span> ${s}</div>`
  await b.html(`${BASE}<div style="width:1280px;height:640px;overflow:hidden;position:relative">
    <div style="position:absolute;left:64px;top:52px;display:flex;align-items:center;gap:16px"><img src="${icon}" width="60" height="60"><span style="font:700 31px B6">webeyes</span></div>
    <div style="position:absolute;left:64px;top:200px;font:700 62px/70px B6;letter-spacing:-.8px">${T.h}</div>
    <div style="position:absolute;left:64px;top:368px;font:400 21px/32px B6;color:#c9c7d8">${T.p}</div>
    <div style="position:absolute;left:64px;bottom:34px;font:400 14px B6;color:#8d8ba3">${T.credit}</div>
    <div style="position:absolute;right:44px;top:-46px;display:flex;gap:16px"><div style="display:flex;flex-direction:column;gap:16px">${f(2.6)}${f(7.8)}${q(LINES[0])}${f(13)}${f(23.4)}${f(39)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:-50px">${f(39)}${f(28.6)}${f(33.8)}${q(LINES[1])}${f(14.5)}${f(19.5)}</div></div></div>`)
  await b.png(`${S}/out/weraw-${lang}.png`); b.close()
  execFileSync('convert', [`${S}/out/weraw-${lang}.png`, '-resize', '1920x', '-quality', '88', `${S}/out/we-hero-${lang}.jpg`])
}
// Cómo funciona
const flow = async () => {
  const b = await browser(1280, 400, 2)
  const box = (i, x, y, w, hot) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:112px;background:${hot ? '#d97757' : '#2e2d3e'};border:1px solid ${hot ? '#d97757' : '#504e68'};border-radius:12px;padding:16px 18px;color:${hot ? '#1c1117' : '#f1efe9'}"><b style="font-size:20px;display:block;margin-bottom:7px">${T.flow[i][0]}</b><span style="font-size:15.5px;line-height:22px;display:block;white-space:pre;color:${hot ? '#1c1117' : '#c9c7d8'}">${T.flow[i][1]}</span></div>`
  await b.html(`${BASE}<div style="position:relative;width:1280px;height:400px"><div style="position:absolute;left:274px;top:24px;width:680px;height:352px;border:1.5px dashed #66647f;border-radius:18px"></div><div style="position:absolute;left:300px;top:40px;font:700 16px B6;color:#a9a7bd">${T.local}</div>
   <svg style="position:absolute;inset:0" width="1280" height="400" fill="none" stroke="#d97757" stroke-width="2.5"><defs><marker id="m" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#d97757" stroke="none"/></marker></defs>
   <g marker-end="url(#m)"><path d="M244 206H298"/><path d="M522 190C566 190 560 132 612 132"/><path d="M522 222C566 222 560 288 612 288"/><path d="M932 132C985 132 975 190 1002 190"/><path d="M932 288C985 288 975 222 1002 222"/></g></svg>
   ${box(0, 34, 150, 210)}${box(1, 302, 150, 220)}${box(2, 616, 76, 316)}${box(3, 616, 232, 316)}${box(4, 1006, 150, 240, true)}</div>`)
  await b.png(`${S}/out/raw-f-${lang}.png`); b.close()
  execFileSync('convert', [`${S}/out/raw-f-${lang}.png`, '-dither', 'None', '-colors', '128', `${S}/out/we-flow-${lang}.png`])
}
// Demostración: la salida es la de una ejecución real sobre el tráiler de Sintel.
const demo = async () => {
  const W = 1132, H = 822, c = (col, s, b) => `<span style="color:${col}${b ? ';font-weight:700' : ''}">${cells(s)}</span>`
  const D = '#8f8f94', w = '#e8e8ea', O = '#d97757', G = '#4eba65', gap = '<p></p>'
  const URL_ = 'https://www.youtube.com/watch?v=HOfdboHvshg', CMD = '/webeyes:watch ' + URL_
  const css = `<style>body{background:#101014;width:${W}px;height:${H}px;padding:14px 16px 0}.win{background:#1b1b1f;border:1px solid #34343c;border-radius:12px;overflow:hidden;width:610px;flex-shrink:0}.bar{height:34px;background:#26262b;display:flex;align-items:center;gap:8px;padding:0 14px}.bar u{width:12px;height:12px;border-radius:50%}
   .chat{height:690px;padding:14px;display:flex;flex-direction:column}.log{flex:1;overflow:hidden}.ask{border-top:1px solid #4a4a52;border-bottom:1px solid #4a4a52;padding:5px 0}
   .got{flex:1;background:#22212e;border:1px solid #403e55;border-radius:12px;padding:16px 18px;height:726px;overflow:hidden}.h{font:700 15px B6;color:#e58a68;margin:14px 0 8px}
   .cap{height:66px;display:flex;align-items:center;justify-content:center;font:700 22px B6}</style>`
  const b = await browser(W, H)
  await b.html(BASE + css + '<div id="x"></div>')
  const dir = fresh(`${S}/fr-we-${lang}`), list = []
  const st = { typed: '', cmd: 0, tool: 0, meta: 0, lines: 0, n: 0, a: 0, q: 0, tool2: 0, z: 0, b: 0, cap: 0, spin: 0, ask: '' }
  const say = (rows, k) => rows.slice(0, k).map((r, i) => `<p>${c(w, i ? '  ' : '● ')}${r.startsWith('  00:') ? c(O, r.slice(0, 7)) + c(w, r.slice(7)) : c(w, r)}</p>`).join('') + (k ? gap : '')
  const shot = async (ms, o = {}) => {
    Object.assign(st, o)
    const busy = (st.cmd && !st.a) || (st.q && !st.b)
    const L = [st.cmd ? `<p style="background:#2f2f35">${c(D, '❯ ')}${c(w, CMD)}</p>${gap}` : '',
      st.tool ? `<p>${c(st.meta ? G : O, '● ')}${c(w, 'webeyes - watch_video', 1)}${c(w, ' (MCP)(frames: 10)')}</p>` + (st.meta ? `<p>${c(D, '  ⎿  # "Sintel" Trailer, Durian Open Movie Project')}</p><p>${c(D, '     Author: Blender | Duration: 00:52 | …')}</p>` : '') + gap : '',
      say(T.a, st.a), st.q ? `<p style="background:#2f2f35">${c(D, '❯ ')}${c(w, T.q)}</p>${gap}` : '',
      st.tool2 ? `<p>${c(st.z ? G : O, '● ')}${c(w, 'webeyes - watch_video', 1)}${c(w, ' (MCP)(start: 33, end: 46, frames: 8)')}</p>${gap}` : '', say(T.b, st.b),
      busy ? `<p>${c(O, '✻✽✶✳'[st.spin++ % 4] + ' ' + T.run)}</p>` : ''].join('')
    const zoom = st.z > 0, F = zoom ? Z.slice(0, st.z) : A.slice(0, st.n)
    const R = `<div style="font:700 20px B6">${T.head}</div>${st.meta ? `<div style="font:400 15px/22px B6;color:#c9c7d8;margin-top:6px">“Sintel” Trailer · Blender · 00:52</div>` : ''}
      ${st.lines ? `<div class="h">${T.tr}</div>` + LINES.slice(0, st.lines).map(([t, s]) => `<div style="font:14px/21px JB;color:#e8e8ea;margin-bottom:6px"><span style="color:#e58a68">[${t}]</span> ${s}</div>`).join('') : ''}
      ${F.length ? `<div class="h">${T.fr}${zoom ? ` <span style="font-weight:400;color:#c9c7d8">${T.again}</span>` : ''}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${F.map(frame).join('')}</div>` : ''}`
    await b.evalJs(`(()=>{x.innerHTML=${JSON.stringify(`<div style="display:flex;gap:14px"><div class="win"><div class="bar"><u style="background:#ff5f57"></u><u style="background:#febc2e"></u><u style="background:#28c840"></u></div><div class="chat term"><div class="log">${L}</div><div class="ask"><p>${c(D, '❯ ')}${c(w, st.ask)}<span style="background:#e8e8ea">${cells(' ')}</span></p></div></div></div><div class="got">${R}</div></div><div class="cap">${T.cap[st.cap]}</div>`)};x.querySelector('.log').scrollTop=1e6;return Promise.all([...document.images].map(i=>i.decode()))})()`)
    const file = `${dir}/${String(list.length).padStart(3, '0')}.png`; await b.png(file); list.push({ file, ms })
  }
  await shot(600)
  for (const k of [9, 15, CMD.length]) await shot(k === CMD.length ? 700 : 160, { ask: CMD.slice(0, k) })
  await shot(300, { ask: '', cmd: 1 }); await shot(300, { tool: 1 }); for (let i = 0; i < 3; i++) await shot(240)
  await shot(500, { meta: 1 }); await shot(900, { lines: 1, cap: 1 }); await shot(1100, { lines: 2 })
  for (let i = 1; i <= 10; i++) await shot(i === 10 ? 900 : 200, { n: i, cap: 2 })
  for (let i = 1; i <= T.a.length; i++) await shot(i === T.a.length ? 3000 : 220, { a: i, cap: 3 })
  for (const k of [10, 20, T.q.length]) await shot(k === T.q.length ? 600 : 160, { ask: T.q.slice(0, k), cap: 4 })
  await shot(300, { ask: '', q: 1 }); await shot(500, { tool2: 1 })
  for (let i = 1; i <= 8; i++) await shot(i === 8 ? 900 : 180, { z: i })
  for (let i = 1; i <= 4; i++) await shot(i === 4 ? 4000 : 260, { b: i })
  b.close(); gif(dir, list, `${S}/out/we-demo-${lang}.gif`, { colors: 256, dither: 'bayer:bayer_scale=4', poster: true })
  console.log('we', lang, list.length, list.reduce((a, f) => a + f.ms, 0) / 1000 + 's')
}
await Promise.all([hero(), flow(), demo()])
