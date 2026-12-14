// Bunyi: Kenney "Impact Sounds" (CC0), lihat public/sounds/LICENSE-kenney.txt.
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

async function play(name: string, delay = 0, gain = 1) {
  const c = (ctx ??= new AudioContext())
  if (c.state === 'suspended') void c.resume()
  const src = c.createBufferSource(), g = c.createGain()
  src.buffer = await load(c, name)
  g.gain.value = gain
  src.connect(g).connect(c.destination)
  src.start(c.currentTime + delay)
}

/** Bunyi sesuai notasi SAN: langkah biasa, makan, rokade, skak/skakmat. Diam jika audio tidak tersedia. */
export function playMoveSound(san: string) {
  const sounds = /[+#]/.test(san)
    ? [play('check')]
    : san.startsWith('O-O')
      ? [play('castle'), play('castle', 0.14)]
      : [play(san.includes('x') ? 'capture' : 'move')]
  void Promise.all(sounds).catch(() => {})
}
