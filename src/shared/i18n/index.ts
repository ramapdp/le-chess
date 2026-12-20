/** Terjemahan: teks Indonesia adalah kuncinya (lihat messages.ts). Server selalu merender Indonesia. */
import { useSyncExternalStore } from 'react'
import { MESSAGES } from './messages'

export type Msg = keyof typeof MESSAGES
export const LANGS = { id: 'Indonesia', en: 'English', fr: 'Français', es: 'Español' } as const
export type Lang = keyof typeof LANGS
const LOCALES: Record<Lang, string> = { id: 'id-ID', en: 'en-GB', fr: 'fr-FR', es: 'es-ES' }
const COLUMN = { en: 0, fr: 1, es: 2 } as const

/** Dua kunci berakhiran spasi: kata yang sama dalam bahasa Indonesia tetapi beda arti (latar "Putih" dan "Bidak"). */
let current: Lang = 'id'
const listeners = new Set<() => void>()

export function setLang(l: Lang) {
  current = l
  listeners.forEach((f) => f())
}
export const locale = () => LOCALES[current]

/** Nama pengganti yang tersimpan sebagai data (bukan nama pengguna asli). */
export const displayName = (n: string) => (n === 'Putih' || n === 'Hitam' || n === 'Kamu' || n === 'Anonim' ? tr(n) : n)

export function tr(key: Msg, params?: Record<string, string | number>): string {
  const text: string = current === 'id' ? key.trimEnd() : (MESSAGES[key]?.[COLUMN[current]] ?? key)
  return params ? text.replace(/\{(\w+)\}/g, (m, p) => String(params[p] ?? m)) : text
}

/** Untuk teks yang baru diketahui saat berjalan (nama tersimpan, pesan error); yang tak dikenal dikembalikan apa adanya. */
export const trAny = (s: string) => (Object.hasOwn(MESSAGES, s) ? tr(s as Msg) : s)

/** Terjemahkan semua nilai, mis. untuk daftar pilihan. */
export const trValues = <K extends string>(o: Record<K, string>) =>
  Object.fromEntries(Object.entries<string>(o).map(([k, v]) => [k, trAny(v)])) as Record<K, string>

/** Jalankan `f` seolah bahasanya Indonesia, untuk teks yang disimpan di perangkat. */
export function inIndonesian<T>(f: () => T): T {
  const prev = current
  current = 'id'
  try {
    return f()
  } finally {
    current = prev
  }
}

export const useLang = () =>
  useSyncExternalStore(
    (f) => { listeners.add(f); return () => { listeners.delete(f) } },
    () => current,
    () => 'id' as Lang,
  )
