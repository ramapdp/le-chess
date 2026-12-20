import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { browserStorage, KIND_LABEL, KINDS, listGames, type Kind } from '@/features/game-review'
import { Button } from '@/shared/components/ui/button'
import { chipScroll, panel, row } from '@/shared/lib/ui'
import { PHASE_LABEL, type Phase } from '@/shared/lib/phase'
import { DAY_MS, dueCards, ensureDeck, grade, loadDeck, nextDue, saveDeck, toPuzzle, type Card } from '../lib/leitner'
import { applyResult, loadStats, saveStats, START_STATS } from '../lib/puzzles'
import { Solver } from './Solver'
import { StatsPanel } from './StatsPanel'
import { tr } from '@/shared/i18n'

/** Chip "Semua" + satu per kategori yang punya kartu, dengan jumlah kartu jatuh tempo. Memilih chip mengubah URL. */
function KindChips({ deck, phase, kind }: { deck: Card[]; phase?: Phase; kind?: Kind }) {
  const kinds = KINDS.filter((k) => deck.some((c) => c.kind === k))
  if (!kinds.length) return null
  const due = dueCards(deck, Date.now(), { phase })
  return (
    <nav className={chipScroll} aria-label={tr('Kategori kesalahan')}>
      <Button asChild size="sm" variant={kind ? 'outline' : 'selected'} aria-current={kind ? undefined : 'true'}>
        <Link to="/puzzle" search={{ mode: 'own', phase }}>{tr('Semua')}</Link>
      </Button>
      {kinds.map((k) => (
        <Button key={k} asChild size="sm" variant={kind === k ? 'selected' : 'outline'} aria-current={kind === k ? 'true' : undefined}>
          <Link to="/puzzle" search={{ mode: 'own', phase, kind: k }}>{tr(KIND_LABEL[k])} · {due.filter((c) => c.kind === k).length}</Link>
        </Button>
      ))}
    </nav>
  )
}

/** Puzzle dari langkah salah di game yang sudah kamu review, dijadwalkan ulang dengan kotak Leitner. */
export function OwnMistakes({ phase, kind }: { phase?: Phase; kind?: Kind }) {
  const [deck, setDeck] = useState<Card[] | null>(null)
  // Antrean sesi (id kartu). Kartu yang gagal ditambahkan ke ujung supaya dicoba lagi hari ini.
  const [queue, setQueue] = useState<string[]>([])
  const [stats, setStats] = useState(START_STATS)
  const [i, setI] = useState(0)

  useEffect(() => {
    const kv = browserStorage()
    if (!kv) {
      setDeck([])
      return
    }
    const now = Date.now()
    ensureDeck(kv, listGames(kv), now)
    const d = loadDeck(kv)
    setDeck(d)
    setQueue(dueCards(d, now, { phase, kind }).map((c) => c.id))
    setStats(loadStats(kv, 'game'))
    setI(0)
  }, [phase, kind])

  if (deck === null) return null
  const card = deck.find((c) => c.id === queue[i])
  if (!card) {
    const upcoming = nextDue(deck, Date.now())
    const days = upcoming === null ? null : Math.max(1, Math.ceil((upcoming - Date.now()) / DAY_MS))
    const scope = [phase && tr('di fase {phase}', { phase: tr(PHASE_LABEL[phase]).toLowerCase() }), kind && tr('kategori {kind}', { kind: tr(KIND_LABEL[kind]).toLowerCase() })].filter(Boolean).join(' ')
    const title = deck.length === 0
      ? tr('Belum ada puzzle.')
      : queue.length === 0
        ? tr('Tidak ada puzzle jatuh tempo {scope}.', { scope }).replace(' .', '.')
        : tr('Semua puzzle hari ini selesai.')
    return (
      <>
        <KindChips deck={deck} phase={phase} kind={kind} />
        <div className={panel}>
          <p>
            <strong>{title}</strong>{' '}
            {deck.length === 0 ? tr('Puzzle dibuat dari langkah salah di game yang sudah kamu review.') : days ? tr('Berikutnya {n} hari lagi.', { n: days }) : ''}
          </p>
          <div className={row}>
            <Button asChild><Link to="/review">{tr('Review game')}</Link></Button>
            {phase && <Button asChild variant="outline"><Link to="/puzzle" search={{ mode: 'own', kind }}>{tr('Semua fase')}</Link></Button>}
            {kind && <Button asChild variant="outline"><Link to="/puzzle" search={{ mode: 'own', phase }}>{tr('Semua kategori')}</Link></Button>}
          </div>
        </div>
      </>
    )
  }

  const onScore = (clean: boolean) => {
    const updated = grade(card, clean, Date.now())
    const next = deck.map((c) => (c.id === card.id ? updated : c))
    setDeck(next)
    if (!clean) setQueue((q) => [...q, card.id])
    const s = applyResult(stats, card.rating, clean)
    setStats(s)
    const kv = browserStorage()
    if (kv) {
      saveDeck(kv, next)
      saveStats(kv, 'game', s)
    }
  }
  return (
    <>
      <KindChips deck={deck} phase={phase} kind={kind} />
      <Solver
        key={`${card.id}-${i}`}
        puzzle={toPuzzle(card)}
        top={
          <>
            <StatsPanel stats={stats} />
            <p>{tr('Puzzle {i} dari {n}', { i: i + 1, n: queue.length })}{phase ? ` · ${tr(PHASE_LABEL[phase])}` : ''}{kind ? ` · ${tr(KIND_LABEL[kind])}` : ''}</p>
    </>
      }
      onScore={onScore}
      onNext={() => setI(i + 1)}
      nextLabel={i + 1 < queue.length ? tr('Puzzle berikutnya') : tr('Selesai')}
    />
    </>
  )
}
