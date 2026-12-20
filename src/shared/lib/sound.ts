// Bunyi: Kenney "Impact Sounds" (CC0), lihat public/sounds/LICENSE-kenney.txt.
import { Chess, type Square } from 'chess.js'
import { loadSettings, type SoundEvent } from './settings'

let ctx: AudioContext | null = null
const cache = new Map<string, Promise<AudioBuffer>>()

function load(c: AudioContext, name: string) {
  let p = cache.get(name)
  if (!p) {
    p = fetch(`/sounds/${name}.ogg`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b))
    cache.set(name, p)
  }
  return p
}

async function play(name: string, gain: number, delay = 0) {
  const c = (ctx ??= new AudioContext())
  if (c.state === 'suspended') void c.resume()
  const src = c.createBufferSource(), g = c.createGain()
  src.buffer = await load(c, name)
  g.gain.value = gain
  src.connect(g).connect(c.destination)
  src.start(c.currentTime + delay)
}

const pieces = (fen: string) => fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length

/** Satu bunyi per perubahan posisi. Prioritas: skak, promosi, rokade, makan, lalu langkah biasa (milikmu/lawan). */
export function soundEvent(prevFen: string, fen: string, lastMove: string | undefined, mine: 'white' | 'black'): SoundEvent {
  const c = new Chess(fen, { skipValidation: true })
  if (c.inCheck()) return 'check'
  if (lastMove?.[4]) return 'promote'
  if (lastMove) {
    const to = lastMove.slice(2, 4) as Square
    if (c.get(to)?.type === 'k' && Math.abs(lastMove.charCodeAt(0) - to.charCodeAt(0)) === 2) return 'castle'
  }
  if (pieces(fen) < pieces(prevFen)) return 'capture'
  const mover = c.turn() === 'w' ? 'black' : 'white'
  return mover === mine ? 'move' : 'opponent'
}

/** Bunyi sesuai pilihan di Pengaturan. Diam jika "Senyap", volume 0, atau audio tidak tersedia. */
export function playSound(event: SoundEvent) {
  const { sounds, volume } = loadSettings()
  const id = sounds[event]
  if (id === 'senyap' || volume === 0) return
  const name = id === 'bawaan' ? event : id
  const delays = event === 'castle' ? [0, 0.14] : [0] // rokade: dua ketukan
  void Promise.all(delays.map((d) => play(name, volume, d))).catch(() => {})
}
