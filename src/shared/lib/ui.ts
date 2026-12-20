/*
 * Pola kelas Tailwind yang dipakai berulang. Nilai bentuk (ink, gold, rounded-ui, shadow-lip*, desk:)
 * didefinisikan di src/styles/theme.css; tempat lain cukup memakai konstanta ini.
 * Jangan menimpa properti yang sudah ada di sini dengan kelas tambahan: bangun varian baru atau pakai cn().
 */
import { cn } from './utils'

const j = (...c: string[]) => c.join(' ')

/** Permukaan besar: border tinta + lip. */
export const surface = 'text-ink border-3 border-ink rounded-ui shadow-lip'
export const panel = j(surface, 'grid gap-3.5 bg-white p-4 [&_label]:text-[.85rem] [&_label]:font-extrabold')
export const card = j(surface, 'overflow-hidden bg-white')

/** Elemen yang bisa ditekan: turun setinggi lip saat ditekan. */
export const press = 'transition-[translate,box-shadow,filter] duration-(--press-ms) ease-out hover:brightness-105 active:translate-y-(--lip-sm) active:shadow-none active:brightness-100'
/** Kontrol kecil: border tinta + lip kecil. */
export const control = 'border-3 border-ink rounded-sm shadow-lip-sm'
export const field = j(control, 'w-full bg-paper px-3 py-2 font-mono text-ink')
export const moveBtn = j(control, press, 'flex cursor-pointer items-center justify-between gap-2 bg-paper px-[.6rem] text-ink aria-[current=true]:bg-accent aria-[current=true]:font-extrabold')
export const errorBox = 'rounded-sm border-3 border-ink bg-accent-2 px-3 py-2 font-bold shadow-lip-sm'
export const badge = 'inline-flex flex-wrap items-center gap-2 rounded-xs border-2 border-ink bg-paper px-[.6rem] py-1 font-bold text-ink shadow-lip-xs'

/** Tata letak. */
export const wrap = 'mx-auto max-w-[1100px] px-4'
export const row = 'flex flex-wrap items-center gap-x-3 gap-y-[.9rem]'
export const chips = 'flex flex-wrap gap-[.6rem] pb-0.5'
export const reviewGrid = 'grid gap-5 desk:grid-cols-[minmax(0,560px)_1fr] desk:items-start'
/** Papan penuh: ponsel edge-to-edge, desktop sebesar tinggi layar (--board-off = tinggi elemen di atas/bawah papan) dan menempel saat panel kanan digulir. */
export const fullGrid = 'grid gap-4 desk:grid-cols-[minmax(0,1fr)_clamp(280px,24vw,340px)] desk:items-start desk:gap-5'
export const boardCol = '-mx-4 grid min-w-0 content-start desk:sticky desk:top-4 desk:mx-0 desk:w-[min(100%,calc(100dvh-var(--board-off,2.5rem)))] desk:justify-self-center [&_.board-frame]:w-full max-desk:[&_.board-frame]:rounded-none max-desk:[&_.board-frame]:border-x-0 max-desk:[&_.board-frame]:shadow-none'
export const stack = 'grid min-w-0 gap-4'
export const page = j(
  'mx-auto grid min-h-[calc(100vh-72px)] max-w-[1100px] content-start gap-5 px-4 pt-4 pb-6',
  '[&_h1]:text-[length:clamp(2rem,6vw,3rem)] [&_h1]:font-black [&_h1]:uppercase [&_h1]:tracking-[-.03em] [&_h1]:text-gold [&_h1]:[text-shadow:0_4px_0_var(--color-ink)]',
  '[&_h3]:text-base [&_h3]:font-black',
)

/** Halaman dengan papan penuh: lebih lebar di desktop, lebih rapat di ponsel supaya papan naik ke layar pertama. */
export const fullPage = cn(page, 'desk:max-w-[1400px] desk:px-3 max-desk:gap-3 max-desk:pt-2')

/** Panel pelatih (latihan bukaan). */
export const coachPanel = j(card, 'grid gap-3 p-3')
export const coachHead = 'flex flex-wrap items-center gap-x-3 gap-y-2'
export const coachText = 'min-h-12 font-bold [overflow-wrap:anywhere]'
export const coachActions = 'flex flex-wrap gap-2.5'
export const dataTable = 'border-collapse [&_td]:border-2 [&_td]:border-ink [&_td]:px-[.6rem] [&_td]:py-[.3rem] [&_td]:text-left [&_th]:border-2 [&_th]:border-ink [&_th]:px-[.6rem] [&_th]:py-[.3rem] [&_th]:text-left'
export const momentList = 'flex flex-wrap gap-[.6rem] pb-[3px]'

/** Panel angka (rating, timer) dan bilah progres. */
export const statsPanel = j(panel, 'grid-cols-3 text-center [&_span]:block [&_span]:text-xs [&_span]:font-extrabold [&_span]:uppercase [&_span]:opacity-70 [&_strong]:text-[1.75rem] [&_strong]:font-black')
export const progressBar = 'h-5 w-48 appearance-none overflow-hidden rounded-full border-3 border-ink bg-white shadow-lip-xs [&::-webkit-progress-bar]:bg-white [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-ink [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-ink'
