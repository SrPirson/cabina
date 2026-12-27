import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { ALERT_SETTLE } from '../hooks/register'
import { SOUND_IDS, soundPlayers, VOLUMES, wavOf } from '../hooks/sounds'

// `players`: los reproductores instalados; los demás no arrancan, como en el motor.
type World = { platform?: string; focus?: string; players?: string[]; isInteractive?: boolean }

// Arranca la sesión con el motor respondido en blanco; `heard` apunta lo que suena y lo que se notifica.
const start = async ($: Engine, on: On, { platform = 'windows', focus = 'unknown', players = ['powershell.exe'], isInteractive = true }: World = {}) => {
  const heard: string[] = []
  const written: string[] = []
  const clock = mock.clock(on)
  mock.store(on)
  mock.env(on, {})
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.state', (_, e) => ({ status: e.status }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('turn.complete', () => ({ text: '' }))
  on('command.register', () => ({ value: {} }) as never)
  on('settings.read', () => ({ value: {} }) as never)
  on('process.run', (_, e) => {
    if (e.argv[0] === 'wslpath') return { value: { exitCode: 0, stdout: `\\\\wsl.localhost\\U${e.argv[2]}\n`, stderr: '' } } as never
    const wav = /(wsl\.localhost.*)?data\/([\w-]+)\.wav/.exec(e.argv.join(' '))
    if (!wav) return { value: { exitCode: 1, stdout: '', stderr: '' } } as never
    if (!written.includes(`/data/${wav[2]}.wav`)) throw new Error('sin archivo')
    if (!players.includes(e.argv[0]!)) throw new Error('ENOENT')
    heard.push(`${e.argv[0]} ${wav[1] ? 'wsl ' : ''}${wav[2]}`)
    return { value: { exitCode: 0, stdout: '', stderr: '' } } as never
  })
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }) as never)
  on('fs.write', (_, e) => { written.push(e.path.replace(/^[A-Z]:/, '').replace(/\\/g, '/')); return { value: undefined } as never })
  on('audio.play', (_, e) => { if (platform === 'macos') heard.push(`audio ${e.clip.mime}`); return { value: undefined } as never })
  on('ui.notify', (_, e) => { heard.push(`notify ${e.text}`); return { value: { isSent: true, channel: 'terminal_bell' } } as never })
  on('state.get', { plugin: 'engine', key: 'focus' }, () => ({ value: { value: focus, version: 1 } }) as never)
  on('fs.read', () => ({ value: '{}' }) as never)
  on('http.fetch', () => ({ value: { status: 404, ok: false, headers: {}, text: '' } }))
  on('session.info', () => ({ value: { transcriptPath: '', platform } }) as never)
  on('session.cwd', () => ({ value: '/p' }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('session.turns', () => ({ value: 0 }))
  on('session.usage', () => ({ value: { context: { tokens: 0, window: 0 }, rateLimits: [] } }) as never)
  on('session.surfaces', () => ({ value: [] }) as never)
  on('ui.panes', () => ({ value: [] }) as never)
  on('ui.status', () => ({ value: undefined }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  await $.session.start({ cwd: '/p', surface: isInteractive ? 'terminal' : null, isInteractive })
  const state = (status: string, waitingFor?: string) => $.session.state({ status, waitingFor } as never)
  return { heard, clock, state, settle: () => clock.advance(ALERT_SETTLE) }
}

test('suena una vez al terminar, y no en el hueco entre un agente y el turno que despierta', async ($, on) => {
  const { heard, clock, state, settle } = await start($, on)
  await state('busy')
  await state('idle')
  await clock.advance(ALERT_SETTLE - 1)
  await state('busy')
  await settle()
  expect(heard).toEqual([])
  await state('idle')
  await settle()
  expect(heard).toEqual(['powershell.exe chime-40'])
  // Abrir y cerrar un diálogo sin haber trabajado: nada.
  await state('waiting', 'dialog open')
  await settle()
  await state('idle')
  await settle()
  expect(heard).toEqual(['powershell.exe chime-40'])
})

test('interrumpir con Esc no suena; el mensaje que estaba en cola, al acabar, sí', async ($, on) => {
  const { heard, state, settle } = await start($, on)
  await state('busy')
  await $.turn.start({ text: '', turnId: 't1' } as never)
  await state('idle')
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: true, reason: 'aborted', turnId: 't1' } as never)
  await settle()
  expect(heard).toEqual([])
  await $.turn.start({ text: '', turnId: 't2' } as never)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, reason: 'answer', turnId: 't2' } as never)
  await state('idle')
  await settle()
  expect(heard).toEqual(['powershell.exe chime-40'])
})

test('avisa con su propio sonido si espera un permiso', { options: { alert_done: 'off', alert_waiting: 'bell', alert_volume: '80' } }, async ($, on) => {
  const { heard, state, settle } = await start($, on, { platform: 'linux', players: ['paplay', 'aplay'] })
  await state('busy')
  await state('waiting', 'permission prompt')
  await settle()
  expect(heard).toEqual(['paplay bell-80'])
  await state('busy')
  await state('idle')
  await settle()
  expect(heard).toEqual(['paplay bell-80'])
})

for (const [focus, sounds] of [['focused', []], ['blurred', ['powershell.exe chime-40']], ['unknown', ['powershell.exe chime-40']]] as const) {
  test(`solo en segundo plano, con la terminal «${focus}»`, { options: { alert_unfocused: true } }, async ($, on) => {
    const { heard, state, settle } = await start($, on, { focus })
    await state('busy')
    await state('idle')
    await settle()
    expect(heard).toEqual([...sounds])
  })
}

for (const [platform, players, sounds] of [
  ['windows', ['powershell.exe'], ['powershell.exe chime-40']],
  ['macos', [], ['audio audio/wav']],
  ['linux', ['pw-play', 'paplay'], ['pw-play chime-40']],
  ['linux', ['aplay'], ['aplay chime-40']],
  ['wsl', ['powershell.exe', 'paplay'], ['powershell.exe wsl chime-40']],
  ['unknown', ['ffplay'], ['ffplay chime-40']],
] as const) {
  test(`suena en ${platform} con ${players.join(', ') || '$.audio.play'}`, async ($, on) => {
    const { heard, state, settle } = await start($, on, { platform, players: [...players] })
    await state('busy')
    await state('idle')
    await settle()
    expect(heard).toEqual([...sounds])
  })
}

// El motor cambia por el predeterminado lo que no esté en el userConfig del manifiesto: así se ve que no falta ninguno.
SOUND_IDS.forEach((id, i) => {
  const alert_volume = VOLUMES[i % VOLUMES.length]!
  test(`/config admite ${id} al ${alert_volume} %, y suena`, { options: { alert_done: id, alert_waiting: id, alert_volume } }, async ($, on) => {
    const { heard, state, settle } = await start($, on)
    await state('busy')
    await state('waiting', 'permission prompt')
    await settle()
    await state('idle')
    await settle()
    expect(heard).toEqual([`powershell.exe ${id}-${alert_volume}`, `powershell.exe ${id}-${alert_volume}`])
  })
})

test('una carpeta con comilla no rompe la orden de PowerShell', async () => {
  expect(soundPlayers('windows', "C:/Users/O'Brien/a.wav")[0]!.at(-1)).toBe("(New-Object Media.SoundPlayer 'C:/Users/O''Brien/a.wav').PlaySync()")
})

test('sin reproductor (SSH), la notificación de la terminal', async ($, on) => {
  const { heard, state, settle } = await start($, on, { platform: 'linux', players: [] })
  await state('busy')
  await state('idle')
  await settle()
  expect(heard).toEqual(['notify Claude has finished'])
})

test('con claude -p no suena', async ($, on) => {
  const { heard, state, settle } = await start($, on, { isInteractive: false })
  await state('busy')
  await state('idle')
  await settle()
  expect(heard).toEqual([])
})

test('cada sonido es un WAV válido, con el volumen pedido y sin saturar', async () => {
  const peak = (wav: Uint8Array) => {
    const v = new DataView(wav.buffer)
    let max = 0
    for (let at = 44; at < wav.length; at += 2) max = Math.max(max, Math.abs(v.getInt16(at, true)))
    return max
  }
  for (const id of SOUND_IDS) {
    const wav = wavOf(id, 1)
    const v = new DataView(wav.buffer)
    expect(String.fromCharCode(...wav.slice(0, 4), ...wav.slice(8, 12))).toBe('RIFFWAVE')
    expect(v.getUint32(4, true)).toBe(wav.length - 8)
    expect(v.getUint32(40, true)).toBe(wav.length - 44)
    const full = peak(wav)
    expect(full).toBeGreaterThan(32767 * 0.4)
    expect(full).toBeLessThan(32767 * 0.91)
  }
  expect(Math.abs(peak(wavOf('ping', 0.2)) - peak(wavOf('ping', 1)) * 0.2)).toBeLessThan(2)
})
