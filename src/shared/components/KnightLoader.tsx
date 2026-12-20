import { cn } from '@/shared/lib/utils'

/** Papan 3×3 dengan kuda berkeliling lewat lompatan L; warna petak dan bidak mengikuti Pengaturan. */
export function KnightLoader({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn('relative inline-block size-[30px] shrink-0 overflow-hidden rounded-[4px] bg-[image:var(--sq-texture),repeating-conic-gradient(var(--sq-dark)_0_25%,var(--sq-light)_0_50%)] bg-[length:100%_100%,66.667%_66.667%]', className)}>
      {/* Jejak: petak yang baru ditinggalkan (animasi yang sama, tertinggal satu lompatan). */}
      <span className="absolute top-0 left-0 size-1/3 translate-y-[200%] animate-knight-tour bg-accent/40 [animation-delay:-3.15s]" />
      <span className="absolute top-0 left-0 size-1/3 translate-y-[200%] animate-knight-tour">
        <span className="block size-full animate-knight-lift bg-[image:var(--wN,url('/pieces/cburnett/wN.svg'))] bg-contain bg-center bg-no-repeat" />
      </span>
    </span>
  )
}

/** Keadaan memuat satu halaman atau bagian: kuda besar dengan keterangan. */
export function PageLoader({ label }: { label: string }) {
  return (
    <div role="status" className="grid justify-items-center gap-4 py-12 font-extrabold">
      <KnightLoader className="size-24 rounded-xs shadow-lip" />
      <p>{label}</p>
    </div>
  )
}
