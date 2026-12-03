import { expect, test } from 'claude-code/testing'

const SETTINGS = {
  plugin: 'cabina',
  component: 'Pane',
  requestId: 'cabina',
  props: {
    title: 'Cabina',
    isFocused: true,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const ROWS = ['language', 'customLanguage', 'theme'].map(f => ({ key: `cabina.${f}`, label: f }))

test('elegir tema e idioma en el panel de ajustes lo guarda en /config, en cada superficie', async ($, on) => {
  // Hace de /config: lista las tres filas del mod y apunta lo que se guarda.
  const saved: Record<string, unknown> = {}
  on('config.list', () => ({ value: ROWS }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('config.set', (_, e) => {
    saved[e.key] = e.value
    return { value: e.value } as never
  })
  for (const surface of ['terminal', 'desktop', 'vscode'] as const) {
    const ui = await $.ui.mount({ ...SETTINGS, surface })
    await ui.press({ key: 'settings' })
    await ui.select({ key: 'theme', value: 'dracula' })
    await ui.select({ key: 'language', value: 'es' })
    expect(saved['cabina.theme']).toBe('dracula')
    expect(saved['cabina.language']).toBe('es')
    await ui.press({ key: 'close' })
    expect(await ui.find({ type: 'Text', text: /Context/ })).toBeDefined()
    await ui.unmount()
  }
  // Móvil no tiene Select: botones.
  const ui = await $.ui.mount({ ...SETTINGS, surface: 'mobile' })
  await ui.press({ key: 'settings' })
  await ui.press({ key: 'theme-nord' })
  await ui.press({ key: 'lang-fr' })
  expect(saved['cabina.theme']).toBe('nord')
  expect(saved['cabina.language']).toBe('fr')
  await ui.unmount()
})

test('/cabina theme y /cabina language guardan sin abrir nada', async ($, on) => {
  // Hace de /config: lista las tres filas del mod y apunta lo que se guarda.
  const saved: Record<string, unknown> = {}
  on('config.list', () => ({ value: ROWS }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('config.set', (_, e) => {
    saved[e.key] = e.value
    return { value: e.value } as never
  })
  await $.command.run({ command: 'cabina', args: 'theme nord' } as never)
  expect(saved['cabina.theme']).toBe('nord')
  await $.command.run({ command: 'cabina', args: 'idioma swahili' } as never)
  expect(saved['cabina.customLanguage']).toBe('swahili')
  expect(saved['cabina.language']).toBe('custom')
  const bad = await $.command.run({ command: 'cabina', args: 'theme rosa' } as never)
  expect(JSON.stringify(bad)).toContain('catppuccin')
})

test('los apartados ocultos no se dibujan y ⚙ Ajustes sigue a mano', { options: { show_cost: false, show_project: false } }, async $ => {
  const ui = await $.ui.mount({ ...SETTINGS, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^USAGE$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^COST$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^PROJECT$/ })).toBeUndefined()
  expect(await ui.find({ key: 'settings' })).toBeDefined()
  await ui.unmount()
})

test('elegir un apartado en Ajustes lo oculta, y otra vez lo muestra', { options: { show_trend: false } }, async ($, on) => {
  const saved: Record<string, unknown> = {}
  on('config.list', () => ({ value: ['show_trend', 'show_files'].map(f => ({ key: `cabina.${f}`, label: f })) }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('config.set', (_, e) => {
    saved[e.key] = e.value
    return { value: e.value } as never
  })
  const ui = await $.ui.mount({ ...SETTINGS, surface: 'terminal' })
  await ui.press({ key: 'settings' })
  await ui.select({ key: 'sections', value: 'files' })
  expect(saved['cabina.show_files']).toBe(false)
  await ui.select({ key: 'sections', value: 'trend' })
  expect(saved['cabina.show_trend']).toBe(true)
  await ui.unmount()
})

test('/cabina close y /cabina cerrar cierran el panel', async ($, on) => {
  const closed: string[] = []
  on('ui.close', (_, e) => {
    closed.push(e.id)
    return { value: undefined } as never
  })
  await $.command.run({ command: 'cabina', args: 'close' } as never)
  await $.command.run({ command: 'cabina', args: 'cerrar' } as never)
  expect(closed).toEqual(['cabina', 'cabina'])
})

test('Opciones y Presupuesto se cambian desde Ajustes', { options: { status_line: true } }, async ($, on) => {
  const saved: Record<string, unknown> = {}
  const toasts: unknown[] = []
  on('config.list', () => ({ value: ['status_line', 'daily_budget'].map(f => ({ key: `cabina.${f}`, label: f })) }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', (_, e) => { toasts.push(e); return { value: {} } as never })
  on('config.set', (_, e) => {
    saved[e.key] = e.value
    return { value: e.value } as never
  })
  const ui = await $.ui.mount({ ...SETTINGS, surface: 'terminal' })
  await ui.press({ key: 'settings' })
  await ui.select({ key: 'options', value: 'status_line' })
  expect(saved['cabina.status_line']).toBe(false)
  await ui.input({ key: 'budget', text: '7,5' })
  expect(saved['cabina.daily_budget']).toBe('7.5')
  await ui.input({ key: 'budget', text: 'mucho' })
  expect(saved['cabina.daily_budget']).toBe('7.5')
  expect(toasts.length).toBe(1)
  await ui.input({ key: 'budget', text: '' })
  expect(saved['cabina.daily_budget']).toBe('')
  await ui.unmount()
})

test('vista reducida: cierra el panel que siguiera abierto y no lo abre', { options: { layout: 'compact', status_line: false } }, async ($, on) => {
  const opened: unknown[] = []
  const status: unknown[] = []
  on('ui.open', (_, e) => { opened.push(e); return { value: { isPlaced: true } } })
  const closed: string[] = []
  on('ui.status', (_, e) => { status.push(e); return { value: undefined } as never })
  on('ui.close', (_, e) => { closed.push(e.id); return { value: undefined } as never })
  // Lo que session.start pregunta al motor, respondido en blanco.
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
  on('clock.now', () => ({ value: 0 }))
  on('clock.every', () => ({ value: {} }) as never)
  on('ui.panes', () => ({ value: [] }) as never)
  await $.session.start({ cwd: '/p', surface: 'terminal', isInteractive: true })
  expect(opened.length).toBe(0)
  expect(closed).toEqual(['cabina'])
  // La franja lo enseña: la línea de estado se vacía.
  expect(status).toEqual([{ text: undefined }])
})

test('vista reducida: el resumen va en la franja de encima del prompt', { options: { layout: 'compact' } }, async $ => {
  const ui = await $.ui.mount({
    plugin: 'cabina', component: 'AbovePrompt', requestId: 'cabina', surface: 'terminal',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
  } as never)
  expect(await ui.find({ type: 'Text', text: /^Context$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^USAGE$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /side pane needs/ })).toBeUndefined()
  await ui.unmount()
})

test('vista reducida: ⚙ Ajustes abre los ajustes, y cerrarlos cierra el panel', { options: { layout: 'compact' } }, async ($, on) => {
  const opened: unknown[] = []
  const closed: string[] = []
  on('ui.open', (_, e) => { opened.push(e); return { value: { isPlaced: true } } })
  on('ui.close', (_, e) => { closed.push(e.id); return { value: undefined } as never })
  const band = await $.ui.mount({
    plugin: 'cabina', component: 'AbovePrompt', requestId: 'cabina', surface: 'terminal',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
  } as never)
  await band.press({ key: 'settings' })
  expect(opened.length).toBe(1)
  await band.unmount()
  const pane = await $.ui.mount({ ...SETTINGS, surface: 'terminal' })
  expect(await pane.find({ key: 'theme' })).toBeDefined()
  await pane.press({ key: 'close' })
  expect(closed).toEqual(['cabina'])
  await pane.unmount()
})

test('elegir la vista en Ajustes la guarda', async ($, on) => {
  const saved: Record<string, unknown> = {}
  on('config.list', () => ({ value: [{ key: 'cabina.layout', label: 'layout' }] }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('config.set', (_, e) => {
    saved[e.key] = e.value
    return { value: e.value } as never
  })
  const ui = await $.ui.mount({ ...SETTINGS, surface: 'terminal' })
  await ui.press({ key: 'settings' })
  await ui.select({ key: 'layout', value: 'compact' })
  expect(saved['cabina.layout']).toBe('compact')
  await ui.unmount()
})

test('– pasa el panel a reducida', async ($, on) => {
  const saved: Record<string, unknown> = {}
  on('config.list', () => ({ value: [{ key: 'cabina.layout', label: 'layout' }] }) as never)
  on('config.set', (_, e) => { saved[e.key] = e.value; return { value: e.value } as never })
  const ui = await $.ui.mount({ ...SETTINGS, surface: 'terminal' })
  expect(await ui.find({ key: 'to-panel' })).toBeUndefined()
  await ui.press({ key: 'to-compact' })
  expect(saved['cabina.layout']).toBe('compact')
  await ui.unmount()
})

test('□ en reducida abre el panel y lo guarda como completo', { options: { layout: 'compact' } }, async ($, on) => {
  const saved: Record<string, unknown> = {}
  const opened: unknown[] = []
  on('config.list', () => ({ value: [{ key: 'cabina.layout', label: 'layout' }] }) as never)
  on('config.set', (_, e) => { saved[e.key] = e.value; return { value: e.value } as never })
  on('ui.open', (_, e) => { opened.push(e); return { value: { isPlaced: true } } })
  const band = await $.ui.mount({
    plugin: 'cabina', component: 'AbovePrompt', requestId: 'cabina', surface: 'terminal',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
  } as never)
  expect(await band.find({ key: 'to-compact' })).toBeUndefined()
  await band.press({ key: 'to-panel' })
  expect(opened.length).toBe(1)
  expect(saved['cabina.layout']).toBe('panel')
  await band.unmount()
})

test('Lateral sin pantalla completa guarda la vista y lanza /tui fullscreen', { options: { layout: 'compact' } }, async ($, on) => {
  const saved: Record<string, unknown> = {}
  const ran: string[] = []
  on('config.list', () => ({ value: [{ key: 'cabina.layout', label: 'layout' }] }) as never)
  on('config.set', (_, e) => { saved[e.key] = e.value; return { value: e.value } as never })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('command.run', (_, e) => { ran.push(`${e.command} ${e.args}`); return { text: '' } as never })
  const band = await $.ui.mount({
    plugin: 'cabina', component: 'AbovePrompt', requestId: 'cabina', surface: 'terminal',
    viewport: { columns: 200, rows: 50, isFullscreen: false },
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
  } as never)
  await band.press({ key: 'to-panel' })
  expect(saved['cabina.layout']).toBe('panel')
  expect(ran).toEqual(['tui fullscreen'])
  await band.unmount()
})

test('Lateral ya en pantalla completa no lanza /tui', { options: { layout: 'compact' } }, async ($, on) => {
  const ran: string[] = []
  on('config.list', () => ({ value: [{ key: 'cabina.layout', label: 'layout' }] }) as never)
  on('config.set', (_, e) => ({ value: e.value }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('command.run', (_, e) => { ran.push(e.command); return { text: '' } as never })
  const band = await $.ui.mount({
    plugin: 'cabina', component: 'AbovePrompt', requestId: 'cabina', surface: 'terminal',
    viewport: { columns: 200, rows: 50, isFullscreen: true },
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
  } as never)
  await band.press({ key: 'to-panel' })
  expect(ran).toEqual([])
  await band.unmount()
})

test('en un panel estrecho el interruptor de vista no corta el modelo: se oculta «idle»', async $ => {
  // Sin modelo en el test («—»): el interruptor y «idle» piden unas 25 columnas.
  for (const [bodyColumns, idle] of [[60, true], [24, false]] as const) {
    const ui = await $.ui.mount({ ...SETTINGS, surface: 'terminal', props: { ...SETTINGS.props, bodyColumns } })
    expect(await ui.find({ key: 'to-compact' })).toBeDefined()
    expect((await ui.find({ type: 'Text', text: /^idle$/ })) !== undefined).toBe(idle)
    await ui.unmount()
  }
})
