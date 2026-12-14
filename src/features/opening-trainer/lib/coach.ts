import { LABEL_META } from '@/features/game-review'
import type { Deviation } from './evaluate'
import type { GameEnd } from './play'

export type CoachEvent =
  | { kind: 'start'; name: string; steps: number }
  | { kind: 'correct'; san: string }
  | { kind: 'alternate'; san: string; opening: string | null }
  | { kind: 'judging' }
  | { kind: 'offTheory'; san: string; deviation: Deviation | null }
  | { kind: 'hint'; level: 1 | 2 }
  | { kind: 'reveal'; san: string }
  | { kind: 'finished'; bersih: number; total: number; opening: string | null }
  | { kind: 'graded'; san: string; deviation: Deviation }
  | { kind: 'opponent'; san: string }
  | { kind: 'undo' }
  | { kind: 'ended'; end: GameEnd }
  | { kind: 'engineDown' }

const END_REASON: Record<GameEnd['reason'], string> = {
  skakmat: 'skakmat',
  pat: 'pat',
  material: 'material tak cukup',
  pengulangan: 'tiga kali pengulangan',
  'lima-puluh': 'aturan 50 langkah',
  menyerah: 'menyerah',
}

/** Templat tetap: hanya nama bukaan, label, angka, dan SAN. Tidak ada penjelasan teori karangan. */
export function coachMessage(e: CoachEvent): string {
  switch (e.kind) {
    case 'start':
      return `Latihan ${e.name}: ${e.steps} langkah untukmu.`
    case 'correct':
      return `Benar: ${e.san}.`
    case 'alternate':
      return `${e.san} juga langkah teori${e.opening ? ` (${e.opening})` : ''}, tetapi bukan jalur ini. Coba lagi.`
    case 'judging':
      return 'Coach sedang menilai…'
    case 'offTheory': {
      const d = e.deviation
      if (!d) return `${e.san} bukan langkah teori. Coba lagi.`
      if (d.isBest) return `${e.san} keluar dari teori. Langkah kuat menurut Stockfish, tetapi bukan teori jalur ini. Coba lagi.`
      return `${e.san} keluar dari teori. Stockfish menilainya ${LABEL_META[d.label].name} (peluang menang turun ±${Math.round(d.loss)}%). Langkah yang lebih baik: ${d.best}. Coba lagi.`
    }
    case 'hint':
      return e.level === 1 ? 'Coba gerakkan bidak di petak yang disorot.' : 'Langkahnya ditunjukkan panah.'
    case 'reveal':
      return `Langkah jalur ini: ${e.san}.`
    case 'finished':
      return `Jalur selesai${e.opening ? `: ${e.opening}` : ''}. ${e.bersih} dari ${e.total} langkah benar tanpa bantuan.`
    case 'graded': {
      const d = e.deviation
      const head = `${e.san}: ${LABEL_META[d.label].name}.`
      return d.label === 'inaccuracy' || d.label === 'mistake' || d.label === 'blunder'
        ? `${head} Peluang menang turun ±${Math.round(d.loss)}%. Langkah yang lebih baik: ${d.best}.`
        : head
    }
    case 'opponent':
      return `Lawan memainkan ${e.san}.`
    case 'undo':
      return 'Langkah dibatalkan. Giliranmu lagi.'
    case 'engineDown':
      return 'Stockfish tidak tersedia, lawan tidak bisa melangkah.'
    case 'ended':
      if (e.end.reason === 'menyerah') return 'Kamu menyerah.'
      if (e.end.reason === 'skakmat') return e.end.result === 'menang' ? 'Skakmat, kamu menang.' : 'Skakmat, kamu kalah.'
      return `Remis karena ${END_REASON[e.end.reason]}.`
  }
}
