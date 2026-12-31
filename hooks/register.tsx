import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { AgentStat, LogEntry, RateLimit, Snapshot, Strings } from '../types'
import { BUILT_IN, ENDONYM, fill, normalize, parseStrings, translatePrompt } from './i18n'
import { soundOf, soundPlayers, VOLUMES, wavOf } from './sounds'
import type { Sound } from './sounds'
import { span } from './span'
import { aheadOf, BACKGROUNDS, CHIP, isThemeId, NEUTRAL_BG, surfaceOf, THEME_IDS, themeName, themeOf, toneOf } from './themes'

const PANE = 'cabina'
const EMPTY: Snapshot = {
  model: '', ctxWindow: 0, limits: [], warned: [], compactions: 0, agents: [], crew: [], hooks: {}, cwd: '', now: 0,
  files: [], tools: {}, toolErr: {}, prompts: 0, ctxTrend: [], costTrend: [], tokIn: 0, tokOut: 0, tokCache: 0,
  byModel: {}, linesPlus: 0, linesMinus: 0, log: [],
}
// Lo que /clear vacía: lo de la sesión. Modelo, proyecto, límites e historial siguen.
const CLEARED: Partial<Snapshot> = {
  compactions: 0, agents: [], crew: [], hooks: {}, files: [], tools: {}, toolErr: {}, prompts: 0,
  ctxTrend: [], costTrend: [], tokIn: 0, tokOut: 0, tokCache: 0, byModel: {}, linesPlus: 0, linesMinus: 0, log: [],
  ctxTokens: undefined, ctxPercent: undefined, costUsd: undefined, startedAt: undefined, lastTurn: undefined,
  busySince: undefined, tool: undefined, turnCostStart: undefined, tokPerSec: undefined, compactArmed: undefined,
}
const snap = atom({ plugin: 'cabina', key: 'snap' } as const, EMPTY)
const text = atom({ plugin: 'cabina', key: 'text' } as const, BUILT_IN.en!)
const view = atom({ plugin: 'cabina', key: 'view' } as const, 'main' as 'main' | 'settings')
// Filas que la lista de agentes está subida desde el final; 0 sigue a los más recientes.
const crewBack = atom({ plugin: 'cabina', key: 'crewBack' } as const, 0)
const CREW_ROWS = 6
const LOG_ROWS = 5
// Con el panel encima del prompt (fuera de pantalla completa), un resumen de este alto.
const OPEN = { id: PANE, title: 'Cabina', rows: 8 }
// Segundos que el botón de compactar espera la confirmación.
const CONFIRM_MS = 5000

// "claude-opus-5-5[1m]" → "Opus 5.5 1M"; lo que no encaje se muestra tal cual.
export const prettyModel = (id: string) => {
  const m = /^claude-([a-z]+)-(\d{1,2})(?:-(\d{1,2})(?!\d))?/.exec(id)
  if (!m) return id
  const name = m[1]!.charAt(0).toUpperCase() + m[1]!.slice(1)
  return `${name} ${m[2]}${m[3] ? '.' + m[3] : ''}${/\[1m\]/i.test(id) ? ' 1M' : ''}`
}

// El esfuerzo que dejan puesto /effort y /model, según la fila que escriben; undefined si no lo cambian.
// ponytail: lee el texto en inglés de Claude Code porque ninguna API da el esfuerzo de la sesión; si cambia, lo corrige el siguiente turno.
export const effortSet = (row: string) => {
  const m = /^<local-command-stdout>(?:(?:Set effort level to|Effort level set to) (\w+)|Set model to .*`(\w+)` effort)/.exec(row)
  const effort = m?.[1] ?? m?.[2]
  return effort ? { effort, effortPin: row.includes('this session only') ? effort : undefined } : undefined
}

export const tokens = (n: number) =>
  n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : `${n}`

export { span }

// [3, 9, 1] → "▃█▁"; con `max`, escala absoluta (el contexto va de 0 a 100).
export const spark = (values: number[], max = Math.max(...values, 1e-9)) =>
  values.map(v => '▁▂▃▄▅▆▇█'[Math.min(7, Math.max(0, Math.round((v / max) * 7)))]).join('')

// Ruta relativa al directorio de la sesión, con barras normales.
export const relPath = (file: string, cwd: string) => {
  const f = file.replace(/\\/g, '/'), c = cwd.replace(/\\/g, '/').replace(/\/$/, '')
  return f.toLowerCase().startsWith(c.toLowerCase() + '/') ? f.slice(c.length + 1) : f
}

// "3 files changed, 120 insertions(+), 34 deletions(-)" → { plus: 120, minus: 34 }
export const shortstat = (out: string) => ({
  plus: Number(/(\d+) insertion/.exec(out)?.[1] ?? 0),
  minus: Number(/(\d+) deletion/.exec(out)?.[1] ?? 0),
})

// Cambia un subagente de la lista por id; si no está, nada.
const touchAgent = ($: EngineInterface, id: string, fn: (a: AgentStat) => AgentStat) =>
  bump($, s => ({ ...s, crew: s.crew.map(a => a.id === id ? fn(a) : a) }))

// Contexto de su última petición · salida sumada · tiempo (hasta ahora si sigue en curso).
export const agentUsage = (a: AgentStat, now: number) =>
  `${a.external ? '' : `${tokens(a.tokens)} · ↓ ${tokens(a.out)} · `}${span((a.endedAt ?? now) - a.startedAt)}`

// CLIs de otras IAs; se reconocen como orden de una línea de Bash, con ruta o sin ella.
const EXTERNAL_AI: Record<string, string> = { agy: 'Antigravity', gemini: 'Gemini', codex: 'Codex' }
// Solo cuenta si se le pregunta algo: --help, --version y demás no son trabajo de la IA.
const ASKS: Record<string, RegExp> = { agy: /\s(-p|--prompt|--print)(?=[\s=]|$)/, gemini: /\s(-p|--prompt)(?=[\s=]|$)/, codex: /^\s+exec\b/ }
export const externalAgent = (command: string) => {
  for (const m of command.matchAll(/(?:^|[;&|(\n]|\$\()\s*(?:[^\s;&|()]*\/)?(agy|gemini|codex)((?:\s[^;&|)\n]*)?)(?=$|[;&|)\n])/g)) {
    if (ASKS[m[1]!]!.test(m[2] ?? '')) return `${EXTERNAL_AI[m[1]!]} · ${m[1]}`
  }
  return undefined
}

// Una IA externa entra en Agentes mientras corre; al registro solo al terminar (en curso ya se ve en Agentes).
const startExternal = async ($: EngineInterface, id: string, desc: string) => {
  const stat: AgentStat = { id, type: 'external', desc, tokens: 0, out: 0, tools: 0, startedAt: await $.clock.now(), external: true }
  await bump($, s => ({ ...s, agents: [...s.agents, id], crew: [...s.crew, stat].slice(-50) }))
}
const endExternal = async ($: EngineInterface, id: string, desc: string, failed: boolean) => {
  const now = await $.clock.now()
  await bump($, s => ({ ...s, agents: s.agents.filter(a => a !== id) }))
  await touchAgent($, id, a => ({ ...a, endedAt: now, failed }))
  await say($, failed ? 'error' : 'done', desc)
}

const pushTrend = (list: number[], v: number) => [...list, v].slice(-30)

// Duración de las ventanas de límite que se conocen; el reinicio dice cuánto ha pasado.
const WINDOW_MS: Record<string, number> = { five_hour: 5 * 3_600_000, seven_day: 7 * 86_400_000 }

// Ritmo de un límite: dónde iría con un gasto uniforme (0-100) y, si al ritmo de ahora se acaba
// antes del reinicio, en cuánto; crítico si queda menos de una décima de la ventana.
// Sin ventana conocida, nada; en el primer 5 % de la ventana no se predice.
export const pace = (l: RateLimit, now: number) => {
  const win = WINDOW_MS[l.kind]
  const left = l.resetsAt ? Date.parse(l.resetsAt) - now : NaN
  if (!win || !(left > 0) || left > win) return undefined
  const gone = win - left
  const runsOutIn = l.percentUsed > 0 && l.percentUsed < 100 && gone >= win / 20
    ? ((100 - l.percentUsed) / l.percentUsed) * gone : undefined
  const soon = runsOutIn !== undefined && runsOutIn < left ? runsOutIn : undefined
  // Dónde acabará al reinicio si sigue al ritmo de ahora (0-100).
  const projected = l.percentUsed > 0 && gone >= win / 20 ? Math.min(100, (l.percentUsed * win) / gone) : undefined
  return { expected: (gone / win) * 100, projected, runsOutIn: soon, critical: soon !== undefined && soon < win / 10 }
}

// Pasado el reinicio la API no avisa hasta la siguiente respuesta: la ventana se abre de nuevo a 0 %.
// Sin ventana conocida, solo se quita la hora ya pasada.
export const rollLimit = (l: RateLimit, now: number): RateLimit => {
  const at = l.resetsAt ? Date.parse(l.resetsAt) : NaN
  if (!(at <= now)) return l
  const win = WINDOW_MS[l.kind]
  if (!win) return { ...l, resetsAt: undefined }
  return { ...l, percentUsed: 0, resetsAt: new Date(at + Math.ceil((now - at + 1) / win) * win).toISOString() }
}

// Líneas +/− de un Edit o Write: las de git si vienen; si no, las del parche (o el archivo entero si es nuevo).
export const patchStat = (result: unknown) => {
  const r = result as {
    gitDiff?: { additions: number; deletions: number }; structuredPatch?: { lines: string[] }[]; type?: string; content?: string
  } | undefined
  if (r?.gitDiff) return { plus: r.gitDiff.additions, minus: r.gitDiff.deletions }
  if (r?.type === 'create' && typeof r.content === 'string') return { plus: r.content.split('\n').length, minus: 0 }
  const lines = r?.structuredPatch?.flatMap(h => h.lines) ?? []
  return { plus: lines.filter(l => l.startsWith('+')).length, minus: lines.filter(l => l.startsWith('-')).length }
}

// Fecha local "2026-10-27": la clave del historial de coste.
export const dayKey = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Historial { día: usd } → coste de hoy y de los últimos 7 días (hoy incluido).
export const historyTotals = (h: Record<string, number>, now: number) => ({
  today: h[dayKey(now)] ?? 0,
  week: Array.from({ length: 7 }, (_, i) => h[dayKey(now - i * 86_400_000)] ?? 0).reduce((a, b) => a + b, 0),
})

// "opus" → "Opus"; el nombre corto de un modelo para listas apretadas.
const modelFamily = (id: string) => prettyModel(id).split(' ')[0]!

// Lo esencial en una línea, para la línea de estado con el panel cerrado.
const LIMIT_SHORT: Record<string, string> = { five_hour: '5h', seven_day: '7d', spend_limit: '$' }
export const statusText = (snap: Snapshot) => {
  const s = { ...snap, limits: snap.limits.map(l => rollLimit(l, snap.now)) }
  const parts = [
    s.ctxPercent !== undefined ? `ctx ${Math.round(s.ctxPercent)}%` : undefined,
    ...s.limits.map(l => `${LIMIT_SHORT[l.kind] ?? l.kind} ${Math.round(l.percentUsed)}%${pace(l, s.now)?.runsOutIn !== undefined ? ' ▲' : ''}`),
    s.costUsd !== undefined ? `$${s.costUsd.toFixed(2)}` : undefined,
  ].filter(Boolean)
  return parts.length ? `Cabina · ${parts.join(' · ')}` : undefined
}

export const shortPath = (p: string) => {
  const parts = p.split(/[\\/]+/).filter(Boolean)
  return parts.length > 2 ? `…/${parts.slice(-2).join('/')}` : p
}

// Idioma: tabla propia si la hay; si no, una traducción del modelo guardada en $.store; si falla, inglés.
const resolveStrings = async ($: EngineInterface, setting: string): Promise<Strings> => {
  let lang = setting.trim()
  if (!lang || lang.toLowerCase() === 'auto') {
    const v = await $.settings.read({ key: 'language' }).catch(() => undefined)
    lang = typeof v === 'string' && v.trim() ? v : 'en'
  }
  const code = normalize(lang)
  const built = BUILT_IN[code]
  if (built) return built
  const key = `i18n:v5:${code}`
  const cached = parseStrings(JSON.stringify((await $.store.get(key)) ?? null))
  if (cached) return cached
  const r = await $.model.complete({ model: 'haiku', prompt: translatePrompt(lang), maxTokens: 2000 })
  const got = r.isAnswered ? parseStrings(r.text) : undefined
  if (!got) return BUILT_IN.en!
  await $.store.set(key, got)
  return got
}

// El panel es decorativo: si una escritura falla, la sesión sigue igual.
// Un estado guardado por una versión anterior puede no traer los campos nuevos: se rellenan con EMPTY.
const readSnap = async ($: EngineInterface): Promise<Snapshot> => ({ ...EMPTY, ...(await read($, snap)) })
const bump = ($: EngineInterface, fn: (s: Snapshot) => Snapshot) =>
  update($, snap, s => fn({ ...EMPTY, ...s })).catch(() => undefined)
const patch = ($: EngineInterface, p: Partial<Snapshot>) => bump($, s => ({ ...s, ...p }))
// La cuenta en uso, de la primera fuente que la dé:
// 1. $.session.identity(): el motor, solo a un mod que instalan los ajustes gestionados.
// 2. Con show_account, el login que Claude Code guarda en .claude.json: CLAUDE_CONFIG_DIR, la carpeta de usuario
//    (HOME, USERPROFILE) y el .claude/.config.json de versiones antiguas.
// Si ninguna responde, se queda lo que dio el bloque userEmail de prompt.context (hook aparte).
const ACCOUNT_FILES = [['CLAUDE_CONFIG_DIR', '.claude.json'], ['HOME', '.claude.json'], ['USERPROFILE', '.claude.json'], ['HOME', '.claude/.config.json'], ['USERPROFILE', '.claude/.config.json']] as const
const PLANS: Record<string, string> = { claude_pro: 'Pro', claude_max: 'Max', claude_team: 'Team', claude_enterprise: 'Enterprise' }
// "Team · BNT"; la organización personal ("ana@x.com's Organization") no aporta nada y no se muestra.
export const planLabel = (orgType?: unknown, orgName?: unknown) => [
  typeof orgType === 'string' ? PLANS[orgType] : undefined,
  typeof orgName === 'string' && orgName && !orgName.includes('@') && !/'s organi[sz]ation$/i.test(orgName) ? orgName : undefined,
].filter(Boolean).join(' · ') || undefined
type Account = { email: string; plan?: string }
async function accountFromFile($: EngineInterface, variable: string, file: string): Promise<Account | undefined> {
  const dir = variable === 'CLAUDE_CONFIG_DIR' ? await $.env.get('CLAUDE_CONFIG_DIR') : variable === 'HOME' ? await $.env.get('HOME') : await $.env.get('USERPROFILE')
  if (!dir) return undefined
  const o = (JSON.parse(await $.fs.read(`${dir}/${file}`)) as { oauthAccount?: Record<string, unknown> }).oauthAccount
  return typeof o?.emailAddress === 'string' && o.emailAddress ? { email: o.emailAddress, plan: planLabel(o.organizationType, o.organizationName) } : undefined
}
async function readAccount($: EngineInterface, fromFile: boolean) {
  let found: Account | undefined
  try {
    const id = await $.session.identity()
    if (id.email) found = { email: id.email, plan: planLabel(id.organizationType) }
  } catch { /* sin esa fuente: la siguiente */ }
  if (!found && fromFile) {
    for (const [variable, file] of ACCOUNT_FILES) {
      found = await accountFromFile($, variable, file).catch(() => undefined)
      if (found) break
    }
  }
  if (!found) return
  // Otra cuenta que la de la última vez (en esta sesión o en otra): un aviso, para no trabajar en la que no es.
  const last = await $.store.get('lastAccount').catch(() => undefined)
  if (typeof last === 'string' && last !== found.email) void $.ui.toast(fill((await read($, text)).switched, found.email))
  if (last !== found.email) await $.store.set('lastAccount', found.email).catch(() => undefined)
  const changed = (await readSnap($)).account !== found.email
  await patch($, { account: found.email, accountPlan: found.plan })
  if (changed) await addHistory($, 0)
}

const say = async ($: EngineInterface, kind: LogEntry['kind'], line: string) => {
  const at = await $.clock.now()
  await bump($, s => ({ ...s, log: [...s.log, { at, kind, text: line }].slice(-30) }))
}

// Suma el coste de un turno al día de hoy en $.store (compartido entre sesiones) y deja hoy y la semana en el panel.
// ponytail: leer y escribir no es atómico; dos sesiones que acaban turno a la vez pueden perder uno. Un ledger por sesión si importa.
// Suma usd al día de hoy y olvida lo de hace más de 30 días.
const addDay = (h: Record<string, number>, now: number, usd: number) => {
  h[dayKey(now)] = (h[dayKey(now)] ?? 0) + usd
  const oldest = dayKey(now - 30 * 86_400_000)
  for (const k of Object.keys(h)) if (k < oldest) delete h[k]
}
// Historial de todas las sesiones ('history') y, aparte, por cuenta ('historyByAccount').
const addHistory = async ($: EngineInterface, usd: number) => {
  const now = await $.clock.now()
  const account = (await readSnap($)).account
  const h = { ...((await $.store.get('history').catch(() => undefined)) as Record<string, number> | undefined) }
  const all = { ...((await $.store.get('historyByAccount').catch(() => undefined)) as Record<string, Record<string, number>> | undefined) }
  const mine = { ...(account ? all[account] : undefined) }
  if (usd > 0) {
    addDay(h, now, usd)
    await $.store.set('history', h).catch(() => undefined)
    if (account) {
      addDay(mine, now, usd)
      await $.store.set('historyByAccount', { ...all, [account]: mine }).catch(() => undefined)
    }
  }
  const acc = account ? historyTotals(mine, now) : undefined
  await patch($, { ...historyTotals(h, now), accToday: acc?.today, accWeek: acc?.week })
}

// Con el panel cerrado, lo esencial en la línea de estado bajo el prompt; abierto, nada (ya se ve).
const refreshStatus = async ($: EngineInterface, isOn: boolean) => {
  if (!isOn) return
  // isPlaced: abierto sin pedirlo en una terminal estrecha, el panel queda en espera sin dibujarse.
  const shown = (await $.ui.panes().catch(() => [])).some(p => p.id === PANE && p.isShown && p.isPlaced)
  $.ui.status(shown ? undefined : statusText(await readSnap($)))
}

// Primer clic: arma el botón; el segundo, antes de CONFIRM_MS, compacta. /compact espera al final del turno.
const pressCompact = async ($: EngineInterface) => {
  const now = await $.clock.now()
  const armed = (await readSnap($)).compactArmed
  if (armed === undefined || now - armed > CONFIRM_MS) {
    await patch($, { compactArmed: now, now })
    $.clock.after(CONFIRM_MS, () => void bump($, s => s.compactArmed === now ? { ...s, compactArmed: undefined } : s))
    return
  }
  await patch($, { compactArmed: undefined })
  await $.command.run({ command: 'compact', args: '' } as never)
    .catch(err => $.ui.toast(`Cabina: ${err instanceof Error ? err.message : String(err)}`))
}

const refreshUsage = async ($: EngineInterface) => {
  // El desglose «summary» es local y gratis: de él sale dónde salta el autocompactado.
  const u = await $.session.usage({ breakdown: 'summary' })
  const b = u.context.breakdown
  // Recién compactado no hay cifra hasta la siguiente respuesta: vale la estimación local del desglose.
  const est = u.context.tokens === undefined && b && u.context.window ? b.totalTokens : undefined
  // Con una lectura ya fechada (propia o de otra sesión), la de aquí no es más nueva: los límites no se tocan.
  const known = (await readSnap($)).limitsAt !== undefined
  await patch($, {
    autoCompactAt: b?.isAutoCompactEnabled ? b.autoCompactThreshold : undefined,
    ctxTokens: u.context.tokens ?? est,
    ctxWindow: u.context.window,
    ctxPercent: u.context.percent ?? (est === undefined ? undefined : Math.min(100, (est / u.context.window) * 100)),
    ...(known ? {} : { limits: u.rateLimits }),
    costUsd: u.cost?.usd,
    startedAt: u.startedAt,
  })
  await syncLimits($)
  await warnLimits($)
  return u
}

// Los límites son de la cuenta, pero cada sesión solo los ve en sus propias respuestas: la lectura
// más reciente se deja en $.store (común a todas las sesiones) y la que esté por detrás la adopta.
type SharedLimits = { at: number; account?: string; limits: RateLimit[] }
const shareLimits = async ($: EngineInterface, limits: RateLimit[]) => {
  const at = await $.clock.now()
  await patch($, { limits, limitsAt: at })
  const account = (await readSnap($)).account
  if (limits.length) await $.store.set('limits', { at, account, limits } satisfies SharedLimits).catch(() => undefined)
}
// true si ha adoptado la lectura de otra sesión.
export const syncLimits = async ($: EngineInterface) => {
  const got = (await $.store.get('limits').catch(() => undefined)) as SharedLimits | undefined
  const s = await readSnap($)
  if (!got?.limits?.length || got.at <= (s.limitsAt ?? 0) || got.account !== s.account) return false
  await patch($, { limits: got.limits, limitsAt: got.at })
  return true
}

// Un límite crítico (o del 90 %) avisa fuera del panel, una vez por ventana: la clave es su hora de reinicio.
export const warnLimits = async ($: EngineInterface) => {
  const s = await readSnap($)
  const now = await $.clock.now()
  const t = await read($, text)
  const label: Record<string, string> = { five_hour: t.h5, seven_day: t.d7, spend_limit: t.spend }
  for (const l of s.limits.map(x => rollLimit(x, now))) {
    const p = pace(l, now)
    if (!p?.critical && l.percentUsed < 90) continue
    // Redondeada a la hora: la API puede mover el reinicio unos segundos entre respuestas.
    const key = `${l.kind}@${l.resetsAt ? Math.round(Date.parse(l.resetsAt) / 3_600_000) : ''}`
    if (s.warned.includes(key)) continue
    await bump($, x => ({ ...x, warned: [...x.warned, key].slice(-10) }))
    const msg = `▲ ${label[l.kind] ?? l.kind} ${Math.round(l.percentUsed)}%`
      + (p?.runsOutIn !== undefined ? ` · ${fill(t.runsOut, span(p.runsOutIn))}` : '')
    const sent = await $.ui.notify(msg).catch(() => undefined)
    if (!sent?.isSent) $.ui.toast(`Cabina · ${msg}`)
  }
}

const openSettings = async ($: EngineInterface) => {
  await update($, view, () => 'settings')
  await $.ui.open({ ...OPEN, focus: true })
}

// Guarda un campo de userConfig como lo haría /config; el motor recarga el mod con el valor nuevo.
// Devuelve el motivo si no se pudo guardar.
const save = async ($: EngineInterface, field: string, value: string | boolean): Promise<string | undefined> => {
  const row = (await $.config.list()).find(r => new RegExp(`^cabina(@[^.]*)?\\.${field}$`).test(r.key))
  if (!row) return `cabina.${field}: not in /config`
  const r = await $.config.set({ key: row.key, value })
  return 'deny' in r && r.deny ? r.deny : undefined
}
const saveOrToast = async ($: EngineInterface, field: string, value: string | boolean) => {
  const deny = await save($, field, value)
  if (deny) void $.ui.toast(deny)
}
// "10", "7,5" o vacío (sin presupuesto); otra cosa no se guarda y se explica qué va.
async function saveBudget($: EngineInterface, input: string, hint: string) {
  const v = input.trim().replace(/^\$/, '').replace(',', '.')
  const n = Number(v)
  if (v && !(n > 0)) return void $.ui.toast(hint)
  await saveOrToast($, 'daily_budget', v ? String(n) : '')
}

// "es", "English", "swahili" → los dos campos de userConfig.
const saveLanguage = async ($: EngineInterface, input: string) => {
  const code = normalize(input)
  if (code === 'auto' || BUILT_IN[code]) return save($, 'language', code)
  return (await save($, 'customLanguage', input.trim())) ?? save($, 'language', 'custom')
}

const git = async ($: EngineInterface, cwd: string, args: string[]) => {
  try {
    const r = await $.process.run(['git', ...args], { cwd, timeoutMs: 3000 })
    return r.exitCode === 0 ? r.stdout : undefined
  } catch {
    return undefined
  }
}

// Rama y cambios sin commitear; fuera de un repositorio, nada.
const gitInfo = async ($: EngineInterface, cwd: string): Promise<Partial<Snapshot>> => {
  const status = await git($, cwd, ['status', '--porcelain'])
  if (status === undefined) return { branch: undefined, git: undefined }
  const branch = (await git($, cwd, ['branch', '--show-current']))?.trim() || undefined
  const changed = status.split('\n').filter(Boolean).length
  return { branch, git: { changed, ...shortstat((await git($, cwd, ['diff', 'HEAD', '--shortstat'])) ?? '') } }
}

// "1.0.10" > "1.0.9": compara número a número; lo que no sea número cuenta como 0.
export const isNewer = (latest: string, current: string) => {
  const a = latest.split('.').map(Number), b = current.split('.').map(Number)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0)
    if (d) return d > 0
  }
  return false
}

const MANIFEST_URL = 'https://raw.githubusercontent.com/SrPirson/cabina/main/.claude-plugin/plugin.json'
const versionOf = (json: string) => {
  const v = (JSON.parse(json) as { version?: unknown }).version
  return typeof v === 'string' ? v : undefined
}

// Versión instalada y la publicada en GitHub; sin red, solo la instalada.
const checkVersion = async ($: EngineInterface) => {
  const version = await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`).then(versionOf).catch(() => undefined)
  const r = await $.http.fetch(MANIFEST_URL).catch(() => undefined)
  const latest = r?.ok ? (() => { try { return versionOf(r.text) } catch { return undefined } })() : undefined
  await patch($, { version, latest, updating: undefined })
}

// "cabina@<marketplace>" si se instaló desde un marketplace; con --plugin-dir (@inline) no hay nada que actualizar.
const installedId = async ($: EngineInterface) => {
  const key = (await $.config.list()).find(r => /^cabina@[^.]+\.theme$/.test(r.key))?.key
  const id = key?.slice(0, -'.theme'.length)
  return id && !id.endsWith('@inline') ? id : undefined
}

// Lo mismo que "Update" del README; el motor aplica la versión nueva al reiniciar.
const runUpdate = async ($: EngineInterface) => {
  const s = await readSnap($)
  const id = await installedId($)
  if (!id || s.updating) return
  await patch($, { updating: 'running' })
  const run = (args: string[]) => $.process.run(['claude', 'plugin', ...args], { timeoutMs: 120_000 })
  try {
    const m = await run(['marketplace', 'update', id.split('@')[1]!])
    const r = m.exitCode === 0 ? await run(['update', id]) : m
    if (r.exitCode !== 0) throw new Error((r.stderr || r.stdout).trim().split('\n').pop())
    await patch($, { updating: 'done' })
    void $.ui.toast(fill((await read($, text)).updated, s.latest ?? ''))
  } catch (err) {
    await patch($, { updating: undefined })
    void $.ui.toast(`Cabina: ${err instanceof Error ? err.message : String(err)}`)
  }
}

// Entre el final de un agente y el turno que despierta hay un instante en reposo: solo cuenta si dura.
export const ALERT_SETTLE = 1500

// Suena `sound` (volume de 0 a 1). Si nada puede sonar (p. ej. por SSH), la notificación de la terminal con `notice`.
const playSound = async ($: EngineInterface, sound: Sound, volume: number, notice: string) => {
  const platform = (await $.session.info().catch(() => undefined))?.platform
  const base64 = btoa(Array.from(wavOf(sound, volume), b => String.fromCharCode(b)).join(''))
  if (platform !== 'macos') {
    // Los reproductores piden un archivo: va a la carpeta de datos del plugin, uno por sonido y volumen.
    const wav = `${(await $.process.hookEnv()).CLAUDE_PLUGIN_DATA}/${sound}-${Math.round(volume * 100)}.wav`
    await $.fs.write(wav, { base64 })
    const winWav = platform === 'wsl'
      ? (await $.process.run(['wslpath', '-w', wav]).catch(() => undefined))?.stdout.trim() || wav : wav
    for (const argv of soundPlayers(platform, wav, winWav)) {
      const r = await $.process.run(argv, { timeoutMs: 10_000 }).catch(() => undefined)
      if (r?.exitCode === 0) return
    }
  }
  const played = await $.audio.play({ base64, mime: 'audio/wav' }).then(() => true).catch(() => false)
  if (!played || platform !== 'macos') await $.ui.notify(notice).catch(() => undefined)
}

// Un hook se ve en verde mientras corre y unos segundos después: los de settings suelen durar milisegundos.
export const HOOK_GLOW = 5000

export const register: Register = (on, options) => {
  // Eventos con hooks en settings.json (todas las fuentes, la del proyecto incluida); se relee al dibujar.
  let configured = new Set<string>()
  // Con un plugin gestionado que se salta los classic.* de Cabina, el seguimiento en vivo se apaga solo
  // (track_hooks en /config): queda lo que los hooks escriben en la conversación, al bloquear o añadir contexto.
  const trackHooks = options.track_hooks !== false
  const seenPre = new Set<string>()
  let misses = 0
  const langOption = String(options.language ?? 'auto')
  const customLanguage = String(options.customLanguage ?? '')
  const setting = langOption === 'custom' ? customLanguage || 'auto' : langOption
  const themeId = String(options.theme ?? 'classic')
  const background = String(options.background ?? 'auto')
  // Apartados que el usuario quiere ver (userConfig show_<id>, todos por defecto).
  const SECTION_IDS = ['usage', 'cost', 'activity', 'agents', 'hooks', 'trend', 'files', 'log', 'project'] as const
  const visible = Object.fromEntries(SECTION_IDS.map(id => [id, options[`show_${id}`] !== false])) as
    Record<(typeof SECTION_IDS)[number], boolean>
  const surface = surfaceOf(themeId, background)
  // Presupuesto diario en dólares; vacío o 0, sin presupuesto.
  const budget = Number(String(options.daily_budget ?? '').replace(',', '.')) || 0
  // Vista reducida: sin panel al empezar; su resumen va en la franja encima del prompt, y sobra la línea de estado.
  const compact = options.layout === 'compact'
  const statusLine = !compact && options.status_line !== false
  const showAccount = options.show_account !== false
  const alerts = { alert_done: soundOf(options.alert_done ?? 'chime'), alert_waiting: soundOf(options.alert_waiting) }
  const alertVolume = String(options.alert_volume ?? '40')
  const alertUnfocused = options.alert_unfocused === true
  // Con `claude -p` o el SDK no hay nadie delante de la terminal a quien avisar.
  let interactive = false
  // Ha trabajado desde el último aviso: cerrar un diálogo también acaba en reposo, y eso no se avisa.
  let worked = false
  let alertTimer: { cancel: () => void } | undefined
  let lastMode: string | undefined

  on('session.start', async ($, e, next) => {
    interactive = e.isInteractive
    void checkVersion($).catch(() => undefined)
    const known = BUILT_IN[normalize(setting)]
    await $.command.register({ name: 'cabina', description: (known ?? BUILT_IN.en!).describe, argumentHint: '[close | config | theme <…> | language <…> | background <…> | help]' })
    void resolveStrings($, setting)
      .then(t => update($, text, () => t))
      .catch(() => undefined)
    const cwd = await $.session.cwd()
    configured = new Set(Object.keys((await $.settings.read({ key: 'hooks' }).catch(() => undefined)) ?? {}))
    const claudeTheme = await $.settings.read({ key: 'theme' }).catch(() => undefined)
    await patch($, { cwd, ...(await gitInfo($, cwd)), prompts: await $.session.turns(), termLight: typeof claudeTheme === 'string' && claudeTheme.startsWith('light'), now: await $.clock.now() })
    await refreshUsage($)
    void readAccount($, showAccount).catch(() => undefined)
    // Estado de una versión anterior: lo que se cuenta distinto se empieza de cero.
    // 2: la caché y los modelos se cuentan desde la 1.1.0; con los tokens de antes, el acierto saldría casi a 0.
    if ((await readSnap($)).schema !== 2) {
      await patch($, { schema: 2, ctxTrend: [], costTrend: [], lastTurn: undefined, turnCostStart: undefined, tokIn: 0, tokOut: 0, tokCache: 0, byModel: {} })
    }

    // Reloj: los cronómetros avanzan solos en terminal y escritorio (elapsed.tsx); el panel se redibuja
    // cada segundo solo si un hook está encendido o hay una superficie sin Client (VS Code, móvil). Si no, cada 30 s.
    let tick = 0
    $.clock.every(1000, async () => {
      tick++
      const s = await readSnap($)
      const running = s.busySince !== undefined || s.crew.some(a => a.endedAt === undefined)
      const hooksLive = Object.values(s.hooks).some(h => h.busy || s.now - h.at < 60_000)
      const noClient = running && (await $.session.surfaces().catch(() => [])).some(x => x === 'vscode' || x === 'mobile')
      const now = await $.clock.now()
      // Al pasar un reinicio, la ventana nueva se ve en el acto y no al siguiente redibujo.
      const reset = s.limits.some(l => { const at = Date.parse(l.resetsAt ?? ''); return at > s.now && at <= now })
      if (hooksLive || noClient || reset || tick % 30 === 0) await patch($, { now })
      if (reset) await refreshStatus($, statusLine)
      // Ensanchar la terminal coloca el panel sin ningún evento: la línea de estado se revisa cada 5 s.
      if (tick % 5 === 0) {
        // Otra sesión de la misma cuenta puede haber gastado: sus límites se ven aquí en ≤ 5 s.
        if (await syncLimits($)) { await patch($, { now }); await warnLimits($) }
        await refreshStatus($, statusLine)
      }
    })
    void addHistory($, 0)
    // Guardar la vista recarga el mod con el panel aún abierto: al entrar en reducida se cierra aquí.
    const prevLayout = (await readSnap($)).layout
    await patch($, { layout: compact ? 'compact' : 'panel' })
    if (compact) {
      if (prevLayout !== 'compact') await $.ui.close({ id: PANE }).catch(() => undefined)
      $.ui.status(undefined)
    } else void $.ui.open(OPEN).then(() => refreshStatus($, statusLine)).catch(() => undefined)

    return next(e)
  })

  on('command.run', { command: 'cabina' }, async ($, e) => {
    const t = await read($, text)
    const [sub = '', ...rest] = e.args.trim().split(/\s+/)
    const arg = rest.join(' ')
    if (/^(config|settings|setup|ajustes|configurar)$/i.test(sub)) {
      await openSettings($)
      return { text: `Cabina · ${t.settings}` }
    }
    if (/^(close|closed|hide|cerrar|ocultar|fechar|fermer|schließen|chiudi)$/i.test(sub)) {
      await $.ui.close({ id: PANE })
      await refreshStatus($, statusLine)
      return { text: t.closed }
    }
    if (/^(theme|tema|thème|thema)$/i.test(sub) && arg) {
      const id = arg.toLowerCase().replace(/-light$/, '')
      if (!isThemeId(id)) return { text: `${t.theme}: ${THEME_IDS.join(', ')}` }
      return { text: (await save($, 'theme', id)) ?? `${t.theme}: ${themeName(t, id)}` }
    }
    if (/^(background|bg|fondo|fond|fundo|hintergrund|sfondo)$/i.test(sub) && arg) {
      const word = arg.toLowerCase()
      const mode = /^(dark|oscuro|escuro|sombre|dunkel|scuro)$/.test(word) ? 'dark'
        : /^(light|claro|clair|hell|chiaro)$/.test(word) ? 'light' : 'auto'
      return { text: (await save($, 'background', mode)) ?? `${t.background}: ${mode}` }
    }
    if (/^(language|lang|idioma|langue|sprache|lingua)$/i.test(sub) && arg) {
      return { text: (await saveLanguage($, arg)) ?? `${t.language}: ${arg}` }
    }
    if (sub) {
      return {
        text: [
          '/cabina                  Cabina',
          `/cabina close            ✕ ${t.close}`,
          `/cabina config           ⚙ ${t.settings}`,
          `/cabina theme <…>        ${t.theme}: ${THEME_IDS.join(', ')}`,
          `/cabina language <…>     ${t.language}: auto, ${Object.keys(ENDONYM).join(', ')}, swahili…`,
          `/cabina background <…>   ${t.background}: ${BACKGROUNDS.join(', ')}`,
        ].join('\n'),
      }
    }
    await $.ui.open(OPEN)
    await refreshStatus($, statusLine)
    return { text: (await read($, text)).opened }
  })

  on('session.measure', async ($, e, next) => {
    await patch($, {
      ctxTokens: e.context.tokens,
      ctxWindow: e.context.window,
      ctxPercent: e.context.percent,
      costUsd: e.cost?.usd,
    })
    await shareLimits($, e.rateLimits)
    await warnLimits($)
    await refreshStatus($, statusLine)
    return next(e)
  })

  // En una terminal de menos de 144 columnas, el panel que se abre al empezar espera sin dibujarse.
  // Reabierto con el prompt de la persona detrás, cuenta como pedido y se coloca. Si lo cerró, no está en panes().
  on('prompt.submit', async ($, e, next) => {
    const p = (await $.ui.panes().catch(() => [])).find(x => x.id === PANE)
    if (p && !p.isPlaced) await $.ui.open(OPEN).then(() => refreshStatus($, statusLine)).catch(() => undefined)
    // Un /login a otra cuenta se ve en el siguiente prompt.
    await readAccount($, showAccount).catch(() => undefined)
    return next(e)
  })

  // La cuenta en uso: el motor la pasa en el bloque userEmail del contexto ($.session.identity() solo responde a mods gestionados).
  // Se vuelve a calcular tras /clear y al compactar, así que un cambio de cuenta con /login se ve entonces.
  on('prompt.context', async ($, e, next) => {
    const account = e.blocks.find(b => b.name === 'userEmail')?.text.match(/[^\s@]+@[^\s@]+\.[^\s@.]+/)?.[0]
    await patch($, { account })
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId !== undefined) {
      const id = e.agentId
      const now = await $.clock.now()
      await bump($, s => ({ ...s, agents: s.agents.includes(id) ? s.agents : [...s.agents, id] }))
      if ((await readSnap($)).crew.some(a => a.id === id)) {
        await touchAgent($, id, a => ({ ...a, endedAt: undefined }))
      } else {
        const info = (await $.agent.list().catch(() => [])).find(a => a.id === id)
        const stat: AgentStat = {
          id, type: info?.type ?? 'agent', desc: info?.description ?? '', parentId: info?.parentId,
          tokens: 0, out: 0, tools: 0, startedAt: now,
        }
        await bump($, s => ({ ...s, crew: [...s.crew.filter(a => a.id !== id), stat].slice(-50) }))
        await say($, 'agent', stat.desc || stat.type)
      }
    } else {
      // Tras interrumpir con un mensaje en cola, la sesión sigue en busy y session.state no lo repite.
      worked = true
      // En el estado y no en una variable: una recarga del mod a mitad de turno no lo pierde.
      const turnCostStart = (await readSnap($)).costUsd ?? 0
      await patch($, { turnCostStart, busySince: await $.clock.now(), now: await $.clock.now() })
    }
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    const isMain = e.agentId === undefined
    if (isMain) {
      await patch($, { model: e.model, effort: e.effort === undefined ? undefined : String(e.effort) })
    }
    // Velocidad del hilo principal: salida entre el primer trozo que no es del motor y el final.
    let firstAt: number | undefined
    const stream = next(e)
    for await (const c of stream) {
      if (isMain && firstAt === undefined && c.kind !== 'engine') firstAt = await $.clock.now()
      yield c
    }
    const r = await stream.result
    const u = r.usage
    if (u) {
      // Total de la sesión: cada petición, del hilo principal y de los agentes.
      const input = u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens
      const secs = firstAt === undefined ? 0 : ((await $.clock.now()) - firstAt) / 1000
      await bump($, s => ({
        ...s,
        tokIn: s.tokIn + input,
        tokOut: s.tokOut + u.output_tokens,
        tokCache: s.tokCache + u.cache_read_input_tokens,
        byModel: { ...s.byModel, [u.model]: (s.byModel[u.model] ?? 0) + input + u.output_tokens },
        // Con menos de medio segundo de salida la cifra no dice nada.
        ...(secs >= 0.5 ? { tokPerSec: u.output_tokens / secs } : {}),
      }))
      // Tokens como los cuenta Claude Code: el contexto de la última petición; la salida, sumada.
      if (e.agentId !== undefined) {
        await touchAgent($, e.agentId, a => ({ ...a, tokens: input + u.output_tokens, out: a.out + u.output_tokens }))
      }
    }
    return r
  })

  on('tool.call', async ($, e, next) => {
    const tool = 'tool' in e ? e.tool : undefined
    const isMain = e.agentId === undefined
    if (isMain) await patch($, { tool })
    // Otra IA lanzada por Bash: entra en Agentes mientras corre, como un subagente más.
    const extDesc = e.tool === 'Bash' ? externalAgent(e.command) : undefined
    const extId = `ext-${e.tool_use_id}`
    let extFailed = true
    if (extDesc) await startExternal($, extId, extDesc)
    try {
      const ran = await next(e)
      extFailed = ran.isError === true || ('deny' in ran && !!ran.deny)
      // Toda llamada que llega a ejecutarse pasa antes por classic.PreToolUse; si nunca nos llega, otro plugin
      // (p. ej. cc-plugin-sec-default) se salta los hooks clásicos de Cabina y el panel lo dice.
      // Tres seguidas, por si alguna llamada no lo dispara (las de $.tool.call de otro plugin).
      if (misses < 3 && !ran.isError && !('deny' in ran && ran.deny)) {
        misses = seenPre.delete(e.tool_use_id) ? 0 : misses + 1
        if (misses === 3) {
          await patch($, { bypassed: true })
          if (trackHooks) void save($, 'track_hooks', false)
        }
      }
      // Herramientas usadas (también por subagentes) y archivos que se escribieron bien.
      const file = 'file_path' in e && typeof e.file_path === 'string' ? e.file_path
        : 'notebook_path' in e && typeof e.notebook_path === 'string' ? e.notebook_path : undefined
      const isWrite = tool === 'Edit' || tool === 'Write' || tool === 'NotebookEdit'
      const deny = 'deny' in ran && ran.deny ? ran.deny : undefined
      const failed = deny !== undefined || ran.isError === true
      const wrote = isWrite && file !== undefined && !failed
      const lines = wrote ? patchStat(ran.result) : { plus: 0, minus: 0 }
      if (tool && e.agentId !== undefined) await touchAgent($, e.agentId, a => ({ ...a, tools: a.tools + 1 }))
      if (tool) {
        await bump($, s => ({
          ...s,
          tools: { ...s.tools, [tool]: (s.tools[tool] ?? 0) + 1 },
          toolErr: failed ? { ...s.toolErr, [tool]: (s.toolErr[tool] ?? 0) + 1 } : s.toolErr,
          files: wrote ? [file, ...s.files.filter(f => f !== file)].slice(0, 20) : s.files,
          linesPlus: s.linesPlus + lines.plus,
          linesMinus: s.linesMinus + lines.minus,
        }))
        if (wrote) await say($, 'edit', relPath(file, (await readSnap($)).cwd))
        else if (failed) {
          const why = (deny ?? ran.text ?? '').trim().split('\n')[0]!.slice(0, 80)
          await say($, deny !== undefined ? 'deny' : 'error', why ? `${tool} · ${why}` : tool)
        }
      }
      return ran
    } finally {
      if (isMain) await patch($, { tool: undefined })
      if (extDesc) await endExternal($, extId, extDesc, extFailed)
    }
  })

  on('turn.complete', async ($, e, next) => {
    const ran = await next(e)
    if (e.agentId !== undefined) {
      const id = e.agentId
      const now = await $.clock.now()
      // Un agente que acaba bien no es rojo: solo el que falla o se interrumpe.
      const failed = e.isAborted || e.reason === 'error'
      await bump($, s => ({ ...s, agents: s.agents.filter(a => a !== id) }))
      await touchAgent($, id, a => ({ ...a, endedAt: now, failed }))
      const a = (await readSnap($)).crew.find(x => x.id === id)
      if (a) await say($, failed ? 'error' : 'done', a.desc || a.type)
      return ran
    }
    // Interrumpido con Esc: la persona está delante, no hace falta avisar.
    if (e.isAborted) worked = false
    const u = await refreshUsage($)
    const s = await readSnap($)
    // Sin el comienzo del turno (no se vio su inicio) no hay coste que atribuirle: no se apunta.
    const turnCost = s.turnCostStart === undefined ? undefined : (u.cost?.usd ?? 0) - s.turnCostStart
    const more = { ...(await gitInfo($, s.cwd)), prompts: await $.session.turns() }
    await bump($, x => ({
      ...x,
      ...more,
      busySince: undefined,
      tool: undefined,
      turnCostStart: undefined,
      ...(turnCost === undefined ? {} : {
        lastTurn: { durationMs: e.durationMs, costUsd: turnCost, tokPerSec: x.tokPerSec },
        ctxTrend: pushTrend(x.ctxTrend, u.context.percent ?? 0),
        costTrend: pushTrend(x.costTrend, turnCost),
      }),
    }))
    if (turnCost !== undefined) await addHistory($, turnCost)
    await refreshStatus($, statusLine)
    return ran
  })

  // busy: hay un turno o un agente en segundo plano; waiting: espera a la persona; idle: no queda nada en marcha.
  on('session.state', async ($, e, next) => {
    alertTimer?.cancel()
    alertTimer = undefined
    if (e.status === 'busy') worked = true
    const isDone = e.status === 'idle'
    // Un diálogo («dialog open») lo ha abierto la propia persona.
    const sound = isDone ? alerts.alert_done : e.status === 'waiting' && e.waitingFor !== 'dialog open' ? alerts.alert_waiting : undefined
    if (sound && interactive) {
      alertTimer = $.clock.after(ALERT_SETTLE, () => void (async () => {
        if (isDone && !worked) return
        if (isDone) worked = false
        // Donde la terminal no dice si tiene el foco («unknown»), suena.
        if (alertUnfocused && (await $.state.get({ plugin: 'engine', key: 'focus' })).value === 'focused') return
        const t = await read($, text)
        await playSound($, sound, Number(alertVolume) / 100, isDone ? t.finished : t.needsYou)
      })().catch(() => undefined))
    }
    return next(e)
  })

  on('session.compact', async ($, e, next) => {
    const ran = await next(e)
    // precompute no instala nada y un skip deja la conversación como estaba: no son compactaciones.
    if (e.agentId === undefined && e.trigger !== 'precompute' && !ran?.skip) {
      await bump($, s => ({ ...s, compactions: s.compactions + 1 }))
      await say($, 'compact', '')
    }
    return ran
  })

  // Ya compactado: la barra de contexto se encoge hasta lo que queda, en ~0,5 s.
  on('classic.PostCompact', async ($, e, next) => {
    const ran = await next(e)
    const from = await readSnap($)
    const to = await refreshUsage($).then(() => readSnap($)).catch(() => undefined)
    if (!to || from.ctxTokens === undefined || to.ctxTokens === undefined || to.ctxTokens >= from.ctxTokens) return ran
    const frames = 12
    let i = 0
    await patch($, { ctxTokens: from.ctxTokens, ctxPercent: from.ctxPercent })
    const timer = $.clock.every(40, () => {
      i++
      if (i >= frames) timer.cancel()
      const k = 1 - (1 - i / frames) ** 3 // ease-out
      const lerp = (a: number, b: number) => (i >= frames ? b : a + (b - a) * k)
      void patch($, { ctxTokens: Math.round(lerp(from.ctxTokens!, to.ctxTokens!)), ctxPercent: lerp(from.ctxPercent ?? 0, to.ctxPercent ?? 0) })
    })
    return ran
  })

  // /clear empieza otra sesión en el mismo proceso: el panel también.
  on('session.end', async ($, e, next) => {
    const ran = await next(e)
    if (e.reason === 'clear') {
      await patch($, CLEARED)
      await refreshUsage($).catch(() => undefined)
    }
    return ran
  })

  // Los hooks de settings van debajo de los módulos en la cadena: lo que tarda next es lo que tardan ellos.
  on('classic.*', async ($, e, next) => {
    // Cualquier evento clásico trae el modo de permisos (plan, acceptEdits…); se apunta cuando cambia.
    const mode = 'permission_mode' in e && typeof e.permission_mode === 'string' ? e.permission_mode : undefined
    if (mode && mode !== lastMode) {
      lastMode = mode
      await patch($, { permissionMode: mode })
    }
    const event = next.event.slice('classic.'.length)
    if (event === 'PreToolUse' && 'tool_use_id' in e) {
      seenPre.add(e.tool_use_id)
      // Tras una recarga `misses` vuelve a 0, pero el aviso sigue en el estado.
      if (misses >= 3 || (await readSnap($)).bypassed) {
        misses = 0
        await patch($, { bypassed: false })
      }
    }
    if (!trackHooks) return next(e)
    if (!configured.has(event)) return next(e)
    const detail = 'tool' in e ? e.tool : 'tool_name' in e ? e.tool_name : undefined
    const mark = async (busy: boolean, blocked = false) => {
      const at = await $.clock.now()
      await bump($, s => ({ ...s, now: at, hooks: { ...s.hooks, [event]: { at, busy, blocked, detail } } }))
      if (blocked) await say($, 'hook', detail ? `${event} · ${detail}` : event)
    }
    await mark(true)
    try {
      const ran = await next(e)
      const r = ran as { block?: string; deny?: string } | undefined
      await mark(false, Boolean(r?.block || r?.deny))
      return ran
    } catch (err) {
      await mark(false)
      throw err
    }
  })

  // Lo que un hook de settings devuelve (un bloqueo, contexto) entra en la conversación con su evento.
  on('session.append', async ($, e, next) => {
    const ran = await next(e)
    // Un `!` de la persona: el motor apunta <bash-input> al lanzarlo y <bash-stdout>…<bash-stderr> al acabar.
    const text = e.message.content.map(b => (b.type === 'text' ? b.text : '')).join('').trim()
    // /effort y /model no abren turno, y lo elegido en su selector no llega a command.run: solo a la fila que guardan.
    if (e.door === 'command' && e.agentId === undefined && text.startsWith('<local-command-stdout>')) {
      const set = effortSet(text)
      // `now` redibuja el panel: el modelo nuevo se lee al dibujar y, si no, esperaría al siguiente tic.
      await patch($, { now: await $.clock.now(), ...(set && { model: await $.session.model(), ...set }) })
    }
    const bang = /^<bash-input>([\s\S]*)<\/bash-input>$/.exec(text)?.[1]
    const bangDesc = bang === undefined ? undefined : externalAgent(bang.trim())
    if (bangDesc) await startExternal($, `bang-${e.uuid}`, bangDesc)
    else if (text.startsWith('<bash-stdout>')) {
      const open = (await readSnap($)).crew.findLast(a => a.id.startsWith('bang-') && a.endedAt === undefined)
      // Sin código de salida en la línea: falla si solo hubo stderr.
      const out = /<bash-stdout>([\s\S]*?)<\/bash-stdout>/.exec(text)?.[1]?.trim()
      const err = /<bash-stderr>([\s\S]*?)<\/bash-stderr>/.exec(text)?.[1]?.trim()
      if (open) await endExternal($, open.id, open.desc, !out && !!err)
    }
    if (e.origin.kind === 'hook') {
      const event = e.origin.event
      const at = await $.clock.now()
      const blocked = /block|stop|error/i.test(e.message.name ?? '')
      await bump($, s => ({ ...s, now: at, hooks: { ...s.hooks, [event]: { at, busy: false, blocked, detail: s.hooks[event]?.detail } } }))
      // Con seguimiento en vivo, el bloqueo ya lo apuntó classic.*.
      if (blocked && !trackHooks) await say($, 'hook', event)
    }
    return ran
  })

  // La vista principal cabe siempre en el panel: la rueda mueve la lista de agentes cuando no caben.
  on('ui.scroll', { component: 'Pane', requestId: PANE }, async ($, e, next) => {
    const max = Math.max(0, (await readSnap($)).crew.length - CREW_ROWS)
    if (max === 0 || (await read($, view)) === 'settings') return next(e)
    await update($, crewBack, b => Math.min(max, Math.max(0, b - e.by))).catch(() => undefined)
    return {}
  })

  // El panel, y en vista reducida su resumen en la franja de encima del prompt, a cualquier anchura de terminal.
  on('ui.render', { component: ['Pane', 'AbovePrompt'] }, async ($, e, next) => {
    if (e.component === 'Pane' ? e.requestId !== PANE : !compact || e.props.hasSurvey) return next(e)
    // Ajustes: otra vista del mismo panel. Un segundo panel se abría como pestaña oculta.
    if (e.component === 'Pane' && (await read($, view)) === 'settings') {
      const ui = $.ui.resolve(e)
      const { Box, Text, Button } = ui
      const t = await read($, text)
      const languages = [
        { value: 'auto', label: t.auto },
        ...Object.entries(ENDONYM).map(([value, label]) => ({ value, label })),
        { value: 'custom', label: `${t.other}…` },
      ]
      const themes = THEME_IDS.map(id => ({ value: id, label: themeName(t, id) }))
      const snapMode = await readSnap($)
      const sectionName = { usage: t.secUsage, cost: t.secCost, activity: t.secActivity, agents: t.secAgents, hooks: t.secHooks, trend: t.secTrend, files: t.files, log: t.secLog, project: t.secProject }
      // Elegir un apartado lo muestra u oculta; la marca dice cómo está ahora.
      const sections = SECTION_IDS.map(id => ({ value: id, label: `${visible[id] ? '✓' : '○'} ${sectionName[id]}` }))
      const toggle = (id: string) => {
        if (id in visible) void saveOrToast($, `show_${id}`, !visible[id as keyof typeof visible])
      }
      // Opciones de /config que se encienden y apagan aquí, como los apartados.
      const flags = [
        { value: 'show_account', label: t.optAccount, on: showAccount },
        // En vista reducida no hay línea de estado: la franja ya lo enseña.
        ...(compact ? [] : [{ value: 'status_line', label: t.optStatus, on: statusLine }]),
        { value: 'track_hooks', label: t.optHooks, on: trackHooks },
        { value: 'alert_unfocused', label: t.optUnfocused, on: alertUnfocused },
      ].map(f => ({ ...f, label: `${f.on ? '✓' : '○'} ${f.label}` }))
      const flip = (field: string) => {
        const f = flags.find(x => x.value === field)
        if (f) void saveOrToast($, field, !f.on)
      }
      const layouts = [
        { value: 'panel', label: t.layoutPanel },
        { value: 'compact', label: t.layoutCompact },
      ]
      // Guardar recarga el mod: session.start cierra el panel (reducida) o lo abre (panel).
      const pickLayout = (value: string) => saveOrToast($, 'layout', value)
      const backgrounds = [
        { value: 'auto', label: t.bgAuto },
        { value: 'dark', label: t.bgDark },
        { value: 'light', label: t.bgLight },
      ]
      const sounds = [
        { value: 'off', label: t.soundOff },
        { value: 'chime', label: t.soundChime },
        { value: 'bell', label: t.soundBell },
        { value: 'doorbell', label: t.soundDoorbell },
        { value: 'ping', label: 'Ping' },
        { value: 'sonar', label: 'Sonar' },
        { value: 'gong', label: 'Gong' },
        { value: 'marimba', label: 'Marimba' },
        { value: 'harp', label: t.soundHarp },
        { value: 'drop', label: t.soundDrop },
        { value: 'knock', label: t.soundKnock },
        { value: 'retro', label: 'Retro' },
        { value: 'fanfare', label: t.soundFanfare },
      ]
      const volumes = VOLUMES.map(v => ({ value: v, label: `${v} %` }))
      const alertRows = [
        { field: 'alert_done', label: t.alertDone, options: sounds, value: alerts.alert_done ?? 'off' },
        { field: 'alert_waiting', label: t.alertWaiting, options: sounds, value: alerts.alert_waiting ?? 'off' },
        { field: 'alert_volume', label: t.volume, options: volumes, value: alertVolume },
      ]
      // Se oye al elegirlo, y después se guarda: guardar recarga el mod y cortaría el sonido.
      // El volumen se prueba con el sonido que haya puesto.
      const pickAlert = async (field: string, value: string) => {
        const isVolume = field === 'alert_volume'
        const sound = isVolume ? alerts.alert_done ?? alerts.alert_waiting ?? 'chime' : soundOf(value)
        if (sound) await playSound($, sound, Number(isVolume ? value : alertVolume) / 100, t.finished).catch(() => undefined)
        await saveOrToast($, field, value)
      }
      const swatch = (id: string) => {
        const th = themeOf(id, surface?.mode ?? (snapMode.termLight ? 'light' : 'dark'), surface !== undefined)
        return (
          <Text>
            <Text color={th.ok}>━━━</Text>
            <Text color={th.warn}>━━━</Text>
            <Text color={th.danger}>━━━</Text>
            <Text color={th.accent}>━━━</Text>
          </Text>
        )
      }

      // Terminal, escritorio y VS Code: listas que se recorren con ↑↓ y se eligen con Enter.
      // Móvil no tiene Select ni Input: una lista de botones, uno por fila.
      const body =
        'Select' in ui && e.surface !== 'mobile' ? (
          <Box flexDirection="column" gap={1}>
            <Text dimColor>{t.hint}</Text>
            <ui.Select key="language" label={t.language} options={languages} value={langOption} autoFocus
              onSelect={value => void saveOrToast($, 'language', value)} />
            {langOption === 'custom' && 'Input' in ui && (
              <ui.Input key="custom" label={t.other} placeholder={t.otherHint} value={customLanguage}
                autoFocus={customLanguage ? undefined : true}
                onSubmit={async value => {
                  const deny = await saveLanguage($, value.trim() || 'auto')
                  if (deny) void $.ui.toast(deny)
                }} />
            )}
            <ui.Select key="layout" label={t.layout} options={layouts} value={compact ? 'compact' : 'panel'}
              onSelect={value => void pickLayout(value)} />
            <ui.Select key="theme" label={t.theme} options={themes} value={themeId}
              onSelect={value => void saveOrToast($, 'theme', value)} />
            <ui.Select key="background" label={t.background} options={backgrounds} value={background}
              onSelect={value => void saveOrToast($, 'background', value)} />
            {alertRows.map(row => (
              <ui.Select key={row.field} label={row.label} options={row.options} value={row.value}
                onSelect={value => void pickAlert(row.field, value)} />
            ))}
            <ui.Select key="sections" label={t.sections} options={sections} onSelect={toggle} />
            <ui.Select key="options" label={t.options} options={flags} onSelect={flip} />
            {'Input' in ui && (
              <ui.Input key="budget" label={t.budget} placeholder={t.budgetHint} value={budget ? String(budget) : ''}
                onSubmit={value => void saveBudget($, value, t.budgetHint)} />
            )}
            {swatch(themeId)}
          </Box>
        ) : (
          <Box flexDirection="column" gap={1}>
            <Box flexDirection="column">
              <Text bold>{t.language}</Text>
              {languages.filter(l => l.value !== 'custom').map(l => (
                <Button key={`lang-${l.value}`} plain onPress={() => void saveOrToast($, 'language', l.value)}>
                  {`${l.value === langOption ? '●' : '○'} ${l.label}`}
                </Button>
              ))}
            </Box>
            <Box flexDirection="column">
              <Text bold>{t.layout}</Text>
              {layouts.map(l => (
                <Button key={`layout-${l.value}`} plain onPress={() => void pickLayout(l.value)}>
                  {`${l.value === (compact ? 'compact' : 'panel') ? '●' : '○'} ${l.label}`}
                </Button>
              ))}
            </Box>
            <Box flexDirection="column">
              <Text bold>{t.theme}</Text>
              {themes.map(th => (
                <Button key={`theme-${th.value}`} plain onPress={() => void saveOrToast($, 'theme', th.value)}>
                  {`${th.value === themeId ? '●' : '○'} ${th.label}`}
                </Button>
              ))}
            </Box>
            <Box flexDirection="column">
              <Text bold>{t.background}</Text>
              {backgrounds.map(b => (
                <Button key={`bg-${b.value}`} plain onPress={() => void saveOrToast($, 'background', b.value)}>
                  {`${b.value === background ? '●' : '○'} ${b.label}`}
                </Button>
              ))}
            </Box>
            {alertRows.map(row => (
              <Box key={row.field} flexDirection="column">
                <Text bold>{row.label}</Text>
                {row.options.map(x => (
                  <Button key={`${row.field}-${x.value}`} plain onPress={() => void pickAlert(row.field, x.value)}>
                    {`${x.value === row.value ? '●' : '○'} ${x.label}`}
                  </Button>
                ))}
              </Box>
            ))}
            <Box flexDirection="column">
              <Text bold>{t.sections}</Text>
              {sections.map(sec => (
                <Button key={`sec-${sec.value}`} plain onPress={() => toggle(sec.value)}>{sec.label}</Button>
              ))}
            </Box>
            <Box flexDirection="column">
              <Text bold>{t.options}</Text>
              {flags.map(f => (
                <Button key={`opt-${f.value}`} plain onPress={() => flip(f.value)}>{f.label}</Button>
              ))}
            </Box>
          </Box>
        )

      return (
        <Box flexDirection="column" gap={1}>
          {body}
          {/* En vista reducida, el panel solo se abrió para los ajustes: cerrarlos lo cierra. */}
          <Button key="close" label={t.close} onPress={async () => {
            await update($, view, () => 'main')
            if (compact) await $.ui.close({ id: PANE })
          }} />
        </Box>
      )
    }

    const els = $.ui.resolve(e)
    const { Box, Text, Button } = els
    const snap = await readSnap($)
    const s = { ...snap, limits: snap.limits.map(l => rollLimit(l, snap.now)) }
    // /model no abre turno, y classic.PostModelSwitch no llega aquí en cuentas
    // con ajustes gestionados (cc-plugin-sec-default se lo queda): se lee en vivo.
    const liveModel = await $.session.model().catch(() => s.model)
    const settings = await $.settings.read({}).catch(() => undefined)
    if (settings) configured = new Set(Object.keys(settings.hooks ?? {}))
    const perModel = (settings?.modelSettings as Record<string, { effortLevel?: unknown }> | undefined)?.[liveModel.replace(/\[.*\]$/, '')]
    // Los ajustes solo dicen con qué empieza una sesión: «solo esta sesión», --effort y CLAUDE_CODE_EFFORT_LEVEL
    // no se guardan, y lo que guarde otra sesión no cambia esta. Manda lo último visto aquí para este modelo.
    const liveEffort = (liveModel === s.model ? s.effort : undefined) ?? s.effortPin
      ?? (perModel?.effortLevel === undefined ? undefined : String(perModel.effortLevel))
    const fg = surface?.fg
    const muted = surface?.muted ?? 'inactive'
    // Texto secundario: gris con contraste medido sobre un fondo pintado; atenuado sobre el de la terminal.
    const dim = surface ? { color: surface.sub } : { dimColor: true as const }
    const mode = surface?.mode ?? (s.termLight ? 'light' : 'dark')
    const theme = themeOf(themeId, mode, surface !== undefined)
    // La previsión se funde con el fondo: el de la terminal no se sabe, se mide sobre uno neutro. Los colores
    // con nombre de Claude Code (clásico sin fondo) no se pueden fundir: se toman sus equivalentes en hex.
    const aheadTone = (pct: number) =>
      aheadOf(toneOf(theme.ok.startsWith('#') ? theme : themeOf('classic', mode, true), pct), surface?.bg ?? NEUTRAL_BG[mode])
    const t = await read($, text)
    const limitLabel: Record<string, string> = { five_hour: t.h5, seven_day: t.d7, spend_limit: t.spend }
    const lastLabel = t.last.charAt(0).toUpperCase() + t.last.slice(1)
    const labels = [t.context, t.cost, t.agents, t.total, lastLabel, t.duration, t.tools, t.today, t.models, ...Object.values(limitLabel)]
    const labelWidth = Math.min(12, 1 + Math.max(...labels.map(x => x.length)))
    const cols = e.props.bodyColumns - (surface ? 2 : 0)
    const barWidth = Math.max(6, Math.min(20, cols - 18 - labelWidth))

    // Cronómetro: en terminal y escritorio avanza solo (elapsed.tsx) sin redibujar el panel.
    const hasClient = 'Client' in els && (e.surface === 'terminal' || e.surface === 'desktop')
    // `since` cuenta lo que lleva; `until`, lo que falta.
    // `fmt` envuelve el tiempo ('hace {n}'): ocupa 4 columnas más que la plantilla sin `{n}` (7 − 3).
    const clock = (key: string, at: { since: number } | { until: number }, color?: string, fmt?: string) => hasClient
      // Un Client no admite props undefined: sin color, la clave no va.
      // Ancho y alto fijos: sin ellos, en una fila justa el host lo mide a anchos distintos, lo da por inestable
      // y pinta su aviso de fallo en su sitio. 7 columnas caben `23h 59m`, `99d 23h`.
      ? <els.Client key={key} module="./elapsed.tsx" width={fmt ? fmt.length + 4 : 7} height={1}
        props={{ ...at, now: s.now, dim: !color && !surface, ...((color ?? surface?.sub) ? { color: color ?? surface?.sub } : {}), ...(fmt ? { fmt } : {}) }} />
      : <Text color={color} {...(color ? {} : dim)}>{fill(fmt ?? '{n}', span('until' in at ? at.until - s.now : s.now - at.since))}</Text>

    // Cabecera de cada apartado: nombre en el color de acento y una regla hasta el borde.
    const section = (title: string, right = '') => {
      const name = title.toUpperCase()
      const rule = Math.max(2, cols - name.length - (right ? right.length + 2 : 1))
      return (
        <Text color={fg} wrap="truncate">
          <Text color={theme.accent} bold>{name}</Text>
          <Text color={muted}>{` ${'─'.repeat(rule)}`}</Text>
          {right && <Text {...dim}>{` ${right}`}</Text>}
        </Text>
      )
    }

    // Barra con una marca opcional (◆ ritmo uniforme, ┃ autocompactado) y, con `ahead`, la previsión en un tono
    // más suave del mismo color (aheadOf: atenuada con dimColor se perdía sobre fondos claros);
    // las celdas seguidas del mismo color van juntas.
    const gauge = (label: string, pct: number, right: string | JSX.Element, mark?: { at: number; glyph: string }, ahead?: number) => {
      // Medias celdas: la última, si va a medias, es ╸ (mitad izquierda).
      const halves = Math.round((Math.min(100, Math.max(0, pct)) / 100) * barWidth * 2)
      const full = Math.floor(halves / 2)
      const markAt = mark ? Math.min(barWidth - 1, Math.max(0, Math.floor((mark.at / 100) * barWidth))) : -1
      const aheadEnd = ahead === undefined ? 0 : Math.round((Math.min(100, ahead) / 100) * barWidth)
      // [texto, color]
      const runs: [string, string | undefined][] = []
      for (let i = 0; i < barWidth; i++) {
        const [ch, color]: [string, string | undefined] = i === markAt ? [mark!.glyph, fg]
          : i === full && halves % 2 ? ['╸', toneOf(theme, pct)]
          : i < full ? ['━', toneOf(theme, pct)]
          : i < aheadEnd ? ['━', aheadTone(pct)]
          : ['━', muted]
        const last = runs[runs.length - 1]
        if (last && last[1] === color) last[0] += ch
        else runs.push([ch, color])
      }
      return (
        <Box flexDirection="row" gap={1}>
          <Box width={labelWidth}><Text {...dim} wrap="truncate">{label}</Text></Box>
          <Text color={fg}>{runs.map(([ch, color], i) => <Text key={`${i}`} color={color} bold={color === fg}>{ch}</Text>)}</Text>
          <Box width={4} justifyContent="flex-end"><Text color={fg} bold>{`${Math.round(pct)}%`}</Text></Box>
          {typeof right === 'string' ? <Text {...dim} wrap="truncate">{right}</Text> : right}
        </Box>
      )
    }

    const busy = s.busySince !== undefined
    const ctx = s.ctxPercent ?? 0
    const row = (label: string, children: JSX.Element) => (
      <Box flexDirection="row" gap={1}>
        <Box width={labelWidth}><Text {...dim} wrap="truncate">{label}</Text></Box>
        {children}
      </Box>
    )

    // «en espera» solo con sitio: el interruptor de vista no debe cortar el modelo; el ● ya dice si trabaja.
    const modelWidth = 2 + (prettyModel(liveModel) || '—').length + (liveEffort ? 3 + liveEffort.length : 0)
    const roomy = e.props.bodyColumns >= modelWidth + 2 + t.idle.length + 2 + t.side.length + t.bottom.length + 4
    const header = (
      <Box flexDirection="row" justifyContent="space-between" gap={1}>
        <Box flexShrink={1}>
          <Text color={fg} wrap="truncate">
            <Text color={busy ? theme.accent : muted}>● </Text>
            <Text color={fg} bold>{prettyModel(liveModel) || '—'}</Text>
            {liveEffort && <Text {...dim}>{` · ${liveEffort}`}</Text>}
            {s.permissionMode && s.permissionMode !== 'default' && <Text color={theme.warn}>{` · ${s.permissionMode}`}</Text>}
          </Text>
        </Box>
        <Box flexDirection="row" gap={2} flexShrink={0}>
          {busy ? (
            <Box flexDirection="row">
              {s.tool && <Text color={theme.accent}>{`${s.tool} · `}</Text>}
              {clock('busy', { since: s.busySince ?? s.now }, theme.accent)}
            </Box>
          ) : roomy && <Text color={muted}>{t.idle}</Text>}
          {/* Dónde va Cabina, como un interruptor: la activa, resaltada; la otra se pulsa. Sin iconos: ▐ y ▄
              no se dibujan igual en todas las terminales (en Warp, una raya y un punto). */}
          <Box flexDirection="row">
            {([['panel', t.side], ['compact', t.bottom]] as const).map(([value, word]) => {
              const label = ` ${word} `
              if ((value === 'compact') === compact) {
                return <Text key={value} color={CHIP[mode].fg} backgroundColor={CHIP[mode].bg} bold>{label}</Text>
              }
              return (
                <Button key={`to-${value}`} plain onPress={async () => {
                  // Abierto aquí (una pulsación) se coloca a cualquier anchura; el de session.start, no.
                  if (value === 'panel') await $.ui.open(OPEN)
                  await saveOrToast($, 'layout', value)
                }}>
                  <Text color={fg}>{label}</Text>
                </Button>
              )
            })}
          </Box>
        </Box>
      </Box>
    )

    // Contexto: lo que falta para el autocompactado, con su marca en la barra.
    const compactLeft = s.autoCompactAt !== undefined && s.ctxTokens !== undefined ? s.autoCompactAt - s.ctxTokens : undefined
    const ctxGauge = gauge(
      t.context,
      ctx,
      // Con autocompactado, lo que falta para él (`410k ⟲425k`); el % ya dice cuánto es de la ventana.
      compactLeft !== undefined && compactLeft > 0 ? `${tokens(s.ctxTokens ?? 0)} ⟲${tokens(compactLeft)}`
        : s.ctxWindow ? `${tokens(s.ctxTokens ?? 0)}/${tokens(s.ctxWindow)}` : '',
      s.autoCompactAt !== undefined && s.ctxWindow ? { at: (s.autoCompactAt / s.ctxWindow) * 100, glyph: '┃' } : undefined,
    )
    // Con `warn`, un ▲ tras el reinicio: el resumen no tiene sitio para la línea de aviso.
    const limitGauge = (l: (typeof s.limits)[number], warn = false) => {
      const p = pace(l, s.now)
      const flag = warn && p?.runsOutIn !== undefined
      return gauge(
        limitLabel[l.kind] ?? l.kind,
        l.percentUsed,
        <Box flexDirection="row" flexShrink={1}>
          {l.resetsAt && <Text {...dim}>{'↻ '}</Text>}
          {l.resetsAt && clock(`reset-${l.kind}`, { until: Date.parse(l.resetsAt) })}
          {flag && <Text color={p!.critical ? theme.danger : theme.warn} bold>{' ▲'}</Text>}
        </Box>,
        p && { at: p.expected, glyph: '◆' },
        p?.projected,
      )
    }

    // Encima del prompt (fuera de pantalla completa) no hay sitio: un resumen de 8 filas como mucho.
    if (e.component === 'AbovePrompt' || e.props.placement === 'inline') {
      return (
        <Box flexDirection="column">
          {header}
          {/* Lateral elegido pero el motor lo puso aquí: solo acopla a la derecha con el renderizador a pantalla completa
              (`/tui fullscreen`, no basta con maximizar la ventana) y desde 110 columnas. */}
          {/* Fuera de pantalla completa la terminal no da clics ni ctrl+x tab llega a este panel: solo texto. */}
          {!compact && <Text color={theme.warn} wrap="truncate">
            {'▲ '}{e.viewport?.isFullscreen === false ? t.sideTui : fill(t.sideNeeds, e.viewport?.columns ?? '?')}
          </Text>}
          {ctxGauge}
          {s.limits.map(l => limitGauge(l, true))}
          <Box flexDirection="row" justifyContent="space-between" gap={1}>
            <Box flexShrink={1}>
              <Text {...dim} wrap="truncate">
                {[s.costUsd === undefined ? '' : `$${s.costUsd.toFixed(2)}`, s.lastTurn ? `+$${s.lastTurn.costUsd.toFixed(2)}` : '', s.branch ? `⎇ ${s.branch}` : '', s.account ? `@ ${s.account}` : '']
                  .filter(Boolean).join(' · ')}
              </Text>
            </Box>
            <Button key="settings" plain onPress={() => void openSettings($)}>
              <Text {...dim}>{`⚙ ${t.settings}`}</Text>
            </Button>
          </Box>
        </Box>
      )
    }

    // Apartados fijos: estado, consumo, coste y proyecto. Los demás, por prioridad, solo si caben
    // (cada uno cuenta su cabecera y el hueco que lo separa).
    const showCompact = ctx >= 70 || s.compactions > 0
    // La línea de la cuenta en Coste solo dice algo si otras cuentas también gastaron esta semana.
    const otherAccounts = s.account !== undefined && s.accWeek !== undefined && s.today !== undefined && (s.week ?? 0) - s.accWeek > 0.005
    const hasChanges = s.git !== undefined && s.git.changed > 0
    const paces = s.limits.map(l => pace(l, s.now))
    const runsOut = paces.map(p => p?.runsOutIn)
    const models = Object.entries(
      Object.entries(s.byModel).reduce<Record<string, number>>((m, [id, n]) => ({ ...m, [modelFamily(id)]: (m[modelFamily(id)] ?? 0) + n }), {}),
    ).sort((a, b) => b[1] - a[1])
    const baseRows = 2 + (s.bypassed ? 2 : 0)
      + (visible.usage ? 2 + s.limits.length + runsOut.filter(Boolean).length + (showCompact ? 1 : 0) : 0)
      + (visible.cost ? 3 + (s.lastTurn ? 1 : 0) + (otherAccounts ? 1 : 0) + (s.tokIn ? 1 : 0) + (s.today !== undefined ? 1 : 0) + (models.length > 1 ? 1 : 0) : 0)
      + (visible.project ? 3 + (hasChanges ? 1 : 0) + (s.account ? 1 : 0) : 2)
    const files = s.files.slice(0, 4)
    const topTools = Object.entries(s.tools).sort((a, b) => b[1] - a[1]).slice(0, 3)
    const trendLen = Math.min(s.ctxTrend.length, barWidth + 8)
    // Una ventana de CREW_ROWS que la rueda mueve (ui.scroll); los que no caben se cuentan en la cabecera.
    const back = Math.min(await read($, crewBack), Math.max(0, s.crew.length - CREW_ROWS))
    const crew = s.crew.slice(Math.max(0, s.crew.length - CREW_ROWS - back), s.crew.length - back)
    // Sin seguimiento en vivo, solo los eventos de los que ya llegó algo: los demás se quedarían en gris.
    const hookEvents = trackHooks ? [...configured] : Object.keys(s.hooks)
    const log = s.log.slice(-LOG_ROWS)
    const wanted = {
      agents: crew.length ? 1 + crew.length : 0,
      hooks: hookEvents.length ? 1 + hookEvents.length : 0,
      files: files.length ? 2 + files.length : 0,
      activity: s.startedAt !== undefined ? 3 + (topTools.length ? 1 : 0) + (s.agents.length ? 1 : 0) : 0,
      // Con menos de 5 turnos la gráfica es una raya: mejor no ocuparle sitio.
      trend: trendLen >= 5 ? 5 : 0,
      log: log.length ? 2 + log.length : 0,
    }
    let room = e.props.scroll.bodyRows - baseRows
    const fits = (rows: number) => {
      if (rows <= 0 || rows > room) return false
      room -= rows
      return true
    }
    const show = {
      files: visible.files && fits(wanted.files),
      activity: visible.activity && fits(wanted.activity),
      agents: visible.agents && fits(wanted.agents),
      hooks: visible.hooks && fits(wanted.hooks),
      trend: visible.trend && fits(wanted.trend),
      log: visible.log && fits(wanted.log),
    }

    const elapsed = s.startedAt !== undefined ? s.now - s.startedAt : 0
    const perHour = s.costUsd !== undefined && elapsed > 5 * 60_000 ? s.costUsd / (elapsed / 3_600_000) : undefined
    const costMax = Math.max(...s.costTrend.slice(-trendLen), 0)
    const cacheHit = s.tokIn > 0 ? Math.round((s.tokCache / s.tokIn) * 100) : undefined
    const logMark: Record<LogEntry['kind'], [string, string]> = {
      edit: ['+', theme.ok], error: ['✗', theme.danger], deny: ['⊘', theme.warn],
      agent: ['▸', theme.accent], done: ['✓', theme.ok], compact: ['⟲', theme.accent], hook: ['!', theme.danger],
    }

    // Esquina de ajustes: la versión, discreta; si hay una más nueva, un botón que la instala.
    const hasUpdate = s.version !== undefined && s.latest !== undefined && isNewer(s.latest, s.version)
    const corner = (
      <Box flexDirection="row" gap={1} flexShrink={0}>
        {hasUpdate && !s.updating ? (
          <Button key="update" plain onPress={() => void runUpdate($)}>
            <Text color={theme.accent} bold>{`↑ v${s.latest}`}</Text>
          </Button>
        ) : s.version && (
          <Text {...dim}>{hasUpdate ? `${s.updating === 'done' ? '✓' : '↻'} v${s.latest}` : `v${s.version}`}</Text>
        )}
        <Button key="settings" plain onPress={() => void openSettings($)}>
          <Text {...dim}>{`⚙ ${t.settings}`}</Text>
        </Button>
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1} backgroundColor={surface?.bg} paddingX={surface ? 1 : 0}
        minHeight={surface ? e.props.scroll.bodyRows : undefined}>
        {header}
        {s.bypassed && <Text color={theme.warn} wrap="truncate">{`▲ ${t.bypassed}`}</Text>}

        {visible.usage && <Box flexDirection="column">
          {section(t.secUsage)}
          {ctxGauge}
          {s.limits.map((l, i) => (
            <Box key={l.kind} flexDirection="column">
              {limitGauge(l)}
              {runsOut[i] !== undefined && row('', (
                <Text color={paces[i]!.critical ? theme.danger : theme.warn} wrap="truncate">
                  <Text bold>{`▲ ${paces[i]!.critical ? t.paceCritical : t.paceHigh}`}</Text>
                  {` · ${fill(t.runsOut, span(runsOut[i]!))}`}
                </Text>
              ))}
            </Box>
          ))}
          {showCompact && (
            <Box flexDirection="row" gap={1}>
              {ctx >= 70 && (
                <Button key="compact" label={s.compactArmed !== undefined ? t.confirm : t.compact}
                  variant={ctx >= 85 || s.compactArmed !== undefined ? 'primary' : undefined}
                  onPress={() => void pressCompact($)} />
              )}
              {s.compactions > 0 && <Text {...dim}>{fill(t.compacted, s.compactions)}</Text>}
            </Box>
          )}
        </Box>}

        {visible.cost && <Box flexDirection="column">
          {section(t.secCost)}
          {row(t.total, (
            <Text color={fg} wrap="truncate">
              <Text color={fg} bold>{s.costUsd === undefined ? '—' : `$${s.costUsd.toFixed(2)}`}</Text>
              {perHour !== undefined && <Text {...dim}>{` · $${perHour.toFixed(2)}/h`}</Text>}
            </Text>
          ))}
          {s.today !== undefined && (budget > 0
            ? gauge(otherAccounts ? t.all : t.today, (s.today / budget) * 100, `$${s.today.toFixed(2)}/$${budget} · ${t.d7} $${(s.week ?? 0).toFixed(2)}`)
            : row(otherAccounts ? t.all : t.today, (
              <Text color={fg} wrap="truncate">
                {`$${s.today.toFixed(2)}`}
                <Text {...dim}>{` · ${t.d7} $${(s.week ?? 0).toFixed(2)}`}</Text>
              </Text>
            )))}
          {otherAccounts && row(t.account, (
            <Text color={fg} wrap="truncate">
              {`$${(s.accToday ?? 0).toFixed(2)}`}
              <Text {...dim}>{` · ${t.d7} $${(s.accWeek ?? 0).toFixed(2)}`}</Text>
            </Text>
          ))}
          {s.lastTurn && row(lastLabel, (
            <Text {...dim} wrap="truncate">
              {[`+$${s.lastTurn.costUsd.toFixed(2)}`, span(s.lastTurn.durationMs), s.lastTurn.tokPerSec ? `${Math.round(s.lastTurn.tokPerSec)} tok/s` : '']
                .filter(Boolean).join(' · ')}
            </Text>
          ))}
          {s.tokIn > 0 && row('Tokens', (
            <Text {...dim} wrap="truncate">
              {`${tokens(s.tokIn)} · ↓ ${tokens(s.tokOut)}${cacheHit !== undefined ? ` · ${t.cache} ${cacheHit}%` : ''}`}
            </Text>
          ))}
          {models.length > 1 && row(t.models, (
            <Text {...dim} wrap="truncate">{models.map(([name, n]) => `${name} ${tokens(n)}`).join(' · ')}</Text>
          ))}
        </Box>}

        {show.activity && (
          <Box flexDirection="column">
            {section(t.secActivity)}
            {row(t.duration, (
              <Text color={fg} wrap="truncate">
                {span(elapsed)}
                <Text {...dim}>{` · ${fill(t.prompts, s.prompts)}`}</Text>
              </Text>
            ))}
            {topTools.length > 0 && row(t.tools, (
              <Text color={fg} wrap="truncate">
                {topTools.map(([name, n], i) => (
                  <Text key={name} color={fg}>
                    {`${i > 0 ? ' · ' : ''}${name} ${n}`}
                    {s.toolErr[name] ? <Text color={theme.danger}>{` ✗${s.toolErr[name]}`}</Text> : null}
                  </Text>
                ))}
              </Text>
            ))}
            {s.agents.length > 0 && row(t.agents, (
              <Text color={theme.accent}>{fill(t.running, s.agents.length)}</Text>
            ))}
          </Box>
        )}

        {show.agents && (
          <Box flexDirection="column">
            {section(t.secAgents, `${s.crew.length > CREW_ROWS ? '↕ ' : ''}${s.crew.length} · ↓ ${tokens(s.crew.reduce((n, a) => n + a.out, 0))}`)}
            {crew.map(a => {
              const running = a.endedAt === undefined
              const nested = a.parentId !== undefined && s.crew.some(p => p.id === a.parentId)
              // En curso ●, terminado ✓ atenuado, fallido o parado ✗ en rojo.
              // Una IA externa en curso lleva ◆ en vez de ●.
              const [glyph, color] = running ? [a.external ? '◆' : '●', theme.ok] : a.failed ? ['✗', theme.danger] : ['✓', muted]
              return (
                <Box key={a.id} flexDirection="row" justifyContent="space-between" gap={1}>
                  <Box flexShrink={1}>
                    <Text color={fg} wrap="truncate">
                      <Text color={color}>{nested ? `└${glyph} ` : `${glyph} `}</Text>
                      {running || a.failed ? <Text color={fg}>{a.desc || a.type}</Text> : <Text {...dim}>{a.desc || a.type}</Text>}
                    </Text>
                  </Box>
                  {/* Sin fragmentos: el motor los dibuja como una caja en columna y el tiempo bajaría de línea. */}
                  <Box flexDirection="row" flexShrink={0}>
                    {running && !a.external && <Text {...dim}>{`${tokens(a.tokens)} · ↓ ${tokens(a.out)} · `}</Text>}
                    {running && clock(`agent-${a.id}`, { since: a.startedAt })}
                    {!running && <Text {...dim}>{agentUsage(a, s.now)}</Text>}
                  </Box>
                </Box>
              )
            })}
          </Box>
        )}

        {show.hooks && (
          <Box flexDirection="column">
            {section(t.secHooks, `${hookEvents.length}`)}
            {hookEvents.map(name => {
              const hook = s.hooks[name]
              const lit = hook !== undefined && (hook.busy || s.now - hook.at < HOOK_GLOW)
              const state = !hook ? '—' : hook.busy ? '…' : clock(`hook-${name}`, { since: hook.at }, undefined, `${hook.blocked ? `${t.blocked} · ` : ''}${t.ago}`)
              return (
                <Box key={name} flexDirection="row" justifyContent="space-between" gap={1}>
                  <Box flexShrink={1}>
                    <Text color={fg} wrap="truncate">
                      <Text color={hook?.blocked ? theme.danger : lit ? theme.ok : muted}>● </Text>
                      <Text color={fg}>{name}</Text>
                      {hook?.detail && <Text {...dim}>{` · ${hook.detail}`}</Text>}
                    </Text>
                  </Box>
                  <Box flexShrink={0}>
                    {typeof state === 'string' ? <Text {...dim}>{state}</Text> : state}
                  </Box>
                </Box>
              )
            })}
          </Box>
        )}

        {show.trend && (
          <Box flexDirection="column">
            {section(fill(t.trend, trendLen))}
            {/* Una línea entre las dos barras: si no, los bloques de una tocan los de la otra. */}
            <Box flexDirection="column" gap={1}>
              {row(t.context, <Text color={toneOf(theme, ctx)}>{spark(s.ctxTrend.slice(-trendLen), 100)}</Text>)}
              {row(t.cost, (
                <Text color={fg}>
                  <Text color={theme.accent}>{spark(s.costTrend.slice(-trendLen))}</Text>
                  <Text {...dim}>{` ≤ $${costMax.toFixed(2)}`}</Text>
                </Text>
              ))}
            </Box>
          </Box>
        )}

        {show.files && (
          <Box flexDirection="column">
            {section(t.files, [fill(t.edited, s.files.length), s.linesPlus || s.linesMinus ? `+${s.linesPlus} −${s.linesMinus}` : ''].filter(Boolean).join(' · '))}
            {files.map(f => (
              // Los de fuera del proyecto (relPath no los acorta) van atenuados.
              relPath(f, s.cwd) === f.replace(/\\/g, '/')
                ? <Text {...dim} wrap="truncate-start">{f.replace(/\\/g, '/')}</Text>
                : <Text color={fg} wrap="truncate-start">{relPath(f, s.cwd)}</Text>
            ))}
          </Box>
        )}

        {show.log && (
          <Box flexDirection="column">
            {section(t.secLog)}
            {log.map((l, i) => {
              const [glyph, color] = logMark[l.kind]
              return (
                <Box key={`${l.at}-${i}`} flexDirection="row" justifyContent="space-between" gap={1}>
                  <Box flexShrink={1}>
                    <Text color={fg} wrap="truncate">
                      <Text color={color}>{`${glyph} `}</Text>
                      {l.kind === 'compact' ? fill(t.compacted, s.compactions) : l.text}
                    </Text>
                  </Box>
                  <Box flexShrink={0}>{clock(`log-${l.at}-${i}`, { since: l.at }, undefined, t.ago)}</Box>
                </Box>
              )
            })}
          </Box>
        )}

        {visible.project ? <Box flexDirection="column">
          {section(t.secProject)}
          <Box flexDirection="row" justifyContent="space-between" gap={1}>
            <Box flexShrink={1}>
              <Text color={fg} wrap="truncate-start">
                {shortPath(s.cwd)}
                {s.branch && <Text color={theme.branch}>{`  ⎇ ${s.branch}`}</Text>}
              </Text>
            </Box>
            {corner}
          </Box>
          {s.account && (
            <Text color={fg} wrap="truncate">
              <Text {...dim}>@ </Text>
              {s.account}
              {s.accountPlan && <Text {...dim}>{` · ${s.accountPlan}`}</Text>}
            </Text>
          )}
          {hasChanges && s.git && (
            <Text color={fg} wrap="truncate">
              <Text color={theme.ok}>{`+${s.git.plus}`}</Text>
              <Text color={theme.danger}>{` −${s.git.minus}`}</Text>
              <Text {...dim}>{` · ${fill(t.uncommitted, s.git.changed)}`}</Text>
            </Text>
          )}
        </Box> : (
          // Sin «Proyecto», el botón de ajustes se queda solo: siempre hay forma de volver.
          <Box flexDirection="row" justifyContent="flex-end">{corner}</Box>
        )}
      </Box>
    )
  })
}
