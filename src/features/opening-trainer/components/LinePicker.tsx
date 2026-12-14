import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Color } from '@/shared/types/chess'
import { autoColor, groupFamilies, searchLines, userSteps, type EcoLine } from '../lib/lines'

type Choice = 'auto' | Color
const MAX_RESULTS = 50

function LineRow({ line, choice }: { line: EcoLine; choice: Choice }) {
  const chosen = choice === 'auto' ? autoColor(line.plies) : choice
  const content = (
    <>
      <span className="mono">{line.eco}</span>
      <strong>{line.name}</strong>
      <span className="mono">{line.plies} ply</span>
    </>
  )
  if (userSteps(line.plies, chosen) === 0) {
    return (
      <span className="line-row line-row-off" aria-disabled="true">
        {content}
        <small>Tidak ada langkah untuk warna ini</small>
      </span>
    )
  }
  return (
    <Link to="/latihan" search={{ line: line.id, color: choice === 'auto' ? undefined : choice }} className="line-row">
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
    <main className="page">
      <h1>Latihan bukaan</h1>
      <div className="picker">
        <fieldset>
          <legend>Warna</legend>
          {(['auto', 'w', 'b'] as const).map((c) => (
            <label key={c}>
              <input type="radio" name="color" checked={choice === c} onChange={() => setChoice(c)} />
              {c === 'auto' ? 'Otomatis' : c === 'w' ? 'Putih' : 'Hitam'}
            </label>
          ))}
        </fieldset>
        <label htmlFor="search" className="picker-label">Cari bukaan atau kode ECO</label>
        <input
          id="search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="mis. Ruy Lopez atau C60"
          autoComplete="off"
        />

        {searching ? (
          found.length === 0 ? (
            <p>Tidak ada bukaan yang cocok.</p>
          ) : (
            <>
              <p className="mono">{found.length > MAX_RESULTS ? `Menampilkan ${MAX_RESULTS} dari ${found.length} hasil` : `${found.length} hasil`}</p>
              <ul className="line-list">
                {found.slice(0, MAX_RESULTS).map((l) => (
                  <li key={l.id}><LineRow line={l} choice={choice} /></li>
                ))}
              </ul>
            </>
          )
        ) : (
          <ul className="family-list">
            {families.map((f) => (
              <li key={f.name}>
                <button
                  type="button"
                  className="move-btn family-btn"
                  aria-expanded={open === f.name}
                  onClick={() => setOpen(open === f.name ? null : f.name)}
                >
                  <span>{f.name}</span>
                  <span className="mono">{f.lines.length}</span>
                </button>
                {open === f.name && (
                  <ul className="line-list">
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
