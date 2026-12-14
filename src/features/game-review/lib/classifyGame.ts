import type { AnalyzedMove, Color, MoveLabel, PositionEval } from '@/shared/types/chess'
import { baseLabel, moveAccuracy, moverWin, playerAccuracy } from './classify'
import { CONFIG } from './config'
import { isSacrifice } from './sacrifice'

export type MoveInfo = {
  ply: number // 1-based
  san: string
  uci: string
  color: Color
  fenBefore: string
  fenAfter: string
  legalCount: number // jumlah langkah legal di posisi sebelum langkah
  captureSquare: string | null // petak tujuan bila langkah menangkap
  isMate: boolean // langkah ini memberi skakmat
  isBook: boolean // posisi setelah langkah ada di data teori (kontinuitas dijaga di sini)
}

export type GameClassification = {
  moves: AnalyzedMove[]
  accuracy: { white: number | null; black: number | null }
}

/**
 * infos[i] adalah langkah ke-(i+1). evals[i] = posisi sebelum langkah itu, evals[i+1] = sesudahnya.
 * Posisi terminal harus sudah diberi PositionEval sintetis oleh pemanggil.
 */
export function classifyGame(infos: MoveInfo[], evals: PositionEval[]): GameClassification {
  if (evals.length !== infos.length + 1) {
    throw new Error(`evals harus berjumlah ${infos.length + 1}, dapat ${evals.length}`)
  }
  const out: AnalyzedMove[] = []
  const accs: Record<Color, number[]> = { w: [], b: [] }
  let bookActive = true

  infos.forEach((m, i) => {
    const before = evals[i].lines[0]
    const after = evals[i + 1].lines[0]
    const forced = m.legalCount === 1 || m.isMate
    const winBefore = moverWin(before.eval, m.color)
    const winAfter = moverWin(after.eval, m.color)
    const loss = forced ? 0 : Math.max(0, winBefore - winAfter)
    const bestUci = before.pv[0] ?? m.uci
    const isBest = forced || m.uci === bestUci

    bookActive = bookActive && m.isBook
    let label: MoveLabel
    if (bookActive) {
      label = 'book'
    } else {
      label = baseLabel(loss, isBest)
      const prev = out[i - 1]?.label

      const second = evals[i].lines[1]
      const isRecapture =
        i > 0 && infos[i - 1].captureSquare !== null && m.captureSquare === infos[i - 1].captureSquare

      if (
        !forced &&
        loss <= CONFIG.thresholds.excellent &&
        winBefore < CONFIG.brilliant.maxWinBefore &&
        winAfter >= CONFIG.brilliant.minWinAfter &&
        isSacrifice({ fenBefore: m.fenBefore, fenAfter: m.fenAfter, pv: after.pv, color: m.color })
      ) {
        label = 'brilliant'
      } else if (
        !forced &&
        isBest &&
        second !== undefined &&
        winBefore - moverWin(second.eval, m.color) >= CONFIG.great.minGap &&
        !isRecapture
      ) {
        label = 'great'
      } else if (
        (label === 'inaccuracy' || label === 'mistake') &&
        (prev === 'mistake' || prev === 'blunder') &&
        winBefore >= CONFIG.miss.minWinBefore
      ) {
        label = 'miss'
      }
    }

    if (label !== 'book') accs[m.color].push(moveAccuracy(loss))
    out.push({ ply: m.ply, san: m.san, uci: m.uci, eval: after.eval, best: bestUci, label })
  })

  return { moves: out, accuracy: { white: playerAccuracy(accs.w), black: playerAccuracy(accs.b) } }
}
