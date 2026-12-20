import { LABEL_META } from '@/features/game-review'
import type { Deviation } from './evaluate'
import type { GameEnd } from './play'
import { tr, type Msg } from '@/shared/i18n'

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

const END_REASON: Record<GameEnd['reason'], Msg> = {
  skakmat: 'skakmat',
  pat: 'pat',
  material: 'material tak cukup',
  pengulangan: 'tiga kali pengulangan',
  'lima-puluh': 'aturan 50 langkah',
  menyerah: 'menyerah',
  waktu: 'waktu habis',
}

/** Templat tetap: hanya nama bukaan, label, angka, dan SAN. Tidak ada penjelasan teori karangan. */
export function coachMessage(e: CoachEvent): string {
  switch (e.kind) {
    case 'start':
      return tr('Latihan {name}: {steps} langkah untukmu.', { name: e.name, steps: e.steps })
    case 'correct':
      return tr('Benar: {san}.', { san: e.san })
    case 'alternate':
      return tr('{san} juga langkah teori{opening}, tetapi bukan jalur ini. Coba lagi.', { san: e.san, opening: e.opening ? ` (${e.opening})` : '' })
    case 'judging':
      return tr('Coach sedang menilai…')
    case 'offTheory': {
      const d = e.deviation
      if (!d) return tr('{san} bukan langkah teori. Coba lagi.', { san: e.san })
      if (d.isBest) return tr('{san} keluar dari teori. Langkah kuat menurut Stockfish, tetapi bukan teori jalur ini. Coba lagi.', { san: e.san })
      return tr('{san} keluar dari teori. Stockfish menilainya {label} (peluang menang turun ±{loss}%). Langkah yang lebih baik: {best}. Coba lagi.', { san: e.san, label: tr(LABEL_META[d.label].name), loss: Math.round(d.loss), best: d.best })
    }
    case 'hint':
      return e.level === 1 ? tr('Coba gerakkan bidak di petak yang disorot.') : tr('Langkahnya ditunjukkan panah.')
    case 'reveal':
      return tr('Langkah jalur ini: {san}.', { san: e.san })
    case 'finished':
      return tr('Jalur selesai{opening}. {clean} dari {total} langkah benar tanpa bantuan.', { opening: e.opening ? `: ${e.opening}` : '', clean: e.bersih, total: e.total })
    case 'graded': {
      const d = e.deviation
      const head = `${e.san}: ${tr(LABEL_META[d.label].name)}.`
      return d.label === 'inaccuracy' || d.label === 'mistake' || d.label === 'blunder'
        ? `${head} ${tr('Peluang menang turun ±{loss}%. Langkah yang lebih baik: {best}.', { loss: Math.round(d.loss), best: d.best })}`
        : head
    }
    case 'opponent':
      return tr('Lawan memainkan {san}.', { san: e.san })
    case 'undo':
      return tr('Langkah dibatalkan. Giliranmu lagi.')
    case 'engineDown':
      return tr('Stockfish tidak tersedia, lawan tidak bisa melangkah.')
    case 'ended':
      if (e.end.reason === 'menyerah') return tr('Kamu menyerah.')
      if (e.end.reason === 'skakmat') return e.end.result === 'menang' ? tr('Skakmat, kamu menang.') : tr('Skakmat, kamu kalah.')
      if (e.end.reason === 'waktu' && e.end.result !== 'remis') return e.end.result === 'menang' ? tr('Waktu habis, kamu menang.') : tr('Waktu habis, kamu kalah.')
      return tr('Remis karena {reason}.', { reason: tr(END_REASON[e.end.reason]) })
  }
}
