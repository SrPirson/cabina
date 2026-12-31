import { expect, mock, test } from 'claude-code/testing'

import { agentUsage, dayKey, externalAgent, planLabel, historyTotals, pace, rollLimit, patchStat, prettyModel, relPath, shortPath, shortstat, spark, span, statusText, tokens } from '../hooks/register'
import { aheadOf, surfaceOf, themeOf, toneOf } from '../hooks/themes'

test('formatos', async () => {
  expect(prettyModel('claude-opus-5-5')).toBe('Opus 5.5')
  expect(prettyModel('claude-sonnet-5-5[1m]')).toBe('Sonnet 5.5 1M')
  expect(prettyModel('claude-opus-4-20250514')).toBe('Opus 4')
  expect(prettyModel('opus')).toBe('opus')
  expect(tokens(222_000)).toBe('222k')
  expect(tokens(1_000_000)).toBe('1M')
  expect(tokens(1_250_000)).toBe('1.3M')
  expect(span(12_000)).toBe('12s')
  expect(span(161 * 60_000)).toBe('2h 41m')
  expect(span((3 * 1440 + 4 * 60) * 60_000)).toBe('3d 4h')
  expect(toneOf(themeOf('classic', 'dark', false), 10)).toBe('success')
  expect(toneOf(themeOf('classic', 'dark', false), 70)).toBe('warning')
  expect(toneOf(themeOf('classic', 'dark', false), 90)).toBe('error')
  expect(shortPath('E:\\Programacion\\Proyectos\\cabina')).toBe('…/Proyectos/cabina')
  expect(spark([0, 50, 100], 100)).toBe('▁▅█')
  expect(spark([1, 2])).toBe('▅█')
  expect(relPath('E:\\Proyectos\\cabina\\hooks\\i18n.ts', 'E:\\Proyectos\\cabina')).toBe('hooks/i18n.ts')
  expect(relPath('C:/otro/x.ts', 'E:/Proyectos/cabina')).toBe('C:/otro/x.ts')
  expect(shortstat(' 3 files changed, 120 insertions(+), 34 deletions(-)')).toEqual({ plus: 120, minus: 34 })
  expect(shortstat(' 1 file changed, 2 deletions(-)')).toEqual({ plus: 0, minus: 2 })
  expect(shortstat('')).toEqual({ plus: 0, minus: 0 })
})

test('el panel se dibuja en todas las superficies', async $ => {
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({
      plugin: 'cabina',
      component: 'Pane',
      requestId: 'cabina',
      surface,
      props: {
        title: 'Cabina',
        isFocused: false,
        bodyColumns: 40,
        placement: 'dock',
        scroll: { offset: 0, bodyRows: 20 },
        view: {},
      },
    })
    expect(await ui.find({ type: 'Text', text: /Context/ })).toBeDefined()
    for (const heading of [/^USAGE$/, /^COST$/, /^PROJECT$/]) {
      expect(await ui.find({ type: 'Text', text: heading })).toBeDefined()
    }
    await ui.unmount()
  }
})

test('con fondo claro el panel se pinta y el texto pasa a oscuro', { options: { background: 'light', theme: 'nord' } }, async $ => {
  const ui = await $.ui.mount({
    plugin: 'cabina',
    component: 'Pane',
    requestId: 'cabina',
    surface: 'terminal',
    props: {
      title: 'Cabina',
      isFocused: false,
      bodyColumns: 40,
      placement: 'dock',
      scroll: { offset: 0, bodyRows: 20 },
      view: {},
    },
  })
  const label = await ui.find({ type: 'Text', text: /^Context$/ })
  expect(label?.props.color).toBe('#545d68')
  const root = await ui.find({ type: 'Box' })
  expect(root?.props.backgroundColor).toBe('#eceff4')
  await ui.unmount()
})

test('cambiar de modelo con /model o de esfuerzo con /effort se ve en el panel sin esperar al siguiente turno', async ($, on) => {
  on('session.model', async () => ({ value: 'claude-sonnet-5-5' }))
  on('settings.read', async () => ({ value: { modelSettings: { 'claude-sonnet-5-5': { effortLevel: 'low' } } } }))
  const ui = await $.ui.mount({
    plugin: 'cabina',
    component: 'Pane',
    requestId: 'cabina',
    surface: 'terminal',
    props: {
      title: 'Cabina',
      isFocused: false,
      bodyColumns: 40,
      placement: 'dock',
      scroll: { offset: 0, bodyRows: 20 },
      view: {},
    },
  })
  expect(await ui.find({ type: 'Text', text: /^Sonnet 5\.5$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: ' · low' })).toBeDefined()
  await ui.unmount()
})

test('un esfuerzo solo para la sesión (/effort max, el selector, --effort) manda sobre el guardado en los ajustes', async ($, on) => {
  let model = 'claude-opus-5-6'
  on('clock.now', () => ({ value: 1_000 }))
  on('session.model', () => ({ value: model }))
  on('settings.read', () => ({ value: { modelSettings: { 'claude-opus-5-6': { effortLevel: 'xhigh' }, 'claude-sonnet-5-5': { effortLevel: 'low' } } } }) as never)
  on('turn.step', async function* (_, e) { return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn' } as never })
  const shown = async () => {
    const ui = await $.ui.mount({
      plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
      props: { title: 'Cabina', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
    })
    const found = (await ui.find({ type: 'Text', text: /^ · (low|medium|high|xhigh|max|auto)$/ }))?.text
    await ui.unmount()
    return found?.slice(3)
  }
  const turn = async (effort: string) => {
    const stream = $.turn.step({ turnId: 't', index: 0, model, effort, messageCount: 1 } as never)
    for await (const _ of stream) { /* hasta el final */ }
  }
  const printed = (out: string) => $.session.append({
    door: 'command', origin: { kind: 'unclassified' }, uuid: 'u',
    message: { type: 'user', role: 'user', content: [{ type: 'text', text: `<local-command-stdout>${out}</local-command-stdout>` }] },
  } as never)

  expect(await shown()).toBe('xhigh')
  // --effort o CLAUDE_CODE_EFFORT_LEVEL no imprimen nada: lo dice el turno.
  await turn('high')
  expect(await shown()).toBe('high')
  // Los textos son los de Claude Code 2.1.358. El selector no los da en command.run: solo pasan por session.append.
  await printed('Set effort level to max (this session only): Maximum capability with deepest reasoning.')
  expect(await shown()).toBe('max')
  // El de la sesión sigue al cambiar de modelo; el guardado es de cada modelo.
  model = 'claude-sonnet-5-5'
  await printed('Set model to `Sonnet 5.5` and saved as your default for new sessions')
  expect(await shown()).toBe('max')
  await printed('Set effort level to medium (saved as your default for new sessions): Balanced approach')
  expect(await shown()).toBe('medium')
  model = 'claude-opus-5-6'
  expect(await shown()).toBe('xhigh')
  // El selector de /model también lo cambia.
  await printed('Set model to `Opus 5.6` and saved as your default for new sessions · `max` effort for this session only')
  expect(await shown()).toBe('max')
  await printed('Set model to `Opus 5.6` and saved as your default for new sessions with `high` effort')
  expect(await shown()).toBe('high')
  await printed('Effort level set to auto')
  expect(await shown()).toBe('auto')
  await turn('medium')
  // Lo que no cambia el esfuerzo no toca el panel.
  await printed('CLAUDE_CODE_EFFORT_LEVEL=high overrides this session — clear it and low takes over')
  await printed('Ultracode on (this session only): dynamic workflows on every task. Effort stays xhigh.')
  expect(await shown()).toBe('medium')
})

test('consumo de un subagente', async () => {
  const a = { id: 'a1', type: 'Explore', desc: 'x', tokens: 56_400, out: 3_000, tools: 4, startedAt: 8_000 }
  expect(agentUsage(a, 30_000)).toBe('56k · ↓ 3k · 22s')
  expect(agentUsage({ ...a, endedAt: 20_000 }, 30_000)).toBe('56k · ↓ 3k · 12s')
})

test('un hook de settings.json aparece en Hooks y marca cuándo bloquea', async ($, on) => {
  on('settings.read', async () => ({ value: { hooks: { Stop: [], PreToolUse: [] } } }))
  on('classic.Stop', async () => ({ block: 'falta el changelog' }))
  on('clock.now', () => ({ value: 1_000 }))
  const props = {
    title: 'Cabina', isFocused: false, bodyColumns: 40, placement: 'dock' as const,
    scroll: { offset: 0, bodyRows: 60 }, view: {},
  }
  let ui = await $.ui.mount({ plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal', props })
  expect(await ui.find({ type: 'Text', text: /^HOOKS$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'PreToolUse' })).toBeDefined()
  await ui.unmount()

  await $.classic.Stop({ stop_hook_active: false })
  ui = await $.ui.mount({ plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal', props })
  expect(await ui.find({ type: 'Client', props: { props: { fmt: 'blocked · {n} ago' } } })).toBeDefined()
  await ui.unmount()
})

test('si classic.PreToolUse llega a Cabina, el seguimiento en vivo no se apaga', async ($, on) => {
  const saved: unknown[] = []
  on('config.list', () => ({ value: [{ key: 'cabina@cabina.track_hooks', label: 'track_hooks' }] }) as never)
  on('config.set', (_, e) => { saved.push(e); return { value: {} } as never })
  on('tool.call', () => ({ result: {} }))
  for (const i of [1, 2, 3]) await $.tool.call({ tool: 'Bash', command: `echo ${i}` })
  expect(saved).toEqual([])
})

test('sin seguimiento en vivo, un bloqueo de un hook sí aparece en Hooks', { options: { track_hooks: false } }, async ($, on) => {
  on('settings.read', async () => ({ value: { hooks: { Stop: [], PreToolUse: [] } } }))
  on('clock.now', () => ({ value: 1_000 }))
  const props = {
    title: 'Cabina', isFocused: false, bodyColumns: 40, placement: 'dock' as const,
    scroll: { offset: 0, bodyRows: 60 }, view: {},
  }
  let ui = await $.ui.mount({ plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal', props })
  expect(await ui.find({ type: 'Text', text: /^HOOKS$/ })).toBeUndefined()
  await ui.unmount()

  await $.session.append({
    message: { type: 'attachment', name: 'hook_blocking_error', content: [{ type: 'text', text: 'falta el changelog' }] },
    door: 'attachment', origin: { kind: 'hook', event: 'Stop' }, uuid: 'u1',
  } as never)
  ui = await $.ui.mount({ plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal', props })
  expect(await ui.find({ type: 'Text', text: /^HOOKS$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'PreToolUse' })).toBeUndefined()
  expect(await ui.find({ type: 'Client', props: { props: { fmt: 'blocked · {n} ago' } } })).toBeDefined()
  await ui.unmount()
})

test('ritmo de los límites: marca de ritmo uniforme y aviso si se agota antes del reinicio', async () => {
  const now = Date.parse('2026-10-27T12:00:00Z')
  const in2h = new Date(now + 2 * 3_600_000).toISOString()
  // Pasadas 3 de 5 horas: a ritmo uniforme iría por el 60 %.
  expect(pace({ kind: 'five_hour', percentUsed: 30, resetsAt: in2h }, now)).toEqual({ expected: 60, projected: 50, runsOutIn: undefined, critical: false })
  // 70 % en 3 de 5 horas: al reinicio iría por encima del 100 %, se queda en 100.
  expect(pace({ kind: 'five_hour', percentUsed: 70, resetsAt: in2h }, now)?.projected).toBe(100)
  // 90 % en 3 horas: el 10 % que queda dura 20 minutos, antes del reinicio.
  expect(pace({ kind: 'five_hour', percentUsed: 90, resetsAt: in2h }, now)?.runsOutIn).toBe(20 * 60_000)
  // 20 minutos es menos de una décima de 5 horas: crítico. Con 70 % se agota en 1h 17m: solo ritmo alto.
  expect(pace({ kind: 'five_hour', percentUsed: 90, resetsAt: in2h }, now)?.critical).toBe(true)
  expect(pace({ kind: 'five_hour', percentUsed: 70, resetsAt: in2h }, now)).toMatchObject({ critical: false })
  // En los primeros minutos de la ventana no se predice nada.
  const early = new Date(now + (5 * 60 - 5) * 60_000).toISOString()
  expect(pace({ kind: 'five_hour', percentUsed: 10, resetsAt: early }, now)?.runsOutIn).toBeUndefined()
  expect(pace({ kind: 'spend_limit', percentUsed: 50, resetsAt: in2h }, now)).toBeUndefined()
  expect(pace({ kind: 'five_hour', percentUsed: 50 }, now)).toBeUndefined()
})

test('líneas escritas por Edit y Write', async () => {
  expect(patchStat({ gitDiff: { additions: 3, deletions: 1 } })).toEqual({ plus: 3, minus: 1 })
  expect(patchStat({ structuredPatch: [{ lines: ['+a', '-b', ' c', '+d'] }] })).toEqual({ plus: 2, minus: 1 })
  expect(patchStat({ type: 'create', content: 'a\nb\nc', structuredPatch: [] })).toEqual({ plus: 3, minus: 0 })
  expect(patchStat(undefined)).toEqual({ plus: 0, minus: 0 })
})

test('historial de coste: hoy y los últimos 7 días', async () => {
  const now = new Date(2026, 9, 27, 15).getTime()
  expect(dayKey(now)).toBe('2026-10-27')
  const h = { '2026-10-27': 2, '2026-10-21': 1, '2026-10-20': 5 }
  expect(historyTotals(h, now)).toEqual({ today: 2, week: 3 })
})

test('línea de estado con el panel cerrado', async () => {
  const base = { model: '', ctxWindow: 0, limits: [], warned: [], compactions: 0, agents: [], crew: [], hooks: {}, cwd: '', now: 0,
    files: [], tools: {}, toolErr: {}, prompts: 0, ctxTrend: [], costTrend: [], tokIn: 0, tokOut: 0, tokCache: 0,
    byModel: {}, linesPlus: 0, linesMinus: 0, log: [] }
  expect(statusText(base)).toBeUndefined()
  expect(statusText({ ...base, ctxPercent: 42.4, costUsd: 3.2, limits: [{ kind: 'five_hour', percentUsed: 60 }] }))
    .toBe('Cabina · ctx 42% · 5h 60% · $3.20')
})

test('una edición suma sus líneas y un fallo se cuenta y entra en el registro', async ($, on) => {
  on('clock.now', () => ({ value: 1_000 }))
  on('tool.call', (_, e) => (e.tool === 'Edit'
    ? { result: { gitDiff: { additions: 3, deletions: 1 } } }
    : { result: {}, isError: true, text: 'boom' }) as never)
  await $.tool.call({ tool: 'Edit', file_path: '/p/x.ts', old_string: 'a', new_string: 'b' } as never)
  await $.tool.call({ tool: 'Bash', command: 'false' } as never)
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    props: { title: 'Cabina', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 80 }, view: {} },
  })
  expect(await ui.find({ type: 'Text', text: /\+3 −1/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^LOG$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Bash · boom' })).toBeDefined()
  await ui.unmount()
})

test('reconoce otra IA lanzada por Bash', () => {
  expect(externalAgent('agy -p "hola"')).toBe('Antigravity · agy')
  expect(externalAgent('~/.local/bin/agy -p "x" </dev/null')).toBe('Antigravity · agy')
  expect(externalAgent('cd src && gemini -p "x"')).toBe('Gemini · gemini')
  expect(externalAgent('out=$(codex exec "x")')).toBe('Codex · codex')
  expect(externalAgent('npm install -g @google/gemini-cli')).toBeUndefined()
  expect(externalAgent('grep agy README.md')).toBeUndefined()
  expect(externalAgent('ls ~/.gemini')).toBeUndefined()
  expect(externalAgent('which agy; agy --help 2>&1 | head -30')).toBeUndefined()
  expect(externalAgent('agy --version')).toBeUndefined()
  expect(externalAgent('agy -p "Di hola" --print-timeout 90s')).toBe('Antigravity · agy')
  expect(externalAgent('agy --print-timeout 90s')).toBeUndefined()
  expect(externalAgent('codex --help')).toBeUndefined()
})

test('una IA externa sale en Agentes y en el registro', async ($, on) => {
  on('clock.now', () => ({ value: 1_000 }))
  on('tool.call', () => ({ result: {} }) as never)
  await $.tool.call({ tool: 'Bash', command: 'agy -p "hola"' } as never)
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    props: { title: 'Cabina', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 80 }, view: {} },
  })
  // Una fila en Agentes (su Text y el atenuado de dentro) y una en el registro, no más.
  expect((await ui.findAll({ type: 'Text', text: /Antigravity/ })).length).toBe(3)
  expect(agentUsage({ id: 'x', type: 'external', desc: '', tokens: 0, out: 0, tools: 0, startedAt: 0, endedAt: 12_000, external: true }, 0)).toBe('12s')
  await ui.unmount()
})

test('un ! de la persona con otra IA también sale en Agentes', async ($, on) => {
  const clock = mock.clock(on)
  const row = (uuid: string, text: string) => $.session.append({
    message: { type: 'user', content: [{ type: 'text', text }] }, door: 'prompt', origin: { kind: 'user' }, uuid,
  } as never)
  await row('b1', '<bash-input> agy -p "hola que tal"</bash-input>')
  await row('b2', '<bash-input>ls</bash-input>')
  const props = { title: 'Cabina', isFocused: false, bodyColumns: 60, placement: 'dock' as const, scroll: { offset: 0, bodyRows: 80 }, view: {} }
  let ui = await $.ui.mount({ plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal', props })
  expect(await ui.find({ type: 'Text', text: /◆/ })).toBeDefined()
  await ui.unmount()
  await clock.advance(8_000)
  await row('b3', '<bash-stdout>¡Hola! Muy bien.</bash-stdout><bash-stderr></bash-stderr>')
  ui = await $.ui.mount({ plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal', props })
  expect(await ui.find({ type: 'Text', text: /◆/ })).toBeUndefined()
  expect((await ui.findAll({ type: 'Text', text: /Antigravity/ })).length).toBe(3)
  expect(await ui.find({ type: 'Text', text: '8s' })).toBeDefined()
  await ui.unmount()
})

test('compactar pide una segunda pulsación', async ($, on) => {
  const ran: string[] = []
  const clock = mock.clock(on)
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }) as never)
  on('session.measure', () => ({ changed: [] }) as never)
  on('command.run', (_, e) => {
    ran.push(e.command)
    return { text: '' } as never
  })
  await $.session.measure({ context: { tokens: 80_000, window: 100_000, percent: 80 }, rateLimits: [], changed: [] } as never)
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    props: { title: 'Cabina', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  })
  await ui.press({ key: 'compact' })
  await clock.settle()
  expect(ran).toEqual([])
  expect(await ui.find({ key: 'compact' })).toMatchObject({ props: { label: 'compact? press again' } })
  await ui.press({ key: 'compact' })
  await clock.settle()
  expect(ran).toEqual(['compact'])
  await ui.unmount()
})

test('encima del prompt, un resumen corto', async $ => {
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    viewport: { columns: 96, rows: 30, isFullscreen: true },
    props: { title: 'Cabina', isFocused: false, bodyColumns: 60, placement: 'inline', scroll: { offset: 0, bodyRows: 8 }, view: {} },
  })
  expect(await ui.find({ type: 'Text', text: /^Context$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^USAGE$/ })).toBeUndefined()
  // Lateral elegido y la ventana estrecha: dice por qué no está a la derecha.
  expect(await ui.find({ type: 'Text', text: '▲ The side pane needs 110 columns (now 96)' })).toBeDefined()
  await ui.unmount()
})

test('encima del prompt sin pantalla completa: dice cómo activarla', async $ => {
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    viewport: { columns: 200, rows: 50, isFullscreen: false },
    props: { title: 'Cabina', isFocused: false, bodyColumns: 120, placement: 'inline', scroll: { offset: 0, bodyRows: 8 }, view: {} },
  })
  expect(await ui.find({ type: 'Text', text: '▲ The side pane needs fullscreen (/tui fullscreen; not over SSH from Windows)' })).toBeDefined()
  await ui.unmount()
})

test('trabajando, el cronómetro avanza solo en terminal y es texto en móvil', async ($, on) => {
  on('clock.now', () => ({ value: 1_000 }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  await $.turn.start({ text: 'hola', turnId: 't1' } as never)
  for (const surface of ['terminal', 'mobile'] as const) {
    const ui = await $.ui.mount({
      plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface,
      props: { title: 'Cabina', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
    })
    if (surface === 'terminal') expect(await ui.find({ key: 'busy' })).toMatchObject({ type: 'Client' })
    else expect(await ui.find({ type: 'Text', text: '0s' })).toBeDefined()
    await ui.unmount()
  }
})

test('con un agente en marcha y el fondo de la terminal, el panel se dibuja', async ($, on) => {
  on('clock.now', () => ({ value: 1_000 }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('agent.list', () => ({ value: [{ id: 'a1', type: 'Explore', description: 'Buscar', status: 'running' }] }) as never)
  await $.turn.start({ text: '', turnId: 't1', agentId: 'a1' } as never)
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    props: { title: 'Cabina', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  })
  expect(await ui.find({ key: 'agent-a1' })).toMatchObject({ type: 'Client' })
  // El tiempo va en la misma fila que los tokens, no en una caja aparte.
  const row = await ui.find({ type: 'Box', text: /^0 · ↓ 0 · $/ })
  expect(row?.children.map(c => (c as { type: string }).type)).toEqual(['Text', 'Client'])
  await ui.unmount()
})

test('la cuenta en uso se ve en «Proyecto»', async ($, on) => {
  on('prompt.context', (_, e) => ({ blocks: e.blocks }))
  await $.prompt.context({ blocks: [{ name: 'userEmail', text: "The user's email address is ana.p@mail.co.uk. Use it only to identify the user." }] })
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    props: { title: 'Cabina', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  })
  expect(await ui.find({ type: 'Text', text: '@ ana.p@mail.co.uk' })).toBeDefined()
  await ui.unmount()
})

test('la cuenta: si una fuente falla, pasa a la siguiente', async ($, on) => {
  mock.env(on, { HOME: '/home/ana' })
  const tried: string[] = []
  on('session.identity', () => ({ value: { deny: 'no gestionado' } }) as never)
  on('fs.read', (_, e) => {
    tried.push(e.path)
    if (e.path === '/home/ana/.claude.json') throw new Error('ENOENT')
    return { value: JSON.stringify({ oauthAccount: { emailAddress: 'ana@trabajo.es' } }) } as never
  })
  on('ui.panes', () => ({ value: [] }))
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  await $.prompt.submit({ text: 'hola' } as never)
  expect(tried).toEqual(['/home/ana/.claude.json', '/home/ana/.claude/.config.json'])
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    props: { title: 'Cabina', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  })
  expect(await ui.find({ type: 'Text', text: '@ ana@trabajo.es' })).toBeDefined()
  await ui.unmount()
})

test('el plan y la organización junto a la cuenta', () => {
  expect(planLabel('claude_team', 'BNT')).toBe('Team · BNT')
  expect(planLabel('claude_max', "ana@gmail.com's Organization")).toBe('Max')
  expect(planLabel(undefined, undefined)).toBeUndefined()
})

test('al cambiar de cuenta avisa, y Coste separa lo de esta cuenta', async ($, on) => {
  const today = dayKey(1_000)
  mock.store(on, { lastAccount: 'vieja@x.com', history: { [today]: 5 }, historyByAccount: { 'ana@trabajo.es': { [today]: 2 } } })
  mock.env(on, { HOME: '/home/ana' })
  const toasts: string[] = []
  on('clock.now', () => ({ value: 1_000 }))
  on('ui.toast', (_, e) => { toasts.push(String((e as { text?: string }).text ?? e)); return { value: {} } as never })
  on('ui.panes', () => ({ value: [] }))
  on('session.identity', () => ({ value: { deny: 'no gestionado' } }) as never)
  on('fs.read', () => ({ value: JSON.stringify({ oauthAccount: { emailAddress: 'ana@trabajo.es', organizationType: 'claude_team', organizationName: 'BNT' } }) }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  await $.prompt.submit({ text: 'hola' } as never)
  expect(toasts.join()).toContain('ana@trabajo.es')
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    props: { title: 'Cabina', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  })
  expect(await ui.find({ type: 'Text', text: ' · Team · BNT' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Account/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^All/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '$2.00' })).toBeDefined()
  await ui.unmount()
})

test('tras compactar, la barra de contexto se encoge hasta la estimación local', async ($, on) => {
  const clock = mock.clock(on)
  let compacted = false
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }) as never)
  on('session.measure', () => ({ changed: [] }) as never)
  on('classic.PostCompact', () => ({}) as never)
  on('session.usage', () => ({ value: {
    startedAt: 0, rateLimits: [],
    // Recién compactado el motor no da tokens: solo la estimación del desglose.
    context: compacted
      ? { window: 100_000, breakdown: { totalTokens: 20_000, isAutoCompactEnabled: false } }
      : { tokens: 80_000, window: 100_000, percent: 80 },
  } }) as never)
  await $.session.measure({ context: { tokens: 80_000, window: 100_000, percent: 80 }, rateLimits: [], changed: [] } as never)
  compacted = true
  await $.classic.PostCompact({ trigger: 'manual', compact_summary: '' } as never)
  const pct = async () => {
    const ui = await $.ui.mount({
      plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
      props: { title: 'Cabina', isFocused: false, bodyColumns: 60, placement: 'inline', scroll: { offset: 0, bodyRows: 8 }, view: {} },
    })
    const n = Number((await ui.find({ type: 'Text', text: /^\d+%$/ }))?.text.slice(0, -1))
    await ui.unmount()
    return n
  }
  await clock.advance(120)
  const mid = await pct()
  expect(mid).toBeLessThan(80)
  expect(mid).toBeGreaterThan(20)
  await clock.advance(1_000)
  expect(await pct()).toBe(20)
})

test('límite pasado el reinicio: la ventana vuelve a 0 % con el siguiente reinicio', () => {
  const now = Date.parse('2026-10-27T12:00:00Z')
  const ago = new Date(now - 60_000).toISOString()
  expect(rollLimit({ kind: 'five_hour', percentUsed: 21, resetsAt: ago }, now))
    .toEqual({ kind: 'five_hour', percentUsed: 0, resetsAt: new Date(now - 60_000 + 5 * 3_600_000).toISOString() })
  // Justo en el reinicio ya cuenta la ventana nueva; varias ventanas atrás salta a la siguiente que viene.
  expect(rollLimit({ kind: 'five_hour', percentUsed: 9, resetsAt: new Date(now).toISOString() }, now).resetsAt)
    .toBe(new Date(now + 5 * 3_600_000).toISOString())
  expect(Date.parse(rollLimit({ kind: 'five_hour', percentUsed: 9, resetsAt: new Date(now - 11 * 3_600_000).toISOString() }, now).resetsAt!)).toBe(now + 4 * 3_600_000)
  expect(rollLimit({ kind: 'spend_limit', percentUsed: 50, resetsAt: ago }, now)).toEqual({ kind: 'spend_limit', percentUsed: 50, resetsAt: undefined })
  const live = { kind: 'seven_day', percentUsed: 47, resetsAt: new Date(now + 1000).toISOString() }
  expect(rollLimit(live, now)).toBe(live)
})

test('un límite crítico avisa una sola vez en su ventana', async ($, on) => {
  const now = Date.parse('2026-10-27T12:00:00Z')
  on('clock.now', () => ({ value: now }))
  on('ui.status', () => ({ value: undefined }) as never)
  on('session.measure', () => ({ changed: [] }) as never)
  const sent: string[] = []
  on('ui.notify', (_, e) => { sent.push(e.text); return { value: { isSent: true } } as never })
  // 90 % en 3 de 5 horas: el 10 % que queda dura 20 minutos.
  const measure = (pct: number) => $.session.measure({
    context: { tokens: 1, window: 100, percent: 1 }, changed: [],
    rateLimits: [{ kind: 'five_hour', percentUsed: pct, resetsAt: new Date(now + 2 * 3_600_000).toISOString() }],
  } as never)
  await measure(90)
  await measure(92)
  expect(sent).toEqual(['▲ 5 hours 90% · runs out in 20m'])
})

test('el ▲ también sale en la línea de estado', () => {
  const now = Date.parse('2026-10-27T12:00:00Z')
  const base = { model: '', ctxWindow: 0, limits: [], warned: [], compactions: 0, agents: [], crew: [], hooks: {}, cwd: '', now,
    files: [], tools: {}, toolErr: {}, prompts: 0, ctxTrend: [], costTrend: [], tokIn: 0, tokOut: 0, tokCache: 0,
    byModel: {}, linesPlus: 0, linesMinus: 0, log: [] }
  const resetsAt = new Date(now + 2 * 3_600_000).toISOString()
  expect(statusText({ ...base, limits: [{ kind: 'five_hour', percentUsed: 90, resetsAt }] })).toBe('Cabina · 5h 90% ▲')
  expect(statusText({ ...base, limits: [{ kind: 'five_hour', percentUsed: 30, resetsAt }] })).toBe('Cabina · 5h 30%')
})

test('la cuenta atrás del reinicio avanza sola en terminal y es texto en móvil', async ($, on) => {
  const now = Date.parse('2026-10-27T12:00:00Z')
  on('clock.now', () => ({ value: now }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('ui.status', () => ({ value: undefined }) as never)
  on('session.measure', () => ({ changed: [] }) as never)
  await $.session.measure({
    context: { tokens: 1, window: 100, percent: 1 }, changed: [],
    rateLimits: [{ kind: 'five_hour', percentUsed: 10, resetsAt: new Date(now + 90 * 60_000).toISOString() }],
  } as never)
  // Empezar un turno deja la hora en el estado, como el reloj del panel.
  await $.turn.start({ text: '', turnId: 't1' } as never)
  for (const surface of ['terminal', 'mobile'] as const) {
    const ui = await $.ui.mount({
      plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface,
      props: { title: 'Cabina', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
    })
    if (surface === 'terminal') expect(await ui.find({ key: 'reset-five_hour' })).toMatchObject({ type: 'Client', props: { width: 7, height: 1, props: { until: now + 90 * 60_000 } } })
    else expect(await ui.find({ type: 'Text', text: '1h 30m' })).toBeDefined()
    await ui.unmount()
  }
})

test('los límites de otra sesión de la misma cuenta se adoptan si son más nuevos', async ($, on) => {
  const clock = mock.clock(on, { now: Date.parse('2026-10-27T12:00:00Z') })
  const store: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: store[(e as { key: string }).key] }) as never)
  on('store.set', (_, e) => { const { key, value } = e as { key: string; value: unknown }; store[key] = value; return { value: undefined } as never })
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }) as never)
  on('session.measure', () => ({ changed: [] }) as never)
  on('classic.PostCompact', () => ({}) as never)
  const resetsAt = new Date(clock.now() + 2 * 3_600_000).toISOString()
  const five = (pct: number) => [{ kind: 'five_hour', percentUsed: pct, resetsAt }]
  // La sesión propia aún cree tener 37 %.
  on('session.usage', () => ({ value: { startedAt: 0, rateLimits: five(37), context: { tokens: 1, window: 100, percent: 1 } } }) as never)
  const shown = async () => {
    const ui = await $.ui.mount({
      plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
      props: { title: 'Cabina', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
    })
    const n = (await ui.find({ type: 'Text', text: /^(37|38|99)%$/ }))?.text
    await ui.unmount()
    return n
  }
  await $.session.measure({ context: { tokens: 1, window: 100, percent: 1 }, changed: [], rateLimits: five(37) } as never)
  expect((store.limits as { limits: unknown }).limits).toEqual(five(37))
  // Otra sesión responde un minuto después con 38 %; esta lo adopta al refrescar.
  await clock.advance(60_000)
  store.limits = { at: clock.now(), limits: five(38) }
  await $.classic.PostCompact({ trigger: 'manual', compact_summary: '' } as never)
  expect(await shown()).toBe('38%')
  // De otra cuenta, no.
  store.limits = { at: clock.now() + 1, account: 'otra@x.com', limits: five(99) }
  await $.classic.PostCompact({ trigger: 'manual', compact_summary: '' } as never)
  expect(await shown()).toBe('38%')
})

test('con fondo claro, la previsión de un límite se ve: un tono más suave del color del tema, sin atenuar', { options: { background: 'light', theme: 'github' } }, async ($, on) => {
  const now = Date.parse('2026-10-27T12:00:00Z')
  on('clock.now', () => ({ value: now }))
  on('ui.status', () => ({ value: undefined }) as never)
  on('session.measure', () => ({ changed: [] }) as never)
  // Lo que session.start pregunta al motor, respondido en blanco: deja la hora puesta en el panel.
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: {} }) as never)
  on('settings.read', () => ({ value: {} }) as never)
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
  on('fs.read', () => ({ value: '{}' }) as never)
  on('http.fetch', () => ({ value: { status: 404, ok: false, headers: {}, text: '' } }))
  on('session.cwd', () => ({ value: '/p' }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('session.turns', () => ({ value: 0 }))
  on('session.usage', () => ({ value: { context: { tokens: 0, window: 0 }, rateLimits: [] } }) as never)
  on('clock.every', () => ({ value: {} }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  await $.session.start({ cwd: '/p', surface: 'terminal', isInteractive: true })
  // 30 % en 3 de 5 horas: al reinicio iría por el 50 %.
  await $.session.measure({
    context: { tokens: 1, window: 100, percent: 1 }, changed: [],
    rateLimits: [{ kind: 'five_hour', percentUsed: 30, resetsAt: new Date(now + 2 * 3_600_000).toISOString() }],
  } as never)
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'Pane', requestId: 'cabina', surface: 'terminal',
    props: { title: 'Cabina', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
  })
  // Sin dimColor (sobre claro se perdía): el verde del tema fundido a medias con el fondo pintado.
  const theme = themeOf('github', 'light', true)
  const want = aheadOf(theme.ok, surfaceOf('github', 'light')!.bg)
  const runs = await ui.findAll({ type: 'Text', text: /^━+$/ })
  const ahead = runs.find(r => r.props.color === want)
  expect(ahead).toBeDefined()
  expect(ahead?.props.dimColor).toBeUndefined()
  expect(runs.some(r => r.props.color === theme.ok)).toBe(true)
  await ui.unmount()
})
