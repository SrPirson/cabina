// Graba una sesión inventada: cada fotograma lo dibuja el propio register.tsx de Cabina.
// build.sh lo copia como tests/record.test.tsx en una copia del plugin; aquí no lo recoge `claude plugin test`.
import { test } from 'claude-code/testing'
import { BUILT_IN } from '../hooks/i18n'
import { THEME_IDS } from '../hooks/themes'

const T0 = Date.UTC(2026, 11, 28, 10, 12)
const M = 60_000
const L = {
  en: { a1: 'Map the auth flow', a2: 'Find rate-limit code', a3: 'Review the diff', fail: '1 test failed: resets after 60s' },
  es: { a1: 'Mapear el login', a2: 'Buscar límites ya hechos', a3: 'Revisar el diff', fail: '1 test falló: reinicio a los 60s' },
}
const base = () => ({
  model: 'claude-opus-5-6', effort: 'high', ctxWindow: 1_000_000, ctxTokens: 384_000, ctxPercent: 38.4, autoCompactAt: 835_000,
  limits: [
    { kind: 'five_hour', percentUsed: 57, resetsAt: new Date(T0 + 124 * M).toISOString() },
    { kind: 'seven_day', percentUsed: 41, resetsAt: new Date(T0 + (3 * 1440 + 7 * 60) * M).toISOString() },
  ],
  warned: [], compactions: 0, agents: [] as string[], crew: [] as any[], hooks: {}, cwd: '/home/dev/shop-api', now: T0,
  files: [] as string[], tools: { Read: 11, Bash: 6, Grep: 4 } as Record<string, number>, toolErr: {} as Record<string, number>,
  prompts: 3, ctxTrend: [22, 31, 38], costTrend: [0.9, 1.3, 0.7], tokIn: 1_620_000, tokOut: 17_400, tokCache: 1_474_000,
  byModel: { 'claude-opus-5-6': 1_600_000, 'claude-haiku-5-5': 37_000 }, linesPlus: 0, linesMinus: 0, log: [] as any[],
  costUsd: 2.94, startedAt: T0 - 31 * M, today: 6.12, week: 23.8, branch: 'rate-limit', permissionMode: 'default',
  lastTurn: { durationMs: 48_000, costUsd: 0.71, tokPerSec: 70 } as any, busySince: undefined as number | undefined, tool: undefined as string | undefined,
  account: 'ana@company.com', accountPlan: 'Team', accToday: 6.12, accWeek: 23.8, git: undefined as any, schema: 2, version: 'VERSION',
})
type S = ReturnType<typeof base>

// Mutaciones del estado en el orden de la sesión; `chat` y `cap` los usa el maquetador para lo de la izquierda.
const story = (w: (typeof L)['en']) => {
  const s = base()
  const out: { id: string; s: S; ms: number }[] = []
  const shot = (id: string, ms: number) => out.push({ id, ms, s: structuredClone(s) })
  // `n` fotogramas en los que solo corre el reloj (y lo que gaste `each`).
  const run = (id: string, n: number, stepMs: number, ms: number, each?: (i: number) => void) => {
    for (let i = 0; i < n; i++) { s.now += stepMs; each?.(i); shot(id, ms) }
  }
  const spend = (tok: number, usd: number, out = 400) => {
    s.ctxTokens += tok; s.ctxPercent = s.ctxTokens / 10_000; s.costUsd += usd
    s.tokIn += tok * 9; s.tokCache += tok * 8.3; s.tokOut += out; s.byModel['claude-opus-5-6']! += tok * 9
  }
  const log = (kind: string, text: string) => { s.log = [...s.log, { at: s.now, kind, text }].slice(-30) }
  const use = (t: string) => { s.tools[t] = (s.tools[t] ?? 0) + 1 }
  const wrote = (f: string, plus: number, minus: number) => {
    s.files = [f, ...s.files.filter(x => x !== f)]; s.linesPlus += plus; s.linesMinus += minus; log('edit', f.replace(s.cwd + '/', ''))
    s.git = { changed: s.files.length, plus: s.linesPlus, minus: s.linesMinus }
  }
  shot('idle', 500)
  s.prompts++; s.busySince = s.now
  run('ask', 3, 1000, 260, () => spend(700, 0.01))
  const agent = (id: string, desc: string) => {
    s.agents.push(id); s.crew.push({ id, type: 'Explore', desc, tokens: 9_000, out: 200, tools: 0, startedAt: s.now }); log('agent', desc)
  }
  s.tool = 'Agent'; agent('a1', w.a1); agent('a2', w.a2)
  run('agents', 10, 2000, 200, i => {
    for (const a of s.crew) if (!a.endedAt) { a.tokens += a.id === 'a1' ? 5200 : 3900; a.out += a.id === 'a1' ? 310 : 240 }
    s.byModel['claude-haiku-5-5']! += 9000; s.costUsd += 0.02; if (i > 1) s.tool = undefined
    if (i === 6) { const a = s.crew[1]; a.endedAt = s.now; s.agents = ['a1']; log('done', a.desc) }
    if (i === 9) { const a = s.crew[0]; a.endedAt = s.now; s.agents = []; log('done', a.desc) }
  })
  s.limits[0]!.percentUsed = 60
  s.tool = 'Read'; run('read', 3, 1000, 220, () => { spend(4200, 0.04); use('Read') })
  s.tool = 'Edit'; run('edit1', 2, 1000, 260, () => spend(2600, 0.06, 900)); use('Edit'); wrote(s.cwd + '/src/auth/limiter.ts', 64, 0); shot('edit1b', 500)
  s.limits[0]!.percentUsed = 64
  run('edit2', 2, 1000, 260, () => spend(2100, 0.05, 700)); use('Edit'); wrote(s.cwd + '/src/routes/login.ts', 9, 2); shot('edit2b', 450)
  s.tool = 'Write'; run('edit3', 2, 1000, 260, () => spend(2900, 0.07, 1100)); use('Write'); wrote(s.cwd + '/tests/limiter.test.ts', 58, 0); shot('edit3b', 450)
  s.limits[0]!.percentUsed = 69
  s.tool = 'Bash'; run('test1', 5, 1000, 210); use('Bash'); s.toolErr.Bash = 1; log('error', 'Bash · ' + w.fail); s.tool = undefined; shot('fail', 1300)
  s.tool = 'Edit'; run('fix', 2, 1000, 260, () => spend(1800, 0.05, 300)); use('Edit'); wrote(s.cwd + '/src/auth/limiter.ts', 3, 1); shot('fixb', 400)
  s.tool = 'Bash'; run('test2', 5, 1000, 210); use('Bash'); s.tool = undefined; shot('pass', 700)
  spend(1500, 0.04); s.limits[0]!.percentUsed = 71
  const usd = s.costUsd - 2.94
  s.lastTurn = { durationMs: s.now - s.busySince!, costUsd: usd, tokPerSec: 74 }
  s.busySince = undefined; s.today += usd; s.week += usd; s.accToday += usd; s.accWeek += usd
  s.ctxTrend.push(s.ctxPercent); s.costTrend.push(usd)
  shot('done', 3400)
  return out
}

const inline = async (ui: any, n: any): Promise<any> => {
  if (n === null || typeof n !== 'object') return n
  if (n.type === 'Client') return { type: 'Client', props: { width: n.props.width, height: 1 }, children: [await ui.drawn({ in: n.props.key ?? n.key })] }
  return { type: n.type, props: n.props, children: await Promise.all((n.children ?? []).map((c: any) => inline(ui, c))) }
}

const record = async ($: any, on: any, lang: 'en' | 'es', frames: { id: string; s: any; ms: number }[], tag: string, o: { rows: number; cols?: number; placement?: string; component?: string }) => {
  let cur = frames[0]!.s, v = 1
  on('clock.now', () => ({ value: cur.now }))
  on('session.model', async () => ({ value: cur.model }))
  on('settings.read', async () => ({ value: {} }))
  on('state.get', { plugin: 'cabina', key: 'snap' }, () => ({ value: { value: cur, version: v++ } }) as never)
  on('state.get', { plugin: 'cabina', key: 'text' }, () => ({ value: { value: BUILT_IN[lang], version: 1 } }) as never)
  for (const f of frames) {
    cur = f.s
    const props = o.component === 'AbovePrompt' ? { hasSurvey: false, bodyColumns: o.cols ?? 50 } : { title: 'Cabina', isFocused: false, bodyColumns: o.cols ?? 50, placement: o.placement ?? 'dock', scroll: { offset: 0, bodyRows: o.rows }, view: {} }
    const ui = await $.ui.mount({ plugin: 'cabina', component: o.component ?? 'Pane', requestId: 'cabina', surface: 'terminal', props } as never)
    console.log('@@' + JSON.stringify({ tag, id: f.id, ms: f.ms, tree: await inline(ui, await ui.drawn()) }))
    await ui.unmount()
  }
}

// Una sesión ya larga, con todos los apartados a la vista: para la portada, los temas y el panel comentado.
const full = (w: (typeof L)['en']) => {
  const s = story(w).at(-1)!.s
  s.crew.push({ id: 'a3', type: 'Review', desc: w.a3, tokens: 37_000, out: 1_200, tools: 5, startedAt: s.now - 41_000 }); s.agents = ['a3']
  s.busySince = s.now - 64_000; s.tool = 'Bash'
  s.ctxTrend = [6, 11, 15, 22, 27, 31, 38, 41]; s.costTrend = [0.4, 0.9, 0.6, 1.3, 0.7, 1.1, 0.8, 0.7]
  s.limits[0]!.percentUsed = 78; s.today = 7.4; s.accToday = 7.4
  return [{ id: 'full', ms: 0, s }]
}

for (const lang of ['en', 'es'] as const) {
  test(`demo ${lang}`, async ($, on) => record($, on, lang, story(L[lang]), `demo-${lang}`, { rows: 41 }))
  test(`full ${lang}`, async ($, on) => record($, on, lang, full(L[lang]), `full-${lang}`, { rows: 60 }))
  test(`compact ${lang}`, { options: { layout: 'compact' } }, async ($, on) => record($, on, lang, full(L[lang]), `compact-${lang}`, { rows: 8, cols: 100, component: 'AbovePrompt' }))
}
for (const theme of THEME_IDS) for (const background of ['dark', 'light'] as const)
  test(`${theme} ${background}`, { options: { theme, background } }, async ($, on) => record($, on, 'en', full(L.en), `theme-${theme}-${background}`, { rows: 34 }))
