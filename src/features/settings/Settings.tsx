import { useEffect, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Board } from '@/shared/components/board/Board'
import { Button } from '@/shared/components/ui/button'
import { Select } from '@/shared/components/ui/select'
import { page, panel } from '@/shared/lib/ui'
import { playSound } from '@/shared/lib/sound'
import {
  allSounds, BACKGROUNDS, DEFAULTS, ENGINES, loadSettings, PIECES, PIECES_3D, PLAIN_BOARDS, saveSettings, SOUND_EVENTS, SOUNDS, TEXTURED_BOARDS,
  type Settings as Values, type SoundEvent, type SoundId,
} from '@/shared/lib/settings'
import { LANGS, tr, trValues } from '@/shared/i18n'

/** Deretan pilihan bergambar, dipakai papan dan latar. `tile` mengatur ukuran dan bentuk kotaknya. */
function Picker<K extends string>({ label, options, value, onChange, swatch, columns, tile }: {
  label: string; options: Record<K, string>; value: string; onChange: (id: K) => void
  swatch: (id: NoInfer<K>) => ReactNode; columns: string; tile: string
}) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-2 text-[.85rem] font-extrabold">{label}</legend>
      <div className={`grid gap-3 ${columns}`}>
        {(Object.keys(options) as K[]).map((id) => (
          <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}
            className="grid cursor-pointer content-start justify-items-center gap-1 text-xs font-bold aria-pressed:text-soft-ink">
            <span className={`relative w-full overflow-hidden rounded-xs border-3 ${tile} ${id === value ? 'border-accent' : 'border-line'}`}>
              {swatch(id)}
              {id === value && <Check className="absolute inset-0 m-auto size-6 rounded-full bg-accent p-1 text-white" strokeWidth={4} aria-hidden="true" />}
            </span>
            {options[id]}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

const boardTiles = {
  columns: 'grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))]',
  tile: 'aspect-square',
  swatch: (id: string) => <span data-board={id} className="board-swatch" aria-hidden="true" />,
}
const pieceTiles = {
  columns: boardTiles.columns,
  tile: 'aspect-square bg-side',
  swatch: (id: string) => <img style={id === 'klasik' ? { filter: 'var(--klasik-w)' } : undefined} src={`/pieces/${id === 'klasik' ? 'wood' : id}/wN.${Object.hasOwn(PIECES_3D, id) ? 'webp' : 'svg'}`} alt="" className="size-full object-contain" />,
}
// Lebih besar dari contoh papan: tekstur latar sengaja samar, jadi perlu bidang luas agar terlihat.
const backgroundTiles = {
  columns: 'grid-cols-2 sm:grid-cols-4',
  tile: 'aspect-[4/3]',
  swatch: (id: string) => <span data-bg={id} className="block size-full bg-paper bg-(image:--paper-texture) bg-size-(--paper-size)" aria-hidden="true" />,
}

const PREVIEW = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3'

export function Settings() {
  const [s, setS] = useState<Values>(DEFAULTS)
  useEffect(() => setS(loadSettings()), []) // localStorage hanya ada di klien

  const update = (patch: Partial<Values>) => {
    const next = { ...s, ...patch }
    setS(next)
    saveSettings(next)
  }
  const setSound = (event: SoundEvent, id: SoundId) => {
    update({ sounds: { ...s.sounds, [event]: id } })
    playSound(event)
  }
  const used = new Set(Object.values(s.sounds))
  const preset = used.size === 1 ? [...used][0] : ''

  return (
    <main className={page}>
      <h1>{tr('Pengaturan')}</h1>
      <div className="grid gap-5 desk:grid-cols-[1fr_minmax(0,360px)] desk:items-start">
        <div className="grid gap-5">
          <section className={panel} aria-labelledby="lang-title">
            <h2 id="lang-title" className="text-xl font-black">{tr('Bahasa')}</h2>
            <Select aria-labelledby="lang-title" options={LANGS} value={s.lang} onChange={(lang) => update({ lang })} />
          </section>

          <section className={panel} aria-labelledby="engine-title">
            <h2 id="engine-title" className="text-xl font-black">{tr('Engine')}</h2>
            <Select aria-labelledby="engine-title" options={trValues(ENGINES)} value={s.engine} onChange={(engine) => update({ engine })} />
            <p className="text-sm">{tr('Versi penuh lebih kuat, tetapi unduhannya besar, lebih lambat, dan memakan lebih banyak memori.')}</p>
          </section>

          <section className={panel} aria-labelledby="look-title">
            <h2 id="look-title" className="text-xl font-black">{tr('Tema')}</h2>
            <Picker {...boardTiles} label={tr('Papan polos')} options={trValues(PLAIN_BOARDS)} value={s.board} onChange={(board) => update({ board })} />
            <Picker {...boardTiles} label={tr('Papan bertekstur')} options={trValues(TEXTURED_BOARDS)} value={s.board} onChange={(board) => update({ board })} />
            <Picker {...pieceTiles} label={tr('Bidak')} options={trValues(PIECES)} value={s.pieces} onChange={(pieces) => update({ pieces })} />
            <Picker {...backgroundTiles} label={tr('Latar')} options={trValues(BACKGROUNDS)} value={s.background} onChange={(background) => update({ background })} />
          </section>

          <section className={panel} aria-labelledby="sound-title">
            <h2 id="sound-title" className="text-xl font-black">{tr('Suara')}</h2>
            <div className="grid grid-cols-[8rem_1fr] items-center gap-2">
              <label htmlFor="sound-preset">{tr('Paket')}</label>
              <Select id="sound-preset" options={trValues(SOUNDS)} value={preset} placeholder={tr('Campuran')} onChange={(id) => update({ sounds: allSounds(id) })} />
            </div>
            <label className="grid grid-cols-[8rem_1fr] items-center gap-2">
              {tr('Volume')}
              <input type="range" className="accent-accent" min={0} max={100} step={5} value={Math.round(s.volume * 100)}
                onChange={(e) => update({ volume: Number(e.target.value) / 100 })} />
            </label>
            {(Object.keys(SOUND_EVENTS) as SoundEvent[]).map((event) => (
              <div key={event} className="grid grid-cols-[8rem_1fr_auto] items-center gap-2">
                <label htmlFor={`sound-${event}`}>{tr(SOUND_EVENTS[event])}</label>
                <Select id={`sound-${event}`} options={trValues(SOUNDS)} value={s.sounds[event]} onChange={(id) => setSound(event, id)} />
                <Button type="button" variant="outline" size="icon" aria-label={tr('Dengarkan {name}', { name: tr(SOUND_EVENTS[event]) })} disabled={s.sounds[event] === 'senyap' || s.volume === 0} onClick={() => playSound(event)}>▶</Button>
              </div>
            ))}
          </section>
        </div>

        <figure className="m-0 max-desk:order-first desk:sticky desk:top-4" aria-label={tr('Pratinjau papan')}>
          <Board fen={PREVIEW} lastMove="f1b5" />
        </figure>
      </div>
    </main>
  )
}
