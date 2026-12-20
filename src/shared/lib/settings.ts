import { LANGS, setLang, type Lang } from '@/shared/i18n'
/** Pengaturan tampilan, suara, dan engine, disimpan di localStorage perangkat ini. Warna tiap pilihan ada di theme.css. */
export const PLAIN_BOARDS = { sage: 'Sage', hijau: 'Hijau', cokelat: 'Cokelat', biru: 'Biru', abu: 'Abu', ungu: 'Ungu', mawar: 'Mawar', malam: 'Malam' } as const
export const TEXTURED_BOARDS = { kayu: 'Kayu', walnut: 'Walnut', marmer: 'Marmer', granit: 'Granit', kain: 'Kain', es: 'Es' } as const
export const BOARDS = { ...PLAIN_BOARDS, ...TEXTURED_BOARDS }
export const BACKGROUNDS = { sage: 'Sage', putih: 'Putih ', krem: 'Krem', biru: 'Biru kabut', felt: 'Felt', kayu: 'Kayu muda', marmer: 'Marmer', es: 'Es', linen: 'Linen', bidak: 'Bidak ', kulit: 'Kulit', kertas: 'Kertas', beton: 'Beton', pasir: 'Pasir', denim: 'Denim', rotan: 'Rotan' } as const
/** Set berbentuk 3D: gambarnya WebP dan lebih tinggi daripada petak. */
export const PIECES_3D = { klasik: 'Kayu klasik 3D', wood: 'Kayu 3D', modernwood: 'Kayu modern 3D', glass: 'Kaca 3D', metal: 'Logam 3D' } as const
export const PIECES = { cburnett: 'Cburnett', merida: 'Merida', chessnut: 'Chessnut', fantasy: 'Fantasy', spatial: 'Spatial', celtic: 'Celtic', rhosgfx: 'Rhosgfx', sahne: 'Sahne', papercut: 'Papercut', ...PIECES_3D } as const
export const SOUND_EVENTS = { move: 'Langkahmu', opponent: 'Langkah lawan', capture: 'Makan', check: 'Skak', castle: 'Rokade', promote: 'Promosi' } as const
export const SOUNDS = { bawaan: 'Bawaan', kayu: 'Kayu', lembut: 'Lembut', kaca: 'Kaca', logam: 'Logam', lonceng: 'Lonceng', senyap: 'Senyap' } as const
/** Versi Stockfish. Kuncinya sama dengan kunci di public/engine/engine.json. */
export const ENGINES = { lite: 'Stockfish 19 Lite (±2 MB)', full: 'Stockfish 19 penuh (±99 MB)' } as const

export type SoundEvent = keyof typeof SOUND_EVENTS
export type SoundId = keyof typeof SOUNDS
export type Settings = {
  board: keyof typeof BOARDS
  background: keyof typeof BACKGROUNDS
  pieces: keyof typeof PIECES
  /** 0 sampai 1. */
  volume: number
  lang: Lang
  engine: keyof typeof ENGINES
  sounds: Record<SoundEvent, SoundId>
}

export const allSounds = (id: SoundId) =>
  Object.fromEntries(Object.keys(SOUND_EVENTS).map((e) => [e, id])) as Record<SoundEvent, SoundId>

export const DEFAULTS: Settings = { board: 'kain', background: 'kulit', pieces: 'klasik', lang: 'id', engine: 'lite', volume: 1, sounds: allSounds('bawaan') }

const KEY = 'le-chess:settings'
const pick = <T extends object>(options: T, v: unknown, fallback: keyof T) =>
  typeof v === 'string' && Object.hasOwn(options, v) ? (v as keyof T) : fallback

/** Isi localStorage tidak dipercaya: nilai yang tidak dikenal kembali ke bawaan. */
export function parseSettings(raw: string | null): Settings {
  let v: any
  try { v = JSON.parse(raw ?? '') } catch { /* kosong atau rusak */ }
  return {
    board: pick(BOARDS, v?.board, DEFAULTS.board),
    background: pick(BACKGROUNDS, v?.background, DEFAULTS.background),
    pieces: pick(PIECES, v?.pieces, DEFAULTS.pieces),
    lang: pick(LANGS, v?.lang, DEFAULTS.lang),
    engine: pick(ENGINES, v?.engine, DEFAULTS.engine),
    volume: typeof v?.volume === 'number' && v.volume >= 0 && v.volume <= 1 ? v.volume : DEFAULTS.volume,
    sounds: Object.fromEntries(
      Object.keys(SOUND_EVENTS).map((e) => [e, pick(SOUNDS, v?.sounds?.[e], 'bawaan')]),
    ) as Record<SoundEvent, SoundId>,
  }
}

export function loadSettings(): Settings {
  try { return parseSettings(localStorage.getItem(KEY)) } catch { return DEFAULTS }
}

export function applySettings(s: Settings) {
  setLang(s.lang)
  Object.assign(document.documentElement.dataset, { board: s.board, bg: s.background, pieces: s.pieces, dim: Object.hasOwn(PIECES_3D, s.pieces) ? '3d' : '2d' })
}

/**
 * Dijalankan di <head> sebelum gambar pertama, supaya tema tidak berkedip saat refresh.
 * Nilai tak dikenal tidak cocok dengan CSS mana pun, lalu dibetulkan applySettings.
 */
export const THEME_SCRIPT = `var s;try{s=JSON.parse(localStorage.getItem('${KEY}'))}catch(e){}s=s||{};var d=document.documentElement.dataset;d.board=s.board||'${DEFAULTS.board}';d.bg=s.background||'${DEFAULTS.background}';d.pieces=s.pieces||'${DEFAULTS.pieces}';d.dim=${JSON.stringify(Object.keys(PIECES_3D))}.indexOf(d.pieces)<0?'2d':'3d'`

export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* penyimpanan penuh/diblokir: berlaku sampai muat ulang */ }
  applySettings(s)
}
