// Los sonidos de las alertas, generados aquí: uno nuevo es una entrada más, y el volumen vale en cualquier sistema
// (ni SoundPlayer en Windows ni aplay en Linux saben cambiarlo).
const RATE = 22050

type Voice = (hz: number, t: number) => number
const sine: Voice = (hz, t) => Math.sin(2 * Math.PI * hz * t)
// Suma de parciales: [múltiplo de la nota, volumen, caída por segundo].
const partials = (...ps: [number, number, number][]): Voice => (hz, t) => {
  let v = 0
  for (const p of ps) {
    // Lo que ya no se oye no se calcula: en el motor de plugins, la mitad del tiempo.
    if (p[2] * t < 7) v += p[1] * Math.sin(2 * Math.PI * hz * p[0] * t) * Math.exp(-p[2] * t)
  }
  return v
}

const glass = partials([1, 1, 6], [2, 0.3, 9], [3, 0.1, 14])
const bell = partials([1, 1, 3.5], [2, 0.5, 5], [2.76, 0.45, 7], [5.4, 0.2, 12])
const door = partials([1, 1, 4], [2, 0.25, 6], [4, 0.1, 10])
const gong = partials([1, 1, 1.8], [1.48, 0.6, 2.2], [2.1, 0.5, 2.6], [2.9, 0.35, 3.4], [4.2, 0.15, 5])
const wood = partials([1, 1, 14], [3.9, 0.35, 40], [9.2, 0.1, 70])
const string = partials([1, 1, 5], [2, 0.5, 7], [3, 0.25, 10], [4, 0.12, 14])
const brass = partials([1, 1, 4], [2, 0.6, 5], [3, 0.45, 6], [4, 0.3, 7], [5, 0.2, 9])
const knuckle = partials([1, 1, 45], [2.3, 0.5, 60], [4.1, 0.2, 90])
const square: Voice = (hz, t) => Math.sign(sine(hz, t)) * Math.exp(-9 * t)
// El tono sube mientras se apaga, como una gota.
const water: Voice = (hz, t) => sine(hz, t + 5 * t * t) * Math.exp(-18 * t)

// notes: [segundo en que entra, nota en Hz, volumen]. level baja las ondas ricas en armónicos, que suenan más fuertes.
type Spec = { voice: Voice; secs: number; notes: [number, number, number?][]; level?: number }
const SPECS = {
  chime: { voice: glass, secs: 0.9, notes: [[0, 659.25], [0.13, 987.77]] },
  bell: { voice: bell, secs: 1.1, notes: [[0, 880]] },
  doorbell: { voice: door, secs: 1.3, notes: [[0, 659.25], [0.38, 523.25]] },
  ping: { voice: partials([1, 1, 9], [2, 0.15, 14]), secs: 0.5, notes: [[0, 1318.5]] },
  sonar: { voice: partials([1, 1, 7]), secs: 1.3, notes: [[0, 1046.5], [0.4, 1046.5, 0.35], [0.8, 1046.5, 0.12]] },
  gong: { voice: gong, secs: 2, notes: [[0, 196]] },
  marimba: { voice: wood, secs: 0.6, notes: [[0, 523.25], [0.11, 659.25], [0.22, 783.99]] },
  harp: { voice: string, secs: 1.1, notes: [[0, 523.25], [0.07, 659.25], [0.14, 783.99], [0.21, 1046.5], [0.28, 1318.5]] },
  drop: { voice: water, secs: 0.45, notes: [[0, 620], [0.14, 820]] },
  knock: { voice: knuckle, secs: 0.45, notes: [[0, 320], [0.15, 320], [0.3, 320]] },
  retro: { voice: square, secs: 0.55, level: 0.5, notes: [[0, 523.25], [0.07, 659.25], [0.14, 783.99], [0.21, 1046.5]] },
  fanfare: { voice: brass, secs: 1.2, notes: [[0, 392], [0.12, 523.25], [0.24, 659.25], [0.36, 523.25], [0.36, 659.25], [0.36, 783.99]] },
} satisfies Record<string, Spec>

export type Sound = keyof typeof SPECS
export const SOUND_IDS = Object.keys(SPECS) as Sound[]
// 'off' no es un sonido: undefined.
export const soundOf = (v: unknown) => SOUND_IDS.find(s => s === v)

// Porcentajes que ofrece el ajuste de volumen.
export const VOLUMES = ['10', '20', '40', '60', '80', '100'] as const

// WAV PCM de 16 bits, mono; volume de 0 a 1. Cada sonido llega al mismo pico antes de aplicarlo, así que 1 no satura.
export const wavOf = (sound: Sound, volume: number): Uint8Array => {
  const { voice, secs, notes, level = 1 }: Spec = SPECS[sound]
  const n = Math.round(RATE * secs)
  const wave = new Float64Array(n)
  for (const [at, hz, gain = 1] of notes) {
    for (let i = Math.ceil(at * RATE); i < n; i++) {
      const t = i / RATE - at
      wave[i]! += gain * voice(hz, t) * Math.min(1, t / 0.004)
    }
  }
  const peak = wave.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  const view = new DataView(new ArrayBuffer(44 + n * 2))
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  ascii(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); ascii(8, 'WAVEfmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true)
  ascii(36, 'data'); view.setUint32(40, n * 2, true)
  // El final se apaga en 50 ms para que no acabe en un chasquido.
  wave.forEach((v, i) => view.setInt16(44 + i * 2, (v / peak) * Math.min(1, (n - i) / (RATE * 0.05)) * 0.9 * level * volume * 32767, true))
  return new Uint8Array(view.buffer)
}

// Reproductores por sistema, en orden: el primero que acaba bien es el que ha sonado.
// macOS no lleva ninguno: $.audio.play, que en los demás no suena, ahí usa afplay.
// Linux (y BSD y demás, «unknown»): PipeWire, PulseAudio, ALSA o FFmpeg, lo que haya. En WSL, el PowerShell de Windows.
export const soundPlayers = (platform: string | undefined, wav: string, winWav = wav): string[][] => {
  const windows = ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', `(New-Object Media.SoundPlayer '${winWav.replace(/'/g, "''")}').PlaySync()`]
  const unix = [['pw-play', wav], ['paplay', wav], ['aplay', '-q', wav], ['ffplay', '-nodisp', '-autoexit', '-loglevel', 'quiet', wav]]
  if (platform === 'macos') return []
  return platform === 'linux' ? unix : [windows, ...unix]
}
