// Membangun public/puzzles.json dari dump puzzle Lichess (CC0): node scripts/build-puzzles.mjs <lichess_db_puzzle.csv>
// Dump asli 5 juta+ puzzle (±300 MB), jadi hanya cuplikan beragam yang dikomit: per bucket rating, dan per tema x bucket rating.
// Unduh dari https://database.lichess.org/#puzzles lalu dekompres dulu (`zstd -d`; dump memakai beberapa frame, jadi
// dekoder zstd bawaan Node berhenti di tengah dan tidak bisa dipakai).
import { createReadStream, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const THEMES = ['mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece', 'backRankMate',
  'sacrifice', 'deflection', 'trappedPiece', 'promotion', 'opening', 'middlegame', 'endgame']
const PER_RATING = 150 // per bucket 200 poin
const PER_THEME = 40 // per tema per bucket 400 poin

let seed = 1
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) // deterministik: hasil bisa diulang
const pools = new Map()
function offer(key, cap, row) {
  const p = pools.get(key) ?? pools.set(key, { n: 0, items: [] }).get(key)
  p.n++
  if (p.items.length < cap) p.items.push(row)
  else { const j = Math.floor(rnd() * p.n); if (j < cap) p.items[j] = row }
}

const input = createReadStream(process.argv[2])
let total = 0
for await (const line of createInterface({ input })) {
  const [id, fen, moves, rating, rd, pop, plays, themes] = line.split(',')
  if (!themes || id === 'PuzzleId' || +pop < 90 || +plays < 1000 || +rd > 90) continue // hanya puzzle populer dan ratingnya stabil
  total++
  const r = +rating
  const idx = themes.split(' ').map((t) => THEMES.indexOf(t)).filter((i) => i >= 0)
  const row = [id, fen, moves, r, idx]
  offer(`r${Math.floor(r / 200)}`, PER_RATING, row)
  for (const t of idx) offer(`t${t}-${Math.floor(r / 400)}`, PER_THEME, row)
}

if (!total) throw new Error('tidak ada baris lolos saring: periksa berkas masukan')
const byId = new Map()
for (const p of pools.values()) for (const row of p.items) byId.set(row[0], row)
const puzzles = [...byId.values()].sort((a, b) => a[3] - b[3])
writeFileSync('public/puzzles.json', JSON.stringify({ themes: THEMES, puzzles }) + '\n')
console.log(`build-puzzles: ${total} lolos saring -> ${puzzles.length} puzzle (puzzles.json)`)
