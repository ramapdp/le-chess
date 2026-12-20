import { useMemo, useState } from 'react'
import { field, moveBtn, page, press, surface } from '@/shared/lib/ui'
import { Link } from '@tanstack/react-router'
import type { Color } from '@/shared/types/chess'
import { autoColor, groupFamilies, searchLines, userSteps, type EcoLine } from '../lib/lines'
import { tr } from '@/shared/i18n'

const lineRow = 'flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-sm border-2 border-line bg-paper px-3 py-[.4rem] text-ink'
const lineList = 'mt-[.6rem] grid gap-2 pb-[3px] pl-3'

type Choice = 'auto' | Color
const MAX_RESULTS = 50

function LineRow({ line, choice }: { line: EcoLine; choice: Choice }) {
  const chosen = choice === 'auto' ? autoColor(line.plies) : choice
  const content = (
    <>
      <span className="font-mono">{line.eco}</span>
      <strong>{line.name}</strong>
      <span className="font-mono">{line.plies} ply</span>
    </>
  )
  if (userSteps(line.plies, chosen) === 0) {
    return (
      <span className={`${lineRow} opacity-50`} aria-disabled="true">
        {content}
        <small>{tr('Tidak ada langkah untuk warna ini')}</small>
      </span>
    )
  }
  return (
    <Link to="/coaching/opening" search={{ line: line.id, color: choice === 'auto' ? undefined : choice }} className={`${lineRow} ${press} shadow-lip-sm hover:bg-soft`}>
      {content}
    </Link>
  )
}

export function LinePicker({ lines }: { lines: EcoLine[] }) {
  const [query, setQuery] = useState('')
  const [choice, setChoice] = useState<Choice>('auto')
  const [open, setOpen] = useState<string | null>(null)
  const families = useMemo(() => groupFamilies(lines), [lines])
  const found = useMemo(() => searchLines(lines, query), [lines, query])
  const searching = query.trim() !== ''

  return (
    <main className={page}>
      <h1>{tr('Latihan bukaan')}</h1>
      <div className="grid gap-4">
        <fieldset className={`${surface} m-0 flex flex-wrap gap-x-5 gap-y-1 bg-white px-4 pt-2 pb-3`}>
          <legend className="rounded-sm border-2 border-line bg-soft px-3 py-[.1rem] font-extrabold text-ink">{tr('Warna')}</legend>
          {(['auto', 'w', 'b'] as const).map((c) => (
            <label key={c} className="inline-flex min-h-11 items-center gap-[.4rem] font-bold">
              <input className="size-5 min-h-0 accent-ink" type="radio" name="color" checked={choice === c} onChange={() => setChoice(c)} />
              {c === 'auto' ? tr('Otomatis') : c === 'w' ? tr('Putih') : tr('Hitam')}
            </label>
          ))}
        </fieldset>
        <label htmlFor="search" className="text-base font-extrabold text-paper">{tr('Cari bukaan atau kode ECO')}</label>
        <input
          id="search"
          className={field}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tr('mis. Ruy Lopez atau C60')}
          autoComplete="off"
        />

        {searching ? (
          found.length === 0 ? (
            <p className="font-bold">{tr('Tidak ada bukaan yang cocok.')}</p>
          ) : (
            <>
              <p className="font-mono font-bold">{found.length > MAX_RESULTS ? tr('Menampilkan {shown} dari {total} hasil', { shown: MAX_RESULTS, total: found.length }) : tr('{n} hasil', { n: found.length })}</p>
              <ul className={lineList}>
                {found.slice(0, MAX_RESULTS).map((l) => (
                  <li key={l.id}><LineRow line={l} choice={choice} /></li>
                ))}
              </ul>
            </>
          )
        ) : (
          <ul className="grid gap-[.6rem] pb-[3px]">
            {families.map((f) => (
              <li key={f.name}>
                <button
                  type="button"
                  className={`${moveBtn} w-full font-extrabold`}
                  aria-expanded={open === f.name}
                  onClick={() => setOpen(open === f.name ? null : f.name)}
                >
                  <span>{f.name}</span>
                  <span className="font-mono">{f.lines.length}</span>
                </button>
                {open === f.name && (
                  <ul className={lineList}>
                    {f.lines.map((l) => (
                      <li key={l.id}><LineRow line={l} choice={choice} /></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
