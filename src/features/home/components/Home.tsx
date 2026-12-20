import { useEffect, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Chess } from 'chess.js'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { control, press, wrap } from '@/shared/lib/ui'
import { browserStorage } from '@/features/game-review'
import { dueCards, loadDeck } from '@/features/puzzles'
import { RecentGames } from './RecentGames'
import { tr, type Msg } from '@/shared/i18n'

// Opera Game, posisi setelah 16. Qb8+: contoh nyata dari yang ditandai review.
const OPERA = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+'
const SHOWCASE = (() => {
  const c = new Chess()
  c.loadPgn(OPERA)
  const last = c.history({ verbose: true }).at(-1)!
  return { fen: c.fen(), lastMove: last.from + last.to }
})()

const tile = 'relative isolate flex flex-col gap-3 overflow-hidden rounded-3xl p-4 sm:p-5'
const tileTitle = 'text-[length:clamp(1.6rem,4vw,2.4rem)] leading-none font-black tracking-[-.04em]'
const tileText = 'max-w-[24ch] leading-[1.35] font-semibold'
/** Ubin putih, sama dengan permukaan lain; hanya Review yang memakai warna aksen. */
const plain = 'border-2 border-line bg-white text-ink shadow-lip'
/** Tombol di atas ubin putih. */
const rowKey = `${control} ${press} flex min-h-11 items-center justify-between gap-2 bg-paper px-3 py-2 leading-tight font-extrabold text-ink`
/** Tombol di atas ubin Review: putih, lip gelap, fokus putih karena warna aksen tak terlihat di sini. */
const key = `${press} flex min-h-11 items-center justify-between gap-2 rounded-sm bg-white px-3 py-2 leading-tight font-extrabold text-ink shadow-[0_var(--lip-sm)_0_0_rgb(0_0_0/.28)] focus-visible:!outline-white`
/** Bidak besar di pojok ubin, ikut set bidak pilihan di Pengaturan. */
const piece = "pointer-events-none absolute -z-10 size-20 rotate-6 bg-contain bg-center bg-no-repeat drop-shadow-[0_5px_0_var(--color-line)] dock:size-28 [[data-pieces='klasik']_&]:[filter:var(--klasik-w)]"

function PhaseTile({ id, title, text, art, children }: { id: string; title: Msg; text: Msg; art: string; children: ReactNode }) {
  return (
    <section className={`${tile} ${plain}`} aria-labelledby={id}>
      <span className={`${piece} top-2 right-2 desk:top-4 desk:right-[calc(50%-4rem)] desk:size-32 desk:rotate-3`} style={{ backgroundImage: art }} aria-hidden="true" />
      <h2 id={id} className={`${tileTitle} pt-14 dock:pt-24 desk:pt-32`}>{tr(title)}</h2>
      <p className={tileText}>{tr(text)}</p>
      <ul className="mt-auto grid grid-cols-[minmax(0,1fr)] gap-2.5 pt-1 pb-[3px]">{children}</ul>
    </section>
  )
}

export function Home() {
  // localStorage hanya ada di klien, jadi dibaca setelah mount.
  const [due, setDue] = useState(0)
  useEffect(() => {
    const store = browserStorage()
    if (store) setDue(dueCards(loadDeck(store), Date.now()).length)
  }, [])

  return (
    <main className="min-h-[calc(100vh-72px)] pb-12">
      <div className={`${wrap} pt-6`}>
        <h1 className="text-[length:clamp(1.75rem,4.5vw,3rem)] leading-none font-black tracking-[-.045em] text-title text-balance">
          {tr('Salah itu bagian dari belajar.')}
        </h1>

        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 desk:mt-6 desk:grid-cols-[minmax(0,1.3fr)_repeat(2,minmax(0,1fr))] desk:gap-x-4">
          <section className={`${tile} col-span-2 bg-accent text-white shadow-[0_6px_0_0_var(--color-accent-lip)] desk:col-span-1 desk:row-span-2`} aria-labelledby="review-title">
            <span className={`${piece} top-2 right-2 dock:hidden`} style={{ backgroundImage: 'var(--wQ)' }} aria-hidden="true" />
            <h2 id="review-title" className={tileTitle}>{tr('Review')}</h2>
            <p className={`${tileText} max-dock:pr-20`}>{tr('Stockfish menandai tiap langkahmu.')}</p>
            <Link to="/review" className={`${key} min-h-14 w-fit self-start justify-center px-7 text-lg`}>{tr('Tempel PGN')}</Link>
            {/* Ponsel: papan disembunyikan supaya semua menu muat di layar pertama. */}
            <figure className="mt-2 grid gap-3 rounded-ui bg-white p-3 text-ink max-dock:hidden">
              <Board fen={SHOWCASE.fen} lastMove={SHOWCASE.lastMove} bestMove="b3b8" />
              <figcaption className="flex items-center gap-4 text-[.9rem] leading-[1.4] font-semibold">
                <span
                  className="relative grid aspect-[5/4] w-16 shrink-0 animate-stamp place-items-center rounded-[18px] border-2 border-line bg-teal font-mono text-[1.7rem] font-black tracking-tight text-ink shadow-lip [transform:rotate(-5deg)] before:absolute before:inset-0 before:grid before:animate-stamp-out before:place-items-center before:rounded-[14px] before:bg-danger before:content-['??'] after:content-['!!']"
                  aria-hidden="true"
                />
                <span><strong>16. Qb8+</strong> {tr('ratu dikorbankan, mat dua langkah kemudian. Review menandai langkah seperti ini di gamemu.')}</span>
              </figcaption>
            </figure>
          </section>

          <section className={`${tile} col-span-2 ${plain} pr-28 sm:pr-44`} aria-labelledby="play-title">
            <span className={`${piece} top-1/2 right-2 -translate-y-1/2 dock:right-6`} style={{ backgroundImage: 'var(--wB)' }} aria-hidden="true" />
            <h2 id="play-title" className={tileTitle}>{tr('Main lawan bot')}</h2>
            <p className="max-w-md leading-[1.35] font-semibold">{tr('ELO 400 sampai 3000, dengan atau tanpa jam.')}</p>
            <Button asChild className="mt-auto w-fit self-start px-8"><Link to="/bot">{tr('Mulai')}</Link></Button>
          </section>

          <PhaseTile id="puzzle-title" title="Puzzle" text="Cari langkah terbaik." art="var(--wN)">
            <li><Link to="/puzzle" search={{ mode: 'rated' }} className={rowKey}>{tr('Berating')}</Link></li>
            <li><Link to="/puzzle" search={{ mode: 'rush' }} className={rowKey}>{tr('Rush')}</Link></li>
            <li className="min-w-0">
              <Link to="/puzzle" search={{ mode: 'own' }} className={rowKey}>
                <span className="min-w-0 truncate">{tr('Kesalahanku')}</span>
                {due > 0 && <span className="shrink-0 rounded-full bg-accent px-2 text-[.8rem] text-white">{due}</span>}
              </Link>
            </li>
          </PhaseTile>

          <PhaseTile id="coaching-title" title="Coaching" text="Latih tiap fase permainan." art="var(--wK)">
            <li className="min-w-0"><Link to="/coaching/opening" className={rowKey}><span className="min-w-0 truncate">{tr('Bukaan')}</span></Link></li>
            <li className="min-w-0"><Link to="/coaching/middle" className={rowKey}><span className="min-w-0 truncate">{tr('Tengah permainan')}</span></Link></li>
            <li className="min-w-0"><Link to="/coaching/endgame" className={rowKey}><span className="min-w-0 truncate">{tr('Akhir permainan')}</span></Link></li>
          </PhaseTile>

          <section className={`${tile} col-span-2 ${plain} pr-28 sm:pr-44 desk:col-span-3`} aria-labelledby="report-title">
            <span className={`${piece} top-1/2 right-2 -translate-y-1/2 dock:right-6`} style={{ backgroundImage: 'var(--wR)' }} aria-hidden="true" />
            <h2 id="report-title" className={tileTitle}>{tr('Laporan')}</h2>
            <p className="max-w-md leading-[1.35] font-semibold">{tr('Lihat kesalahan yang paling sering kamu ulang.')}</p>
            <Link to="/laporan" className={`${rowKey} w-fit self-start justify-center px-6`}>{tr('Lihat laporan')}</Link>
          </section>
        </div>

        <div className="mt-9">
          <RecentGames />
        </div>
      </div>
    </main>
  )
}
