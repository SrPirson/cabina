// Portada, panel comentado, vista reducida y GIF de temas de Cabina. Lo lanza build.sh.
import { browser, get, tree, cells, CSS, FONTS, S, CABINA, gif, fresh } from './lib.mjs'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const icon = 'data:image/png;base64,' + readFileSync(CABINA + '/.claude-plugin/icon.png').toString('base64')
const PANE = 'background:#1b1b1f;border:1px solid #3a3a48;border-radius:12px;padding:16px 14px;width:480px'
const pane = (tag, st = '') => `<div class="term" style="${PANE};${st}">${tree(get(tag)[0].tree)}</div>`
const BASE = `<style>${FONTS}${CSS}body{font-family:B6;color:#f1efe9;background:#1f1e2c}</style>`
const small = (src, out, colors = 256) => execFileSync('convert', [src, '-dither', 'None', '-colors', String(colors), '-define', 'png:compression-level=9', out])
const X = {
  en: { h: 'See everything your<br>Claude Code session<br>is doing', p: 'Context, plan limits, cost, agents, files and git,<br>in a pane beside the chat.', g: ['Context', '5 hours', '7 days'],
    note: [['Header', 'The model, its effort and the tool running right now, with a timer.'], ['USAGE', 'How full the context is and how close your limits are. ┃ autocompact, ◆ even pace, ▲ runs out early.'], ['COST', 'This session, today and the last 7 days, with spend per hour and tokens.'], ['ACTIVITY', 'Time, prompts and the tools used most, with their failures.'], ['AGENTS', 'Every subagent: tokens, output and time, while it runs and after.'], ['TREND', 'Context and cost, turn by turn.'], ['FILES', 'What was edited and how many lines Claude wrote.'], ['LOG', 'The latest edits, failures, denials and agents.'], ['PROJECT', 'Folder, branch, account and what is still uncommitted.']] },
  es: { h: 'Todo lo que hace tu<br>sesión de Claude Code,<br>a la vista', p: 'Contexto, límites del plan, coste, agentes, archivos<br>y git, en un panel junto al chat.', g: ['Contexto', '5 horas', '7 días'],
    note: [['Header', 'El modelo, su esfuerzo y la herramienta en marcha, con cronómetro.'], ['CONSUMO', 'Lo lleno que va el contexto y lo cerca que estás del límite. ┃ autocompactado, ◆ ritmo constante, ▲ se agota antes.'], ['COSTE', 'Esta sesión, hoy y los últimos 7 días, con el gasto por hora y los tokens.'], ['ACTIVIDAD', 'Tiempo, prompts y las herramientas más usadas, con sus fallos.'], ['AGENTES', 'Cada subagente: tokens, salida y tiempo, mientras corre y después.'], ['TENDENCIA', 'Contexto y coste, turno a turno.'], ['ARCHIVOS', 'Lo que se ha editado y las líneas que ha escrito Claude.'], ['REGISTRO', 'Últimas ediciones, fallos, denegaciones y agentes.'], ['PROYECTO', 'Carpeta, rama, cuenta y lo que falta por commitear.']] },
}
const b = await browser(1280, 640, 2)
for (const lang of ['en', 'es']) {
  const t = X[lang]
  const bar = (label, pct, color, ahead, mark) => `<div style="display:flex;align-items:center;gap:18px"><div style="position:relative;width:520px;height:20px;background:#3b3a4e;border-radius:0 10px 10px 0">
    <div style="position:absolute;inset:0 auto 0 0;width:${ahead}%;background:${color};opacity:.38;border-radius:0 10px 10px 0"></div><div style="position:absolute;inset:0 auto 0 0;width:${pct}%;background:${color};border-radius:0 10px 10px 0"></div>
    ${mark ? `<div style="position:absolute;left:${mark}%;top:4px;width:12px;height:12px;background:#fff;transform:rotate(45deg)"></div>` : ''}</div>
    <div style="font:700 19px B6;width:52px">${pct}%</div><div style="font:400 17px B6;color:#a9a7bd">${label}</div></div>`
  await b.html(`${BASE}<div style="width:1280px;height:640px;overflow:hidden;position:relative;background:#1f1e2c">
    <div style="position:absolute;left:64px;top:52px;display:flex;align-items:center;gap:16px"><img src="${icon}" width="60" height="60"><span style="font:700 31px B6">Cabina</span></div>
    <div style="position:absolute;left:64px;top:146px;font:700 52px/60px B6;letter-spacing:-.6px">${t.h}</div>
    <div style="position:absolute;left:64px;top:350px;font:400 21px/31px B6;color:#c9c7d8">${t.p}</div>
    <div style="position:absolute;left:0;top:466px;display:flex;flex-direction:column;gap:18px">${bar(t.g[0], 42, '#41b955', 42)}${bar(t.g[1], 78, '#e3a42d', 100, 60)}${bar(t.g[2], 41, '#41b955', 76, 53)}</div>
    <div style="position:absolute;right:56px;top:40px;box-shadow:0 24px 70px #0b0a14">${pane(`full-${lang}`)}</div></div>`)
  await b.png(`${S}/out/raw.png`); small(`${S}/out/raw.png`, `${S}/out/hero-${lang}.png`)
}
b.close()
const c = await browser(1280, 1022, 2)
for (const lang of ['en', 'es']) {
  const t = X[lang]
  await c.html(`${BASE}<div style="width:1280px;height:1022px;position:relative"><div id="p" style="position:absolute;left:400px;top:34px">${pane(`full-${lang}`)}</div><div id="n"></div></div>`)
  // Cada nota, a la altura de su apartado, alternando lados; las que chocan bajan.
  await c.evalJs(`(()=>{const N=${JSON.stringify(t.note)},low=[0,0],P=p.firstChild.getBoundingClientRect();N.forEach(([k,txt],i)=>{
    const el=i===0?p.querySelector('.b .b'):[...p.querySelectorAll('.t')].find(e=>e.textContent.startsWith(k+' ')).closest('.b');
    const r=el.getBoundingClientRect(),s=i%2,y=r.top+10,d=document.createElement('div');
    d.style.cssText='position:absolute;width:290px;font:400 17px/25px B6;color:#d6d4e2;text-align:'+(s?'left':'right')+';'+(s?'left:950px':'left:40px');
    const title=i===0?${JSON.stringify(lang === 'es' ? 'Cabecera' : 'Header')}:k[0]+k.slice(1).toLowerCase();
    d.innerHTML='<b style="color:#e58a68;font-size:19px;display:block">'+title+'</b>'+txt;n.append(d);
    const top=Math.max(low[s],y-13);d.style.top=top+'px';low[s]=top+d.offsetHeight+18;
    const l=document.createElement('div');l.style.cssText='position:absolute;height:2px;background:#d97757;top:'+(y-1)+'px;'+(s?'left:'+(P.right-8)+'px;width:'+(950-12-P.right+8)+'px':'left:342px;width:'+(P.left-342+8)+'px');n.append(l)})})()`)
  await c.png(`${S}/out/raw2.png`); small(`${S}/out/raw2.png`, `${S}/out/anatomy-${lang}.png`)
}
c.close()
const d = await browser(1120, 502, 2)
for (const lang of ['en', 'es']) {
  const es = lang === 'es', g = (col, s, w) => `<span style="color:${col};${w ? 'font-weight:700' : ''}">${cells(s)}</span>`
  const ask = `<div style="border-top:1px solid #4a4a52;border-bottom:1px solid #4a4a52;padding:6px 0;margin-top:12px">${g('#8f8f94', '❯ ')}<span style="background:#e8e8ea">${cells(' ')}</span></div>`
  const work = `<div style="margin-bottom:16px">${g('#d97757', '● ')}${g('#e8e8ea', 'Bash', 1)}${g('#e8e8ea', '(npm test)')}</div>`
  const card = (title, body) => `<div style="font:700 19px B6;color:#e58a68;margin:0 0 10px 4px">${title}</div><div class="term" style="background:#1b1b1f;border:1px solid #3a3a48;border-radius:12px;padding:18px 22px;margin-bottom:24px">${body}</div>`
  await d.html(`${BASE}<div style="width:1120px;height:502px;padding:24px 28px">${card(es ? 'Vista reducida: un resumen encima del prompt' : 'Compact layout: a summary above the prompt', work + tree(get(`compact-${lang}`)[0].tree) + ask)}${
    card(es ? 'Con el panel cerrado: una línea bajo el prompt' : 'Pane closed: one line under the prompt', work + ask + `<div style="margin-top:8px">${g('#8f8f94', 'Cabina · ctx 42% · 5h 78% ▲ · $3.79')}</div>`)}</div>`)
  await d.png(`${S}/out/raw3.png`); small(`${S}/out/raw3.png`, `${S}/out/compact-${lang}.png`)
}
d.close()
const e = await browser(1040, 640), dir = fresh(S + '/fr-themes'), list = []
for (const id of ['tokyo-night', 'catppuccin', 'dracula', 'nord', 'gruvbox', 'github', 'solarized', 'colorblind', 'contrast', 'mono', 'classic']) {
  const half = m => `<div style="height:536px;overflow:hidden;border-radius:12px;border:1px solid ${m === 'dark' ? '#44435a' : '#8a89a0'}"><div class="term" style="width:484px">${tree(get(`theme-${id}-${m}`)[0].tree)}</div></div>`
  await e.html(`${BASE}<style>.term>.b{padding-top:14px!important;padding-left:26px!important;padding-right:26px!important}</style><div style="width:1040px;height:640px;padding:22px 23px"><div style="display:flex;gap:24px">${half('dark')}${half('light')}</div>
    <div class="term" style="text-align:center;margin-top:20px;font-size:21px;line-height:30px"><span style="color:#a9a7bd">/cabina theme </span><b style="color:#e58a68">${id}</b></div></div>`)
  const file = `${dir}/${id}.png`; await e.png(file); list.push({ file, ms: 1200 })
}
e.close(); gif(dir, list, S + '/out/themes.gif', { colors: 256 })
